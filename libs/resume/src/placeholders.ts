import { Change as ChangeSchema, type Change } from "./changes";
import type { ResumeContent } from "./content";
import { isObject, type Json } from "./tree";

export const PLACEHOLDER = /\[\[([a-z_]+)\]\]/g;

export interface PlaceholderRef {
  nodeId: string;
  field: string;
  name: string;
}

export function findPlaceholders(content: ResumeContent): PlaceholderRef[] {
  const found: PlaceholderRef[] = [];
  const doc: Json = content;
  collect(doc, "basics", found);
  return found;
}

function collect(value: Json, nodeId: string, found: PlaceholderRef[]): void {
  if (Array.isArray(value)) {
    for (const entry of value) collect(entry, nodeId, found);
    return;
  }
  if (!isObject(value)) return;
  const id = typeof value.id === "string" ? value.id : nodeId;
  for (const [field, child] of Object.entries(value)) {
    if (typeof child === "string") {
      for (const match of child.matchAll(PLACEHOLDER)) {
        found.push({ nodeId: id, field, name: match[1] });
      }
    } else {
      collect(child, id, found);
    }
  }
}

export function fillPlaceholders(
  changes: readonly Change[],
  inputs: Record<string, string>,
): Change[] {
  return changes.map((change) => ChangeSchema.parse(fill(change, inputs)));
}

function fill(value: Json, inputs: Record<string, string>): Json {
  if (typeof value === "string") {
    return value.replace(PLACEHOLDER, (token, name: string) => inputs[name]?.trim() || token);
  }
  if (Array.isArray(value)) return value.map((entry) => fill(entry, inputs));
  if (!isObject(value)) return value;
  return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, fill(v, inputs)]));
}
