# Small Ad-Test Readiness

## Verdict: No-Go

Do not send paid traffic yet. This is based on code and local runtime evidence, not a claim about production incidents.

- [ ] **No P0 security/privacy issue:** failed. Public routes can send real Telegram messages and mutate pipeline data; raw CV retention/resource authorization is unresolved.
- [ ] **Landing/search/matching/Telegram handoff free of obvious P0:** failed/unproven. Original-job SSR hydration mismatch is P1; mobile, matching and handoff were not safely tested.
- [ ] **Try value without mandatory CV:** partially true via cold feed, but default messaging pushes CV upload and no keyword search was found.
- [ ] **CV privacy/deletion technically truthful:** failed. Delete unlinks rather than deleting raw candidate data.
- [ ] **Transparent Telegram frequency/unsubscribe/errors/test path:** schedule exists, but no safe test bot/staging proof and manual delivery endpoint is public.
- [ ] **Full funnel measured:** failed; key activation/retention events and dashboard evidence are missing.
- [ ] **Daily operational support plan:** failed/unproven; no alert/SLO/owner evidence.

## Conditional-Go gate

Only reconsider after: (1) guard/restrict all mutation and raw-operator routes; (2) define CV ownership, retention and deletion and enforce it; (3) establish isolated staging bot/data/workflow test; (4) fix SSR/public URL behavior and validate desktop/mobile critical path; (5) implement funnel contract and daily dashboard; (6) document incident ownership, alert pause and support response.

## Test plan after the gate

Run one channel, one landing promise, one ICP and a capped budget chosen by the owner. Use a single activation metric: completed Telegram subscription that receives an eligible first alert, with original-job click and D7 active subscription as quality guardrails. Stop if P0/P1 incident, unacceptable irrelevant-alert feedback, or an activation cost above the owner-set ceiling.
