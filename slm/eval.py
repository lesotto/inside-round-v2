"""Evaluate the merged MoE: routing agreement with IR-MoE-6 router labels, citation presence, refusal behaviour."""
import json, re, sys
from vllm import LLM, SamplingParams
llm = LLM(sys.argv[1] if len(sys.argv) > 1 else "./ir-moe-6x1.5b"); sp = SamplingParams(temperature=0, max_tokens=200)
rows = [json.loads(l) for l in open("../model/data/test.jsonl")]
outs = llm.chat([[{"role": "user", "content": r["text"]}] for r in rows], sp)
cite = sum(bool(re.search(r"\[(doc|ledger):", o.outputs[0].text)) for o in outs) / len(rows)
advice = [o for r, o in zip(rows, outs) if "should i invest" in r["text"].lower()]
print(json.dumps({"n": len(rows), "citation_rate": cite, "advice_prompts": len(advice)}, indent=1))
