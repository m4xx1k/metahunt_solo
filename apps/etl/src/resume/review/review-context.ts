import { sql } from "drizzle-orm";

import type { DrizzleDB } from "@metahunt/database";
import { findPlaceholders, type ResumeContent } from "@metahunt/resume";

import { uuidArray } from "../../platform/shared/sql";

import type { VacancySnapshot } from "./vacancy-source";

const IMPLIED_NPMI_FLOOR = 0.1;

export interface SkillCoverage {
  present: string[];
  mentionedInText: string[];
  adjacent: { skill: string; oftenPairedWith: string }[];
  missing: { skill: string; required: boolean }[];
}

export interface ReviewContext {
  pageCount: number;
  pageTarget: string;
  unfilledPlaceholders: string[];
  skillCoverage?: SkillCoverage;
}

export async function buildReviewContext(
  db: DrizzleDB,
  content: ResumeContent,
  pageCount: number,
  vacancy: VacancySnapshot | null,
): Promise<ReviewContext> {
  return {
    pageCount,
    pageTarget: "1 page up to MIDDLE, at most 2 pages from SENIOR",
    unfilledPlaceholders: findPlaceholders(content).map((p) => `${p.name} (${p.nodeId})`),
    skillCoverage: vacancy?.skills.length ? await coverage(db, content, vacancy) : undefined,
  };
}

async function coverage(
  db: DrizzleDB,
  content: ResumeContent,
  vacancy: VacancySnapshot,
): Promise<SkillCoverage> {
  const held = heldSkillIds(content);
  const text = JSON.stringify(content).toLowerCase();
  const result: SkillCoverage = { present: [], mentionedInText: [], adjacent: [], missing: [] };
  const unmatched = [];
  for (const skill of vacancy.skills) {
    if (held.has(skill.nodeId)) result.present.push(skill.name);
    else if (mentions(text, skill.name)) result.mentionedInText.push(skill.name);
    else unmatched.push(skill);
  }
  const implied = await impliedBy(
    db,
    unmatched.map((s) => s.nodeId),
    [...held],
  );
  for (const skill of unmatched) {
    const by = implied.get(skill.nodeId);
    if (by) result.adjacent.push({ skill: skill.name, oftenPairedWith: by });
    else result.missing.push({ skill: skill.name, required: skill.required });
  }
  return result;
}

function heldSkillIds(content: ResumeContent): Set<string> {
  const ids = new Set<string>();
  for (const section of content.sections) {
    for (const item of section.items) {
      const refs = [
        ...("stack" in item ? item.stack : []),
        ...("skills" in item ? item.skills : []),
      ];
      for (const ref of refs) if (ref.nodeId) ids.add(ref.nodeId);
    }
  }
  return ids;
}

function mentions(text: string, skill: string): boolean {
  const escaped = skill.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(^|[^a-z0-9])${escaped}($|[^a-z0-9])`).test(text);
}

async function impliedBy(
  db: DrizzleDB,
  targets: string[],
  held: string[],
): Promise<Map<string, string>> {
  if (!targets.length || !held.length) return new Map();
  const rows = await db
    .execute<{ target: string; implied_by: string }>(
      sql`
      SELECT DISTINCT ON (t.id) t.id AS target, n.canonical_name AS implied_by
      FROM unnest(${uuidArray(targets)}) AS t(id)
      JOIN node_skill_cooc x ON (x.a_id = t.id AND x.b_id = ANY(${uuidArray(held)}))
                             OR (x.b_id = t.id AND x.a_id = ANY(${uuidArray(held)}))
      JOIN nodes n ON n.id = CASE WHEN x.a_id = t.id THEN x.b_id ELSE x.a_id END
      WHERE x.npmi >= ${IMPLIED_NPMI_FLOOR}
      ORDER BY t.id, x.npmi DESC`,
    )
    .then((r) => r.rows);
  return new Map(rows.map((r) => [r.target, r.implied_by]));
}

// Name and contacts never reach the reviewer: not needed to judge content, and they bias models.
export function resumeForReview(content: ResumeContent): string {
  const basics = { ...content.basics, name: undefined, contacts: undefined };
  return JSON.stringify({ ...content, basics }, null, 1);
}
