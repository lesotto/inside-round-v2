"""Synthetic instruction data for the Inside Round domain model.

Generates investor/operator questions for 24 intents grouped under 6 experts.
Each intent has several template families; we split train/test BY TEMPLATE so the
held-out score measures generalisation to unseen phrasings, not memorisation.
Output: data/train.jsonl, data/test.jsonl, data/sft_experts/*.jsonl (for LoRA SFT).
"""
import json, random, os, itertools
random.seed(7)

COMPANIES = ["Northwind Robotics", "Halcyon Bio", "Ledgerline", "Sable Grid", "Quillstack", "Orbital Freight",
             "the Series B deal", "this SPV", "the AI infrastructure deal", "my latest deal", "the fintech company",
             "Cobalt Health", "Meridian Labs", "the climate deal", "Vantage Security"]
AMOUNTS = ["$25k", "$50k", "$100k", "$200k", "$10,000", "$250,000", "25 thousand", "fifty grand"]
YEARS = ["2025", "2026", "last year", "this year", "Q3", "last quarter"]
EMPLOYERS = ["my employer", "Microsoft", "my bank", "a Fortune 500 company", "JPMorgan", "my company", "Pfizer"]
STATES = ["California", "New York", "Texas", "Colorado", "Illinois", "Florida"]


LEXICON = {
 "deal_terms": "valuation pre-money post-money terms safe priced round cap discount preference liquidation pro rata share class preferred price per share dilution",
 "deal_risk": "risk risks downside bear case red flags runway burn cash concerns worry fail kill weakness threat",
 "deal_compare": "compare comparison competitors peers benchmark versus vs rank ranking stack up comps alternatives better strongest",
 "company_explain": "what does do business model product customers founders explain summarize problem solve market team make money",
 "portfolio_performance": "portfolio performance tvpi irr moic returns gains up down worth value overall winners best performing",
 "news_update": "news headlines press announced announcement this week today latest briefing media article raised round",
 "distribution_status": "distribution payout proceeds exit acquisition paid cash back received sale escrow",
 "update_request": "investor update quarterly letter founder update kpis board deck monthly report call meeting request",
 "capital_account": "capital account balance contributed contributions cost basis ledger statement ownership paid in",
 "fees_expenses": "fees fee setup management expenses costs charges blue sky carry percent annual drag",
 "k1_tax": "k-1 k1 tax taxes return irs qsbs filing april schedule state return 1099",
 "nav_marks": "mark marks marked valuation nav fair value written up down methodology revalued markdown",
 "accreditation": "accredited accreditation verify income net worth qualify self certify series 65 spouse minimum",
 "kyc_aml": "kyc aml identity passport id sanctions screening verification identity check approved failed",
 "form_d_bluesky": "form d blue sky state notice edgar filing 506b 506c reg d exemption sec filed",
 "conflicts_restrictions": "employer conflict pre-clearance insider mnpi code conduct disclose policy outside investment compliance officer vendor",
 "capital_call_wire": "wire ach funding fund commitment capital call instructions bank transfer money arrived receipt payment",
 "closing_timeline": "close closing date deadline subscribed allocation spots left second close commit timing",
 "transfer_secondary": "transfer sell secondary liquidity trust ira assign tender exit early units stake",
 "waterfall_carry": "carry carried interest waterfall hurdle net proceeds return of capital profit split multiple",
 "sub_agreement": "subscription agreement sub docs questionnaire representations booklet subscribe",
 "operating_agreement": "operating agreement llc lpa manager voting rights governing documents clauses series",
 "side_letter": "side letter mfn most favored nation special terms discount reduced anchor negotiate",
 "esign_status": "sign signed signature docusign e-sign countersign countersigned executed pending packet",
}

def fill(t):
    return (t.replace("{co}", random.choice(COMPANIES)).replace("{amt}", random.choice(AMOUNTS))
             .replace("{yr}", random.choice(YEARS)).replace("{emp}", random.choice(EMPLOYERS))
             .replace("{st}", random.choice(STATES)))

EXPERTS = {
 "deal_analyst": {
  "deal_terms": ["what is the valuation on {co}", "what are the terms of {co}", "is {co} a safe or priced round",
                 "what's the pre-money and post-money for {co}", "do we get pro rata rights in {co}",
                 "what liquidation preference does {co} have", "explain the cap and discount on {co}",
                 "what share class are we buying in {co}", "is there a discount on {co} round"],
  "deal_risk": ["what are the biggest risks with {co}", "what could go wrong with {co}", "bear case for {co}",
                "how much runway does {co} have", "is {co} burning too much cash", "red flags in {co} diligence",
                "what kills {co}", "downside scenario for {co}", "key risk factors {co}"],
  "deal_compare": ["compare {co} to its competitors", "how does {co} stack up against peers", "who competes with {co}",
                   "is {co} better than the last deal", "benchmark {co} revenue multiple versus comps",
                   "how does this valuation compare to similar companies", "rank the open deals",
                   "which open deal is strongest", "side by side {co} and peers"],
  "company_explain": ["what does {co} actually do", "explain {co} business model simply", "how does {co} make money",
                      "who are {co} customers", "tell me about the founders of {co}", "explain {co} like I'm a cfo",
                      "what problem does {co} solve", "summarize {co} in two sentences", "what is {co} product"],
 },
 "investor_relations": {
  "portfolio_performance": ["how is my portfolio doing", "what is my tvpi", "what's my irr across deals",
                            "which of my investments is performing best", "show my moic", "am I up or down overall",
                            "performance of my private investments", "how much is my portfolio worth now",
                            "unrealized gains on my deals"],
  "news_update": ["any news on {co}", "what happened with {co} this week", "latest headlines for my companies",
                  "did {co} raise a new round", "news feed for my portfolio today", "is there press about {co}",
                  "what's new at {co}", "daily briefing on my holdings", "did {co} announce anything"],
  "distribution_status": ["when will I get my distribution", "has {co} paid out", "status of my exit proceeds",
                          "when do I get cash back from {co}", "distribution timing after the acquisition",
                          "was the {co} acquisition paid to investors", "where is my payout", "exit proceeds for {co}",
                          "how much will I receive from the sale of {co}"],
  "update_request": ["can I get the latest investor update for {co}", "send me the quarterly letter",
                     "when is the next founder update", "request the board deck summary for {co}",
                     "where are the investor updates", "schedule a call with the {co} founder",
                     "I want the latest kpis from {co}", "share the monthly update", "when do we hear from {co} next"],
 },
 "bookkeeping": {
  "capital_account": ["what is my capital account balance", "how much have I contributed in total",
                      "show my capital account statement", "what's my cost basis in {co}",
                      "how much did I put into {co}", "my contributions and distributions ledger",
                      "capital account for {yr}", "what is my ownership percentage of the spv", "my paid in capital"],
  "fees_expenses": ["what fees am I paying on {co}", "how much is the setup fee", "is there a management fee",
                    "break down the spv expenses", "how much carry do the leads take", "what did the blue sky fees cost",
                    "total fees on my {amt} investment", "are there annual fees", "fee drag on my returns"],
  "k1_tax": ["when will I get my k-1", "where is my k1 for {yr}", "tax documents for {co}",
             "do I need to file a k-1", "is my k1 late", "what state tax returns do I owe",
             "will the k1 be ready before april", "qsbs eligibility for {co}", "tax treatment of my spv"],
  "nav_marks": ["how is {co} valued now", "what's the current mark on {co}", "why did {co} get marked down",
                "nav of the spv", "valuation methodology for my holdings", "when do marks update",
                "fair value of {co}", "was {co} written up", "how are private marks calculated"],
 },
 "compliance": {
  "accreditation": ["am I an accredited investor", "how do I verify accreditation", "do I qualify with my salary",
                    "accredited investor income test", "can I self certify for {amt}", "verify my accredited status",
                    "does my series 65 count for accreditation", "minimum investment verification rule",
                    "is my spouse income included for accreditation"],
  "kyc_aml": ["why do you need my passport", "kyc check failed", "aml screening status", "identity verification for investing",
              "upload my id for kyc", "how long does kyc take", "is my kyc approved", "sanctions screening question",
              "verify my identity to invest"],
  "form_d_bluesky": ["when is form d due", "has form d been filed for {co}", "blue sky filing for {st}",
                     "which state notices are required", "form d deadline for this spv", "file the state notice in {st}",
                     "reg d exemption used for {co}", "is this 506b or 506c", "edgar filing status"],
  "conflicts_restrictions": ["can I invest given my job at {emp}", "does {emp} require pre-clearance",
                             "is this a conflict with {emp}", "insider trading concerns with {co}",
                             "do I need to disclose this to {emp}", "outside investment policy at {emp}",
                             "is {co} a vendor to {emp}", "material nonpublic information rules", "code of conduct and private investing"],
 },
 "fund_admin": {
  "capital_call_wire": ["where do I wire {amt}", "wire instructions for {co}", "has my wire arrived",
                        "capital call for {co}", "how do I fund my commitment", "can I pay by ach",
                        "confirm receipt of my funds", "when is funding due for {co}", "wire deadline"],
  "closing_timeline": ["when does {co} close", "closing date for the spv", "is the round fully subscribed",
                       "how much is left in the allocation", "can I still get in to {co}", "deadline to commit",
                       "when will the deal close", "is there a second close", "how many spots are left"],
  "transfer_secondary": ["can I sell my stake in {co}", "transfer my interest to my trust",
                         "secondary sale options", "move my spv units to my ira", "assign my interest to my spouse",
                         "liquidity before exit", "can I exit early from {co}", "tender offer for {co}", "transfer request"],
  "waterfall_carry": ["how is carry calculated", "explain the distribution waterfall", "when does carry kick in",
                      "is carry deal by deal", "how much do I keep after carry on a 3x", "hurdle rate on {co}",
                      "carry on {amt} at 5x", "return of capital before carry", "net proceeds after carry"],
 },
 "legal_docs": {
  "sub_agreement": ["generate my subscription agreement", "what am I signing in the sub docs",
                    "explain the subscription agreement for {co}", "fill out the subscription documents",
                    "what representations am I making", "sub docs for {amt}", "investor questionnaire",
                    "draft the subscription booklet", "subscription agreement summary"],
  "operating_agreement": ["summarize the operating agreement", "what voting rights do I have in the spv",
                          "explain the llc agreement for {co}", "who is the manager of the spv",
                          "can the manager change terms", "operating agreement key clauses", "series llc terms",
                          "what does the lpa say about follow ons", "governing documents for the spv"],
  "side_letter": ["can I get a side letter", "mfn rights for large investors", "fee discount side letter",
                  "information rights side letter for {amt}", "negotiate reduced carry", "special terms for anchors",
                  "side letter request for {co}", "most favored nation clause", "co-invest rights side letter"],
  "esign_status": ["have I signed everything", "docusign status", "resend the signature link",
                   "which documents are pending signature", "countersigned copy of my docs", "did the manager countersign",
                   "e-sign the documents for {co}", "my signature packet", "download executed documents"],
 },
}

def build():
    os.makedirs("data/sft_experts", exist_ok=True)
    train, test = [], []
    for expert, intents in EXPERTS.items():
        for intent, templates in intents.items():
            ts = templates[:]
            random.shuffle(ts)
            held = ts[:2]; keep = ts[2:]
            prefixes = ["", "", "", "quick question: ", "hey, ", "can you tell me ", "i'd like to know ", "please ", "help: "]
            suffixes = ["", "", "", "?", " please", " thanks", " asap", " for me"]
            for t in keep:
                for _ in range(18):
                    train.append({"text": (random.choice(prefixes) + fill(t) + random.choice(suffixes)).strip(),
                                  "intent": intent, "expert": expert})
            words = LEXICON[intent].split()
            for _ in range(80):
                k = random.sample(words, random.choice([1, 2, 2, 3]))
                frame = random.choice(["{k}", "question about {k}", "{k} for {co}", "{co} {k}", "help with {k}", "what about {k}", "i need {k} info"])
                train.append({"text": fill(frame.replace("{k}", " ".join(k))), "intent": intent, "expert": expert})
            for t in held:
                for _ in range(10):
                    test.append({"text": (random.choice(prefixes) + fill(t) + random.choice(suffixes)).strip(),
                                 "intent": intent, "expert": expert})
    random.shuffle(train); random.shuffle(test)
    for name, rows in [("train", train), ("test", test)]:
        with open(f"data/{name}.jsonl", "w") as f:
            for r in rows: f.write(json.dumps(r) + "\n")
    # SFT seed files per expert (prompt only; answers are produced by teacher model in slm/distill.py)
    for expert in EXPERTS:
        with open(f"data/sft_experts/{expert}.jsonl", "w") as f:
            for r in train:
                if r["expert"] == expert:
                    f.write(json.dumps({"messages": [{"role": "user", "content": r["text"]}], "intent": r["intent"]}) + "\n")
    print(len(train), "train", len(test), "test (held-out templates)")

if __name__ == "__main__":
    build()
