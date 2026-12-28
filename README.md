# S/4HANA Migration Test Copilot

Live-style SaaS portfolio product for S/4HANA migration QA leads and product managers.
Upload migration test cases/results (CSV, Excel, JSON) and get coverage gaps,
a generated regression pack, failure root-cause triage and a cutover readiness
score with go / conditional / no-go gates.

## Who / what / success
- **Who:** SAP S/4HANA migration QA leads, test managers, programme PMs.
- **What:** Checks test coverage against 12 cutover-critical processes
  (FI closing/payment, CO settlement, MM purchase-to-pay, SD order-to-cash,
  PP MRP, QM, EWM, HCM payroll posting), generates regression cases for gaps
  and failures, explains failures with root-cause hypotheses and next steps.
- **Success measured by:** critical-process coverage %, pass rate, critical
  failures open, regression pack execution, readiness score trend to cutover.

## Run locally
```bash
npm install
npm run dev   # http://localhost:3000
npm test
npm run build
```
Optional Claude advice: set `ANTHROPIC_API_KEY` (server-side only) and
`ANTHROPIC_MODEL=claude-haiku-5-5`. Without a key, clearly labelled mock AI.

## Honest limits
- **No live SAP integration claimed.** Analyses exported test data only;
  no connection to an S/4HANA system, Solution Manager or Cloud ALM yet.
- Sample data is fictional. Root causes are hypotheses for a human QA lead.
- Pricing is a hypothesis (€490/readiness report, €149/month/programme),
  not charging; no paying users claimed.

## Stack
Next.js · React · deterministic analysis engine (`lib/analysis.js`) ·
SheetJS for Excel upload · optional Anthropic Claude Haiku tool-use.
