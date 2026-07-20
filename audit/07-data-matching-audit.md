# Data, Matching and Pipeline Audit

## What is implemented

The pipeline has raw RSS storage, schema extraction, transactional vacancy load, taxonomy resolution, embedding dedup, feed filters, CV ranking and notification matching. Its processing stages are mapped in [`01-system-map.md`](01-system-map.md).

## Reliability and quality risks

1. **Failed extraction state is ambiguous.** The activity writes an `_error` payload and `extracted_at`, but recovery only finds null `extracted_at`; loader backfill considers that row ready. This can load incomplete data or leave it unrecoverable (`rss-extract.activity.ts:42-54`, `rss-backfill.service.ts:29-35`, `loader-backfill.service.ts:151-165`).
2. **Ingest completion is not end-to-end completion.** Detached `ABANDON` loader children can fail after the parent marks the ingest complete (`rss-ingest.workflow.ts:52-84`).
3. **Fetch failures can leave running ingests.** `fetchAndStore` precedes the error-finalization block (`rss-ingest.workflow.ts:34-36,85-87`).
4. **Dedup concurrency has no demonstrated transactional membership claim.** Schedule overlap protection does not cover CLI/manual/concurrent workers (`dedup.service.ts:262-267,475-532`).
5. **Fallback-source provenance is not exposed.** Fetch may fall back to bundled RSS after remote failure with no persisted distinction (`rss-fetch.activity.ts:75-85`).

## Local aggregate and sampling evidence

The local snapshot had 7,727 vacancies vs 7,457 unique vacancies, with 4,676 Djinni and 3,051 DOU vacancies. A reproducible 20-vacancy metadata-only sample found complete title, role, external-ID, publication-timestamp, description and dedup-assignment fields; 5/20 had no company, 3/20 no domain, 19/20 no salary and 16/20 no location. A deterministic 20 duplicate-group sample had one cross-source group with two members. Across all resolved groups, 252 had multiple members, 237 crossed sources and the largest group had six members.

Method and limits are in [`evidence/runtime-and-tests.md`](evidence/runtime-and-tests.md). The sample never read vacancy text, URLs or personal data; it measures completeness/group shape, not semantic extraction or dedup precision/recall.

## Measurements to add

Persist typed per-stage counts and errors: fetched remote vs fallback, parsed, deduped, extracted success/failure, loaded success/failure, dedup decision, eligible/delivered/failed/blocked alert. Add delivery lag, freshness and duplicate rate dashboards. Do not infer quality from `rss_ingests.status=completed`.
