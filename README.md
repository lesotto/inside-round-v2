# Inside Round v2 — investor site + member portal

Matte-black institutional investor site for Inside Round, a deal-by-deal private investing platform for corporate professionals. v1 (functional portal) lives at github.com/lesotto/inside-round-v1.

## What's here
- `site/index.html` — investor site: live embedded member app with all 8 v1 features (Today, Deal room, Portfolio, Ask, Autopilot, Venture IQ, Model lab, Research), cinematic opening film, interactive financial and operating metrics (D3), animated platform architecture (IR-MoE-6 router → 5 agent lanes → human approval gate), outcomes by industry, growth model with visible math, management and board, downloadable materials, secure data room demo (code `IR-2026`, watermarked viewer, role-based access, access log, Q&A routed by the in-browser model).
- `site/portal/` — v1 member portal restyled to the v2 aesthetic.
- `site/materials/` — investor presentation, Q4 2026 fact sheet, IR-MoE-6 model card (PDF), platform blueprint (DOCX). Sources in `materials-src/`.
- `model/`, `slm/` — IR-MoE-6 training, distillation and mergekit-moe plan (unchanged from v1).

## Themes
Dark (matte black) and light (Apple-style: #FFFFFF and #F5F5F7 bands, #1D1D1F type, system SF Pro font with Inter fallback, electric green #3BF08A accent shared with dark) share one codebase. Switch with the sun/moon button in the nav or `?theme=light`. The opening film stays dark in both. `./build-light.sh` writes `dist-light/`, an identical copy that opens in light by default (deployed as the "Inside Round v2 Light" preview).

## Run locally
`cd site && python3 -m http.server 8766`

## Labels
Companies, deals, members, performance and roles are simulated. Film and photography are AI-generated. Data room security is a demo; production uses SSO + MFA, per-document watermarks, expiring links and a tamper-evident audit log. Market and regulatory figures link to sources.
