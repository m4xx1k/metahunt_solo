# ADR-0017 — Resume workspace: one document schema, revisions, id-addressed changes

**Status:** proposed
**Date:** 2026-09-26
**Context (in time):** candidate-side authoring (resume editor, AI review, tailoring, cover letter)

## Context

A user needs to keep a complete resume on the platform, edit it, render it to PDF through
typst templates, and get AI help — a general quality/ATS review, tailoring for one vacancy,
a cover letter. The frozen `archive/cv-tailor-frozen-2026-07-17` prototype produced poor
output: it tried to tailor automatically and enforced a strict "the AI may not add anything"
guard. The new product rule is the opposite: **the AI suggests, the user decides** — the AI
may propose skills or metric placeholders, and every change is reviewed before it lands.

Today the only candidate data is `candidates.extracted` (role, seniority, English, years,
skills), keyed by content hash, and `candidates.source_text` is written empty.
[`profile-data-model`](../migrations/profile-data-model.md) already planned a person
profile and listed "full extraction → cv-builder" as its stage 3.

## Options

### Option A — a normalized relational resume (tables per section)
- ✅ every field is queryable
- ❌ ~15 tables, a migration for every new field, and nothing ever joins on a bullet

### Option B — one jsonb document per resume, mutated in place
- ✅ simplest write path
- ❌ no history, no diff, no way to tell whether an AI suggestion is still valid

### Option C — one jsonb document schema, immutable revisions, id-addressed changes
- ✅ one schema serves the profile, the tailored copy, the editor and every template
- ✅ history, diff, restore and AI suggestions share one change format
- ✅ a suggestion made against an older revision is re-checked, not blindly applied
- ❌ needs a small pure library (`applyChanges`, `diff`) with thorough tests

## Decision

**Option C.**

- A **Resume** is a user-owned document with `kind` `MASTER` (exactly one per user — the
  complete record of the person, i.e. the profile) or `TAILORED` (a fork of the master for
  one vacancy, at most one live per vacancy).
- Its state is a chain of immutable **Revisions**, each holding `content` (the
  `ResumeContent` document) and `design` (template + visual tokens). The resume points at a
  **head** revision. Editor autosaves squash into the head while nothing references it.
- Every node in `content` carries a server-minted `id`. A **Change** (`SET`, `INSERT`,
  `REMOVE`, `HIDE`, `SHOW`, `MOVE`) addresses nodes by id; `SET` carries the value it
  expects to replace (`from`), so a stale change is reported `OUTDATED` instead of
  overwriting a later edit.
- AI work is a **Review** of one revision (`AUDIT`, `TAILOR`, `CONDENSE`) that yields
  **Suggestions** — category, severity, confidence, rationale, and the changes applied
  atomically on acceptance. Accepting creates one new revision against the current head.
- LLM usage (model, prompt version, tokens, cost) is stored on the object that caused it —
  upload, review, cover letter — and unioned by a `llm_spend` view. No generic "AI run" table.
- The shared schema and change logic live in a new pure package, `@metahunt/resume`, used by
  both `apps/etl` and `apps/web`.
- Reviews and imports run as Temporal workflows, because a merge to `main` redeploys etl and
  would otherwise kill a generation mid-flight.
- Rendering passes the content to typst as data (`--input` + `json()`), never as
  concatenated markup.

Relation to `profile-data-model`: its stage 3 ("full extraction → cv-builder") is
**superseded** by this ADR — the master resume *is* the full profile record. Its stages 1–2
(decoupling subscriptions from documents, `profile_skills` as the matching truth) stay
valid; the master resume's skills later feed `profile_skills` with `origin = 'cv'`. Its
`cv_documents` table becomes `resume_uploads` here.

## Consequences

- Enables: one editor for everything, full history with diff/restore, AI suggestions the
  user can accept in bulk, by confidence, or one by one, and templates that are pure
  functions of `ResumeContent`.
- Price: CV text and the original file are now stored (object storage). The "we do not
  store the CV" copy and `/privacy` change in the same PR that starts storing them. Account
  deletion must also delete stored objects.
- Price: `@metahunt/resume` becomes load-bearing — the change/diff semantics need property
  and edge-case tests before any UI depends on them.
- Sets up: syncing master skills into matching, re-importing a new CV as reviewable
  changes, more templates, billing (a separate initiative).
- Blocks nothing already shipped: `candidates`, `user_cvs` and `/cv` keep working until the
  matching sync stage retires them.
