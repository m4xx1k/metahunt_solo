# Telegram, Subscriptions and Failure States

## Current state machine

The intended path is pending subscription → Telegram `/start` link → active subscription → hourly match → paginated Telegram digest → sent ledger → source redirect. Evidence and diagram: `subscriptions.service.ts:124-167`, `notify-scheduler.service.ts:62-81`, `digest.service.ts:45-71`, [`../diagrams/subscription-state-machine.mmd`](../diagrams/subscription-state-machine.mmd).

## Findings

| Priority | Finding | Evidence |
|---|---|---|
| P0 | Any unauthenticated caller can run every active digest or one digest, sending real messages. | `digest.controller.ts:27-41` |
| P1 | Send-before-ledger means delivery is at-least-once when process failure follows Telegram acceptance. | `digest.service.ts:59-63`, `sent-notifications.ts:6-20` |
| P1 | Two simultaneous `/start` updates can both observe a pending subscription and activate it; no conditional transition is visible. | `subscriptions.service.ts:124-167` |
| P1 | A 14-day matching floor permanently drops backlog after longer digest downtime. | `subscription-matcher.service.ts:22-24,124-129` |
| P2 | A digest event is emitted only after every page succeeds, so partial delivery and send-then-crash are undercounted. | `digest.service.ts:59-69` |

Telegram rate-limit handling/retry code exists (`apps/etl/src/04-notify/telegram/rate-limiter.ts`), but this audit did not safely exercise blocked bot, callback expiry, timeout, cancel or duplicate deep-link states.

## Required safe test path

Before activation testing, create a separate staging database, Temporal namespace/task queue, bot token/chat, object-store bucket and analytics project. Use fixture subscriptions only. Assert duplicate `/start`, simultaneous delivery, blocked-chat, timeout after send, pause/resume, unsubscribe, and alert backfill behavior without targeting real users.
