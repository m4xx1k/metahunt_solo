import { readFile } from "node:fs/promises";

import { sql } from "drizzle-orm";

import type { DrizzleDB } from "@metahunt/database";

export interface VacancySkill {
  nodeId: string;
  name: string;
  required: boolean;
}

export interface VacancySnapshot {
  id: string | null;
  title: string;
  company: string | null;
  url: string | null;
  description: string;
  skills: VacancySkill[];
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// `ref` is a vacancy id, a vacancy URL already in the DB, a URL to fetch, or a text file.
export async function loadVacancy(db: DrizzleDB, ref: string): Promise<VacancySnapshot> {
  if (UUID.test(ref)) return byId(db, ref);
  if (/^https?:\/\//.test(ref)) {
    const [row] = await db
      .execute<{ id: string }>(
        sql`
      SELECT v.id FROM vacancies v JOIN rss_records r ON r.id = v.last_rss_record_id
      WHERE r.link = ${ref} LIMIT 1`,
      )
      .then((r) => r.rows);
    if (row) return byId(db, row.id);
    const html = await fetch(ref).then((res) => res.text());
    return fromText(htmlToText(html), ref);
  }
  return fromText(await readFile(ref, "utf8"), null);
}

async function byId(db: DrizzleDB, id: string): Promise<VacancySnapshot> {
  const [vacancy] = await db
    .execute<{
      title: string;
      description: string | null;
      company: string | null;
      url: string | null;
    }>(
      sql`
      SELECT v.title, v.description, c.name AS company, r.link AS url
      FROM vacancies v
      LEFT JOIN companies c ON c.id = v.company_id
      LEFT JOIN rss_records r ON r.id = v.last_rss_record_id
      WHERE v.id = ${id}::uuid`,
    )
    .then((r) => r.rows);
  if (!vacancy) throw new Error(`vacancy ${id} not found`);
  const skills = await db
    .execute<{ node_id: string; name: string; is_required: boolean }>(
      sql`
      SELECT vn.node_id, n.canonical_name AS name, vn.is_required
      FROM vacancy_nodes vn JOIN nodes n ON n.id = vn.node_id AND n.type = 'SKILL'
      WHERE vn.vacancy_id = ${id}::uuid
      ORDER BY vn.is_required DESC, n.canonical_name`,
    )
    .then((r) => r.rows);
  return {
    id,
    title: vacancy.title,
    company: vacancy.company,
    url: vacancy.url,
    description: htmlToText(vacancy.description ?? ""),
    skills: skills.map((s) => ({ nodeId: s.node_id, name: s.name, required: s.is_required })),
  };
}

function fromText(text: string, url: string | null): VacancySnapshot {
  const description = text.trim();
  return {
    id: null,
    title: description.split("\n")[0].slice(0, 200),
    company: null,
    url,
    description,
    skills: [],
  };
}

export function htmlToText(html: string): string {
  return html
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, "")
    .replace(/<(br|\/p|\/li|\/h\d|\/div)\s*\/?>/gi, "\n")
    .replace(/<li[^>]*>/gi, "- ")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n+/g, "\n\n")
    .trim();
}

export function vacancyForPrompt(v: VacancySnapshot): string {
  return [`Title: ${v.title}`, v.company && `Company: ${v.company}`, "", v.description]
    .filter((line) => line !== null)
    .join("\n");
}
