"""Teacher distillation: produce grounded SFT answers for one expert.
Requires an OpenAI-compatible endpoint (TEACHER_BASE_URL, TEACHER_API_KEY, TEACHER_MODEL)."""
import json, os, argparse, glob
from openai import OpenAI
ap = argparse.ArgumentParser(); ap.add_argument("--expert", required=True); a = ap.parse_args()
client = OpenAI(base_url=os.environ.get("TEACHER_BASE_URL"), api_key=os.environ["TEACHER_API_KEY"])
KB = "\n\n".join(open(p).read() for p in sorted(glob.glob("kb/*.md")))
SYSTEM = f"""You are the {a.expert} expert of a deal-by-deal private investing platform for corporate professionals.
Answer ONLY from the knowledge base. Cite ids like [doc:ID] or [ledger:ID]. Never give personalized investment advice.
If a numeric calculation is needed, emit a tool call JSON {{"tool": name, "args": {{...}}}} instead of computing.
Flag anything needing counsel or the investor's employer compliance office. Max 120 words.
KNOWLEDGE BASE:\n{KB}"""
src = f"../model/data/sft_experts/{a.expert}.jsonl"; out = open(f"sft_{a.expert}.jsonl", "w")
for line in open(src):
    r = json.loads(line); q = r["messages"][0]["content"]
    ans = client.chat.completions.create(model=os.environ.get("TEACHER_MODEL", "gpt-4.1"), temperature=0.3,
        messages=[{"role": "system", "content": SYSTEM}, {"role": "user", "content": q}]).choices[0].message.content
    out.write(json.dumps({"messages": [{"role": "user", "content": q}, {"role": "assistant", "content": ans}], "intent": r["intent"]}) + "\n")
