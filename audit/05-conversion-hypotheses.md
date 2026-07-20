# Conversion Hypotheses

| Hypothesis | Evidence / change to test | Measure | Effort |
|---|---|---|---|
| Outcome-first entry improves activation | Lead with “new relevant Ukrainian IT jobs” and expose browse-first CTA; retain CV as optional accelerator. | `landing_view → search_started/results_viewed` | S |
| Keyword search removes a discovery dead-end | Add validated role/skill/text search compatible with current URL filters. | search success, zero-result rate, `job_opened` | M |
| Original-link reliability preserves the core value | Make server/client public redirect origin identical and assert it in SSR/browser tests. | `/go` CTR, hydration errors | S |
| Alert promise becomes credible | Show frequency, pause/unsubscribe and a non-mutating preview before Telegram handoff. | `telegram_connect_started → completed` | S |
| CV optionality raises trust | Offer sample/manual profile first; disclose retention/deletion truthfully before upload. | sample/profile start, CV completion, abandonment | M |
| Explain matching to reduce bad-fit clicks | Display matched/missing constraints and freshness/source on ranked cards. | match-to-original-click, negative feedback | M |
| Quality feedback informs ranking | Persist safe relevance feedback with a non-identifying event contract. | feedback rate and downvote reasons | M |
| UTM experiment attribution is usable | Implement the required funnel event taxonomy and dashboard/query set before ads. | campaign → activation funnel completeness | M |

None should be implemented until the P0 authorization/privacy issues are resolved and an owner selects a strategy. Current analytics lacks several required events; see [`08-analytics-and-funnel-audit.md`](08-analytics-and-funnel-audit.md).
