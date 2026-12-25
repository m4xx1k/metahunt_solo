import { applyChanges, type Change, type ResumeContent } from "@metahunt/resume";

import { ResumeEditOp, type ResumeEdit, type ResumeSuggestion } from "../../baml_client";
import type { SkillCatalog } from "../taxonomy/skill-catalog";

const CONFIDENCE_BANDS = [0.9, 0.7, 0.5, 0.3];
const NEW_CLAIM_CAP = 0.5;
const MAX_SUGGESTIONS = 30;
const SEVERITY_WEIGHT = { CRITICAL: 3, MAJOR: 2, MINOR: 1 } as const;

export interface CheckedSuggestion {
  ordinal: number;
  title: string;
  category: ResumeSuggestion["category"];
  severity: ResumeSuggestion["severity"];
  confidence: number;
  modelConfidence: number;
  evidence: string;
  rationale: string;
  needsInput: boolean;
  newClaims: string[];
  changes: Change[];
  droppedEdits: number;
}

// Model output → validated changes: invalid edits are dropped and counted, never repaired.
export function checkSuggestions(
  content: ResumeContent,
  suggestions: ResumeSuggestion[],
  skills: Pick<SkillCatalog, "resolve">,
  groundingText: string,
): CheckedSuggestion[] {
  const corpus = groundingText.toLowerCase();
  const checked: CheckedSuggestion[] = [];
  for (const s of suggestions) {
    const mapped = s.edits.map((edit) => toChange(edit, skills));
    const candidates = mapped.filter((c): c is Change => c !== null);
    const { results } = applyChanges(content, candidates);
    const changes = candidates.filter((_, i) => results[i] === "APPLIED");
    if (!changes.length && !s.needsInput) continue;
    const newClaims = claimsMissingFrom(corpus, changes);
    const banded = band(s.confidence);
    checked.push({
      ordinal: 0,
      title: s.title,
      category: s.category,
      severity: s.severity,
      confidence: newClaims.length ? Math.min(banded, NEW_CLAIM_CAP) : banded,
      modelConfidence: s.confidence,
      evidence: s.evidence,
      rationale: s.rationale,
      needsInput: s.needsInput,
      newClaims,
      changes,
      droppedEdits: s.edits.length - changes.length,
    });
  }
  return checked
    .map((s, position) => ({ s, position }))
    .sort((a, b) => weight(b.s) - weight(a.s) || a.position - b.position)
    .map(({ s }) => s)
    .slice(0, MAX_SUGGESTIONS)
    .map((s, i) => ({ ...s, ordinal: i + 1 }));
}

function weight(s: CheckedSuggestion): number {
  return SEVERITY_WEIGHT[s.severity] * s.confidence;
}

function toChange(edit: ResumeEdit, skills: Pick<SkillCatalog, "resolve">): Change | null {
  const after = edit.after || null;
  switch (edit.op) {
    case ResumeEditOp.SET:
      if (!edit.target || !edit.field || edit.to == null) return null;
      return {
        op: "SET",
        target: edit.target,
        field: edit.field,
        from: edit.from || null,
        to: edit.to.trim() || null,
      };
    case ResumeEditOp.INSERT_BULLET:
      if (!edit.parent || !edit.value) return null;
      return {
        op: "INSERT",
        parent: edit.parent,
        after,
        kind: "BULLET",
        node: { text: edit.value },
      };
    case ResumeEditOp.INSERT_SKILL:
      if (!edit.parent || !edit.value) return null;
      return {
        op: "INSERT",
        parent: edit.parent,
        after,
        kind: "SKILL",
        node: { name: edit.value, nodeId: skills.resolve(edit.value) },
      };
    case ResumeEditOp.MOVE:
      if (!edit.target || !edit.parent) return null;
      return { op: "MOVE", target: edit.target, parent: edit.parent, after };
    case ResumeEditOp.REMOVE:
      return edit.target ? { op: "REMOVE", target: edit.target } : null;
    case ResumeEditOp.HIDE:
      return edit.target ? { op: "HIDE", target: edit.target } : null;
    case ResumeEditOp.SHOW:
      return edit.target ? { op: "SHOW", target: edit.target } : null;
    default:
      return null;
  }
}

function band(confidence: number): number {
  return CONFIDENCE_BANDS.reduce((best, b) =>
    Math.abs(b - confidence) < Math.abs(best - confidence) ? b : best,
  );
}

const NUMBER = /\d+(?:[.,]\d+)?/g;
const PROPER_NOUN = /(?<![.!?]\s|^)\b[A-Z][A-Za-z0-9+#.]*[A-Za-z0-9+#]/g;
const PLACEHOLDER = /\[\[[a-z_]+\]\]/g;

// Numbers and proper nouns the resume and vacancy never mention: kept, but flagged for the user.
function claimsMissingFrom(corpus: string, changes: Change[]): string[] {
  const claims = new Set<string>();
  for (const change of changes) {
    const text =
      change.op === "SET" && typeof change.to === "string"
        ? change.to
        : change.op === "INSERT"
          ? [change.node.text, change.node.name].filter((v) => typeof v === "string").join(" ")
          : "";
    const clean = text.replace(PLACEHOLDER, " ");
    for (const token of [...(clean.match(NUMBER) ?? []), ...(clean.match(PROPER_NOUN) ?? [])]) {
      if (!corpus.includes(token.toLowerCase())) claims.add(token);
    }
  }
  return [...claims];
}
