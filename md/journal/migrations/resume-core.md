# resume-core — resume workspace: import, edit, render, AI review, tailor, cover letter

**Branch:** `feat/resume-core`
**Status:** in-progress
**Started:** 2026-09-26 · **Closed:** —

## Outcome

*(fill in when closing)*

## Scope

In: a structured master resume per user (imported from an uploaded CV), an editor with
revision history, typst PDF rendering, AI review (`AUDIT`, `TAILOR`, `CONDENSE`) that yields
reviewable suggestions, a tailored resume per vacancy, cover letters.

Out (separate initiatives): billing and entitlements, a template gallery, live in-browser
preview, general variants (`VARIANT` kind), re-import as reviewable changes, syncing master
skills into matching (`profile_skills`), DOCX/OCR input.

Design decision: [ADR-0017](../decisions/0017-resume-workspace.md). Full contract (glossary,
schema, changes, flows, API, LLM, edge cases, tests): [resume-core-spec](resume-core-spec.md). Rule research (private):
`.private/research/2026-09-26-resume-review-rules/REPORT.md`.

## Product rules (from the owner)

- The AI helps, the user decides. It may suggest a skill the resume does not list or a
  metric the user has to fill in; nothing lands without an explicit accept.
- Every suggestion carries a confidence (0..1). The user accepts all, only the confident
  ones, or picks one by one — and can edit a suggestion before accepting it.
- Resumes are written in English. A cover letter is written in the language of the
  vacancy's body text.
- One tailored resume per vacancy; opening "tailor" again reopens it.
- The original file and its text are stored, so a better parser can re-import it later.
- The strong model is OpenAI, configured as `RESUME_MODEL`.

---

## 11. Phase L — local MVP in the worktree

Goal: the full loop on real CVs on this machine, as fast as possible, to judge AI quality
before anything ships. Worktree: `../mh-resume-core`, branch `feat/resume-core`.

### Setup (once)

```bash
cd ../mh-resume-core && pnpm install
pnpm docker:infra                                    # shared Postgres / Temporal / MinIO
docker stop metahunt-etl-dev metahunt-web-dev 2>/dev/null  # main checkout's apps: one etl per Temporal queue + dev bot
docker exec metahunt-db createdb -U metahunt -T metahunt_railway metahunt_resume
cp ../metahunt_solo/.env .env                        # then edit, below
```

`.env` edits in the worktree — print the target before any migration:

```
DATABASE_URL=<main .env value with the database name changed to metahunt_resume>
PORT=3100
WEB_BASE_URL=http://localhost:4100
NEXT_PUBLIC_API_URL=http://localhost:3100
POSTHOG_API_KEY=
NEXT_PUBLIC_POSTHOG_KEY=
RESUME_ENABLED=true
RESUME_MODEL=<the OpenAI model to evaluate>
RESUME_FIXTURES_DIR=<absolute path to a folder of sample CVs, outside the repo>
```

Run apps natively against the shared infra: `pnpm db:migrate`, then `pnpm dev:etl` with
`PORT=3100`, and web with `pnpm --filter @metahunt/web exec next dev --port=4100` (its `dev` script pins 4000). Log in by minting a
token (`pnpm dev:jwt`) and putting it into the browser's `localStorage["metahunt.token"]`.

Fixture CVs are real people's documents: they are read from `RESUME_FIXTURES_DIR` and every
output goes to `.private/resume-evals/` — never into the repo.

### Shortcuts allowed only in Phase L

- Jobs (import, review, letter) run in-process after the insert (`void job.run(id)`), with
  the boot sweep for stuck `RUNNING` rows. Same status machine as prod, so the swap to
  Temporal touches only the job launcher.
- One template (`classic`, ported from `cv/l3/styles/onepage.typ` to `json()` + sections).
- Plain web UI: forms, no drag-and-drop, PDF preview in an iframe refreshed after save.
- No throttles, no `llm_spend` view, no privacy copy changes (nothing is public).

### Stage A — quality spike first (decided 2026-09-26)

Answer "does tailoring produce a CV the owner would send?" before building storage, API or
UI. No migration, no web; the local DB copy is read-only (vacancies + taxonomy).

- [x] A0 — `pnpm install`, `.env` (`RESUME_MODEL=gpt-5.6-sol`), `metahunt_resume` DB copy (`pg_dump | pg_restore` — `createdb -T` fails while the main etl holds a connection)
- [x] A1 — `@metahunt/resume`: content zod, ids, `applyChanges`/`applySuggestion` + `OUTDATED` tests (`diff` waits for Stage B)
- [x] A2 — BAML `ResumeClient`, `ParseResume`, `ReviewResume` (`TAILOR` + `AUDIT`), deterministic `ReviewContext` (skill coverage via taxonomy)
- [x] A3 — typst `classic` template from `onepage.typ`, data via `json(sys.inputs.data)`
- [x] A4 — `pnpm resume:try tailor <cv.pdf> <vacancyId|jd.txt|url>` → `.private/resume-evals/<run>/`: `master.json`, `master.pdf`, `suggestions.md` (confidence, evidence, before/after), `tailored.pdf` (all ≥ 0.7 applied), `usage.json`
- [ ] A5 — owner's CV × 3–5 vacancies + fixtures from `~/solo/cv/cv-n-skills/` → go / no-go

Go → Stage B = L3–L9 below; A1–A3 code is reused as is. No-go → iterate prompts, not infrastructure.

### Steps (≈ two focused days)

- [ ] L0 — setup above — *done when:* worktree etl answers on `:3100/healthz` against `metahunt_resume`
- [ ] L1 — `@metahunt/resume`: content, ids, changes, diff, placeholders, canonical hash — *done when:* property test `apply(a, diff(a,b)) = b` and all [spec §3](resume-core-spec.md#3-changes) `OUTDATED` branches pass
- [ ] L2 — `ResumeClient` + `ParseResume` + `pnpm resume:try parse <pdf|dir>` → markdown per CV in `.private/resume-evals/` — *done when:* owner's CV + 10 fixtures across 4 roles lose no job, no bullet, no date
- [ ] L3 — migration (all [spec §4](resume-core-spec.md#4-database) tables and enums) + uploads + import job + storage key — *done when:* upload via curl creates master revision 1; re-upload of the same file is a no-op
- [ ] L4 — `PUT content` with conflict/squash/no-op, revisions list, diff, restore — *done when:* etl unit tests for [spec §5 Save](resume-core-spec.md#save-editor) pass
- [ ] L5 — typst `classic` template + render endpoint — *done when:* owner's master renders to one page matching `l3` onepage visually; Cyrillic renders
- [ ] L6 — `ReviewResume` `AUDIT` + context builder + apply + `pnpm resume:try audit` — *done when:* on 5 CVs the owner would accept ≥ 60% of suggestions and no applied suggestion breaks the document
- [ ] L7 — `TAILOR`: fork from a vacancy id + review with skill coverage — *done when:* the vacancy's missing skills show up as `SKILLS`/`KEYWORDS` suggestions with evidence
- [ ] L8 — web: `/resume` (upload, editor, design panel, PDF), review panel (all / confident / pick, edit, inputs for placeholders), "Tailor" button on the vacancy page, `/resume/[id]` — *done when:* the golden path below works in the browser
- [ ] L9 — `WriteCoverLetter` + letter panel — *done when:* a Ukrainian vacancy gets a Ukrainian letter, an English one gets English

Golden path: upload owner's CV → fix one thing by hand → `AUDIT` → accept confident →
fill one placeholder → PDF → open a vacancy → Tailor → accept selectively → PDF → cover
letter → history shows every step and restore works.

If time runs out, cut from the bottom: L9, then L8 polish (curl + PDFs are enough to judge
quality). L1–L6 are the point.

---

## 12. Phase P — from local MVP to production (dark launch)

- [ ] P1 — Temporal: `importResumeWorkflow`, `reviewResumeWorkflow`, `writeCoverLetterWorkflow` (one activity each, retry policy); drop the boot sweep — *done when:* killing etl mid-review still ends `READY`
- [ ] P2 — typst binary (pinned 0.15.0) and fonts in the etl `Dockerfile` — *done when:* render works in the built image
- [ ] P3 — `StorageService.delete` + account deletion removes uploads — *done when:* int test covers it
- [ ] P4 — throttles, `llm_spend` view, cost logged on every call — *done when:* one query shows cost per feature per day
- [ ] P5 — privacy: `/privacy` + UI copy ("we store your CV, delete any time") in the same PR that enables storage in prod
- [ ] P6 — access gated to `users.roles` containing `resume-beta`; web hides entry points otherwise — *done when:* a normal user sees nothing
- [ ] P7 — int tests for [spec §10](resume-core-spec.md#10-testing), docs: `md/architecture/overview.md` module entry, `md/runbook/api-contract.md` routes, env vars in the runbook
- [ ] P8 — bridge: a `/match` CV upload (`POST /cv`) also stores the file as a `resume_uploads` row and runs the import, creating or refreshing the master — *done when:* one upload feeds both the matched feed and the editor
- [ ] P9 — public entry points (home-page onboarding, vacancy page button, `/resume`) — separate design

Later initiatives, not this tracker: billing; matching sync (master skills → `profile_skills`,
retire `user_cvs`); re-import as reviewable changes; more templates and live preview;
`VARIANT` resumes.

## Decisions

- 2026-09-26 — Phase L reordered: Stage A (CLI quality spike, no DB/UI) before L3–L9; vacancy input = DB id or pasted text/URL; output judged from files.

- 2026-09-26 — no `VARIANT` in v1; one live tailored resume per vacancy; OpenAI through
  `RESUME_MODEL`; master stored in English; payment is a separate initiative.
- 2026-09-26 — a `/match` CV upload also creates/refreshes the master resume (`/match` is barely used; onboarding moves to the home page later).
- 2026-09-26 — `CONDENSE` target by seniority: one page up to MIDDLE, two from SENIOR (research).
- 2026-09-26 — LLM usage stays on the owning row (`resume_uploads`, `resume_reviews`,
  `cover_letters`) instead of a generic run table.

## Open questions

- Onboarding from the home page (upload → master → first review) replaces `/match` as the
  entry point — needs its own design before P9.

## Links

- ADR: [0017-resume-workspace](../decisions/0017-resume-workspace.md)
- Supersedes stage 3 of: [profile-data-model](profile-data-model.md)
- Frozen prototype: branch `archive/cv-tailor-frozen-2026-07-17` (reference only)
- Typst renderer source: `~/solo/cv/l3/styles/onepage.typ` (outside the repo)
