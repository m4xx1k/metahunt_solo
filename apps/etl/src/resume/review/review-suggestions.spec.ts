import { ResumeContent } from "@metahunt/resume";

import {
  ResumeEditOp,
  SuggestionCategory,
  SuggestionSeverity,
  type ResumeSuggestion,
} from "../../baml_client";

import { checkSuggestions } from "./review-suggestions";

const content = ResumeContent.parse({
  schemaVersion: 1,
  language: "en",
  basics: { name: "Owner", headline: "Engineer" },
  sections: [
    {
      id: "sec_0000000001",
      type: "SKILLS",
      items: [{ id: "skg_0000000001", name: "Backend", skills: [] }],
    },
    {
      id: "sec_0000000002",
      type: "EXPERIENCE",
      items: [
        {
          id: "exp_0000000001",
          organization: "Acme",
          role: "Engineer",
          bullets: [{ id: "bul_0000000001", text: "Built the billing API." }],
        },
      ],
    },
  ],
});

const skills = {
  resolve: (name: string) => (name === "Go" ? "7d1e4f0a-0000-4000-8000-000000000001" : null),
};

const suggestion = (over: Partial<ResumeSuggestion>): ResumeSuggestion => ({
  evidence: "Built the billing API.",
  rationale: "Clearer.",
  title: "Rewrite",
  category: SuggestionCategory.WORDING,
  severity: SuggestionSeverity.MINOR,
  confidence: 0.9,
  needsInput: false,
  edits: [],
  ...over,
});

describe("checkSuggestions", () => {
  it("drops invalid edits, bands confidence and flags claims absent from the grounding", () => {
    const [checked] = checkSuggestions(
      content,
      [
        suggestion({
          confidence: 0.83,
          edits: [
            {
              op: ResumeEditOp.SET,
              target: "bul_0000000001",
              field: "text",
              from: "Built the billing API.",
              to: "Built the Stripe billing API serving 40 teams.",
            },
            { op: ResumeEditOp.SET, target: "bul_zzzzzzzzzz", field: "text", from: "x", to: "y" },
          ],
        }),
      ],
      skills,
      "Built the billing API. Vacancy: Stripe",
    );
    expect(checked.changes).toHaveLength(1);
    expect(checked.droppedEdits).toBe(1);
    expect(checked.newClaims).toEqual(["40"]);
    expect(checked.confidence).toBe(0.5);
    expect(checked.modelConfidence).toBe(0.83);
  });

  it("resolves inserted skills without flagging their node id, and skips empty suggestions", () => {
    const checked = checkSuggestions(
      content,
      [
        suggestion({
          severity: SuggestionSeverity.MAJOR,
          confidence: 0.7,
          edits: [{ op: ResumeEditOp.INSERT_SKILL, parent: "skg_0000000001", value: "Go" }],
        }),
        suggestion({ edits: [{ op: ResumeEditOp.HIDE, target: "exp_zzzzzzzzzz" }] }),
        suggestion({ needsInput: true, title: "Add a metric" }),
      ],
      skills,
      "Go",
    );
    expect(checked.map((s) => s.title)).toEqual(["Rewrite", "Add a metric"]);
    expect(checked[0].newClaims).toEqual([]);
    expect(checked[0].changes[0]).toMatchObject({
      op: "INSERT",
      node: { name: "Go", nodeId: "7d1e4f0a-0000-4000-8000-000000000001" },
    });
    expect(checked.map((s) => s.ordinal)).toEqual([1, 2]);
  });
});
