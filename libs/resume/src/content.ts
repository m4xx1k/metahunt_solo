import { z } from "zod";

import { ID_PREFIX, idPattern, BASICS_ID } from "./ids";

export const MAX_TEXT = 2000;
export const MAX_DOCUMENT_BYTES = 200_000;

const text = z.string().trim().max(MAX_TEXT);
const optionalText = text.nullable().default(null);

export const PartialDate = z.object({
  year: z.number().int().min(1950).max(2100),
  month: z.number().int().min(1).max(12).nullable(),
});

export const Period = z
  .object({ start: PartialDate, end: z.union([PartialDate, z.literal("PRESENT")]) })
  .refine((p) => p.end === "PRESENT" || monthIndex(p.end) >= monthIndex(p.start), {
    message: "period ends before it starts",
  });

export const ContactType = z.enum([
  "EMAIL",
  "PHONE",
  "TELEGRAM",
  "LINKEDIN",
  "GITHUB",
  "WEBSITE",
  "PORTFOLIO",
  "OTHER",
]);

export const WorkFormat = z.enum(["REMOTE", "OFFICE", "HYBRID"]);
export const LanguageLevel = z.enum(["A1", "A2", "B1", "B2", "C1", "C2", "NATIVE"]);

const node = <P extends keyof typeof ID_PREFIX>(kind: P) => ({
  id: z.string().regex(idPattern(ID_PREFIX[kind])),
  hidden: z.boolean().default(false),
});

export const Bullet = z.object({ ...node("BULLET"), text: text.min(1) });

export const SkillRef = z.object({
  ...node("SKILL"),
  name: text.min(1),
  nodeId: z.string().uuid().nullable().default(null),
});

export const Contact = z.object({
  ...node("CONTACT"),
  type: ContactType,
  value: text.min(1),
  label: optionalText,
});

export const ExperienceItem = z.object({
  ...node("EXPERIENCE"),
  organization: text.min(1),
  organizationUrl: optionalText,
  role: text.min(1),
  employmentType: optionalText,
  location: optionalText,
  workFormat: WorkFormat.nullable().default(null),
  period: Period.nullable().default(null),
  context: optionalText,
  stack: z.array(SkillRef).default([]),
  bullets: z.array(Bullet).default([]),
});

export const ProjectItem = z.object({
  ...node("PROJECT"),
  name: text.min(1),
  role: optionalText,
  url: optionalText,
  period: Period.nullable().default(null),
  context: optionalText,
  stack: z.array(SkillRef).default([]),
  bullets: z.array(Bullet).default([]),
});

export const EducationItem = z.object({
  ...node("EDUCATION"),
  institution: text.min(1),
  degree: optionalText,
  field: optionalText,
  period: Period.nullable().default(null),
  grade: optionalText,
  bullets: z.array(Bullet).default([]),
});

export const SkillGroupItem = z.object({
  ...node("SKILL_GROUP"),
  name: text.min(1),
  skills: z.array(SkillRef).default([]),
});

export const CertificationItem = z.object({
  ...node("CERTIFICATION"),
  name: text.min(1),
  issuer: optionalText,
  issuedOn: PartialDate.nullable().default(null),
  url: optionalText,
  credentialId: optionalText,
});

export const LanguageItem = z.object({
  ...node("LANGUAGE"),
  language: text.min(1),
  level: LanguageLevel,
});

export const EntryItem = z.object({
  ...node("ENTRY"),
  title: text.min(1),
  subtitle: optionalText,
  period: Period.nullable().default(null),
  url: optionalText,
  bullets: z.array(Bullet).default([]),
});

const sectionBase = { ...node("SECTION"), title: optionalText };

export const Section = z.discriminatedUnion("type", [
  z.object({ ...sectionBase, type: z.literal("EXPERIENCE"), items: z.array(ExperienceItem) }),
  z.object({ ...sectionBase, type: z.literal("PROJECTS"), items: z.array(ProjectItem) }),
  z.object({ ...sectionBase, type: z.literal("EDUCATION"), items: z.array(EducationItem) }),
  z.object({ ...sectionBase, type: z.literal("SKILLS"), items: z.array(SkillGroupItem) }),
  z.object({
    ...sectionBase,
    type: z.literal("CERTIFICATIONS"),
    items: z.array(CertificationItem),
  }),
  z.object({ ...sectionBase, type: z.literal("LANGUAGES"), items: z.array(LanguageItem) }),
  z.object({
    ...sectionBase,
    type: z.enum(["AWARDS", "PUBLICATIONS", "VOLUNTEERING", "CUSTOM"]),
    items: z.array(EntryItem),
  }),
]);

export const SectionType = z.enum([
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
]);

export const Basics = z.object({
  id: z.literal(BASICS_ID).default(BASICS_ID),
  name: text,
  headline: text,
  summary: optionalText,
  location: z.object({ city: optionalText, country: optionalText }).nullable().default(null),
  contacts: z.array(Contact).default([]),
});

export const ResumeContent = z
  .object({
    schemaVersion: z.literal(1),
    language: z.literal("en"),
    basics: Basics,
    sections: z.array(Section),
  })
  .superRefine((content, ctx) => {
    for (const issue of documentIssues(content)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: issue });
    }
  });

export const ResumeDesign = z.object({
  template: z.literal("classic"),
  accent: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  font: z.enum(["inter", "roboto", "source-serif"]),
  fontScale: z.number().min(0.85).max(1.15),
  density: z.enum(["COMPACT", "REGULAR", "AIRY"]),
  pageSize: z.enum(["A4", "LETTER"]),
  dateFormat: z.enum(["MMM YYYY", "MM/YYYY", "YYYY"]),
  showStack: z.boolean(),
});

export type PartialDate = z.infer<typeof PartialDate>;
export type Period = z.infer<typeof Period>;
export type ContactType = z.infer<typeof ContactType>;
export type Bullet = z.infer<typeof Bullet>;
export type SkillRef = z.infer<typeof SkillRef>;
export type Contact = z.infer<typeof Contact>;
export type ExperienceItem = z.infer<typeof ExperienceItem>;
export type ProjectItem = z.infer<typeof ProjectItem>;
export type EducationItem = z.infer<typeof EducationItem>;
export type SkillGroupItem = z.infer<typeof SkillGroupItem>;
export type CertificationItem = z.infer<typeof CertificationItem>;
export type LanguageItem = z.infer<typeof LanguageItem>;
export type EntryItem = z.infer<typeof EntryItem>;
export type Section = z.infer<typeof Section>;
export type SectionType = z.infer<typeof SectionType>;
export type Item = Section["items"][number];
export type Basics = z.infer<typeof Basics>;
export type ResumeContent = z.infer<typeof ResumeContent>;
export type ResumeDesign = z.infer<typeof ResumeDesign>;

export const DEFAULT_DESIGN: ResumeDesign = {
  template: "classic",
  accent: "#1f4e79",
  font: "inter",
  fontScale: 1,
  density: "REGULAR",
  pageSize: "A4",
  dateFormat: "MMM YYYY",
  showStack: true,
};

export function monthIndex(date: PartialDate): number {
  return date.year * 12 + (date.month ?? 1) - 1;
}

function documentIssues(content: ResumeContent): string[] {
  const issues: string[] = [];
  const seen = new Set<string>();
  const visit = (id: string): void => {
    if (seen.has(id)) issues.push(`duplicate id ${id}`);
    seen.add(id);
  };
  const sectionTypes = new Set<string>();
  for (const contact of content.basics.contacts) visit(contact.id);
  for (const section of content.sections) {
    visit(section.id);
    if (section.type !== "CUSTOM" && sectionTypes.has(section.type)) {
      issues.push(`more than one ${section.type} section`);
    }
    sectionTypes.add(section.type);
    for (const item of section.items) {
      visit(item.id);
      for (const child of [
        ...("bullets" in item ? item.bullets : []),
        ...("stack" in item ? item.stack : []),
        ...("skills" in item ? item.skills : []),
      ]) {
        visit(child.id);
      }
    }
  }
  if (new TextEncoder().encode(JSON.stringify(content)).length > MAX_DOCUMENT_BYTES) {
    issues.push("document exceeds 200 KB");
  }
  return issues;
}
