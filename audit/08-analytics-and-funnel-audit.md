# Analytics and Funnel Audit

## Current instrumentation

Frontend emits `subscribe_clicked`, `lens_switch`, `cv_upload`, `logged_in`, `vacancy_feedback`, and `bait_click` through `use-analytics.ts:11-89`. Backend emits `subscription_created`, `telegram_linked`, `digest_sent`, `digest_link_clicked`, `apply_clicked`, and `unsubscribed` (`apps/etl/src/platform/analytics/events.ts:5-14`, `analytics.service.ts:48-118`). PostHog is dormant without its key and uses a same-origin `/ingest` proxy (`apps/web/lib/posthog.tsx:7-35`, `next.config.ts:13-26`).

## Gaps against the required acquisition funnel

Missing/unproven: `landing_view`, `value_prop_cta_clicked`, `search_started`, `filters_applied`, `results_viewed`, `job_opened`, `original_job_opened`, `profile_started/completed`, `cv_upload_started/failed`, `matches_viewed`, `telegram_connect_started/cancelled/failed`, `first_alert_eligible`, `first_alert_sent`, `alert_opened`, and `feedback_submitted`. The present events have no documented event versioning, required properties, dedupe policy, success/failure semantics or reproducible dashboard/query.

## Privacy risk

Server analytics identifies users as `tg:<chatId>` and writes the raw `chat_id` as a person property (`analytics.service.ts:56-70`). No consent, retention, classification or deletion policy was found. Do not send CV text, CV UUID capability, raw Telegram identifiers, job descriptions, tokens, or full filter payloads with sensitive text to analytics.

## Minimal event contract

Use stable event names, anonymous/session or opaque account IDs, server timestamps, `source`, `landing_variant`, `lens`, normalized role/seniority, and opaque `subscription_id` only when needed. Define an idempotency key for server delivery events. Store no raw CV, chat ID, email, token, free-text search, job description or redirect URL query.

## Decision-ready dashboard

Before ads, maintain an auditable daily funnel: landing → value CTA/search → results → job open → original click → profile/CV → Telegram start/link → subscription → first eligible/sent/clicked → D7 active subscription. Segment by UTM/campaign and landing variant; document date range and exclusion rules.
