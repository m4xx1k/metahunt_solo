import { data } from "../stacks/data";
import { SKILL_ICONS } from "../stacks/icons";
import type { Fork, Skill, Stack } from "../stacks/types";

export const hasIcon = (name: string) => name in SKILL_ICONS;

export const stacks = data.stacks;
export const families = stacks.filter((s) => s.isFamily).sort((a, b) => b.positions - a.positions);
export const byId = new Map(stacks.map((s) => [s.id, s]));

export const ACCENT: Record<string, string> = {
  product: "#6f8cff",
  qa: "#f06aa8",
  embedded: "#2fc792",
  data: "#f2b33d",
  devops: "#38b6f0",
  ai: "#a47cf6",
  infra: "#8fa3b8",
  mobile: "#d977e8",
  security: "#f26b5b",
  business: "#f08c3a",
  gamedev: "#56c7c0",
};

export const accentOf = (stack: Stack) => ACCENT[stack.family] ?? "#8fa3b8";

export const subStacks = (family: string) =>
  stacks.filter((s) => s.family === family && !s.isFamily).sort((a, b) => b.positions - a.positions);

export const familyOf = (stack: Stack) => byId.get(stack.family) ?? stack;

export const pct = (n: number) => `${Math.round(n * 100)}%`;
export const times = (n: number) => (n >= 100 ? "100×+" : n >= 10 ? `${Math.round(n)}×` : `${n.toFixed(1)}×`);
export const fmt = (n: number) => n.toLocaleString("en-US").replace(/,/g, " ");

/** The skills that say the most about a stack: specific first, then frequent. */
export function signature(stack: Stack, count: number, hasIcon: (name: string) => boolean): Skill[] {
  const pool = [...(stack.layers.anchor ?? []), ...(stack.layers.core ?? []), ...(stack.layers.boost ?? [])];
  const ranked = pool.sort((a, b) => b.lift * Math.sqrt(b.share) - a.lift * Math.sqrt(a.share));
  const withIcon = ranked.filter((s) => hasIcon(s.name));
  const rest = ranked.filter((s) => !hasIcon(s.name));
  return [...withIcon, ...rest].slice(0, count);
}

/** Global support of a skill, recovered from any stack it appears in (owned = support_in_stack / global). */
export function globalSupport(name: string): number | null {
  for (const s of stacks) {
    for (const layer of Object.values(s.layers)) {
      const hit = layer?.find((k) => k.name === name);
      if (hit && hit.owned > 0) return Math.round(hit.support / hit.owned);
    }
  }
  return null;
}

export type Dilemma = Fork & { where: Stack };

/** Market-wide "A or B" pairs, each shown once, from the stack where it is most asked. */
export function marketDilemmas(limit: number): Dilemma[] {
  const best = new Map<string, Dilemma>();
  for (const s of stacks) {
    if (!s.isFamily) continue;
    for (const f of s.forks) {
      if (f.pairs < 12) continue;
      const key = [f.a, f.b].sort().join("|");
      const prev = best.get(key);
      if (!prev || f.pairs > prev.pairs) best.set(key, { ...f, where: s });
    }
  }
  const used = new Set<string>();
  const picked: Dilemma[] = [];
  for (const d of [...best.values()].sort((a, b) => b.or - a.or)) {
    if (used.has(d.a) || used.has(d.b)) continue;
    used.add(d.a).add(d.b);
    picked.push(d);
  }
  return picked.slice(0, limit);
}

export function localForks(stack: Stack) {
  const shown = stack.forks.filter((f) => !f.marketWide && f.pairs >= 8);
  const market = stack.forks.filter((f) => f.marketWide && f.pairs >= 5);
  return { shown: shown.slice(0, 6), market: market.slice(0, 8) };
}
