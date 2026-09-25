# metahunt lab

An isolated research app for exploring MetaHunt's vacancy corpus. Not part of the
product: nothing in `apps/web` or `apps/etl` imports it, and it has no runtime
database dependency.

## Running it

```bash
pnpm --filter @metahunt/lab lab          # dev server on :4200
pnpm --filter @metahunt/lab lab:build    # production bundle
pnpm --filter @metahunt/lab lab:check    # lint
```

The scripts are deliberately **not** named `dev` / `build` / `lint` / `test`, so
the repo-wide `pnpm dev`, `pnpm lint` and `pnpm build:all` skip this package
entirely. That is the whole isolation mechanism — no CI or turbo exclusions to
keep in sync.

## Where the data comes from

The app reads one committed artifact, `src/data/graph.json`. It is regenerated
only when a human asks:

```bash
pnpm --filter @metahunt/lab lab:data
```

That runs `pipeline/` against the **lab database** — a full local restore of a
prod dump, safe to mutate. Point it there with `LAB_DATABASE_URL`, in the
environment or in `apps/lab/.env` (gitignored — see `.env.example`):

```bash
LAB_DATABASE_URL=postgres://user:pass@localhost:5432/metahunt_lab
```

`pipeline/psql.sh` refuses any URL whose database is not `metahunt_lab`, so
production is unreachable from here even by mistake.

To produce the dump that restore comes from, take one by hand when you want a
fresh slice — there is no scheduled export, and the corpus moves slowly enough
that an on-demand dump is a fine point-in-time record:

```bash
pg_dump "$PROD_DATABASE_URL" -Fc --no-owner --no-acl -f metahunt-$(date +%F).dump
createdb metahunt_lab && pg_restore -d metahunt_lab --no-owner --no-acl metahunt-$(date +%F).dump
```

`pg_dump` must be at least the server's major version. Keep the dated dumps you
care about: `positions` is a live view, so a later taxonomy or canonical-posting
change rewrites what the past looked like, and only the dump preserves it.

The name is not `DATABASE_URL` on purpose. Every other command in this repo
resolves its database from whichever `.env` is in the working directory, so a
lab `.env` using that name silently retargets them all — which is exactly how a
taxonomy migration once ran against this restore while reporting success
(MET-133). The lab owns its own handle and touches nobody else's.

```
02-pairs.sql        anyOf cohort, position-grain skill and pair tables (both aggregation rules)
03-confounders.sql  role and source conditioning
04-export.sql       emits the artifact
01-audit.sql        corpus audit — run by hand, not part of the build
02b/03b             sensitivity and GRILL checks — run by hand
```

Committing the artifact rather than querying at runtime means the UI can only
ever show numbers that were reviewed, and the app runs with no infrastructure.

## The curated layer

`src/data/pair-relations.json` is the one file here that is **written by hand and
never regenerated**. It records what a strong edge actually means:

| relation | meaning |
|---|---|
| `SUBSTITUTE` | one is enough — the posting meant "or" |
| `COMPLEMENT` | both are genuinely needed |
| `IMPLIES` | `pair[0]` implies `pair[1]` — directional |
| `CONTESTED` | depends on the vacancy; no single answer is honest |

Co-occurrence alone cannot tell these apart, but extraction now can: a posting's
"A or B" is stored as one requirement whose skills share a `requirement_group`.
Every edge carries `substituteRate` — the share of its positions that offered the
pair as alternatives — and an `observed` verdict (`SUBSTITUTE` ≥ 0.5, `COMPLEMENT`
≤ 0.2, `MIXED` between). Those cutoffs were set against this file: on the anyOf
cohort no hand-labelled SUBSTITUTE lands at `COMPLEMENT` and no COMPLEMENT at
`SUBSTITUTE`. The hand labels stay for `IMPLIES`, which "or" groups cannot
express, and as the calibration set.

Only positions extracted under the anyOf contract enter the graph
(`metalab_cohort`). Older extractions flattened every "or" into "and", so mixing
them in would read alternatives as companions. The marker is the shape of the
stored answer, not a date.

Labels are keyed by **canonical skill name**, because node indices shift on every
rebuild. That makes them vulnerable to a taxonomy rename instead, so:

```bash
pnpm --filter @metahunt/lab lab:relations   # coverage + drift; exits 1 on drift
```

Run it after any taxonomy migration, and after `lab:data`: it also prints the hand
label × observed table, which is how a threshold change gets checked.

## What the numbers mean

Every figure is an **observed association** in this corpus — two job boards, only
positions extracted under the anyOf contract (about five weeks) — not the labour
market, not causation, and never a claim that a vacancy is currently open. The
methodology panel in the app states the contract, the denominators and the limits;
read it before quoting anything.

Two limits worth repeating here:

- the required / optional split and the "or" groups are LLM output with only a
  small golden set behind them, so every number inherits that error;
- a strong link is not advice, even once "or" and "and" are separated.

## Reading the metrics

| Metric | Question it answers |
|---|---|
| `support` / `pairs` | how often did we see this at all |
| `P(B\|A)` | of the positions asking for A, what share also ask for B |
| `lift` | how many times more often than chance would predict |
| `NPMI` | the same idea on a −1…+1 scale, for ranking |
| `substituteRate` | of the positions with both, what share offered them as "A or B" |
| `complementNpmi` | NPMI over the "A and B" positions only — what the map ranks by |
| `observed` | `SUBSTITUTE` / `MIXED` / `COMPLEMENT`, cut from `substituteRate` |

Rank by NPMI, explain with lift, and always check `pairs` before believing
either. Raw co-occurrence alone is never evidence of a relationship: SQL + Python
is the second-largest pair in the corpus at lift 1.28.
