# Engineering Audit

## P0: public mutation and delivery routes

- `POST /digest/run` and `POST /digest/run/:subscriptionId` have no authorization guard and invoke `DigestService`, which sends to Telegram (`apps/etl/src/04-notify/telegram/digest.controller.ts:27-41`, `digest.service.ts:59-63`).
- `POST /rss` starts all source workflows without a guard; loader endpoints expose bounded/unbounded backfills and a destructive external-id cleanup without a guard (`rss.controller.ts:33-43`, `loader.controller.ts:45-99`).
- Global CORS permits every origin (`apps/etl/src/main.ts:31-40`). Rate limiting is not authorization (`app.module.ts:38-42`).

**Impact:** an unauthenticated remote caller can cause third-party calls/costs, mutate data, or send real notifications. This is a no-go before acquisition.

## P0: CV privacy and resource authorization

`candidates` permanently stores raw `source_text` and extracted JSON (`libs/database/src/schema/candidates.ts:23-44`). Public `/cv/:id` returns extracted data; public candidate-skill mutations only reject samples and do not establish ownership (`apps/etl/src/03-discovery/cv/cv.controller.ts:101-194`, `candidate-loader.service.ts:186-250`). Account deletion removes a linking row, not the candidate data (`apps/etl/src/account/me.service.ts:69`). UUID opacity is not a durable access-control or deletion policy.

**Impact:** raw CV PII has no demonstrated retention/deletion promise and is reachable/editable by anyone with a leaked capability UUID. This is a no-go before CV-led traffic.

## P1: exposed operator data

`/monitoring/*` is unguarded and returns raw vacancy descriptions/extraction payloads; it also exposes workflow IDs, storage keys and errors (`apps/etl/src/admin/monitoring/monitoring.controller.ts:20-99`, `monitoring.service.ts:122-190,303`). The architecture snapshot acknowledges that operator reads remain ungated (`md/architecture/overview.md:148-154`).

## P1: reliability defects in the promised pipeline

- Fetch is outside the workflow `try`, so a fetch failure cannot finalize its created ingest as failed (`rss-ingest.workflow.ts:34-36,85-87`), contrary to `md/runbook/failure-recovery.md:5-7`.
- Failed extraction writes `_error` **and** `extracted_at`; extractor recovery only selects null `extracted_at`, while loader recovery accepts every non-null row (`rss-extract.activity.ts:42-54`, `rss-backfill.service.ts:29-35`, `loader-backfill.service.ts:151-165`).
- Telegram is sent before its ledger record. A crash/timeout after acceptance can resend; the primary key only deduplicates the subsequent database write (`digest.service.ts:59-63`, `sent-notifications.ts:6-20`).
- Ingest completion does not prove child loader completion because children are `ABANDON` (`rss-ingest.workflow.ts:52-84`).

## P2: delivery and code-health gaps

CI runs ETL unit/integration tests and web lint, but not app builds, web tests/build, ETL lint, image/migration smoke or dependency scanning (`.github/workflows/ci.yml:13-73`). Railway executes a migration automatically before deploy (`railway.json:14-19`), without repo evidence of a backup/rollback gate. No Sentry, request correlation, structured redaction or SLO configuration was found; logs include identifiers in the login path (`apps/etl/src/platform/auth/auth.service.ts:73`).

## Positive controls

Account/application routes use JWT-scoped user IDs (`apps/etl/src/applications/applications.controller.ts:85-280`), expensive CV upload is throttled and capped (`cv.controller.ts:57-91`), and the notification ledger has a composite idempotency key (`sent-notifications.ts:6-20`).
