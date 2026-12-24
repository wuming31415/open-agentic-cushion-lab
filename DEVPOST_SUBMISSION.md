# Devpost Submission Pack — Open Agentic Web Challenge

- **Competition**: Cognizant Open Agentic Web Challenge (`https://cognizant-agenticweb.devpost.com/`)
- **Deadline**: **January 11, 2027, 8:00 AM PT** (Winners announced around January 19, 2027)
- **Live Public URL**: `https://wuming31415.github.io/open-agentic-cushion-lab/`
- **GitHub Repo (Open Source)**: `https://github.com/wuming31415/open-agentic-cushion-lab`
- **Network URL**: `https://wuming31415.github.io/open-agentic-cushion-lab/cushion_advisor`
- **Manifest JSON**: `https://wuming31415.github.io/open-agentic-cushion-lab/agent-manifest.json`

## Project Title
`Open Cushion & Bond Lockup Lab`

## Elevator Pitch
A zero-backend, spec-conforming open agentic website that audits emergency liquidity cushions, flags 7-day redemption penalty traps and rolling bond lockups, and lets both visitors and peer web agents query deterministic math directly in the browser.

## Story (Human-Editable Draft for Devpost)
Retail savers often mistake short-duration and rolling bond funds for instant emergency cash, only to get hit by 1.50% punitive fees under 7 days or miss an auto-roll redemption window. Open Cushion & Bond Lockup Lab solves this with two layers on one ordinary static GitHub Pages site:

1. **Pure client-side deterministic engine (`data.js` + `app.js`)**: Runs immediately without any API key, computing coverage months, target cash gap, 7-day penalty exposure, and safe redemption order on fictional sample holdings (`$10,000` portfolio, `$3,000/mo` expense).
2. **Open Agentic Web MVP Profile 0.3 layer**: Compiled with `cognizant-ai-labs/agentic-web`'s `agentify-website` toolkit and unmodified browser `runtime/`. It publishes `agent-manifest.json`, `cushion_advisor.network.json`, `links.json`, `.well-known/nsdeploy*.json`, and a cross-site read bridge (`bridge/bridge-actions.js`) exposing safe, public read-only math (`get_cushion_state`, `simulate_redemption`) with `callerOrigins: ["*"]`. Visitors bring their own LLM key (Otari, OpenRouter, OpenAI, Anthropic, Google AI Studio) so the host pays zero inference cost. Destructive edits (`reset_sample_portfolio`) enforce state-version checks and require explicit visitor confirmation via a custom accessible dialog.

## Demo Video Script (Under 2 Minutes — Record Screen with Browser)
1. **0:00–0:20 — Standalone Calculator**: Open `https://wuming31415.github.io/open-agentic-cushion-lab/`. Point to the `$10,000` sample KPIs (`$4,000` T+0 cash, `1.33 mo` coverage, `$14,000` gap, `$45.00` 7-day penalty alert).
2. **0:20–0:45 — Manual What-If & Lockup Check**: Simulate redeeming `Short-Duration Bond Fund A` (shows `$45.00` fee today vs waiting 3 days) and `180-Day Fixed-Term Bond Fund` (shows lockup block).
3. **0:45–1:15 — Open Agentic Artifacts & BYOK**: Open `agent-manifest.json` and `cushion_advisor.network.json` in tabs to show public data-only agent graph and `nsdeploy` discovery metadata. Scroll to **Ask Open Cushion Lab**, open **AI model settings** (show BYOK providers + Otari/OpenRouter connect buttons).
4. **1:15–1:40 — Live Agent Tool Calls (if using your own key)**: Ask *"Audit my current liquidity cushion coverage, target gap, and any 7-day redemption penalty traps."* and *"Reset the portfolio back to the default $10,000 sample data."* to show the confirmation dialog guarding `reset_sample_portfolio`.
5. **1:40–1:55 — Automated Verification**: Show terminal running `node --test "tests/*.test.mjs"` passing all runtime, schema, bridge, and confirmation tests.

## Devpost Checklist Before Clicking Submit
- [ ] Upload the <2-min public YouTube demo video link.
- [ ] Capture 2–3 screenshots (KPI dashboard, simulator result, BYOK chat panel).
- [ ] Confirm `https://wuming31415.github.io/open-agentic-cushion-lab/agent-manifest.json` loads publicly.
- [ ] Review & personalize the Project Description text in your own words before submitting.
