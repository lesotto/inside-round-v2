// IR-MoE-6 inference in the browser. Mirrors model/train_moe.py exactly.
window.IRMoE = (function () {
  let W = null;
  function deq(t) {
    const bin = atob(t.b64); const out = new Float32Array(bin.length);
    for (let i = 0; i < bin.length; i++) { let v = bin.charCodeAt(i); if (v > 127) v -= 256; out[i] = v * t.scale; }
    return out;
  }
  function fnv1a(s) {
    const bytes = new TextEncoder().encode(s); let h = 0x811c9dc5;
    for (const b of bytes) { h ^= b; h = Math.imul(h, 0x01000193) >>> 0; }
    return h >>> 0;
  }
  function tokens(text) { return text.toLowerCase().replace(/[^a-z0-9]+/g, " ").split(" ").filter(Boolean); }
  function featurize(text) {
    const D = W.D, v = new Float32Array(D), tk = tokens(text), feats = [];
    tk.forEach(t => feats.push("w:" + t));
    for (let i = 0; i + 1 < tk.length; i++) feats.push("b:" + tk[i] + "_" + tk[i + 1]);
    tk.forEach(t => { const w = "#" + t + "#"; for (let i = 0; i < w.length - 2; i++) feats.push("c:" + w.slice(i, i + 3)); });
    feats.forEach(f => v[fnv1a(f) % D] += 1);
    let n = 0; for (let i = 0; i < D; i++) { v[i] = Math.log1p(v[i]); n += v[i] * v[i]; }
    n = Math.sqrt(n); if (n > 0) for (let i = 0; i < D; i++) v[i] /= n;
    return { v, nFeats: feats.length, nTokens: tk.length };
  }
  function softmax(a) { const m = Math.max(...a); const e = a.map(x => Math.exp(x - m)); const s = e.reduce((p, c) => p + c, 0); return e.map(x => x / s); }
  async function load(url) {
    const raw = await (await fetch(url)).json();
    W = { D: raw.D, H: raw.H, experts: raw.experts, intents: raw.intents, meta: raw.meta,
      Wg: deq(raw.Wg), W1: deq(raw.W1), b1: deq(raw.b1), W2: deq(raw.W2), b2: deq(raw.b2) };
    return W;
  }
  function route(text, topk = 2) {
    const t0 = performance.now();
    const { v, nFeats, nTokens } = featurize(text);
    const D = W.D, H = W.H, E = W.experts.length, C = W.intents.length;
    const gl = new Array(E).fill(0);
    for (let i = 0; i < D; i++) if (v[i]) for (let k = 0; k < E; k++) gl[k] += v[i] * W.Wg[i * E + k];
    const gate = softmax(gl);
    const order = gate.map((p, k) => [p, k]).sort((a, b) => b[0] - a[0]);
    const chosen = order.slice(0, topk); const norm = chosen.reduce((s, c) => s + c[0], 0);
    const z = new Array(C).fill(0);
    chosen.forEach(([p, k]) => {
      const h = new Float32Array(H);
      for (let j = 0; j < H; j++) h[j] = W.b1[k * H + j];
      for (let i = 0; i < D; i++) if (v[i]) { const base = k * D * H + i * H; for (let j = 0; j < H; j++) h[j] += v[i] * W.W1[base + j]; }
      for (let j = 0; j < H; j++) if (h[j] < 0) h[j] = 0;
      for (let c = 0; c < C; c++) { let s = W.b2[k * C + c]; for (let j = 0; j < H; j++) s += h[j] * W.W2[k * H * C + j * C + c]; z[c] += (p / norm) * s; }
    });
    const ip = softmax(z); const best = ip.indexOf(Math.max(...ip));
    return { gate, chosen: chosen.map(([p, k]) => ({ expert: W.experts[k], p, w: p / norm })), intent: W.intents[best], conf: ip[best],
      topIntents: ip.map((p, i) => [W.intents[i], p]).sort((a, b) => b[1] - a[1]).slice(0, 3), nFeats, nTokens, ms: performance.now() - t0 };
  }
  return { load, route, get W() { return W; } };
})();
