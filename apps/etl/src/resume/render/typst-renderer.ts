import { execFile } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";

import { stripHidden, type ResumeContent, type ResumeDesign } from "@metahunt/resume";

const run = promisify(execFile);

const TEMPLATES_DIR = join(__dirname, "templates");
const COMPILE_TIMEOUT_MS = 10_000;
const MAX_PDF_BYTES = 20 * 1024 * 1024;
const PDF_PAGE = /\/Type\s*\/Page[^s]/g;

export interface RenderedPdf {
  pdf: Buffer;
  pageCount: number;
}

export async function renderResume(
  content: ResumeContent,
  design: ResumeDesign,
): Promise<RenderedPdf> {
  const dir = await mkdtemp(join(tmpdir(), "resume-render-"));
  try {
    const data = join(dir, "data.json");
    await writeFile(data, JSON.stringify({ content: stripHidden(content), design }));
    const { stdout } = await run(
      "typst",
      [
        "compile",
        "--root",
        "/",
        "--input",
        `data=${data}`,
        join(TEMPLATES_DIR, `${design.template}.typ`),
        "-",
      ],
      { encoding: "buffer", timeout: COMPILE_TIMEOUT_MS, maxBuffer: MAX_PDF_BYTES },
    );
    return { pdf: stdout, pageCount: stdout.toString("latin1").match(PDF_PAGE)?.length ?? 0 };
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
