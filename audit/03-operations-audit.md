# Operations, Environments and Delivery

## Environment inventory (redacted)

| Variables | Purpose | Validation / boundary |
|---|---|---|
| `DATABASE_URL`, `POSTGRES_PASSWORD` | Postgres | Docker compose derives local container connection. |
| `TEMPORAL_ADDRESS`, `TEMPORAL_NAMESPACE`, `TEMPORAL_TASK_QUEUE`, `TEMPORAL_API_KEY` | workflow service | Empty key selects local plaintext; a key enables TLS. |
| `STORAGE_*` | S3/MinIO | Storage ping is part of `/healthz`. |
| `TELEGRAM_BOT_TOKEN`, `PUBLIC_BASE_URL`, `WEB_BASE_URL` | bot and deep links | Empty token disables polling. |
| `OPENAI_API_KEY`, `OPENAI_MODEL`, `EXTRACTOR_PROVIDER` | extraction | BAML requires key. |
| `POSTHOG_API_KEY`, `POSTHOG_HOST` | product analytics | Empty key is a no-op. |
| `JWT_SECRET`, `ADMIN_TELEGRAM_IDS` | auth/admin role | JWT secret required only in production. |

Source: `.env.example` (names only) and `apps/etl/src/platform/config/env.validation.ts:110-178`. Values were never read or recorded.

## Runtime evidence

The detached local Docker stack is healthy at this snapshot: database, object store and Temporal passed `/healthz`; web returned `200`; ETL logs showed a running Temporal worker and RSS/dedup/digest schedules. `compose.yaml` lacks app health checks, so container-up is not a full availability guarantee. Details: [`evidence/runtime-and-tests.md`](evidence/runtime-and-tests.md).

## Local data boundary

The runbook says the external database volume is a production restore (`md/runbook/docker-dev.md:69-93`). Compose publishes DB, object storage, Temporal, API and web ports to all host interfaces, and MinIO has hard-coded local root credentials (`compose.infra.yaml:26-55`, `compose.yaml:37-73`). Do not treat this stack as disposable or safe for uncontrolled network exposure.

## Delivery chain

GitHub Actions validates on `main`; Railway builds a Dockerfile, runs the migration pre-deploy, starts the ETL, and checks `/healthz` (`.github/workflows/ci.yml:1-73`, `railway.json:3-20`). Vercel is separately configured from `apps/web` (`md/runbook/vercel-deploy.md:7-23`). There are no release tags; the current checkout is a dirty feature branch, so no immutable deployment candidate was established.

## Operations gaps

No production log/metric sample, error tracker, backup verification, alert/SLO definition, deployment rollback evidence, or deployed-schema comparison was available. The failure-recovery document is stale: it advises `GET /rss`, while the controller implements `POST /rss` (`md/runbook/failure-recovery.md:45-53`, `rss.controller.ts:33-43`).

`gitleaks` was unavailable. A limited filename-only scan of tracked `HEAD` for PEM private-key headers, AWS-style access keys, OpenAI-style keys and GitHub-token prefixes found no matches. This is not equivalent to a full history/entropy secret scan; secrets and values were not printed.
