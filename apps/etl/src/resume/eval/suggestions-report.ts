import type { Change, ResumeContent } from "@metahunt/resume";

import type { ResumeReview } from "../../baml_client";
import type { ReviewContext } from "../review/review-context";
import type { CheckedSuggestion } from "../review/review-suggestions";
import type { VacancySnapshot } from "../review/vacancy-source";

export function suggestionsReport(input: {
  content: ResumeContent;
  review: ResumeReview;
  suggestions: CheckedSuggestion[];
  applied: Set<number>;
  context: ReviewContext;
  vacancy: VacancySnapshot | null;
  threshold: number;
}): string {
  const { content, review, suggestions, applied, context, vacancy, threshold } = input;
  const labels = nodeLabels(content);
  const lines = [
    `# ${vacancy ? `Tailor → ${vacancy.title}${vacancy.company ? ` @ ${vacancy.company}` : ""}` : "Audit"}`,
    "",
    vacancy?.url ? `Vacancy: ${vacancy.url}` : "",
    review.score != null ? `Score: **${review.score}/100**` : "",
    "",
    review.summary,
    "",
    `Pages: ${context.pageCount}. Applied to the output PDF: ${applied.size} of ${suggestions.length}` +
      ` (confidence ≥ ${threshold}).`,
  ];
  if (context.skillCoverage) {
    const c = context.skillCoverage;
    lines.push(
      "",
      "## Skill coverage (deterministic)",
      "",
      `- present: ${c.present.join(", ") || "—"}`,
      `- mentioned in text only: ${c.mentionedInText.join(", ") || "—"}`,
      `- adjacent: ${c.adjacent.map((a) => `${a.skill} (with ${a.oftenPairedWith})`).join(", ") || "—"}`,
      `- missing: ${c.missing.map((m) => (m.required ? `**${m.skill}**` : m.skill)).join(", ") || "—"}`,
    );
  }
  lines.push("", "## Suggestions", "");
  for (const s of suggestions) {
    const mark = applied.has(s.ordinal) ? "✅ applied" : "⬜ not applied";
    lines.push(
      `### ${s.ordinal}. ${s.title}`,
      "",
      `${mark} · ${s.severity} · ${s.category} · confidence ${s.confidence}` +
        (s.modelConfidence !== s.confidence ? ` (model said ${s.modelConfidence})` : "") +
        (s.needsInput ? " · needs input" : "") +
        (s.droppedEdits ? ` · ${s.droppedEdits} invalid edit(s) dropped` : ""),
      s.newClaims.length ? `\n> ⚠ new claim — verify: ${s.newClaims.join(", ")}` : "",
      "",
      `> ${s.evidence.replace(/\n/g, " ")}`,
      "",
      s.rationale,
      "",
      ...s.changes.map((c) => describeChange(c, labels)),
      "",
    );
  }
  return lines.filter((l, i, all) => l !== "" || all[i - 1] !== "").join("\n");
}

function describeChange(change: Change, labels: Map<string, string>): string {
  const at = (id: string) => labels.get(id) ?? id;
  switch (change.op) {
    case "SET":
      return [
        `- **edit** ${at(change.target)} · \`${change.field}\``,
        "  ```diff",
        `  - ${JSON.stringify(change.from)}`,
        `  + ${JSON.stringify(change.to)}`,
        "  ```",
      ].join("\n");
    case "INSERT":
      return `- **add ${change.kind.toLowerCase()}** under ${at(change.parent)}: ${JSON.stringify(
        change.node.text ?? change.node.name,
      )}`;
    case "MOVE":
      return `- **move** ${at(change.target)} → under ${at(change.parent)}, after ${
        change.after ? at(change.after) : "(first)"
      }`;
    default:
      return `- **${change.op.toLowerCase()}** ${at(change.target)}`;
  }
}

function nodeLabels(content: ResumeContent): Map<string, string> {
  const labels = new Map<string, string>([
    ["basics", "header"],
    ["ROOT", "document"],
  ]);
  for (const section of content.sections) {
    labels.set(section.id, `section ${section.title ?? section.type}`);
    for (const item of section.items) {
      const name =
        "organization" in item
          ? `${item.role} @ ${item.organization}`
          : "institution" in item
            ? item.institution
            : "language" in item
              ? item.language
              : "title" in item
                ? item.title
                : item.name;
      labels.set(item.id, `"${name}"`);
      const children = [
        ...("bullets" in item ? item.bullets.map((b) => [b.id, `bullet "${clip(b.text)}"`]) : []),
        ...("stack" in item ? item.stack.map((s) => [s.id, `stack skill ${s.name}`]) : []),
        ...("skills" in item ? item.skills.map((s) => [s.id, `skill ${s.name}`]) : []),
      ];
      for (const [id, label] of children) labels.set(id, `${label} (${name})`);
    }
  }
  return labels;
}

function clip(text: string): string {
  return text.length > 60 ? `${text.slice(0, 57)}…` : text;
}
