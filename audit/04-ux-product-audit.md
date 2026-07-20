# UX and Product Audit

**Method:** fresh local browser session at `http://localhost:4000`; no login, CV upload, subscription, Telegram deep link, write API, or production visit. No screenshots/traces were saved because no safe evidence folder existed before the audit.

## P1: original-vacancy CTA hydrates with a different URL

On a fresh Playwright desktop session (1440x900), React logged a hydration mismatch for each of 20 rendered vacancy cards: server HTML used `http://etl:3333/go/<id>`, while the hydrated browser used `http://localhost:3333/go/<id>`. React says it does not patch this mismatch. The server/browser split comes from `apps/web/lib/api/client.ts:16-26`; cards build the redirect with that base at `apps/web/entities/vacancy/VacancyCard.tsx:188-198`.

**Impact:** the core source-vacancy CTA is emitted with a Docker-only hostname before hydration and produces user-visible console errors. The observed hydrated local click target was correct; this does not prove every client click fails. Verify the Vercel SSR configuration before traffic.

## P1: no default keyword or skill search

The initial feed DOM exposed only the domain-catalog input (`search domain…`) and a hidden CV file input. It had no global role, skill, company, or vacancy-text search. `features/vacancy-filters/FilterRail.tsx:87-91` corroborates the domain-only searchable input. Tracks and numerous facets may serve exploration, but not the common intent “find React/DevOps/Company X job”.

**Impact:** the user must understand the product taxonomy and filter rail before testing core search value.

## P2: first viewport emphasizes mechanics rather than outcome

The fresh home H1 was “Ukrainian tech jobs — in one list”; supporting copy led with source aggregation and AI; visible action was “Upload your CV” (`app/(feed)/_components/market/FeedHero.tsx:28-31`, `app/(feed)/[[...slug]]/page.tsx:124`). “Get alerts on Telegram” appears deeper, after appropriate feed state (`WarmSubscribe.tsx:90`, `subscribe/SubscribeButton.tsx:53`).

**Impact:** a new job seeker is not immediately told the retention outcome, how fresh/relevant jobs are, or the lowest-risk first action. Treat this as a hypothesis to measure, not a reason for a visual redesign.

## Verified positives

- Clicking `senior`, then `remote`, persisted deterministic URL state: `/` → `/?seniorities=SENIOR` → `/?seniorities=SENIOR&workFormats=REMOTE`.
- At 1440px, `scrollWidth === clientWidth`; no desktop horizontal overflow was observed.

## Not verified

Mobile, demo matching, CV privacy wording, Telegram cancellation/handoff/failure states, accessibility keyboard paths, Core Web Vitals, SEO metadata, and production behavior remain unverified. These must be completed after P0 security fixes in a test environment.
