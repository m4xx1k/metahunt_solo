import { applyChanges, applySuggestion, type Change } from "./changes";
import { ResumeContent } from "./content";
import { contentFromDraft } from "./draft";
import { findPlaceholders, fillPlaceholders } from "./placeholders";
import { stripHidden } from "./render-model";

const fixture = (): ResumeContent =>
  ResumeContent.parse({
    schemaVersion: 1,
    language: "en",
    basics: {
      name: "Owner",
      headline: "Backend Engineer",
      summary: "Builds APIs.",
      contacts: [{ id: "con_0000000001", type: "EMAIL", value: "owner@example.com" }],
    },
    sections: [
      {
        id: "sec_0000000001",
        type: "EXPERIENCE",
        items: [
          {
            id: "exp_0000000001",
            organization: "Acme",
            role: "Backend Engineer",
            period: { start: { year: 2022, month: 1 }, end: "PRESENT" },
            stack: [{ id: "skl_0000000001", name: "Node.js" }],
            bullets: [
              { id: "bul_0000000001", text: "Built the billing API." },
              { id: "bul_0000000002", text: "Ran on-call." },
            ],
          },
          {
            id: "exp_0000000002",
            organization: "Beta",
            role: "Developer",
            period: { start: { year: 2020, month: 3 }, end: { year: 2021, month: 12 } },
            bullets: [],
          },
        ],
      },
      {
        id: "sec_0000000002",
        type: "SKILLS",
        items: [
          { id: "skg_0000000001", name: "Backend", skills: [{ id: "skl_0000000002", name: "Go" }] },
        ],
      },
    ],
  });

const bullets = (c: ResumeContent, item = 0) => {
  const section = c.sections[0];
  if (section.type !== "EXPERIENCE") throw new Error("fixture");
  return section.items[item].bullets;
};

describe("applyChanges", () => {
  it("SET applies when `from` matches and reports OUTDATED otherwise", () => {
    const ok: Change = {
      op: "SET",
      target: "bul_0000000001",
      field: "text",
      from: "Built the billing API.",
      to: "Built the billing API serving 2M requests/day.",
    };
    const { content, results } = applyChanges(fixture(), [ok, ok]);
    expect(results).toEqual(["APPLIED", "OUTDATED"]);
    expect(bullets(content)[0].text).toBe("Built the billing API serving 2M requests/day.");
  });

  it.each<[string, Change]>([
    ["unknown target", { op: "SET", target: "bul_zzzzzzzzzz", field: "text", from: "x", to: "y" }],
    [
      "field not whitelisted",
      { op: "SET", target: "bul_0000000001", field: "id", from: "bul_0000000001", to: "x" },
    ],
    [
      "value breaks the schema",
      { op: "SET", target: "bul_0000000001", field: "text", from: "Built the billing API.", to: 4 },
    ],
    [
      "INSERT into an unknown parent",
      { op: "INSERT", parent: "exp_zzzzzzzzzz", after: null, kind: "BULLET", node: { text: "a" } },
    ],
    [
      "INSERT of a kind the parent does not hold",
      { op: "INSERT", parent: "sec_0000000001", after: null, kind: "BULLET", node: { text: "a" } },
    ],
    [
      "INSERT after a node outside the parent",
      {
        op: "INSERT",
        parent: "exp_0000000002",
        after: "bul_0000000001",
        kind: "BULLET",
        node: { text: "a" },
      },
    ],
    ["REMOVE basics", { op: "REMOVE", target: "basics" }],
    ["REMOVE unknown", { op: "REMOVE", target: "bul_zzzzzzzzzz" }],
    ["HIDE unknown", { op: "HIDE", target: "bul_zzzzzzzzzz" }],
    [
      "MOVE across types",
      { op: "MOVE", target: "bul_0000000001", parent: "skg_0000000001", after: null },
    ],
    [
      "MOVE after itself",
      { op: "MOVE", target: "bul_0000000001", parent: "exp_0000000001", after: "bul_0000000001" },
    ],
    [
      "INSERT a second EXPERIENCE section",
      {
        op: "INSERT",
        parent: "ROOT",
        after: null,
        kind: "SECTION",
        node: { type: "EXPERIENCE", items: [] },
      },
    ],
  ])("OUTDATED: %s, content unchanged", (_, change) => {
    const before = fixture();
    const { content, results } = applyChanges(before, [change]);
    expect(results).toEqual(["OUTDATED"]);
    expect(content).toEqual(before);
  });

  it("INSERT mints ids and places the node after its anchor", () => {
    const { content, results } = applyChanges(fixture(), [
      {
        op: "INSERT",
        parent: "exp_0000000001",
        after: "bul_0000000001",
        kind: "BULLET",
        node: { text: "Cut p95 latency by [[percent]]." },
      },
    ]);
    expect(results).toEqual(["APPLIED"]);
    const list = bullets(content);
    expect(list.map((b) => b.text)[1]).toBe("Cut p95 latency by [[percent]].");
    expect(list[1].id).toMatch(/^bul_[0-9A-Za-z]{10}$/);
    expect(list[1].hidden).toBe(false);
  });

  it("INSERT of a skill already listed is a no-op", () => {
    const { content, results } = applyChanges(fixture(), [
      {
        op: "INSERT",
        parent: "skg_0000000001",
        after: null,
        kind: "SKILL",
        node: { name: " go " },
      },
    ]);
    expect(results).toEqual(["APPLIED"]);
    expect(content).toEqual(fixture());
  });

  it("MOVE carries a bullet to another job, REMOVE and HIDE work", () => {
    const { content, results } = applyChanges(fixture(), [
      { op: "MOVE", target: "bul_0000000002", parent: "exp_0000000002", after: null },
      { op: "HIDE", target: "bul_0000000001" },
      { op: "REMOVE", target: "skl_0000000001" },
    ]);
    expect(results).toEqual(["APPLIED", "APPLIED", "APPLIED"]);
    expect(bullets(content, 1).map((b) => b.id)).toEqual(["bul_0000000002"]);
    expect(bullets(content)[0].hidden).toBe(true);
  });
});

describe("applySuggestion", () => {
  it("is atomic: one OUTDATED change leaves the content untouched", () => {
    const before = fixture();
    const result = applySuggestion(before, [
      { op: "HIDE", target: "bul_0000000002" },
      { op: "SET", target: "bul_0000000001", field: "text", from: "stale", to: "x" },
    ]);
    expect(result.status).toBe("OUTDATED");
    expect(result.content).toEqual(before);
  });
});

describe("placeholders", () => {
  it("finds tokens and fills them from inputs, leaving unknown ones", () => {
    const changes = fillPlaceholders(
      [
        {
          op: "SET",
          target: "bul_0000000001",
          field: "text",
          from: "Built the billing API.",
          to: "Cut costs by [[percent]]% for [[team_size]] teams.",
        },
      ],
      { percent: "35" },
    );
    const { content } = applyChanges(fixture(), changes);
    expect(bullets(content)[0].text).toBe("Cut costs by 35% for [[team_size]] teams.");
    expect(findPlaceholders(content)).toEqual([
      { nodeId: "bul_0000000001", field: "text", name: "team_size" },
    ]);
  });
});

describe("contentFromDraft", () => {
  it("mints unique ids through the whole tree", () => {
    const parsed = contentFromDraft({
      basics: { name: "Owner", headline: "Engineer", contacts: [{ type: "GITHUB", value: "x" }] },
      sections: [
        {
          type: "EXPERIENCE",
          items: [
            {
              organization: "Acme",
              role: "Engineer",
              period: { start: { year: 2022, month: null }, end: "PRESENT" },
              stack: [{ name: "Go" }],
              bullets: [{ text: "Shipped." }],
            },
          ],
        },
      ],
    });
    expect(parsed.success).toBe(true);
  });

  it("rejects a period that ends before it starts", () => {
    const parsed = contentFromDraft({
      basics: { name: "Owner", headline: "Engineer" },
      sections: [
        {
          type: "EXPERIENCE",
          items: [
            {
              organization: "Acme",
              role: "Engineer",
              period: { start: { year: 2022, month: 5 }, end: { year: 2021, month: 1 } },
            },
          ],
        },
      ],
    });
    expect(parsed.success).toBe(false);
  });
});

describe("stripHidden", () => {
  it("drops hidden nodes and sections left empty", () => {
    const { content } = applyChanges(fixture(), [
      { op: "HIDE", target: "bul_0000000001" },
      { op: "HIDE", target: "skg_0000000001" },
    ]);
    const visible = stripHidden(content);
    expect(visible.sections.map((s) => s.type)).toEqual(["EXPERIENCE"]);
    expect(bullets(visible).map((b) => b.id)).toEqual(["bul_0000000002"]);
  });
});
