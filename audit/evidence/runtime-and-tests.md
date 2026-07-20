# Evidence: Runtime and Verification

## Local runtime, 2026-07-19 UTC

- `docker compose -f compose.infra.yaml up -d && docker compose up -d --build` completed.
- Running services: Postgres (healthy), MinIO, Temporal, Temporal UI, ETL and web.
- `GET http://localhost:3333/healthz` returned `status: ok`; Postgres 30 ms, storage 24 ms, Temporal 1 ms in the observed call.
- `GET http://localhost:4000` returned `200`; Temporal UI returned `200`.
- ETL startup logged the Temporal worker `RUNNING`, Telegram polling, and update of `dedup-sweep`, `rss-ingest-hourly`, and `tg-digest-daytime` schedules.

## Bounded local read-only aggregates

`psql -X -v ON_ERROR_STOP=1` against the local restored database returned: 2 sources, 1,346 ingests, 9,660 RSS records, 7,727 vacancies, 7,457 unique vacancies, 24 candidates, 2 user-CV links, 16 subscriptions, 989 sent-notification rows; all recorded ingests were `completed` at query time. The database was 283 MB. No CV, user, Telegram, vacancy description, token or other row content was selected.

## Deterministic data-quality metadata sample

A read-only 20-vacancy sample used `ORDER BY md5(id::text || 'metahunt-audit-20260719') LIMIT 20`. It selected only completeness predicates, not row values. Results: no missing title, role, external ID, publication timestamp, description, or dedup assignment; 5/20 had no company relation, 3/20 no domain, 19/20 no salary, and 16/20 no location.

A separate deterministic 20-group sample used the same fixed seed over `unique_vacancy_id`: 1/20 had multiple members and was cross-source; group size was 1-2. Across all 7,457 resolved groups, 252 had multiple members, 237 crossed sources, and the largest group had six members. This confirms only metadata completeness/group shape in the local snapshot; it does not measure semantic extraction or dedup precision/recall.

## Tests

| Command | Result |
|---|---|
| `pnpm test:etl` | Passed (unit suites). |
| `pnpm test:etl:int` | Passed: 7 suites, 23 tests. Jest force-exited due to open handles. |
| `pnpm test:web` | Passed: 3 suites, 45 tests. |
| `pnpm lint:web` | Exit success; two unused-import warnings in `InvestigationHeader.tsx` and uncommitted `ApplicationDetailView.tsx`. |

Tests establish the covered local behavior only. They do not prove production configuration, end-to-end Telegram delivery, alert quality, privacy, monitoring or deployment health.
