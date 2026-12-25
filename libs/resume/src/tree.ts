import { SectionType } from "./content";
import { BASICS_ID, ROOT_ID, mintId, type NodeKind } from "./ids";

export type Json = string | number | boolean | null | Json[] | JsonObject;
export type JsonObject = { [key: string]: Json };

export type ParentKind = NodeKind | "ROOT" | "BASICS";

export const ITEM_KIND: Record<SectionType, NodeKind> = {
  EXPERIENCE: "EXPERIENCE",
  PROJECTS: "PROJECT",
  EDUCATION: "EDUCATION",
  SKILLS: "SKILL_GROUP",
  CERTIFICATIONS: "CERTIFICATION",
  LANGUAGES: "LANGUAGE",
  AWARDS: "ENTRY",
  PUBLICATIONS: "ENTRY",
  VOLUNTEERING: "ENTRY",
  CUSTOM: "ENTRY",
};

const FIXED_SLOTS: Partial<Record<ParentKind, [string, NodeKind][]>> = {
  ROOT: [["sections", "SECTION"]],
  BASICS: [["contacts", "CONTACT"]],
  EXPERIENCE: [
    ["bullets", "BULLET"],
    ["stack", "SKILL"],
  ],
  PROJECT: [
    ["bullets", "BULLET"],
    ["stack", "SKILL"],
  ],
  EDUCATION: [["bullets", "BULLET"]],
  ENTRY: [["bullets", "BULLET"]],
  SKILL_GROUP: [["skills", "SKILL"]],
};

export const SET_FIELDS: Record<ParentKind, readonly string[]> = {
  ROOT: [],
  BASICS: ["name", "headline", "summary", "location"],
  CONTACT: ["type", "value", "label"],
  SECTION: ["title"],
  EXPERIENCE: [
    "organization",
    "organizationUrl",
    "role",
    "employmentType",
    "location",
    "workFormat",
    "period",
    "context",
  ],
  PROJECT: ["name", "role", "url", "period", "context"],
  EDUCATION: ["institution", "degree", "field", "period", "grade"],
  SKILL_GROUP: ["name"],
  CERTIFICATION: ["name", "issuer", "issuedOn", "url", "credentialId"],
  LANGUAGE: ["language", "level"],
  ENTRY: ["title", "subtitle", "period", "url"],
  BULLET: ["text"],
  SKILL: ["name", "nodeId"],
};

export function isObject(value: Json | undefined): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function childSlots(kind: ParentKind, node: JsonObject): [string, NodeKind][] {
  if (kind !== "SECTION") return FIXED_SLOTS[kind] ?? [];
  const type = SectionType.safeParse(node.type);
  return type.success ? [["items", ITEM_KIND[type.data]]] : [];
}

export function slotField(parentKind: ParentKind, parent: JsonObject, childKind: NodeKind) {
  return childSlots(parentKind, parent).find(([, kind]) => kind === childKind)?.[0] ?? null;
}

export interface Located {
  kind: ParentKind;
  node: JsonObject;
  siblings: Json[] | null;
}

export function indexTree(doc: JsonObject): Map<string, Located> {
  const index = new Map<string, Located>();
  index.set(ROOT_ID, { kind: "ROOT", node: doc, siblings: null });
  const basics = doc.basics;
  if (isObject(basics)) index.set(BASICS_ID, { kind: "BASICS", node: basics, siblings: null });
  const stack: Located[] = [...index.values()];
  while (stack.length) {
    const parent = stack.pop()!;
    for (const [field, kind] of childSlots(parent.kind, parent.node)) {
      const list = parent.node[field];
      if (!Array.isArray(list)) continue;
      for (const child of list) {
        if (!isObject(child) || typeof child.id !== "string") continue;
        const located = { kind, node: child, siblings: list };
        index.set(child.id, located);
        stack.push(located);
      }
    }
  }
  return index;
}

export function withIds(kind: NodeKind, draft: JsonObject): JsonObject {
  const node: JsonObject = { ...draft, id: mintId(kind), hidden: false };
  for (const [field, childKind] of childSlots(kind, node)) {
    const list = node[field];
    if (Array.isArray(list)) {
      node[field] = list.map((child) => (isObject(child) ? withIds(childKind, child) : child));
    }
  }
  return node;
}
