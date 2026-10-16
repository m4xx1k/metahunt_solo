export type Skill = {
  name: string;
  slug: string;
  support: number;
  share: number;
  lift: number;
  owned: number;
};

export type Layer = "anchor" | "core" | "bridge" | "boost" | "common";

export type Fork = {
  a: string;
  b: string;
  pairs: number;
  or: number;
  rate: number;
  aShare?: number;
  bShare?: number;
  marketWide: boolean;
};

export type Domain = {
  name: string;
  positions: number;
  share: number;
  lift: number;
};

export type Track = {
  stack: string;
  domain: string;
  positions: number;
  distinct: number;
  skills: Omit<Skill, "owned">[];
};

export type Stack = {
  id: string;
  family: string;
  name: string;
  isFamily: boolean;
  roles: string[];
  anchors: string[] | null;
  positions: number;
  thin: boolean;
  layers: Partial<Record<Layer, Skill[]>>;
  forks: Fork[];
  domains?: Domain[];
};

export type StacksData = {
  provenance: {
    cohortPositions: number;
    familyPositions: number;
    domainPositions?: number;
    generatedAt: string;
    experiment: string;
  };
  thresholds: Record<string, number>;
  stacks: Stack[];
  tracks?: Track[];
};
