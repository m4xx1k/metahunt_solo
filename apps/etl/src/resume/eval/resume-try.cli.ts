/**
 * Local quality spike for resume tailoring. Reads the DB, never writes it.
 *
 *   node dist/resume/eval/resume-try.cli.js parse  <cv.pdf|dir>
 *   node dist/resume/eval/resume-try.cli.js audit  <cv.pdf>
 *   node dist/resume/eval/resume-try.cli.js tailor <cv.pdf> <vacancyId|url|jd.txt> [--focus "..."]
 *   flags: --model <openai model> (default RESUME_MODEL), --threshold 0.7, --fresh (re-parse)
 *
 * Output goes to .private/resume-evals/ — CVs are real people's documents.
 */

import "reflect-metadata";

import { createHash } from "node:crypto";
import { mkdir, readFile, readdir, stat, writeFile } from "node:fs/promises";
import { basename, extname, join, resolve } from "node:path";

import { ClientRegistry, Collector } from "@boundaryml/baml";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

import { schema, type DrizzleDB } from "@metahunt/database";
import { DEFAULT_DESIGN, applySuggestion, type ResumeContent } from "@metahunt/resume";

import { extractText } from "../../03-discovery/cv/text-extract";
import { b, ResumeReviewKind, type ParsedResume } from "../../baml_client";
import { describeDbTarget } from "../../platform/config/db-target";
import { parsedToContent } from "../import/parsed-resume.mapper";
import { renderResume } from "../render/typst-renderer";
import { buildReviewContext, resumeForReview } from "../review/review-context";
import { checkSuggestions } from "../review/review-suggestions";
import { loadVacancy, vacancyForPrompt, type VacancySnapshot } from "../review/vacancy-source";
import { SkillCatalog } from "../taxonomy/skill-catalog";

import { suggestionsReport } from "./suggestions-report";

const REPO_ROOT = resolve(__dirname, "../../../../..");
const OUT_ROOT = join(REPO_ROOT, ".private/resume-evals");
const MAX_CV_CHARS = 40_000;

interface Options {
  model: string;
  threshold: number;
  fresh: boolean;
  focus: string | null;
}

interface CallUsage {
  step: string;
  model: string;
  inputTokens: number | null;
  outputTokens: number | null;
  ms: number | null;
}

class Session {
  readonly usage: CallUsage[] = [];
  private readonly registry = new ClientRegistry();

  constructor(
    readonly db: DrizzleDB,
    readonly skills: SkillCatalog,
    readonly options: Options,
  ) {
    this.registry.addLlmClient("ResumeEval", "openai", {
      model: options.model,
      api_key: process.env.OPENAI_API_KEY,
    });
    this.registry.setPrimary("ResumeEval");
  }

  call(step: string) {
    const collector = new Collector(step);
    return {
      opts: { clientRegistry: this.registry, collector },
      done: () =>
        this.usage.push({
          step,
          model: this.options.model,
          inputTokens: collector.usage.inputTokens,
          outputTokens: collector.usage.outputTokens,
          ms: collector.last?.timing?.durationMs ?? null,
        }),
    };
  }
}

async function main(): Promise<void> {
  const { positional, options } = parseArgs(process.argv.slice(2));
  const [command, cvPath, vacancyRef] = positional;
  if (!command || !cvPath || (command === "tailor" && !vacancyRef)) {
    console.error("Usage: resume-try parse|audit|tailor <cv> [vacancy] [--model m] [--focus text]");
    process.exit(2);
  }
  console.log(
    `target: ${describeDbTarget(process.env.DATABASE_URL).label} · model: ${options.model}`,
  );
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  try {
    const db = drizzle(pool, { schema }) as unknown as DrizzleDB;
    const session = new Session(db, await SkillCatalog.load(db), options);
    if (command === "parse") {
      for (const cv of await cvFiles(cvPath)) await runParse(session, cv);
    } else if (command === "audit") {
      await runReview(session, cvPath, null);
    } else if (command === "tailor") {
      await runReview(session, cvPath, await loadVacancy(db, vacancyRef));
    } else {
      throw new Error(`unknown command ${command}`);
    }
  } finally {
    await pool.end();
  }
}

async function runParse(session: Session, cvPath: string): Promise<void> {
  const out = await outDir(`parse-${slug(basename(cvPath, extname(cvPath)))}`);
  const content = await masterFrom(session, cvPath);
  const { pdf, pageCount } = await renderResume(content, DEFAULT_DESIGN);
  await writeFile(join(out, "master.json"), JSON.stringify(content, null, 2));
  await writeFile(join(out, "master.pdf"), pdf);
  await writeFile(join(out, "usage.json"), JSON.stringify(session.usage, null, 2));
  console.log(`${basename(cvPath)} → ${out} · ${stats(content)} · ${pageCount} page(s)`);
}

async function runReview(
  session: Session,
  cvPath: string,
  vacancy: VacancySnapshot | null,
): Promise<void> {
  const name = vacancy ? `tailor-${slug(vacancy.title)}` : "audit";
  const out = await outDir(`${name}-${slug(basename(cvPath, extname(cvPath)))}`);
  const master = await masterFrom(session, cvPath);
  const rendered = await renderResume(master, DEFAULT_DESIGN);
  await writeFile(join(out, "master.json"), JSON.stringify(master, null, 2));
  await writeFile(join(out, "master.pdf"), rendered.pdf);
  if (vacancy) await writeFile(join(out, "vacancy.json"), JSON.stringify(vacancy, null, 2));

  const context = await buildReviewContext(session.db, master, rendered.pageCount, vacancy);
  const kind = vacancy ? ResumeReviewKind.TAILOR : ResumeReviewKind.AUDIT;
  console.log(`reviewing (${kind}) — ${stats(master)}`);
  const call = session.call(`review-${kind.toLowerCase()}`);
  const review = await b.ReviewResume(
    kind,
    resumeForReview(master),
    JSON.stringify(context, null, 1),
    vacancy ? vacancyForPrompt(vacancy) : null,
    session.options.focus,
    call.opts,
  );
  call.done();

  const grounding = JSON.stringify(master) + (vacancy ? vacancyForPrompt(vacancy) : "");
  const suggestions = checkSuggestions(master, review.suggestions, session.skills, grounding);
  let tailored = master;
  const applied = new Set<number>();
  for (const s of suggestions) {
    if (s.confidence < session.options.threshold || !s.changes.length) continue;
    const result = applySuggestion(tailored, s.changes);
    if (result.status === "APPLIED") {
      tailored = result.content;
      applied.add(s.ordinal);
    }
  }
  const tailoredPdf = await renderResume(tailored, DEFAULT_DESIGN);

  await writeFile(join(out, "review.raw.json"), JSON.stringify(review, null, 2));
  await writeFile(join(out, "suggestions.json"), JSON.stringify(suggestions, null, 2));
  await writeFile(
    join(out, `${vacancy ? "tailored" : "audited"}.json`),
    JSON.stringify(tailored, null, 2),
  );
  await writeFile(join(out, `${vacancy ? "tailored" : "audited"}.pdf`), tailoredPdf.pdf);
  await writeFile(
    join(out, "suggestions.md"),
    suggestionsReport({
      content: master,
      review,
      suggestions,
      applied,
      context: { ...context, pageCount: tailoredPdf.pageCount },
      vacancy,
      threshold: session.options.threshold,
    }),
  );
  await writeFile(join(out, "usage.json"), JSON.stringify(session.usage, null, 2));
  console.log(
    `${suggestions.length} suggestions (${review.suggestions.length} from the model), ` +
      `${applied.size} applied · pages ${rendered.pageCount} → ${tailoredPdf.pageCount}\n→ ${out}`,
  );
}

async function masterFrom(session: Session, cvPath: string): Promise<ResumeContent> {
  const file = await readFile(cvPath);
  const cacheKey = createHash("sha256").update(file).update(session.options.model).digest("hex");
  const cachePath = join(OUT_ROOT, "cache", `parse-${cacheKey.slice(0, 16)}.json`);
  let parsed: ParsedResume;
  if (!session.options.fresh && (await exists(cachePath))) {
    parsed = JSON.parse(await readFile(cachePath, "utf8")) as ParsedResume;
  } else {
    const text = (await extractText(file)).trim();
    if (!text) throw new Error(`${cvPath}: no text layer`);
    if (text.length > MAX_CV_CHARS) throw new Error(`${cvPath}: too long (${text.length} chars)`);
    console.log(`parsing ${basename(cvPath)} (${text.length} chars)…`);
    const call = session.call("parse");
    parsed = await b.ParseResume(text, session.skills.promptList, call.opts);
    call.done();
    await mkdir(join(OUT_ROOT, "cache"), { recursive: true });
    await writeFile(cachePath, JSON.stringify(parsed, null, 2));
  }
  if (!parsed.isResume) throw new Error(`${cvPath}: the model says this is not a resume`);
  const content = parsedToContent(parsed, session.skills);
  if (!content.success) {
    throw new Error(`${cvPath}: parsed resume fails the schema: ${content.error.message}`);
  }
  return content.data;
}

function stats(content: ResumeContent): string {
  const counts = content.sections.map((s) => {
    const bullets = s.items.reduce((n, i) => n + ("bullets" in i ? i.bullets.length : 0), 0);
    return `${s.type.toLowerCase()} ${s.items.length}${bullets ? `/${bullets}b` : ""}`;
  });
  return counts.join(", ");
}

async function cvFiles(path: string): Promise<string[]> {
  if (!(await stat(path)).isDirectory()) return [path];
  const entries = await readdir(path, { recursive: true });
  return entries.filter((e) => e.toLowerCase().endsWith(".pdf")).map((e) => join(path, e));
}

async function outDir(name: string): Promise<string> {
  const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, "");
  const dir = join(OUT_ROOT, `${stamp}-${name}`);
  await mkdir(dir, { recursive: true });
  return dir;
}

function slug(text: string): string {
  return (
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 40) || "x"
  );
}

async function exists(path: string): Promise<boolean> {
  return stat(path).then(
    () => true,
    () => false,
  );
}

function parseArgs(argv: string[]): { positional: string[]; options: Options } {
  const positional: string[] = [];
  const flags = new Map<string, string>();
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--fresh") flags.set("fresh", "1");
    else if (arg.startsWith("--")) flags.set(arg.slice(2), argv[++i] ?? "");
    else positional.push(arg);
  }
  const model = flags.get("model") ?? process.env.RESUME_MODEL;
  if (!model) throw new Error("RESUME_MODEL is not set and no --model given");
  return {
    positional,
    options: {
      model,
      threshold: Number(flags.get("threshold") ?? 0.7),
      fresh: flags.has("fresh"),
      focus: flags.get("focus") ?? null,
    },
  };
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
