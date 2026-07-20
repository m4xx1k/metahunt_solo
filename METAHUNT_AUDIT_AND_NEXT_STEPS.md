# MetaHunt Audit and Next Steps

**Audit snapshot:** 2026-07-19 UTC. **Verdict for a small paid-ad test: No-Go.** This is evidence from the local checkout/runtime only; no production system was changed or queried.

## 1. Executive Summary

MetaHunt is a real full-stack Ukrainian IT vacancy product: RSS sources enter a Temporal/Postgres/MinIO pipeline; structured, deduplicated vacancies power a Next.js feed, CV-style ranking, source redirects and Telegram digests. The strongest demonstrated product asset is the combination of structured source aggregation, filters/ranking and a notification ledger, not an unproven “AI” claim. See [system map](audit/01-system-map.md).

Three immediate risks block acquisition:

1. **Public mutation/delivery APIs:** unauthenticated requests can start ingestion, backfills, cleanup or Telegram sends ([engineering audit](audit/02-engineering-audit.md)).
2. **CV privacy/access control:** raw CV text persists, public capability routes expose/edit candidate data, and account deletion only unlinks a CV rather than deleting it ([engineering audit](audit/02-engineering-audit.md)).
3. **Operational trust:** failed pipeline states can be misclassified, notification delivery is at-least-once, operator reads are public, and no complete funnel/alert evidence was available ([data audit](audit/07-data-matching-audit.md), [analytics audit](audit/08-analytics-and-funnel-audit.md)).

The next 7-14 days should be spent on authorization/privacy, safe staging, funnel instrumentation and the original-link/keyword-search usability issues. Do not change product behavior from this report without owner selection and review.

## 2. System and User Flows

- [Discovery and constraints](audit/00-discovery.md)
- [Architecture and lifecycle map](audit/01-system-map.md)
- [Subscription state machine](diagrams/subscription-state-machine.mmd)
- [Data and alert flow](diagrams/data-alert-flow.mmd)

## 3. Technical, Delivery and Operations State

The local stack started successfully and health checks passed; ETL unit/integration tests and web tests passed. Web lint had two warnings. The detailed runtime/test evidence is [here](audit/evidence/runtime-and-tests.md).

The current branch is `feat/application-tracker-api` with substantial pre-existing modified/untracked application-tracker files, including migration `0028`. It is not an immutable release candidate. CI covers ETL tests and web lint only; Railway automatically runs migrations pre-deploy. No production release state, backup, rollback, monitoring or alert evidence was inspected. See [engineering](audit/02-engineering-audit.md) and [operations](audit/03-operations-audit.md).

## 4. UX and Product Evidence

The fresh local desktop review found a server/browser original-vacancy URL hydration mismatch, no default keyword/skill search, and mechanics-first CV upload messaging. URL filter persistence and desktop overflow behavior were positive in the limited scenario. Mobile, matching and Telegram handoff remain unverified. See [UX audit](audit/04-ux-product-audit.md).

## 5. Telegram, Matching and Failure States

The desired subscription state machine exists in code, including schedules and a sent-notification ledger. It is not safely ready for real acquisition because manual delivery is public, delivery can repeat after send-before-ledger failure, and no isolated bot/staging test evidence exists. [Bot and notification audit](audit/06-bot-and-notifications-audit.md) and [data/matching audit](audit/07-data-matching-audit.md) contain the code evidence and safe test plan.

## 6. Analytics and Funnel

PostHog is conditionally wired, and source-click, subscription and digest events exist. The funnel required to decide whether paid traffic works is incomplete: early intent, activation/failure, first-alert, retention and campaign attribution events/dashboard were not proven. Raw Telegram IDs are sent as analytics person properties, which needs a privacy decision. See [analytics audit](audit/08-analytics-and-funnel-audit.md).

## 7. Priorities

| ID | Problem and evidence | Scope / priority | Acceptance criteria | Measurement / rollback |
|---|---|---|---|---|
| P0-1 | Public digest, RSS and loader mutation routes can make external calls or writes. | Guard all operator mutations and remove public execution paths. **P0 / S** | Unauthenticated calls return 401/403; authorized operator path tested; no public CORS route can cause send/ingest/backfill/cleanup. | Security route tests; revert the isolated route policy if needed. |
| P0-2 | Raw CV text is durable, public capability endpoints are mutable, deletion only unlinks. | Define privacy contract; enforce owner-bound access and actual deletion/retention. **P0 / M** | No unauthenticated raw-CV response/mutation; delete outcome matches policy; migration reviewed separately. | Auth/ownership/delete tests; feature flag or endpoint rollback. |
| P0-3 | No safe end-to-end alert sandbox. | Isolated staging DB, Temporal, storage, bot/chat, analytics. **P0 / M** | Fixture flow can test send/failure/duplicate/pause without external users. | Test run record; destroy only test resources through approved process. |
| P1-1 | Original CTA SSR/client base mismatch. | Make public redirect origin single-source and test SSR/browser. **P1 / S** | No hydration mismatch; original link works in deployed-like SSR and browser contexts. | `/go` success/CTR and browser-error check; config rollback. |
| P1-2 | Search-first intent has no keyword/skill entry. | Add only a validated, URL-persistent search primitive after product choice. **P1 / M** | role/skill/text search has loading/empty/reset states and tests. | `search_started → job_opened`; rollback behind route/flag. |
| P1-3 | Pipeline statuses mask extraction/loader/delivery loss. | Persist typed stage outcomes and dashboard. **P1 / M** | A run can distinguish remote/fallback fetch, extraction failure, load failure, delivery result. | stage success/error/lag metrics; additive schema only after approval. |
| P1-4 | Funnel cannot measure paid activation. | Event contract, privacy review, dashboard/query. **P1 / M** | Required events and dedupe properties documented and verified in staging. | completeness audit; analytics disable switch. |

### Quick wins (1-3 days)

P0-1 route protection design and tests, P0-2 privacy/retention decision, and P1-1 public-origin configuration test are the highest-confidence small tasks. They must be explicitly authorized before implementation.

### Not now

B2B recruiter positioning, broad redesign, new source expansion, bulk taxonomy automation, and paid campaigns. They increase scope without repairing the current trust and measurement gates.

## 8. Strategy Options

The four concrete options, ICPs, activation events, existing assets and minimal experiments are in [product strategy options](audit/10-product-strategy-options.md). The recommended order is: secure the current system, then decide between Job radar and Search-first; do not mix a B2B motion into the first consumer test.

## 9. Small Ad-Test Plan

The present verdict is **No-Go**. A Conditional Go requires every gate in [ad-test readiness](audit/09-ad-test-readiness.md): security/privacy repair, safe test path, verified responsive critical flow, instrumented funnel/dashboard, and operational ownership. When met, test one channel and one promise with an owner-defined cap; optimize for completed subscription with a delivered eligible first alert, guarded by original-job click and D7 active subscription.

## 10. Unknowns and Assumptions

- No production Railway/Vercel config, logs, schema parity, backup, alert, PostHog or Temporal history was inspected.
- No 10-30 detailed vacancy/duplicate quality sample was performed because the available local DB is described as a production restore; only bounded aggregates were read.
- No real Telegram or user actions were exercised. Production delivery, retention, relevance and source-rights are unknown.
- The audit did not evaluate the in-progress application-tracker feature beyond recording that it makes the worktree dirty.

## 11. Evidence Index

| Artifact | Scope |
|---|---|
| [00 Discovery](audit/00-discovery.md) | boundaries, environment and evidence sources |
| [01 System map](audit/01-system-map.md) | architecture and data/user flow |
| [02 Engineering audit](audit/02-engineering-audit.md) | security, reliability, delivery risks |
| [03 Operations audit](audit/03-operations-audit.md) | environment, Docker, CI/CD, runtime limits |
| [04 UX audit](audit/04-ux-product-audit.md) | fresh-session desktop findings |
| [05 Conversion hypotheses](audit/05-conversion-hypotheses.md) | measurable experiments |
| [06 Bot audit](audit/06-bot-and-notifications-audit.md) | subscriptions, alerts, safe testing |
| [07 Data audit](audit/07-data-matching-audit.md) | ingestion, matching, quality/observability |
| [08 Analytics audit](audit/08-analytics-and-funnel-audit.md) | event coverage and privacy |
| [09 Ad readiness](audit/09-ad-test-readiness.md) | go/no-go gates |
| [10 Strategy options](audit/10-product-strategy-options.md) | ICP and trade-offs |
| [Runtime/tests](audit/evidence/runtime-and-tests.md) | commands and bounded local evidence |

## Owner Decisions Needed Before Any Product Change

### Product and ICP

1. Which first 60-day ICP and one promise should lead: job radar, search-first, or another option? This determines the landing, activation event and smallest experiment.
2. What is the acceptable balance between missed jobs and irrelevant alerts? This sets matcher/digest quality thresholds.
3. Is MetaHunt a business, personal search tool, portfolio project, or a combination? This controls investment and support expectations.

### Users and acquisition

4. What real-user feedback and activation/retention data already exists? It will validate or overturn current hypotheses.
5. What ad channel, budget, time horizon and maximum loss are acceptable? This sets the stop rule.
6. Will the owner interview/support 10-20 early users during the test? This determines whether qualitative feedback is available.

### Privacy and operations

7. What CV/Telegram retention and deletion promise is acceptable and who approves its wording? This is required before CV traffic.
8. Which sources/terms are permitted, and who owns an incident or turns off alerts? This determines safe operations.
9. Is creating a separate staging stack and test bot authorized? This is required to validate notifications safely.

### Explicit authorization

Choose: (a) the strategy to test first; (b) which P0/P1 tasks may be implemented; (c) whether staging/test bot creation is authorized; (d) whether changes remain review-only or may deploy after review. Any production deployment, migration, secret change or advertisement launch still needs its own explicit approval.
