# MetaHunt Audit: Discovery

**Snapshot:** 2026-07-19 UTC. This is a read-only audit of the local checkout and local Docker runtime. It is not a production audit.

## Scope and safeguards

- No production dashboard, database, logs, deployment, migration, manual workflow, Telegram action, CV upload, subscription, or advertisement was triggered.
- Local runtime was started only after explicit owner approval. It uses a Docker volume documented as a production restore, so its data is treated as sensitive and only bounded aggregate `SELECT`s were used.
- Existing application-tracker changes were already present on `feat/application-tracker-api`; they were not edited or reset. The audit snapshot is therefore not an immutable release candidate.

## System map

| Component | Evidence | Responsibility |
|---|---|---|
| `apps/web` | `apps/web/package.json`, `apps/web/app/` | Next.js user-facing feed, CV and account UI; documented for Vercel. |
| `apps/etl` | `apps/etl/src/app.module.ts:31-67` | Nest HTTP API, Temporal worker, RSS pipeline, matching and Telegram delivery. |
| `libs/database` | `libs/database/src/schema/` | Drizzle/Postgres domain schema and migrations. |
| Docker infra | `compose.infra.yaml:13-94` | Postgres, MinIO, Temporal and Temporal UI. |
| Production targets | `railway.json:3-20`, `md/runbook/vercel-deploy.md:1-23` | Railway ETL and separately configured Vercel web. |

## Evidence gathered

- Runtime: web `200`, API `/healthz` reported Postgres, storage and Temporal healthy; worker logs showed RSS, dedup and digest schedules installed. See [`evidence/runtime-and-tests.md`](evidence/runtime-and-tests.md).
- Local data aggregates: 7,727 vacancies, 9,660 RSS records, 16 subscriptions, 989 notification-ledger rows; all 1,346 recorded ingests were `completed` at the query time. No row contents or personal data were read.
- Verification: ETL unit tests passed; ETL integration tests passed (7 suites / 23 tests); web tests passed (3 suites / 45 tests); web lint passed with two warnings. See evidence file.

## Git and release snapshot

- Branch: `feat/application-tracker-api`; `HEAD`: `5fdcb42` (`feat(cv): reject/manage CV skills — full v1.1/v1.2 increment (#77)`).
- Remote: `origin` points to the configured GitHub SSH remote. No Git tags were present in the local repository.
- Recent feature history includes Dockerized local development (#75), source redirect/click analytics (#69), Telegram JWT auth (#67), dedup (#66), extraction-provider (#65), and feed/reverse-ATS merge (#64).
- At discovery, the worktree had pre-existing tracked and untracked application-tracker changes, including migration `0028`; after writing audit artifacts there are 36 changed/untracked paths total. These are not treated as audit-created product changes or as a releasable snapshot.

## Known limits

Production configuration, actual Railway/Vercel release state, Temporal Cloud history, PostHog data, backups, SLOs, real delivery quality, legal notices, and user feedback were intentionally not accessed. Claims about them are marked unknown, not inferred.

## Audit plan completed

1. Repository, Git, config, Docker and delivery inspection.
2. Code-level lifecycle, security, reliability and observability tracing.
3. Fresh-session local web review on desktop/mobile without mutations.
4. Synthesis into go/no-go, priorities and product-strategy options.
