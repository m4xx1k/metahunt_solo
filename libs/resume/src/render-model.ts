import { ResumeContent } from "./content";
import { isObject, type Json, type JsonObject } from "./tree";

export function stripHidden(content: ResumeContent): ResumeContent {
  const doc: JsonObject = structuredClone(content);
  const sections = Array.isArray(doc.sections) ? doc.sections : [];
  doc.sections = sections
    .map(prune)
    .filter((s) => isObject(s) && Array.isArray(s.items) && s.items.length > 0);
  return ResumeContent.parse(prune(doc));
}

function prune(value: Json): Json {
  if (Array.isArray(value)) {
    return value.filter((entry) => !(isObject(entry) && entry.hidden === true)).map(prune);
  }
  if (!isObject(value)) return value;
  return Object.fromEntries(Object.entries(value).map(([key, child]) => [key, prune(child)]));
}
