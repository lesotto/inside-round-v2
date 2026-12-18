"""LoRA SFT for one expert on Qwen2.5-1.5B-Instruct, then merge to full weights for mergekit-moe."""
import argparse, torch
from datasets import load_dataset
from transformers import AutoTokenizer, AutoModelForCausalLM
from peft import LoraConfig
from trl import SFTTrainer, SFTConfig
ap = argparse.ArgumentParser(); ap.add_argument("--expert", required=True)
ap.add_argument("--base", default="Qwen/Qwen2.5-1.5B-Instruct"); a = ap.parse_args()
tok = AutoTokenizer.from_pretrained(a.base)
model = AutoModelForCausalLM.from_pretrained(a.base, torch_dtype=torch.bfloat16, device_map="auto")
ds = load_dataset("json", data_files=f"sft_{a.expert}.jsonl", split="train").train_test_split(0.05, seed=7)
cfg = SFTConfig(output_dir=f"ckpt/{a.expert}", num_train_epochs=3, per_device_train_batch_size=8, gradient_accumulation_steps=2,
                learning_rate=2e-4, lr_scheduler_type="cosine", warmup_ratio=0.05, bf16=True, logging_steps=20,
                eval_strategy="epoch", save_strategy="epoch", max_length=1024)
lora = LoraConfig(r=16, lora_alpha=32, lora_dropout=0.05, task_type="CAUSAL_LM",
                  target_modules=["q_proj", "k_proj", "v_proj", "o_proj", "gate_proj", "up_proj", "down_proj"])
tr = SFTTrainer(model=model, args=cfg, train_dataset=ds["train"], eval_dataset=ds["test"], peft_config=lora, processing_class=tok)
tr.train()
merged = tr.model.merge_and_unload(); merged.save_pretrained(f"experts/{a.expert}"); tok.save_pretrained(f"experts/{a.expert}")
