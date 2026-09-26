import { FAMILIES } from "./families";
import { SkillIcon } from "./SkillIcon";
import type { Fork, Skill, Stack, StacksData } from "./types";
import { label, panel, panelNote, tab } from "../ui";

const fmt = (n: number) => n.toLocaleString("en-US").replace(/,/g, "\u00A0");
const pct = (n: number) => `${Math.round(n * 100)}%`;

function skillTitle(skill: Skill) {
  return `${pct(skill.share)} of positions · ×${Math.round(skill.lift)} vs market`;
}

function ForkCard({ fork }: { fork: Fork }) {
  const rateText = `${Math.round(fork.rate * 100)}% or`;
  return (
    <div className={`${panel} p-3 flex flex-col gap-2`}>
      <div className="flex items-center justify-between text-xs font-medium text-ink gap-2">
        <div className="flex items-center gap-1.5 truncate min-w-0">
          <SkillIcon name={fork.a} size={16} />
          <span className="truncate">{fork.a}</span>
        </div>
        <span className="text-ink-3 text-xs shrink-0 px-1">⟷</span>
        <div className="flex items-center gap-1.5 truncate justify-end min-w-0">
          <SkillIcon name={fork.b} size={16} />
          <span className="truncate">{fork.b}</span>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <div className="h-1.5 flex-1 rounded-full bg-panel-2 overflow-hidden">
          <div
            className="h-full rounded-full bg-trap"
            style={{ width: `${Math.min(100, Math.round(fork.rate * 100))}%` }}
          />
        </div>
        <span className="font-mono text-xs text-trap font-medium whitespace-nowrap">
          {rateText}
        </span>
        <span className="font-mono text-[0.7rem] text-ink-3 whitespace-nowrap">
          n={fork.pairs}
        </span>
      </div>
    </div>
  );
}

export function StackView({
  stack,
  data,
}: {
  stack: Stack;
  data: StacksData;
}) {
  const familyObj =
    data.stacks.find((s) => s.id === stack.family && s.isFamily) ?? stack;
  const config = FAMILIES[familyObj.id];
  const FamilyIcon = config?.icon;
  const subStacks = data.stacks.filter(
    (s) => s.family === familyObj.id && !s.isFamily,
  );

  const anchors = stack.isFamily ? [] : stack.layers.anchor || [];
  const core = [...(stack.layers.core || [])].sort((a, b) => b.share - a.share);
  const boost = [...(stack.layers.boost || [])].sort(
    (a, b) => b.lift * b.share - a.lift * a.share,
  );

  const specificForks = stack.forks.filter((f) => !f.marketWide);
  const marketWideForks = stack.forks.filter((f) => f.marketWide);
  const primaryForks = specificForks.slice(0, 8);
  const secondaryForks = [...specificForks.slice(8), ...marketWideForks];

  const bridge = stack.layers.bridge || [];
  const common = stack.layers.common || [];

  const findSibling = (skillName: string) => {
    return subStacks.find((s) => s.anchors?.includes(skillName));
  };

  return (
    <div className="flex flex-col gap-8">
      <div>
        <div className="mb-4">
          <a
            href="#/"
            className="inline-flex items-center gap-1 text-xs text-ink-3 hover:text-signal transition-colors"
          >
            ← All stacks
          </a>
        </div>

        <div className="flex flex-wrap items-baseline gap-3 mb-4">
          <div className="flex items-center gap-2.5">
            {FamilyIcon && (
              <FamilyIcon className="w-6 h-6 text-signal shrink-0" aria-hidden="true" />
            )}
            <h1 className="text-2xl font-bold tracking-tight text-ink">
              {familyObj.name}
            </h1>
          </div>
          <span className="font-mono text-sm text-ink-3">
            {fmt(stack.positions)} positions
          </span>
          {stack.thin ? (
            <span className="rounded bg-trap-soft px-1.5 py-0.5 font-mono text-[0.7rem] text-trap font-medium">
              small sample · n={stack.positions}
            </span>
          ) : null}
        </div>

        {subStacks.length > 0 && (
          <div className="flex flex-wrap gap-1.5 items-center pb-2">
            <a
              href={`#/${familyObj.id}`}
              className={tab(stack.id === familyObj.id)}
            >
              All
            </a>
            {subStacks.map((sub) => (
              <a
                key={sub.id}
                href={`#/${sub.id}`}
                className={tab(stack.id === sub.id)}
              >
                {sub.name}
              </a>
            ))}
          </div>
        )}
      </div>

      {anchors.length > 0 && (
        <section>
          <div className="mb-2.5">
            <span className={label}>Anchor</span>
          </div>
          <div className="flex flex-wrap gap-2.5">
            {anchors.map((sk) => (
              <div
                key={sk.name}
                title={skillTitle(sk)}
                className={`${panel} px-4 py-2.5 flex items-center gap-3 rounded-lg`}
              >
                <SkillIcon name={sk.name} size={24} />
                <span className="text-base font-semibold text-ink">
                  {sk.name}
                </span>
                <span className="font-mono text-xs text-ink-3">
                  {pct(sk.share)}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {core.length > 0 && (
        <section>
          <div className="mb-2.5 flex items-baseline justify-between">
            <span className={label}>Core</span>
            <span className={panelNote}>asked often, ≥2× market</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5">
            {core.map((sk) => (
              <div
                key={sk.name}
                title={skillTitle(sk)}
                className={`${panel} px-3 py-2.5 flex flex-col gap-2`}
              >
                <div className="flex items-center justify-between gap-2 min-w-0">
                  <div className="flex items-center gap-2 min-w-0">
                    <SkillIcon name={sk.name} size={16} />
                    <span className="text-xs font-medium text-ink truncate">
                      {sk.name}
                    </span>
                  </div>
                  <span className="font-mono text-xs text-ink-3 shrink-0">
                    {pct(sk.share)}
                  </span>
                </div>
                <div className="h-1 w-full rounded-full bg-panel-2 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-signal"
                    style={{
                      width: `${Math.min(100, Math.round(sk.share * 100))}%`,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {boost.length > 0 && (
        <section>
          <div className="mb-2.5 flex items-baseline justify-between">
            <span className={label}>Boosters</span>
            <span className={panelNote}>specific to this stack</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {boost.map((sk) => (
              <div
                key={sk.name}
                title={skillTitle(sk)}
                className="inline-flex items-center gap-2 rounded-lg border border-rule bg-panel px-2.5 py-1.5"
              >
                <SkillIcon name={sk.name} size={16} />
                <span className="text-xs font-medium text-ink-2">
                  {sk.name}
                </span>
                <span className="font-mono text-[0.68rem] px-1 py-0.2 rounded bg-signal-soft text-signal font-medium">
                  ×{Math.round(sk.lift)}
                </span>
                <span className="font-mono text-xs text-ink-3">
                  {pct(sk.share)}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {(primaryForks.length > 0 || secondaryForks.length > 0) && (
        <section>
          <div className="mb-2.5 flex items-baseline justify-between">
            <span className={label}>Pick one</span>
            <span className={panelNote}>
              postings phrase as “A or B”
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {primaryForks.map((fork) => (
              <ForkCard key={`${fork.a}-${fork.b}`} fork={fork} />
            ))}
          </div>
          {secondaryForks.length > 0 && (
            <details className="mt-3 group">
              <summary className="cursor-pointer text-xs font-medium text-ink-3 hover:text-ink-2 select-none">
                Market-wide alternatives ({secondaryForks.length})
              </summary>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mt-2.5">
                {secondaryForks.map((fork) => (
                  <ForkCard key={`${fork.a}-${fork.b}`} fork={fork} />
                ))}
              </div>
            </details>
          )}
        </section>
      )}

      {bridge.length > 0 && (
        <section>
          <div className="mb-2.5 flex items-baseline justify-between">
            <span className={label}>Also asks</span>
            <span className={panelNote}>sibling stack skills</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {bridge.map((sk) => {
              const sibling = findSibling(sk.name);
              const content = (
                <>
                  <SkillIcon name={sk.name} size={16} />
                  <span className="text-xs font-medium text-ink-2">
                    {sk.name}
                  </span>
                  <span className="font-mono text-xs text-ink-3">
                    {pct(sk.share)}
                  </span>
                </>
              );

              if (sibling) {
                return (
                  <a
                    key={sk.name}
                    href={`#/${sibling.id}`}
                    title={`${skillTitle(sk)} · open ${sibling.name}`}
                    className="inline-flex items-center gap-2 rounded-lg border border-rule bg-panel px-2.5 py-1.5 hover:border-signal hover:text-signal transition-colors cursor-pointer"
                  >
                    {content}
                  </a>
                );
              }

              return (
                <div
                  key={sk.name}
                  title={skillTitle(sk)}
                  className="inline-flex items-center gap-2 rounded-lg border border-rule bg-panel px-2.5 py-1.5"
                >
                  {content}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {common.length > 0 && (
        <section>
          <div className="mb-2">
            <span className={label}>Everywhere</span>
          </div>
          <p className="text-xs text-ink-3 leading-relaxed">
            {common.map((sk, idx) => (
              <span key={sk.name} title={skillTitle(sk)}>
                {idx > 0 && <span className="mx-1.5 text-rule-strong">·</span>}
                <span className="text-ink-2">{sk.name}</span>{" "}
                <span className="font-mono text-ink-3">{pct(sk.share)}</span>
              </span>
            ))}
          </p>
        </section>
      )}

      <footer className="mt-8 pt-4 border-t border-rule text-xs text-ink-3">
        <span>roles: {stack.roles.join(" · ")}</span>
        {stack.anchors?.length ? (
          <span className="ml-3">anchors: {stack.anchors.join(" · ")}</span>
        ) : null}
      </footer>
    </div>
  );
}
