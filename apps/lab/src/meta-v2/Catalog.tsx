import { getFamilyIcon } from "../stacks/families";
import type { Stack } from "../stacks/types";
import {
  ACCENT,
  accentOf,
  families,
  fmt,
  hasIcon,
  marketDilemmas,
  pct,
  signature,
  subStacks,
  times,
} from "../stacks-v2/model";
import { domainIcon, tracks, trackStack } from "../meta/domains";
import { Bar, SectionTitle, SkillMark, Tag } from "./ui";
import {
  big,
  cohort,
  familyTitle,
  famStyle,
  lower,
  outsideFamilies,
  updated,
} from "./view";

const maxFamily = Math.max(...families.map((f) => f.positions));

export function Catalog() {
  const [product, ...rest] = families;

  return (
    <>
      {/* Compact Hero Header */}
      <section className="page-dot-grid border-b border-border">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-end justify-between gap-6 px-6 py-8 md:px-10">
          <div className="flex flex-col gap-2.5">
            <Tag>&gt; dou + djinni · required skills only</Tag>
            <h1 className="font-display text-3xl font-black leading-tight tracking-tight sm:text-5xl">
              What each stack <span className="text-accent">really asks for.</span>
            </h1>
            <p className="max-w-[560px] text-sm text-text-secondary">
              Observed requirements, domains, and “or”-dilemmas across {families.length} job families.
            </p>
          </div>
          <div className="flex items-baseline gap-4 sm:flex-col sm:items-end sm:gap-1">
            <div className="flex items-baseline gap-2">
              <span className="font-display text-4xl font-bold tracking-tight text-accent sm:text-5xl">
                {big(cohort)}
              </span>
              <span className="text-xs text-text-secondary">jobs</span>
            </div>
            <span className="font-mono text-2xs text-text-muted">
              <span className="text-accent">●</span> updated {updated} · aug–sep 2026
            </span>
          </div>
        </div>
      </section>

      <div className="mx-auto flex max-w-[1280px] flex-col gap-8 px-6 py-6 md:px-10">
        {/* Section 1: Bento Grid with Product Engineering Hero Tile */}
        <section>
          <SectionTitle
            title="job families & stacks"
            hint="product engineering spans 8 language stacks · click any stack to explore"
          />

          <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2 lg:grid-cols-12">
            {/* Product Engineering Hero Tile - Spans full width (12 cols) */}
            <ProductHeroTile product={product} />

            {/* Other 10 Job Families in tight Bento layout */}
            {rest.map((f) => {
              const isWide =
                f.id === "mobile" ||
                f.id === "qa" ||
                f.id === "data" ||
                f.id === "ai";
              return <FamilyTile key={f.id} family={f} wide={isWide} />;
            })}

            {/* Outside Families Tile */}
            <OutsideTile />
          </div>
        </section>

        {/* Section 2: Domain Tracks as COMPACT Cards (4 columns) */}
        <section>
          <SectionTitle
            title="domain tracks"
            hint="skills surging 2×–11× when a general stack enters a specific industry"
          />
          <TracksGrid />
        </section>

        {/* Section 3: The Big "OR"s / Dilemmas */}
        <section>
          <SectionTitle
            title="the market's big “or”s"
            hint="pairs job posts phrase as “A or B” (anyOf)"
          />
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {marketDilemmas(6).map((d) => (
              <OrCard
                key={d.a + d.b}
                a={d.a}
                b={d.b}
                aShare={d.aShare}
                bShare={d.bShare}
                rate={d.rate}
                pairs={d.pairs}
                where={d.where}
              />
            ))}
          </div>
        </section>
      </div>
    </>
  );
}

function ProductHeroTile({ product }: { product: Stack }) {
  const subs = subStacks(product.id);
  const max = Math.max(...subs.map((s) => s.positions));
  const Icon = getFamilyIcon(product.id);

  return (
    <div
      style={famStyle(ACCENT.product)}
      className="bento-glow col-span-1 flex flex-col gap-3.5 border border-border p-4 transition-all duration-200 hover:border-(--fam) md:col-span-2 lg:col-span-12"
    >
      {/* Product Head: compact & clear */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 pb-3">
        <a href={`#/${product.id}`} className="group flex items-center gap-3">
          <span className="grid size-7 place-items-center rounded border border-(--fam)/30 bg-(--fam)/10 text-(--fam)">
            <Icon size={16} strokeWidth={2} />
          </span>
          <h3 className="font-display text-lg font-bold tracking-tight text-text-primary group-hover:text-(--fam) sm:text-xl">
            Product engineering
          </h3>
          <span className="rounded border border-(--fam)/25 bg-(--fam)/10 px-1.5 py-0.5 font-mono text-2xs font-bold text-(--fam)">
            {fmt(product.positions)} jobs · {pct(product.positions / cohort)} of market
          </span>
        </a>
        <span className="font-mono text-2xs uppercase tracking-wider text-text-muted">
          8 language stacks ↓
        </span>
      </div>

      {/* 8 Sub-Stacks Grid: compact tiles side by side */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-8">
        {subs.map((s) => {
          const lead =
            s.layers.anchor?.[0]?.name ??
            signature(s, 1, hasIcon)[0]?.name ??
            s.name;
          const core = (s.layers.core ?? []).slice(0, 2);
          return (
            <a
              key={s.id}
              href={`#/${s.id}`}
              className="group flex flex-col justify-between gap-2 border border-border bg-bg-card/80 p-2.5 transition-all duration-150 hover:-translate-y-0.5 hover:border-(--fam) hover:bg-bg-elev hover:shadow-brut-xs"
            >
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-1.5">
                  <SkillMark name={lead} size={24} />
                  <span className="font-mono text-2xs font-bold text-(--fam)">
                    {fmt(s.positions)}
                  </span>
                </div>
                <h4 className="truncate font-display text-xs font-bold text-text-primary group-hover:text-(--fam)">
                  {s.name}
                </h4>
              </div>

              <div className="flex flex-col gap-1">
                <Bar value={s.positions / max} className="h-0.5" />
                <div className="truncate font-mono text-2xs text-text-muted">
                  {core.length > 0
                    ? core.map((k) => lower(k.name)).join(" · ")
                    : signature(s, 2, hasIcon).map((k) => lower(k.name)).join(" · ")}
                </div>
              </div>
            </a>
          );
        })}
      </div>
    </div>
  );
}

function FamilyTile({ family, wide }: { family: Stack; wide: boolean }) {
  const Icon = getFamilyIcon(family.id);
  const subs = subStacks(family.id);
  const sig = signature(family, wide ? 4 : 3, hasIcon);
  const accent = accentOf(family);

  return (
    <a
      href={`#/${family.id}`}
      style={famStyle(accent)}
      className={`group bento-glow relative flex flex-col justify-between gap-3 border border-border p-3.5 transition-all duration-200 hover:-translate-y-0.5 hover:border-(--fam) hover:shadow-brut ${
        wide
          ? "col-span-1 md:col-span-1 lg:col-span-6"
          : "col-span-1 md:col-span-1 lg:col-span-4"
      }`}
    >
      <div className="flex flex-col gap-2">
        {/* Top bar with icon, title and share */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="grid size-6 place-items-center rounded border border-(--fam)/30 bg-(--fam)/10 text-(--fam)">
              <Icon size={14} strokeWidth={2} />
            </span>
            <h3 className="font-display text-base font-bold leading-tight text-text-primary group-hover:text-(--fam)">
              {familyTitle(family)}
            </h3>
          </div>
          <span className="font-mono text-xs font-bold text-(--fam)">
            {pct(family.positions / cohort)}
          </span>
        </div>

        {/* Count and bar */}
        <div className="flex items-center justify-between font-mono text-2xs text-text-muted">
          <span>{fmt(family.positions)} jobs</span>
          {family.thin && <span className="text-warn">small sample</span>}
        </div>
        <Bar value={family.positions / maxFamily} className="h-0.5" />

        {/* Signature skills: compact inline chips */}
        <div className="mt-1 flex flex-wrap gap-1">
          {sig.map((s) => (
            <span
              key={s.name}
              className="inline-flex items-center gap-1 border border-border bg-bg-elev px-1.5 py-0.5 font-mono text-2xs text-text-secondary"
            >
              <SkillMark name={s.name} size={13} />
              <span className="font-medium text-text-primary">{s.name}</span>
              <span className="text-text-muted">{pct(s.share)}</span>
            </span>
          ))}
        </div>
      </div>

      {/* Sub-stacks footer */}
      {subs.length > 0 && (
        <div className="truncate border-t border-border/60 pt-2 font-mono text-2xs text-text-muted">
          <span className="text-(--fam)">↳ </span>
          {subs.map((s) => s.name).join(" · ")}
        </div>
      )}
    </a>
  );
}

function TracksGrid() {
  return (
    <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {tracks.map((t) => {
        const stack = trackStack(t);
        const Icon = domainIcon(t.domain);
        const accent = accentOf(stack);
        return (
          <a
            key={t.stack + t.domain}
            href={`#/${stack.id}`}
            style={famStyle(accent)}
            className="group bento-glow flex flex-col justify-between gap-2.5 border border-border p-3 transition-all duration-150 hover:-translate-y-0.5 hover:border-(--fam) hover:shadow-brut-xs"
          >
            {/* Header */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-1.5">
                <div className="flex min-w-0 items-center gap-1.5">
                  <SkillMark
                    name={stack.layers.anchor?.[0]?.name ?? stack.name}
                    size={20}
                  />
                  <span className="truncate font-display text-sm font-bold text-text-primary group-hover:text-(--fam)">
                    {stack.name}
                  </span>
                  <span className="text-xs text-text-muted">×</span>
                  <span className="flex items-center gap-1 font-display text-sm font-bold text-accent">
                    <Icon className="size-3.5 shrink-0" strokeWidth={2} />
                    <span className="truncate">{t.domain}</span>
                  </span>
                </div>
                <span className="shrink-0 border border-border bg-bg-elev px-1.5 py-0.5 font-mono text-2xs text-text-muted">
                  {t.positions}
                </span>
              </div>

              {/* Top 3 skills surging */}
              <div className="flex flex-col gap-1 border-t border-border/60 pt-2">
                {t.skills.slice(0, 3).map((k) => (
                  <div
                    key={k.name}
                    className="flex items-center justify-between gap-1.5 font-mono text-2xs"
                  >
                    <div className="flex min-w-0 items-center gap-1.5">
                      <SkillMark name={k.name} size={14} />
                      <span className="truncate font-medium text-text-primary">
                        {k.name}
                      </span>
                    </div>
                    <div className="flex shrink-0 items-baseline gap-1.5">
                      <span className="text-text-muted">{pct(k.share)}</span>
                      <span className="font-bold text-(--fam)">
                        {times(k.lift)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Footer */}
            <div className="flex items-center justify-between border-t border-border/60 pt-2 font-mono text-2xs text-text-muted">
              <span>{t.distinct} distinctive skills</span>
              <span className="font-bold text-(--fam) transition-transform group-hover:translate-x-0.5">
                →
              </span>
            </div>
          </a>
        );
      })}
    </div>
  );
}

export function OrCard({
  a,
  b,
  aShare = 0,
  bShare = 0,
  rate,
  pairs,
  where,
}: {
  a: string;
  b: string;
  aShare?: number;
  bShare?: number;
  rate: number;
  pairs: number;
  where: Stack;
}) {
  const [left, right, l, r] =
    aShare >= bShare ? [a, b, aShare, bShare] : [b, a, bShare, aShare];
  const split = l + r > 0 ? (l / (l + r)) * 100 : 50;
  return (
    <div
      style={famStyle(accentOf(where))}
      className="bento-glow flex flex-col justify-between gap-2.5 border border-border p-3 transition-all hover:border-(--fam)"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="flex min-w-0 items-center gap-1.5">
          <SkillMark name={left} size={22} />
          <span className="truncate font-display text-xs font-bold text-text-primary">
            {left}
          </span>
        </span>
        <span className="shrink-0 rounded border border-accent/40 bg-accent/15 px-1.5 py-0.5 font-mono text-2xs font-bold uppercase text-accent">
          or
        </span>
        <span className="flex min-w-0 items-center justify-end gap-1.5">
          <span className="truncate font-display text-xs font-bold text-text-primary">
            {right}
          </span>
          <SkillMark name={right} size={22} />
        </span>
      </div>
      <div className="flex flex-col gap-1">
        <span
          className="flex h-1 overflow-hidden bg-bg-elev"
          aria-hidden="true"
        >
          <span className="bg-(--fam)" style={{ width: `${split}%` }} />
        </span>
        <div className="flex justify-between font-mono text-2xs text-text-muted">
          <span>{pct(l)}</span>
          <span>{pct(r)}</span>
        </div>
      </div>
      <p className="border-t border-border/60 pt-1.5 font-mono text-2xs text-text-muted">
        <b className="text-text-primary">{Math.round(rate * 100)}%</b> either ·{" "}
        {pairs} jobs · {familyTitle(where).toLowerCase()}
      </p>
    </div>
  );
}

function OutsideTile() {
  return (
    <div className="col-span-1 flex flex-wrap items-center justify-between gap-2 border border-dashed border-border-strong bg-bg-card/40 p-2.5 px-3.5 font-mono text-2xs md:col-span-2 lg:col-span-12">
      <div className="flex items-center gap-2">
        <span className="rounded border border-border px-1.5 py-0.5 uppercase tracking-wider text-text-muted">
          outside families
        </span>
        <span className="font-display font-bold text-text-primary">
          {fmt(outsideFamilies)} vacancies
        </span>
        <span className="text-text-muted">
          ({pct(outsideFamilies / cohort)} of all jobs)
        </span>
      </div>
      <p className="text-text-secondary">
        Architect · Engineering Manager · CTO · Business Analyst
      </p>
    </div>
  );
}
