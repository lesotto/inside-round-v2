"""Train IR-MoE-6: a tiny sparse Mixture-of-Experts router/intent model in pure numpy.

Architecture (matches app/moe.js exactly):
  features : hashed unigrams + bigrams + char-trigrams (FNV-1a, D dims), log1p, L2-normalised
  gate     : linear D -> E (6 experts), softmax; served sparse top-2 (renormalised)
  expert k : MLP D -> H (ReLU) -> C (24 intents)
  output   : sum_k gate_k * expert_k(x)
Loss = CE(intent) + lambda * CE(gate, domain expert)  (supervised routing so each expert specialises)
Weights are int8-quantised per tensor and exported to app/moe-weights.json.
"""
import json, re, numpy as np, base64, time
rng = np.random.default_rng(42)
D, H, LAMBDA, EPOCHS, LR, WD, DROP = 1024, 24, 0.5, 30, 0.01, 3e-4, 0.35

def fnv1a(s):
    h = 0x811c9dc5
    for b in s.encode("utf-8"):
        h ^= b; h = (h * 0x01000193) & 0xffffffff
    return h

def tokens(text):
    return [t for t in re.sub(r"[^a-z0-9]+", " ", text.lower()).split() if t]

def featurize(text):
    v = np.zeros(D, dtype=np.float32)
    tk = tokens(text)
    feats = ["w:" + t for t in tk] + ["b:" + a + "_" + b for a, b in zip(tk, tk[1:])]
    for t in tk:
        w = "#" + t + "#"
        feats += ["c:" + w[i:i+3] for i in range(len(w) - 2)]
    for f in feats:
        v[fnv1a(f) % D] += 1.0
    v = np.log1p(v); n = np.linalg.norm(v)
    return v / n if n > 0 else v

load = lambda p: [json.loads(l) for l in open(p)]
train, test = load("data/train.jsonl"), load("data/test.jsonl")
EXPERTS = sorted({r["expert"] for r in train}, key=lambda e: ["deal_analyst","investor_relations","bookkeeping","compliance","fund_admin","legal_docs"].index(e))
INTENTS = []
for e in EXPERTS:
    INTENTS += sorted({r["intent"] for r in train if r["expert"] == e})
E, C = len(EXPERTS), len(INTENTS)
def mat(rows):
    X = np.stack([featurize(r["text"]) for r in rows])
    y = np.array([INTENTS.index(r["intent"]) for r in rows]); e = np.array([EXPERTS.index(r["expert"]) for r in rows])
    return X, y, e
Xtr, ytr, etr = mat(train); Xte, yte, ete = mat(test)

P = {"Wg": rng.normal(0, .05, (D, E)), "W1": rng.normal(0, .08, (E, D, H)), "b1": np.zeros((E, H)),
     "W2": rng.normal(0, .2, (E, H, C)), "b2": np.zeros((E, C))}
M = {k: np.zeros_like(v) for k, v in P.items()}; V = {k: np.zeros_like(v) for k, v in P.items()}

def softmax(a):
    a = a - a.max(1, keepdims=True); ex = np.exp(a); return ex / ex.sum(1, keepdims=True)

def forward(X, P, topk=None):
    p = softmax(X @ P["Wg"])
    if topk:
        idx = np.argsort(-p, 1)[:, topk:]
        p = p.copy(); np.put_along_axis(p, idx, 0, 1); p /= p.sum(1, keepdims=True)
    hs = [np.maximum(0, X @ P["W1"][k] + P["b1"][k]) for k in range(E)]
    ys = [hs[k] @ P["W2"][k] + P["b2"][k] for k in range(E)]
    z = sum(p[:, [k]] * ys[k] for k in range(E))
    return p, hs, ys, z

t0, step = time.time(), 0
for ep in range(EPOCHS):
    order = rng.permutation(len(Xtr))
    for s in range(0, len(order), 128):
        b = order[s:s+128]; X, y, e = Xtr[b], ytr[b], etr[b]; N = len(b)
        X = X * (rng.random(X.shape) > DROP) / (1 - DROP)  # feature dropout (simulates unseen wording)
        p, hs, ys, z = forward(X, P)
        dz = softmax(z); dz[np.arange(N), y] -= 1; dz /= N
        G = {k: np.zeros_like(v) for k, v in P.items()}
        dp = np.stack([(dz * ys[k]).sum(1) for k in range(E)], 1)
        dgl = p * (dp - (p * dp).sum(1, keepdims=True))
        oh = np.zeros_like(p); oh[np.arange(N), e] = 1; dgl += LAMBDA * (p - oh) / N
        G["Wg"] = X.T @ dgl
        for k in range(E):
            dy = p[:, [k]] * dz
            G["W2"][k] = hs[k].T @ dy; G["b2"][k] = dy.sum(0)
            dh = (dy @ P["W2"][k].T) * (hs[k] > 0)
            G["W1"][k] = X.T @ dh; G["b1"][k] = dh.sum(0)
        step += 1
        for k in P:
            M[k] = .9 * M[k] + .1 * G[k]; V[k] = .999 * V[k] + .001 * G[k] ** 2
            P[k] -= LR * WD * P[k] * (k != "b1" and k != "b2")
            P[k] -= LR * (M[k] / (1 - .9 ** step)) / (np.sqrt(V[k] / (1 - .999 ** step)) + 1e-8)

def evaluate(X, y, e, topk):
    p, _, _, z = forward(X, P, topk)
    return float((z.argmax(1) == y).mean()), float((p.argmax(1) == e).mean()), p
res = {}
for name, (X, y, e) in {"train": (Xtr, ytr, etr), "heldout": (Xte, yte, ete)}.items():
    a_dense, r_dense, _ = evaluate(X, y, e, None)
    a_top2, r_top2, p2 = evaluate(X, y, e, 2)
    res[name] = {"intent_acc_dense": a_dense, "intent_acc_top2": a_top2, "routing_acc": r_top2}
_, _, p_all = evaluate(Xte, yte, ete, 2)
load_share = (p_all > 0).mean(0).tolist()

# per-expert held-out accuracy
_, _, _, zt = forward(Xte, P, 2)
per_expert = {EXPERTS[k]: float((zt.argmax(1)[ete == k] == yte[ete == k]).mean()) for k in range(E)}
params_total = sum(v.size for v in P.values())
params_active = P["Wg"].size + 2 * (D * H + H + H * C + C)
metrics = {"train_rows": len(Xtr), "heldout_rows": len(Xte), "experts": EXPERTS, "intents": INTENTS,
           "results": res, "per_expert_heldout_acc": per_expert, "expert_activation_share": dict(zip(EXPERTS, load_share)),
           "params_total": int(params_total), "params_active_per_query": int(params_active),
           "train_seconds": round(time.time() - t0, 1), "config": {"D": D, "H": H, "E": E, "C": C, "top_k": 2, "lambda_gate": LAMBDA, "epochs": EPOCHS}}
print(json.dumps(metrics, indent=1))

def q(a):
    a = np.asarray(a, dtype=np.float32); s = float(np.abs(a).max() / 127) or 1.0
    return {"shape": list(a.shape), "scale": s, "b64": base64.b64encode(np.round(a / s).astype(np.int8).tobytes()).decode()}
out = {"meta": metrics, "D": D, "H": H, "experts": EXPERTS, "intents": INTENTS,
       "Wg": q(P["Wg"]), "W1": q(P["W1"]), "b1": q(P["b1"]), "W2": q(P["W2"]), "b2": q(P["b2"])}
json.dump(out, open("../app/moe-weights.json", "w"))
json.dump(metrics, open("metrics.json", "w"), indent=1)
# parity fixtures for the JS implementation
fx = [{"text": r["text"], "probs": evaluate(featurize(r["text"])[None], np.array([0]), np.array([0]), 2)[2][0].round(4).tolist()} for r in test[:5]]
json.dump(fx, open("parity_fixtures.json", "w"), indent=1)
