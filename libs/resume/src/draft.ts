import { ResumeContent } from "./content";
import { BASICS_ID } from "./ids";
import { isObject, withIds, type JsonObject } from "./tree";

// A draft is content as the model returns it: no ids, no hidden flags.
export function contentFromDraft(draft: JsonObject) {
  const basics = isObject(draft.basics) ? draft.basics : {};
  const contacts = Array.isArray(basics.contacts) ? basics.contacts : [];
  const sections = Array.isArray(draft.sections) ? draft.sections : [];
  return ResumeContent.safeParse({
    schemaVersion: 1,
    language: "en",
    basics: {
      ...basics,
      id: BASICS_ID,
      contacts: contacts.filter(isObject).map((c) => withIds("CONTACT", c)),
    },
    sections: sections.filter(isObject).map((s) => withIds("SECTION", s)),
  });
}
