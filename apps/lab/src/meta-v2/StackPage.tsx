import { useState, type ReactNode } from "react";
import type { Skill, Stack } from "../stacks/types";
import { accentOf, familyOf, fmt, hasIcon, localForks, pct, signature, subStacks, times } from "../stacks-v2/model";
import { domainIcon, tracksOf, trackStack } from "../meta/domains";
import { Bar, Chip, Eyebrow, Panel, SkillMark, Tag } from "./ui";
import { cohort, domainLabel, edgeOf, familyTitle, famStyle, isAnchor, lower, mustOf, ownedSkill, titleOf, topFork, topSkills } from "./view";

const MUST_ROWS = 8;
const EDGE_ROWS = 6;
const TRACK_ROWS = 4;

export function StackPage({ stack }: { stack: Stack }) {
  const family = familyOf(stack);
  const subs = subStacks(family.id);
  return (
    <div style={famStyle(accentOf(stack))}>
      <Head stack={stack} family={family} subs={subs} />
      <div className="mx-auto flex max-w-[1280px] flex-col gap-3 px-6 py-8 md:px-12">
        <Kpis stack={stack} />
        {stack.isFamily && subs.length > 0 && <Inside family={stack} subs={subs} />}
        <Columns stack={stack} subs={subs} />
      </div>
    </div>
  );
}

/**
 * How tall each panel will be is known from the data, so side panels go, in reading order,
 * to whichever column keeps the page shorter — sparse stacks and dense ones both end level.
 */
function Columns({ stack, subs }: { stack: Stack; subs: Stack[] }) {
  const row = 34;
  const head = 64;
  const chips = (n: number) => (n ? 36 + Math.ceil(n / 4) * 30 : 0);
  const must = Math.min(mustOf(stack).length, MUST_ROWS);
  const edge = Math.min(edgeOf(stack).length, EDGE_ROWS);
  const { shown, market } = localForks(stack);
  const domains = stack.domains?.length ?? 0;
  const tracks = Math.min(tracksOf(stack).length, TRACK_ROWS + 1);
  const common = stack.layers.common?.length ?? 0;
  const bridge = stack.layers.bridge?.length ?? 0;

  const side: [number, ReactNode][] = [
    [domains ? head + domains * 37 : 0, <DomainsPanel key="domains" stack={stack} />],
    [head + Math.max(1, tracks) * 50, <TracksPanel key="tracks" stack={stack} />],
    [shown.length || market.length ? head + Math.min(shown.length, 4) * 37 + (market.length ? 44 : 0) : 0, <ForksPanel key="forks" stack={stack} />],
    [common || bridge ? head + chips(common) + chips(bridge) : 0, <AroundPanel key="around" stack={stack} subs={subs} />],
  ];
  const left: ReactNode[] = [];
  const right: ReactNode[] = [];
  let hl = head + 40 + must * row + (edge ? 40 + edge * row : 30);
  let hr = 0;
  for (const [h, node] of side) {
    if (!h) continue;
    if (Math.max(hl, hr + h) <= Math.max(hl + h, hr)) {
      right.push(node);
      hr += h + 12;
    } else {
      left.push(node);
      hl += h + 12;
    }
  }
  return (
    <div className="grid items-start gap-3 lg:grid-cols-12">
      <div className="flex flex-col gap-3 lg:col-span-7">
        <SkillsPanel stack={stack} />
        {left}
      </div>
      <div className="flex flex-col gap-3 lg:col-span-5">{right}</div>
    </div>
  );
}

function Head({ stack, family, subs }: { stack: Stack; family: Stack; subs: Stack[] }) {
  const ofFamily = stack.isFamily ? null : stack.positions / family.positions;
  return (
    <section className="page-dot-grid border-b border-border">
      <div className="mx-auto grid max-w-[1280px] items-end gap-8 px-6 pb-6 pt-10 md:px-12 lg:grid-cols-[1fr_auto]">
        <div className="flex min-w-0 flex-col gap-4">
          <Tag>
            &gt; <a href="#/" className="hover:text-text-primary">stacks</a> /{" "}
            {stack.isFamily ? "job family" : <a href={`#/${family.id}`} className="hover:text-text-primary">{familyTitle(family)}</a>}
          </Tag>
          <h1 className="flex items-center gap-4 font-display text-4xl font-black leading-none tracking-tight sm:text-5xl">
            <span className="size-3 shrink-0 bg-(--fam)" aria-hidden="true" />
            {titleOf(stack)}
          </h1>
          <Definition stack={stack} />
        </div>
        <div className="flex flex-col items-start gap-1 lg:items-end lg:text-right">
          <span className="font-display text-6xl font-bold leading-none tracking-tight text-(--fam)">{fmt(stack.positions)}</span>
          <span className="text-text-secondary">jobs</span>
          <span className="font-mono text-xs text-text-muted">
            {ofFamily !== null && <>{pct(ofFamily)} of {familyTitle(family).toLowerCase()} · </>}
            {pct(stack.positions / cohort)} of all jobs
          </span>
          {stack.thin && <span className="font-mono text-2xs uppercase tracking-wider text-warn">small sample</span>}
        </div>
      </div>
      {subs.length > 0 && <FamilyBand stack={stack} family={family} subs={subs} />}
    </section>
  );
}

/** How the stack is cut from the data: roles from the posting, plus an anchor skill where roles don't split it. */
function Definition({ stack }: { stack: Stack }) {
  const anchors = stack.layers.anchor ?? [];
  return (
    <div className="flex max-w-[860px] flex-wrap items-center gap-x-2 gap-y-1.5 border-l-2 border-(--fam) bg-bg-card/80 px-3 py-2 font-mono text-xs">
      <span className="text-text-muted">role in</span>
      {stack.roles.map((r) => <Chip key={r}>{lower(r)}</Chip>)}
      {anchors.length > 0 && (
        <>
          <span className="text-accent">and requires</span>
          {anchors.map((a) => (
            <Chip key={a.name} tone="fam">
              {lower(a.name)} <span className="text-text-muted">{pct(a.share)}</span>
            </Chip>
          ))}
          {anchors.length > 1 && <span className="text-text-muted">(any)</span>}
        </>
      )}
    </div>
  );
}

function FamilyBand({ stack, family, subs }: { stack: Stack; family: Stack; subs: Stack[] }) {
  const pill = (s: Stack, label: string) => {
    const on = s.id === stack.id;
    return (
      <a
        key={s.id}
        href={`#/${s.id}`}
        className={`flex shrink-0 items-baseline gap-2 border px-3 py-1.5 font-mono text-xs transition-colors ${
          on ? "border-(--fam) bg-(--fam) text-bg" : "border-border bg-bg-card text-text-secondary hover:border-(--fam) hover:text-text-primary"
        }`}
      >
        {label}
        <span className={on ? "opacity-70" : "text-text-muted"}>{fmt(s.positions)}</span>
      </a>
    );
  };
  return (
    <nav aria-label="stacks in this family" className="mx-auto flex max-w-[1280px] items-stretch gap-2 px-6 pb-5 md:px-12">
      <span className="flex shrink-0 items-center gap-1.5 font-mono text-2xs uppercase tracking-wider text-text-muted">
        <span className="text-(--fam)">↳</span> {familyTitle(family).toLowerCase()}
      </span>
      <span aria-hidden="true" className="w-px shrink-0 self-stretch bg-border" />
      <div className="flex min-w-0 gap-2 overflow-x-auto pb-1">
        {pill(family, "all")}
        {subs.map((s) => pill(s, lower(s.name)))}
      </div>
    </nav>
  );
}

function Kpis({ stack }: { stack: Stack }) {
  const must = [...(stack.layers.core ?? [])].sort((a, b) => b.share - a.share)[0];
  const owned = ownedSkill(stack);
  const domain = stack.domains?.[0];
  const fork = topFork(stack);
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <Kpi label="top must" value={must ? pct(must.share) : "—"} name={must?.name ?? "none"} hint={must ? `${times(must.lift)} vs other jobs` : "no skill clears the bar"} />
      <Kpi label="owned here" value={owned ? pct(owned.owned) : "—"} name={owned?.name ?? "none"} hint={owned ? `of all ${owned.name} jobs land here` : "no skill is specific enough"} />
      <Kpi label="home domain" value={domain ? pct(domain.share) : "—"} name={domain?.name ?? "unknown"} hint={domain ? `${times(domain.lift)} vs other jobs · ${domain.positions} jobs` : "domain rarely known"} />
      <Kpi
        label="pick a side"
        value={fork ? pct(fork.rate) : "—"}
        name={fork ? `${fork.a} / ${fork.b}` : "no or-pairs"}
        hint={fork ? `accept either · ${fork.pairs} jobs` : "too few jobs to tell"}
      />
    </div>
  );
}

function Kpi({ label, value, name, hint }: { label: string; value: string; name: string; hint: string }) {
  return (
    <div className="flex min-h-[112px] min-w-0 flex-col gap-2 border border-border bg-bg-card p-4">
      <span className="font-mono text-2xs uppercase tracking-[0.12em] text-text-muted">{label}</span>
      <div className="flex min-w-0 flex-wrap items-baseline gap-x-2.5 gap-y-1">
        <span className="font-display text-3xl font-bold leading-none text-(--fam)">{value}</span>
        <span className="max-w-full truncate font-display text-sm font-bold">{name}</span>
      </div>
      <span className="mt-auto font-mono text-2xs text-text-muted">{hint}</span>
    </div>
  );
}

const SKILL_COLS = "grid grid-cols-[20px_minmax(0,1fr)_40px_52px] items-center gap-3 sm:grid-cols-[20px_minmax(0,1fr)_minmax(48px,1.1fr)_40px_52px]";

function SkillsPanel({ stack }: { stack: Stack }) {
  const [allMust, setAllMust] = useState(false);
  const [allEdge, setAllEdge] = useState(false);
  const must = mustOf(stack);
  const edge = edgeOf(stack);
  return (
    <Panel title="skills" meta="share of jobs · × vs other jobs" bodyClassName="gap-5">
      <SkillGroup
        stack={stack}
        title="must"
        hint="in most jobs here"
        skills={allMust ? must : must.slice(0, MUST_ROWS)}
        total={must.length}
        expanded={allMust}
        onToggle={must.length > MUST_ROWS ? () => setAllMust(!allMust) : undefined}
      />
      {edge.length > 0 ? (
        <SkillGroup
          stack={stack}
          title="edge"
          hint="rarer, but far more than elsewhere"
          skills={allEdge ? edge : edge.slice(0, EDGE_ROWS)}
          total={edge.length}
          expanded={allEdge}
          onToggle={edge.length > EDGE_ROWS ? () => setAllEdge(!allEdge) : undefined}
          dim
        />
      ) : (
        <p className="font-mono text-xs text-text-muted">edge · nothing rare is specific to this stack</p>
      )}
    </Panel>
  );
}

function SkillGroup({
  stack,
  title,
  hint,
  skills,
  total,
  expanded,
  onToggle,
  dim = false,
}: {
  stack: Stack;
  title: string;
  hint: string;
  skills: Skill[];
  total: number;
  expanded: boolean;
  onToggle?: () => void;
  dim?: boolean;
}) {
  return (
    <div className="flex flex-col">
      <div className="mb-1.5 flex items-baseline gap-2 font-mono text-2xs uppercase tracking-[0.14em]">
        <span className={`size-1.5 self-center bg-(--fam) ${dim ? "opacity-50" : ""}`} aria-hidden="true" />
        <span className="text-text-primary">{title}</span>
        <span className="normal-case tracking-normal text-text-muted">{hint}</span>
        <span className="ml-auto text-text-muted">{total}</span>
      </div>
      <ul>
        {skills.map((k) => (
          <li key={k.name} className={`${SKILL_COLS} border-b border-border/60 py-1.5 last:border-0`}>
            <SkillMark name={k.name} />
            <span className="flex min-w-0 items-center gap-2 text-sm">
              <span className="truncate">{k.name}</span>
              {isAnchor(stack, k.name) && (
                <span className="shrink-0 border border-(--fam) px-1 font-mono text-2xs uppercase text-(--fam)">def</span>
              )}
            </span>
            <span className="hidden sm:block"><Bar value={k.share} dim={dim} /></span>
            <span className="text-right font-mono text-xs">{pct(k.share)}</span>
            <span className={`text-right font-mono text-xs ${dim ? "text-(--fam)" : "text-text-muted"}`}>{times(k.lift)}</span>
          </li>
        ))}
      </ul>
      {onToggle && (
        <button
          type="button"
          onClick={onToggle}
          className="mt-2 self-start font-mono text-2xs uppercase tracking-wider text-text-muted hover:text-(--fam)"
        >
          {expanded ? "show less" : `+ ${total - skills.length} more`}
        </button>
      )}
    </div>
  );
}

function DomainsPanel({ stack }: { stack: Stack }) {
  const domains = stack.domains ?? [];
  if (!domains.length) return null;
  return (
    <Panel title="where they hire" meta="share · jobs · ×" bodyClassName="gap-0 py-2">
      {domains.map((d) => {
        const Icon = domainIcon(d.name);
        return (
          <div key={d.name} className="grid grid-cols-[18px_minmax(0,1fr)_36px_32px_44px] items-center gap-3 border-b border-border/60 py-2 last:border-0 sm:grid-cols-[18px_minmax(0,1fr)_minmax(40px,1fr)_36px_32px_44px]">
            <Icon className="size-3.5 text-(--fam)" strokeWidth={2} aria-hidden="true" />
            <span className="truncate text-sm">{d.name}</span>
            <span className="hidden sm:block"><Bar value={d.share / domains[0].share} /></span>
            <span className="text-right font-mono text-xs">{pct(d.share)}</span>
            <span className="text-right font-mono text-2xs text-text-muted">{d.positions}</span>
            <span className={`text-right font-mono text-xs ${d.lift >= 1.5 ? "text-(--fam)" : "text-text-muted"}`}>{times(d.lift)}</span>
          </div>
        );
      })}
    </Panel>
  );
}

function TracksPanel({ stack }: { stack: Stack }) {
  const [all, setAll] = useState(false);
  const every = tracksOf(stack);
  const tracks = all ? every : every.slice(0, TRACK_ROWS);
  return (
    <Panel title="domain tracks" meta="industry specializations" bodyClassName="gap-2.5">
      {tracks.length === 0 ? (
        <p className="font-mono text-xs text-text-muted">no domain changes the core skills here</p>
      ) : (
        tracks.map((t) => {
          const Icon = domainIcon(t.domain);
          const own = trackStack(t);
          return (
            <a
              key={t.stack + t.domain}
              href={`#/${own.id}`}
              className="group flex flex-col gap-2 border border-border bg-bg-card/60 p-3 transition-colors hover:border-(--fam) hover:bg-bg-elev"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 font-display text-sm font-bold text-text-primary group-hover:text-(--fam)">
                  <Icon className="size-4 text-accent" strokeWidth={2} aria-hidden="true" />
                  <span>{own.id === stack.id ? domainLabel(t) : `${own.name} × ${domainLabel(t)}`}</span>
                </span>
                <span className="border border-border bg-bg-elev px-1.5 py-0.5 font-mono text-2xs text-text-muted">
                  {t.positions} jobs
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5 font-mono text-xs">
                {t.skills.slice(0, 4).map((k) => (
                  <span
                    key={k.name}
                    className="inline-flex items-center gap-1 border border-border bg-bg-elev/80 px-1.5 py-0.5 text-2xs"
                  >
                    <span className="text-text-primary">{lower(k.name)}</span>
                    <span className="font-bold text-(--fam)">{times(k.lift)}</span>
                  </span>
                ))}
              </div>
            </a>
          );
        })
      )}
      {every.length > TRACK_ROWS && (
        <button
          type="button"
          onClick={() => setAll(!all)}
          className="self-start font-mono text-2xs uppercase tracking-wider text-text-muted hover:text-(--fam)"
        >
          {all ? "show less" : `+ ${every.length - TRACK_ROWS} more tracks`}
        </button>
      )}
    </Panel>
  );
}

function ForksPanel({ stack }: { stack: Stack }) {
  const { shown, market } = localForks(stack);
  if (!shown.length && !market.length) return null;
  return (
    <Panel title="pick a side" meta="accept either" bodyClassName="gap-0 py-2">
      {shown.slice(0, 4).map((f) => {
        const [l, r, ls, rs] = (f.aShare ?? 0) >= (f.bShare ?? 0) ? [f.a, f.b, f.aShare ?? 0, f.bShare ?? 0] : [f.b, f.a, f.bShare ?? 0, f.aShare ?? 0];
        return (
          <div key={f.a + f.b} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_40px] items-center gap-3 border-b border-border/60 py-2 last:border-0 sm:grid-cols-[minmax(0,1fr)_56px_minmax(0,1fr)_40px]">
            <span className="flex min-w-0 items-center gap-2 text-sm">
              <SkillMark name={l} size={18} />
              <span className="truncate">{l}</span>
              <span className="font-mono text-2xs text-text-muted">{pct(ls)}</span>
            </span>
            <span className="hidden h-1.5 bg-bg-elev sm:flex" aria-hidden="true">
              <span className="bg-(--fam)" style={{ width: `${(ls / (ls + rs || 1)) * 100}%` }} />
            </span>
            <span className="flex min-w-0 items-center justify-end gap-2 text-sm">
              <span className="font-mono text-2xs text-text-muted">{pct(rs)}</span>
              <span className="truncate">{r}</span>
              <SkillMark name={r} size={18} />
            </span>
            <span className="text-right font-mono text-xs text-(--fam)" title={`${f.or} of ${f.pairs} jobs`}>{pct(f.rate)}</span>
          </div>
        );
      })}
      {market.length > 0 && (
        <p className={`font-mono text-2xs leading-relaxed text-text-muted ${shown.length ? "mt-2 border-t border-border pt-2" : ""}`}>
          <span className="uppercase tracking-wider">market-wide</span> ·{" "}
          {market.slice(0, 5).map((f) => `${lower(f.a)} / ${lower(f.b)}`).join(" · ")}
        </p>
      )}
    </Panel>
  );
}

function AroundPanel({ stack, subs }: { stack: Stack; subs: Stack[] }) {
  const common = stack.layers.common ?? [];
  const bridge = stack.layers.bridge ?? [];
  if (!common.length && !bridge.length) return null;
  return (
    <Panel title="around it" bodyClassName="gap-3">
      {common.length > 0 && (
        <div className="flex flex-col gap-2">
          <Eyebrow>everyone asks · no more than elsewhere</Eyebrow>
          <div className="flex flex-wrap gap-1.5">
            {common.map((k) => (
              <Chip key={k.name}>
                {lower(k.name)} <span className="text-text-muted">{pct(k.share)}</span>
              </Chip>
            ))}
          </div>
        </div>
      )}
      {bridge.length > 0 && (
        <div className="flex flex-col gap-2">
          <Eyebrow>also asks · a sibling stack’s anchor</Eyebrow>
          <div className="flex flex-wrap gap-1.5">
            {bridge.map((k) => {
              const target = subs.find((s) => s.anchors?.includes(k.name));
              const chip = (
                <Chip tone="strong">
                  {lower(k.name)} <span className="text-text-muted">{pct(k.share)}</span>
                  {target && <span className="text-(--fam)">→</span>}
                </Chip>
              );
              return target ? <a key={k.name} href={`#/${target.id}`} className="hover:opacity-80">{chip}</a> : <span key={k.name}>{chip}</span>;
            })}
          </div>
        </div>
      )}
    </Panel>
  );
}

const INSIDE_COLS = "md:grid md:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,2.4fr)_minmax(0,1.5fr)_minmax(0,1fr)] md:gap-5";

/** A family's stacks side by side, so sub-stacks compare on the same columns. */
function Inside({ family, subs }: { family: Stack; subs: Stack[] }) {
  const max = Math.max(...subs.map((s) => s.positions));
  return (
    <Panel title={`inside ${familyTitle(family).toLowerCase()}`} meta={`${subs.length} stacks · a job can sit in two`} bodyClassName="gap-0 py-1">
      <div className={`hidden py-2 font-mono text-2xs uppercase tracking-[0.12em] text-text-muted ${INSIDE_COLS}`}>
        <span>stack</span>
        <span>jobs</span>
        <span>must</span>
        <span>edge</span>
        <span>home domain</span>
      </div>
      {subs.map((s) => {
        const lead = s.layers.anchor?.[0]?.name ?? signature(s, 1, hasIcon)[0]?.name ?? s.name;
        const must = [...(s.layers.core ?? [])].sort((a, b) => b.share - a.share).slice(0, 3);
        const edge = edgeOf(s).slice(0, 2);
        const dom = s.domains?.[0];
        const DomIcon = dom ? domainIcon(dom.name) : null;
        return (
          <a key={s.id} href={`#/${s.id}`} className={`group flex flex-col gap-2 border-t border-border py-2.5 md:items-center ${INSIDE_COLS}`}>
            <span className="flex min-w-0 items-center gap-2.5">
              <SkillMark name={lead} size={24} />
              <span className="min-w-0">
                <span className="block truncate font-display text-sm font-bold group-hover:text-(--fam)">{s.name}</span>
                <span className="block truncate font-mono text-2xs text-text-muted">
                  {s.anchors ? `requires ${s.anchors.map(lower).join(" or ")}` : `role: ${s.roles.map(lower).join(", ")}`}
                </span>
              </span>
            </span>
            <span className="flex items-center gap-2">
              <span className="w-9 shrink-0 font-mono text-xs">{fmt(s.positions)}</span>
              <Bar value={s.positions / max} className="h-1" />
            </span>
            <span className="flex min-w-0 flex-wrap gap-x-3 gap-y-0.5 font-mono text-xs md:flex-nowrap md:overflow-hidden">
              {(must.length ? must : topSkills(s, 3)).map((k) => (
                <span key={k.name} className="shrink-0 whitespace-nowrap">
                  {lower(k.name)} <span className="text-text-muted">{pct(k.share)}</span>
                </span>
              ))}
            </span>
            <span className="truncate font-mono text-xs text-(--fam)">{edge.map((k) => lower(k.name)).join(" · ") || "—"}</span>
            <span className="flex min-w-0 items-center gap-1.5 font-mono text-xs text-text-secondary">
              {dom && DomIcon ? (
                <>
                  <DomIcon className="size-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
                  <span className="truncate">{lower(dom.name)}</span>
                  <span className="text-text-muted">{pct(dom.share)}</span>
                </>
              ) : (
                "—"
              )}
            </span>
          </a>
        );
      })}
    </Panel>
  );
}
