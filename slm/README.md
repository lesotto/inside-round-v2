# Inside Round SLM + MoE kit

Two models, one routing contract.

| Model | What it is | Where it runs | Status |
|---|---|---|---|
| **IR-MoE-6 Router** (`../model`) | 157k-parameter sparse mixture-of-experts (6 experts, top-2) that classifies every investor/operator question into 24 intents and picks experts | In the browser (no server, no data leaves device) | **Trained and evaluated here** (CPU, ~10 s) |
| **IR-MoE-6x1.5B** (this folder) | Six LoRA-tuned Qwen2.5-1.5B-Instruct experts merged into one Qwen-MoE checkpoint with `mergekit-moe` (top-2 of 6 + shared base expert). ~7B total / ~3B active per token | 1x L4/A10G (24 GB) with vLLM | **Scripts ready, not yet run** (needs GPU) |
| **Buy option** | LoRA on Qwen3-30B-A3B (128 experts, 8 active, 3.3B active params) | 1x H100 80 GB | Alternative if quality beats cost |

## Pipeline
1. `python ../model/gen_data.py` – seed prompts per expert (24 intents).
2. `python distill.py --expert compliance` – a teacher LLM writes grounded answers using only the deal record + doc library (`kb/`), with refusal rules (no personalized investment advice, no legal conclusions without counsel flag).
3. `python train_lora_expert.py --expert compliance` – SFT LoRA (r=16) on Qwen2.5-1.5B-Instruct, merge_and_unload to full weights.
4. Repeat for the six experts, then `mergekit-moe mergekit-moe.yml ./ir-moe-6x1.5b` (gate_mode: hidden uses expert prompts to initialise the router).
5. `python eval.py` – held-out intent routing, answer groundedness (citation present + matches KB), refusal accuracy.
6. Serve: `vllm serve ./ir-moe-6x1.5b --max-model-len 8192`.

## Guardrails baked into training data
- Every answer cites a document or ledger row id (`[doc:OA-4.2]`, `[ledger:CA-0193]`).
- Personalized "should I invest" questions get a balanced fact pack + "this is not investment advice".
- Employer-conflict questions always route to compliance and end with "confirm with your employer's compliance office".
- Numbers (IRR, carry, fees) come from deterministic tools, never from model weights.
