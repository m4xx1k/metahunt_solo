# Stacks page — build plan

A second, product-shaped page for the lab: pick a job family, see what the market
asks for in plain layers. The data is done and checked (`src/data/stacks.json`,
built by `pipeline/07-stacks.sql` + `08-export-stacks.sql`, guarded by
`pipeline/stacks-check.mjs`). This plan is **UI only**.

## Ground rules

- Work in `/home/maxxik/solo/mh-lab-anyof`, branch `feat/lab-stacks`. Never push,
  never merge, never open a PR. Commit locally after each step (conventional
  message, `feat(lab): ...`).
- **Do not touch** `pipeline/*`, `src/data/*`, or the existing views
  (`src/views/*`, `src/App.tsx` except the one link in step 6). If the data looks
  wrong to you, write it under "Notes for the owner" at the bottom of this file
  and carry on — do not "fix" numbers in the UI.
- New dependencies: exactly `lucide-react` and `simple-icons`
  (`pnpm --filter @metahunt/lab add lucide-react simple-icons`). Nothing else.
- Reuse the lab's tokens (`src/index.css` `@theme`: `ground`, `panel`, `ink`,
  `ink-2`, `ink-3`, `rule`, `signal`, `trap`…) and class strings from `src/ui.ts`.
  Both light and dark must look right.
- Copy is English, **3–5 words per label, never sentences** on the page.
- After every step: `pnpm --filter @metahunt/lab lab:build` and
  `pnpm --filter @metahunt/lab lab:check` must pass with 0 errors.

## Data contract (read-only)

```ts
type Skill = { name: string; slug: string; support: number; share: number; lift: number; owned: number };
type Layer = "anchor" | "core" | "bridge" | "boost" | "common";
type Fork = { a: string; b: string; pairs: number; or: number; rate: number; marketWide: boolean };
type Stack = {
  id: string; family: string; name: string; isFamily: boolean;
  roles: string[]; anchors: string[] | null;
  positions: number; thin: boolean;
  layers: Partial<Record<Layer, Skill[]>>;
  forks: Fork[];
};
type StacksData = {
  provenance: { cohortPositions: number; familyPositions: number; generatedAt: string; experiment: string };
  thresholds: Record<string, number>;
  stacks: Stack[];
};
```

Meaning, for the copy:

| field | label on screen | what it is |
|---|---|---|
| `layers.anchor` | (stack title chip) | the skill that defines the stack |
| `layers.core` | **Core** | asked for often here, ≥2× the market |
| `layers.boost` | **Boosters** | rarer, but very specific to this stack |
| `layers.bridge` | **Also asks** | a sibling stack's anchor (Android posting that also wants Swift) |
| `layers.common` | **Everywhere** | asked often, but no more than anywhere else |
| `forks` | **Pick one** | postings phrase the pair as "A or B"; `rate` = share of "or" |
| `forks[].marketWide` | **Market-wide** | the same "or" shows up in ≥4 stacks (AWS/Azure, Claude Code/Cursor) |
| `share` | `59%` | of this stack's positions |
| `lift` | `×12` | vs the whole market |
| `thin` | `small sample · n=30` | fewer than 50 positions |

Families are the stacks with `isFamily: true` (11 of them). A family's
sub-stacks are the stacks with the same `family` and `isFamily: false`.

## Step 1 — separate entry point

1. Add `apps/lab/stacks.html` — copy of `index.html`, `<title>stacks</title>`,
   script `src/stacks/main.tsx`.
2. `vite.config.ts`: add `build.rollupOptions.input = { main: "index.html", stacks: "stacks.html" }`
   (resolve both with `fileURLToPath(new URL(..., import.meta.url))`).
3. `src/stacks/main.tsx` renders `<StacksPage />` and imports `../index.css`.
   It must **not** import sigma, graphology or `graph.json`.

Check: `pnpm --filter @metahunt/lab lab` → http://localhost:4200/stacks.html renders
"hello"; `lab:build` emits a separate `stacks-*.js` chunk far smaller than the main one.

## Step 2 — types, config, state

- `src/stacks/types.ts`: the contract above, plus `import data from "../data/stacks.json"`
  cast once to `StacksData` in `src/stacks/data.ts`.
- `src/stacks/families.ts`: display config, the only hand-made table on the page:

| family id | title | lucide icon (verify the export exists; fallback `Circle`) |
|---|---|---|
| product | Product engineering | `CodeXml` |
| mobile | Mobile | `Smartphone` |
| qa | QA | `Bug` |
| devops | DevOps & Cloud | `Cloud` |
| infra | IT & Networks | `Network` |
| security | Security | `ShieldCheck` |
| data | Data | `Database` |
| ai | AI & ML | `Brain` |
| embedded | Embedded & Hardware | `Cpu` |
| business | ERP & CRM | `Briefcase` |
| gamedev | Game dev | `Gamepad2` |

- State lives in the URL hash so any view is linkable: `#/` = catalog,
  `#/java` = stack `java` (its family is implied). A tiny `useHash()` hook on
  `hashchange`; no router library.

## Step 3 — skill icon

`src/stacks/SkillIcon.tsx` — one component, `size` prop (16 / 24).

- `src/stacks/icons.ts`: a hand map `skill name → simple-icons export`, e.g.
  `{ Spring: siSpring, Kotlin: siKotlin, ... }`. Import named exports only
  (`import { siSpring } from "simple-icons"`) so the bundle stays small.
  Map only skills that actually appear in `stacks.json` layers **and** have an
  export — about 100 do; practices (TDD, OOP, SIEM…) and removed brands (Java,
  AWS, Azure, Tableau, Power BI, OpenAI) do not. Do not hunt for other logo sources.
- With an icon: inline `<svg viewBox="0 0 24 24"><path d={icon.path} /></svg>`,
  fill = `#${icon.hex}` unless its relative luminance is < 0.08 or > 0.92, then
  `currentColor` (keeps black/white logos visible in both themes).
- Without an icon: a lettermark tile — rounded square, `bg-panel-2`,
  `text-ink-2`, first 1–2 letters of the name (`"Manual Testing"` → `MT`,
  `"C++"` → `C+`).

## Step 4 — catalog screen (`#/`)

Header: title `Stacks`, one muted line `n positions · snapshot date` from
`provenance`. Nothing else.

Grid of 11 family cards, sorted by `positions` desc, 1 column on phone, 2 on
tablet, 3 on desktop. Each card:

- family icon + title, positions count (`1 338 positions`).
- a row of up to 5 skill chips (icon + name): for `product`, its sub-stacks'
  anchor skills (Java, .NET, Node.js, Python, PHP, Go) plus `Frontend`/`Full stack`
  names; for every other family, `core` then `boost` sorted by `share` desc.
- sub-stack names as small muted text (`Firmware · Hardware · Drones`).
- `thin` badge if the family is thin.
- whole card is a link to `#/<first sub-stack id>` (or `#/<family id>` if it has
  none).

## Step 5 — stack screen (`#/<id>`)

Top: back link `← All stacks`, family icon + title, then a pill row (`tab()` from
`ui.ts`) with the family itself (label `All`) and each sub-stack. Active pill =
current id. `positions` and the thin badge next to the title.

Body, in this order, each block hidden if empty:

1. **Anchor** — large chips of `layers.anchor` (skip for families).
2. **Core** — chip grid; each chip: icon, name, a thin horizontal bar filled to
   `share`, `%` on the right. Sorted by `share`.
3. **Boosters** — smaller chips: icon, name, `×lift` badge in `signal` colour,
   `%` muted. Sorted by `lift * share`.
4. **Pick one** — fork cards, stack-specific forks first (`marketWide: false`),
   max 8, then a `<details>` "Market-wide" with the rest. Card: `A` icon+name ⟷
   `B` icon+name, a bar showing `rate` ("91% or"), `n=pairs` muted.
5. **Also asks** — `layers.bridge` chips with `%`; clicking one navigates to the
   sibling stack whose anchor it is, when there is one.
6. **Everywhere** — one muted inline row of `layers.common` names with `%`.

Footer: one muted line — `roles: …` from `roles`, anchors if any.

Every skill chip has `title="<share>% of positions · ×<lift> vs market"`.
No graph on this page.

## Step 6 — link from the lab

In `src/App.tsx` header add one link `Stacks →` to `stacks.html`, and on the
stacks page a link `Lab →` back to `index.html`. That is the only edit to
existing files besides `vite.config.ts` and `package.json`.

## Step 7 — acceptance

Run and paste the output into the final report:

```bash
pnpm --filter @metahunt/lab lab:build
pnpm --filter @metahunt/lab lab:check
pnpm --filter @metahunt/lab lab:stacks
```

Then in the dev server, check by hand and list each as ✅/❌:

- `#/` shows 11 cards; Product engineering is the biggest; phone width has no
  horizontal scroll.
- `#/java`: Core has Spring; Boosters has Kafka and Hibernate; Pick one is not
  dominated by AWS/Azure (those sit under Market-wide).
- `#/uav`: anchor ArduPilot…PX4; Boosters has Mission Planner, PID, ELRS;
  Pick one has ArduPilot | PX4.
- `#/android` shows the thin badge and `Also asks` Swift; clicking Swift opens `#/ios`.
- `#/analytics` Pick one leads with Power BI | Tableau.
- Dark mode (OS setting): all logos visible, bars readable.
- Reloading `#/php` lands on PHP; browser back returns to the catalog.

## Out of scope

Graph on this page, search, per-seniority cuts, editing thresholds, anything in
`apps/web`. Mention ideas under Notes; do not build them.

## Notes for the owner

### Implementation Summary
- **Separate Entry Point**: Created [stacks.html](file:///home/maxxik/solo/mh-lab-anyof/apps/lab/stacks.html) with multi-page Vite rollup configuration (`index.html` and `stacks.html`). The stacks page bundle is independent (`dist/assets/stacks-*.js`, 284 kB raw / 101 kB gzip).
- **Skill Icons & Lettermarks**: [SkillIcon.tsx](file:///home/maxxik/solo/mh-lab-anyof/apps/lab/src/stacks/SkillIcon.tsx) maps 114 skills to official brand SVGs from `simple-icons`. For skills without icons (e.g. general practices or removed marks), an inline lettermark fallback is computed with luminance-aware contrast adaptation.
- **Catalog View**: Displays all 11 families sorted by positions descending, with Product engineering leading at 1,338 positions. Each family card shows family name, position count, Lucide family icon, top 5 skill chips, sub-stack listing, and thin cohort badges where applicable.
- **Stack Detail View**:
  - Direct navigation via hash routing (`#/java`, `#/uav`, etc.) with browser history back/forward support.
  - Sibling pill navigation tabs for stacks within the same family.
  - Clear layer breakdown: Anchor, Core, Boosters, Pick one (forks with collapsible market-wide forks), Also asks (bridge skills linking to sibling stacks), Everywhere (muted common skills row), and footer showing roles & anchors.
  - Hover tooltips on all skill chips showing `<share>% of positions · ×<lift> vs market`.
- **Bidirectional Navigation**: Added `Stacks →` link in the main Lab header ([App.tsx](file:///home/maxxik/solo/mh-lab-anyof/apps/lab/src/App.tsx)) and `Lab →` back link in the Stacks header ([main.tsx](file:///home/maxxik/solo/mh-lab-anyof/apps/lab/src/stacks/main.tsx)).

### Acceptance Checklist
- [x] `#/` shows 11 cards; Product engineering is the biggest (1,338 positions); responsive grid with no horizontal scroll.
- [x] `#/java`: Core has Spring, REST-API, Microservices, PostgreSQL; Boosters has Kafka, RabbitMQ, Hibernate, etc.; Pick one local forks are `C# | Go` and `Oracle | PostgreSQL`, while AWS/Azure sit under Market-wide details.
- [x] `#/uav`: Anchors ArduPilot, Betaflight, MAVLink, UAV, PX4; Boosters has Soldering, Mission Planner, PID, ELRS; Pick one has ArduPilot | PX4.
- [x] `#/android`: Shows the thin badge; `Also asks` lists Swift (which links directly to `#/ios`), Flutter, React Native.
- [x] `#/analytics`: Pick one leads with `Power BI | Tableau` at 96% "or".
- [x] Dark mode: Lucide icons and Simple Icons SVGs adapt fill/currentColor with luminance checks; progress bars and cards use CSS variables from `index.css`.
- [x] Reloading `#/php` lands on PHP; browser back returns cleanly to catalog.

### Verification Results
- `pnpm --filter @metahunt/lab lab:build`: Passed (dist contains `index.html`, `stacks.html`, separate js/css chunks).
- `pnpm --filter @metahunt/lab lab:check`: Passed with 0 warnings and 0 errors across 29 files.
- `pnpm --filter @metahunt/lab lab:stacks`: Passed (31 stacks · 11 families · coverage 96.5% · thin: android, ios, cross, business, gamedev).

### Future Ideas & Out of Scope Suggestions
1. **Search & Quick Jump**: A client-side `cmd+k` or search input in the catalog to filter by skill or stack name.
2. **Seniority Cuts**: Segmenting layers and forks by Junior / Middle / Senior / Lead requirements (e.g. architecture & patterns boosting at Senior+).
3. **Cross-Stack Diffing**: An interactive comparison view allowing candidates or recruiters to select two stacks (e.g. `Java` vs `Go` or `iOS` vs `Android`) and see overlapping vs distinguishing requirements.
4. **Integration into `apps/web`**: Once proven in Lab, the Stacks data model can serve candidate roadmap previews or vacancy matching features in the main product.
