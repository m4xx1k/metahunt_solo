import { contentFromDraft, type JsonObject, type SectionType } from "@metahunt/resume";

import type {
  ParsedResume,
  ResumeDate,
  ResumeEntryDraft,
  ResumeOtherSection,
  ResumePeriod,
  ResumeSectionKind,
} from "../../baml_client";
import type { SkillCatalog } from "../taxonomy/skill-catalog";

const SECTION_KINDS: SectionType[] = [
  "EXPERIENCE",
  "PROJECTS",
  "EDUCATION",
  "SKILLS",
  "CERTIFICATIONS",
  "LANGUAGES",
  "AWARDS",
  "PUBLICATIONS",
  "VOLUNTEERING",
  "CUSTOM",
];

export function parsedToContent(parsed: ParsedResume, skills: SkillCatalog) {
  const sections = orderedKinds(parsed.sectionOrder).flatMap((kind) =>
    sectionsOf(kind, parsed, skills),
  );
  return contentFromDraft({
    basics: {
      name: parsed.name,
      headline: parsed.headline,
      summary: parsed.summary ?? null,
      location:
        parsed.city || parsed.country
          ? { city: parsed.city ?? null, country: parsed.country ?? null }
          : null,
      contacts: parsed.contacts.map((c) => ({ type: c.type, value: c.value, label: null })),
    },
    sections,
  });
}

function orderedKinds(order: ResumeSectionKind[]): SectionType[] {
  return [...new Set<SectionType>([...order, ...SECTION_KINDS])];
}

function sectionsOf(kind: SectionType, p: ParsedResume, skills: SkillCatalog): JsonObject[] {
  const section = (items: JsonObject[]): JsonObject[] =>
    items.length ? [{ type: kind, title: null, items }] : [];
  switch (kind) {
    case "EXPERIENCE":
      return section(
        p.experience.map((e) => ({
          organization: e.organization,
          organizationUrl: e.organizationUrl ?? null,
          role: e.role,
          employmentType: e.employmentType ?? null,
          location: e.location ?? null,
          workFormat: e.workFormat ?? null,
          period: period(e.period),
          context: e.context ?? null,
          stack: skillRefs(e.stack, skills),
          bullets: bullets(e.bullets),
        })),
      );
    case "PROJECTS":
      return section(
        p.projects.map((pr) => ({
          name: pr.name,
          role: pr.role ?? null,
          url: pr.url ?? null,
          period: period(pr.period),
          context: pr.context ?? null,
          stack: skillRefs(pr.stack, skills),
          bullets: bullets(pr.bullets),
        })),
      );
    case "EDUCATION":
      return section(
        p.education.map((ed) => ({
          institution: ed.institution,
          degree: ed.degree ?? null,
          field: ed.field ?? null,
          period: period(ed.period),
          grade: ed.grade ?? null,
          bullets: bullets(ed.bullets),
        })),
      );
    case "SKILLS":
      return section(
        p.skillGroups.map((g) => ({ name: g.name, skills: skillRefs(g.skills, skills) })),
      );
    case "CERTIFICATIONS":
      return section(
        p.certifications.map((c) => ({
          name: c.name,
          issuer: c.issuer ?? null,
          issuedOn: date(c.issuedOn),
          url: c.url ?? null,
          credentialId: null,
        })),
      );
    case "LANGUAGES":
      return section(p.languages.map((l) => ({ language: l.language, level: l.level })));
    case "CUSTOM":
      return p.other
        .filter((o) => kindOf(o) === "CUSTOM" && o.items.length)
        .map((o) => ({ type: "CUSTOM", title: o.title, items: o.items.map(entry) }));
    default: {
      const matching = p.other.filter((o) => kindOf(o) === kind);
      return section(matching.flatMap((o) => o.items.map(entry)));
    }
  }
}

function kindOf(section: ResumeOtherSection): SectionType {
  return section.kind;
}

function entry(e: ResumeEntryDraft): JsonObject {
  return {
    title: e.title,
    subtitle: e.subtitle ?? null,
    period: period(e.period),
    url: e.url ?? null,
    bullets: bullets(e.bullets),
  };
}

function bullets(lines: string[]): JsonObject[] {
  return lines
    .map((text) => text.trim())
    .filter(Boolean)
    .map((text) => ({ text }));
}

function skillRefs(names: string[], skills: SkillCatalog): JsonObject[] {
  const seen = new Set<string>();
  const refs: JsonObject[] = [];
  for (const raw of names) {
    const name = raw.trim();
    const key = name.toLowerCase();
    if (!name || seen.has(key)) continue;
    seen.add(key);
    refs.push({ name, nodeId: skills.resolve(name) });
  }
  return refs;
}

function date(d: ResumeDate | null | undefined): JsonObject | null {
  if (!d || !Number.isInteger(d.year)) return null;
  const month = d.month && d.month >= 1 && d.month <= 12 ? d.month : null;
  return { year: d.year, month };
}

function period(p: ResumePeriod | null | undefined): JsonObject | null {
  const start = date(p?.start);
  if (!p || !start) return null;
  const end = p.ongoing ? "PRESENT" : (date(p.end) ?? start);
  return { start, end };
}
