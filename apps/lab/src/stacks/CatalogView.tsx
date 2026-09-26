import { FAMILIES } from "./families";
import { SkillIcon } from "./SkillIcon";
import type { Stack, StacksData } from "./types";
import { panel } from "../ui";

const fmt = (n: number) => n.toLocaleString("en-US").replace(/,/g, "\u00A0");

function getFamilyChips(family: Stack): Array<{ name: string }> {
  if (family.id === "product") {
    return [
      { name: "Java" },
      { name: ".NET" },
      { name: "Node.js" },
      { name: "Python" },
      { name: "PHP" },
    ];
  }
  const core = family.layers.core || [];
  const boost = family.layers.boost || [];
  const sorted = [...core, ...boost].sort((a, b) => b.share - a.share);
  return sorted.slice(0, 5);
}

export function CatalogView({ data }: { data: StacksData }) {
  const families = data.stacks
    .filter((s) => s.isFamily)
    .sort((a, b) => b.positions - a.positions);

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {families.map((family) => {
        const config = FAMILIES[family.id];
        const Icon = config?.icon;
        const subStacks = data.stacks.filter(
          (s) => s.family === family.id && !s.isFamily,
        );
        const targetId = subStacks[0]?.id ?? family.id;
        const chips = getFamilyChips(family);
        const subNames = subStacks.map((s) => s.name).join(" · ");

        return (
          <a
            key={family.id}
            href={`#/${targetId}`}
            className={`${panel} p-5 hover:border-signal transition-colors block cursor-pointer group`}
          >
            <div className="flex items-start justify-between gap-3 mb-3">
              <div className="flex items-center gap-2.5 min-w-0">
                {Icon && (
                  <Icon className="w-5 h-5 text-signal shrink-0" aria-hidden="true" />
                )}
                <h2 className="text-base font-semibold text-ink group-hover:text-signal transition-colors truncate">
                  {family.name}
                </h2>
              </div>
              <span className="font-mono text-xs text-ink-3 shrink-0">
                {fmt(family.positions)} positions
              </span>
            </div>

            {family.thin ? (
              <div className="mb-3">
                <span className="inline-block rounded bg-trap-soft px-1.5 py-0.5 font-mono text-[0.68rem] text-trap font-medium">
                  small sample · n={family.positions}
                </span>
              </div>
            ) : null}

            {chips.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mb-3">
                {chips.map((chip) => (
                  <span
                    key={chip.name}
                    className="inline-flex items-center gap-1.5 rounded-full border border-rule px-2.5 py-0.5 text-xs text-ink-2 bg-panel-2"
                  >
                    <SkillIcon name={chip.name} size={16} />
                    <span>{chip.name}</span>
                  </span>
                ))}
              </div>
            )}

            {subNames ? (
              <p className="text-xs text-ink-3 truncate leading-normal">
                {subNames}
              </p>
            ) : null}
          </a>
        );
      })}
    </div>
  );
}
