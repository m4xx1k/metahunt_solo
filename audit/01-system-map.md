# System Map and Flows

## Architecture

```mermaid
flowchart LR
  S[Djinni / DOU RSS] --> F[Temporal RSS workflow]
  F --> O[MinIO / R2 raw XML]
  F --> B[(Postgres bronze: ingests, records)]
  B --> E[Extractor]
  E --> L[Loader]
  L --> V[(Postgres silver: vacancies, taxonomy)]
  V --> D[Dedup + embeddings]
  V --> W[Next.js feed / ranking API]
  W --> U[Browser]
  V --> M[Subscription matcher]
  M --> T[Telegram digest]
  T --> G[/go redirect and click analytics]
```

The module composition is explicit in `apps/etl/src/app.module.ts:31-67`; the local topology and ports are in `compose.yaml:10-75` and `compose.infra.yaml:13-94`.

## Vacancy lifecycle

1. `rss-ingest-hourly` runs 06:00-22:00 Kyiv and starts per-source Temporal work (`apps/etl/src/01-ingest/rss/rss-scheduler.service.ts:49-68`).
2. Fetch creates an ingest keyed by workflow run, stores XML, then parses title-gated records; bronze dedup is `(source_id, hash)` (`rss-fetch.activity.ts:54-95`, `rss-parse.activity.ts:42-97`, `libs/database/src/schema/rss-records.ts:27-31`).
3. Extraction writes structured data and starts detached loader children for fulfilled records (`rss-ingest.workflow.ts:34-84`).
4. Loader transactionally resolves taxonomy and upserts vacancies by `(source_id, external_id)` (`apps/etl/src/02-enrich/loader/services/vacancy-loader.service.ts:45-88`, `libs/database/src/schema/vacancies.ts:125-131`).
5. Five-minute dedup embeds and resolves candidates; public feed/ranking reads the silver layer (`dedup-scheduler.service.ts:50-59`, `dedup.service.ts:303-425`).

## User and notification lifecycle

1. A visitor browses feed filters, selects a sample or uploads a CV, and can create a pending subscription.
2. Telegram `/start <subscription UUID>` links a chat and activates the subscription (`apps/etl/src/04-notify/telegram/subscriptions.service.ts:124-167`).
3. The hourly daytime digest schedule queries new matches using a sent-notification anti-join and sends Telegram pages (`subscription-matcher.service.ts:53-129`, `digest.service.ts:45-71`).
4. `/go/:id` redirects to the source and emits click analytics (`apps/etl/src/03-discovery/feed/redirect.controller.ts:21-35`).

See [`../diagrams/subscription-state-machine.mmd`](../diagrams/subscription-state-machine.mmd) and [`../diagrams/data-alert-flow.mmd`](../diagrams/data-alert-flow.mmd).
