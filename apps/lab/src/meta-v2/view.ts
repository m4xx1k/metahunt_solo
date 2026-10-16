import type { CSSProperties } from "react";
import { data } from "../stacks/data";
import { FAMILIES } from "../stacks/families";
import type { Fork, Skill, Stack, Track } from "../stacks/types";
import { familyOf, localForks } from "../stacks-v2/model";
import { trackStack } from "../meta/domains";

export const cohort = data.provenance.cohortPositions;
export const outsideFamilies = cohort - data.provenance.familyPositions;
export const updated = new Date(data.provenance.generatedAt)
  .toLocaleDateString("en-US", { month: "short", day: "numeric" })
  .toLowerCase();

export const familyTitle = (s: Stack) => {
  const f = familyOf(s);
  return FAMILIES[f.id]?.title ?? f.name;
};
export const titleOf = (s: Stack) => (s.isFamily ? familyTitle(s) : s.name);

const byShare = (a: Skill, b: Skill) => b.share - a.share;

/** Anchors count as a must only where most jobs actually name them (Python 100%, not PX4 23%). */
export function mustOf(s: Stack) {
  const anchors = s.isFamily ? [] : (s.layers.anchor ?? []).filter((a) => a.share >= 0.5).sort(byShare);
  return [...anchors, ...[...(s.layers.core ?? [])].sort(byShare)];
}

export const isAnchor = (s: Stack, name: string) => !!s.anchors?.includes(name);
export const edgeOf = (s: Stack) => [...(s.layers.boost ?? [])].sort(byShare);

/** A fixed-length skill summary: core first, topped up from boost so every tile has the same shape. */
export const topSkills = (s: Stack, n: number) =>
  [...[...(s.layers.core ?? [])].sort(byShare), ...edgeOf(s)].slice(0, n);

/** The skill this stack most owns: of every job asking for it, the largest share lands here. */
export function ownedSkill(s: Stack): Skill | undefined {
  return [...(s.layers.core ?? []), ...(s.layers.boost ?? [])]
    .filter((k) => k.share >= 0.08 && k.support >= 8)
    .sort((a, b) => b.owned - a.owned || b.share - a.share)[0];
}

export function topFork(s: Stack): Fork | undefined {
  const { shown, market } = localForks(s);
  return shown[0] ?? market[0];
}

/** Every family colour flows through one custom property, so a stack page re-tints as a whole. */
export const famStyle = (hex: string) => ({ "--fam": hex }) as CSSProperties;

export const lower = (s: string) => s.toLowerCase();
export const big = (n: number) => n.toLocaleString("en-US");

/** "Hardware × Hardware" says nothing; the domain there means companies that make hardware. */
export const domainLabel = (t: Track) => (trackStack(t).name === t.domain ? `${t.domain} companies` : t.domain);
