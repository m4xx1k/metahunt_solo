import { z } from "zod";

import { ResumeContent } from "./content";
import { ID_PREFIX, type NodeKind } from "./ids";
import {
  SET_FIELDS,
  indexTree,
  isObject,
  slotField,
  withIds,
  type Json,
  type JsonObject,
  type Located,
} from "./tree";

const JsonValue: z.ZodType<Json> = z.lazy(() =>
  z.union([z.string(), z.number(), z.boolean(), z.null(), z.array(JsonValue), z.record(JsonValue)]),
);

const NodeKindSchema = z.enum(Object.keys(ID_PREFIX) as [NodeKind, ...NodeKind[]]);

export const Change = z.discriminatedUnion("op", [
  z.object({
    op: z.literal("SET"),
    target: z.string(),
    field: z.string(),
    from: JsonValue,
    to: JsonValue,
  }),
  z.object({
    op: z.literal("INSERT"),
    parent: z.string(),
    after: z.string().nullable(),
    kind: NodeKindSchema,
    node: z.record(JsonValue),
  }),
  z.object({ op: z.literal("REMOVE"), target: z.string() }),
  z.object({ op: z.literal("HIDE"), target: z.string() }),
  z.object({ op: z.literal("SHOW"), target: z.string() }),
  z.object({
    op: z.literal("MOVE"),
    target: z.string(),
    parent: z.string(),
    after: z.string().nullable(),
  }),
]);

export type Change = z.infer<typeof Change>;
export type ChangeResult = "APPLIED" | "OUTDATED";

export interface ApplyResult {
  content: ResumeContent;
  results: ChangeResult[];
}

export function applyChanges(content: ResumeContent, changes: readonly Change[]): ApplyResult {
  let current = content;
  const results = changes.map((change): ChangeResult => {
    const doc: JsonObject = structuredClone(current);
    if (!applyOne(doc, change)) return "OUTDATED";
    const parsed = ResumeContent.safeParse(doc);
    if (!parsed.success) return "OUTDATED";
    current = parsed.data;
    return "APPLIED";
  });
  return { content: current, results };
}

export function applySuggestion(
  content: ResumeContent,
  changes: readonly Change[],
): { content: ResumeContent; status: ChangeResult } {
  const { content: next, results } = applyChanges(content, changes);
  return results.every((r) => r === "APPLIED")
    ? { content: next, status: "APPLIED" }
    : { content, status: "OUTDATED" };
}

function applyOne(doc: JsonObject, change: Change): boolean {
  const index = indexTree(doc);
  switch (change.op) {
    case "SET":
      return set(index.get(change.target), change.field, change.from, change.to);
    case "INSERT": {
      const parent = index.get(change.parent);
      if (!parent) return false;
      const list = childList(parent, change.kind);
      if (!list) return false;
      if (change.kind === "SKILL" && hasSkill(list, change.node.name)) return true;
      return insertAfter(list, change.after, withIds(change.kind, change.node));
    }
    case "REMOVE": {
      const target = index.get(change.target);
      if (!target?.siblings) return false;
      target.siblings.splice(target.siblings.indexOf(target.node), 1);
      return true;
    }
    case "HIDE":
    case "SHOW": {
      const target = index.get(change.target);
      if (!target?.siblings) return false;
      target.node.hidden = change.op === "HIDE";
      return true;
    }
    case "MOVE": {
      const target = index.get(change.target);
      const parent = index.get(change.parent);
      if (!target?.siblings || !parent || target.kind === "ROOT" || target.kind === "BASICS") {
        return false;
      }
      const list = childList(parent, target.kind);
      if (!list || change.after === change.target) return false;
      target.siblings.splice(target.siblings.indexOf(target.node), 1);
      return insertAfter(list, change.after, target.node);
    }
  }
}

function set(target: Located | undefined, field: string, from: Json, to: Json): boolean {
  if (!target || !SET_FIELDS[target.kind].includes(field)) return false;
  if (!deepEqual(target.node[field] ?? null, from)) return false;
  target.node[field] = to;
  return true;
}

function childList(parent: Located, kind: NodeKind): Json[] | null {
  const field = slotField(parent.kind, parent.node, kind);
  if (!field) return null;
  const list = parent.node[field] ?? [];
  if (!Array.isArray(list)) return null;
  parent.node[field] = list;
  return list;
}

function insertAfter(list: Json[], after: string | null, node: JsonObject): boolean {
  if (after === null) {
    list.unshift(node);
    return true;
  }
  const at = list.findIndex((child) => isObject(child) && child.id === after);
  if (at < 0) return false;
  list.splice(at + 1, 0, node);
  return true;
}

function hasSkill(list: Json[], name: Json | undefined): boolean {
  if (typeof name !== "string") return false;
  const wanted = name.trim().toLowerCase();
  return list.some(
    (skill) =>
      isObject(skill) &&
      typeof skill.name === "string" &&
      skill.name.trim().toLowerCase() === wanted,
  );
}

export function deepEqual(a: Json, b: Json): boolean {
  if (a === b) return true;
  if (Array.isArray(a) || Array.isArray(b)) {
    return (
      Array.isArray(a) &&
      Array.isArray(b) &&
      a.length === b.length &&
      a.every((value, i) => deepEqual(value, b[i]))
    );
  }
  if (!isObject(a) || !isObject(b)) return false;
  const keys = Object.keys(a);
  return (
    keys.length === Object.keys(b).length &&
    keys.every((key) => key in b && deepEqual(a[key], b[key]))
  );
}
