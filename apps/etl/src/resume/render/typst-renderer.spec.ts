import { DEFAULT_DESIGN, contentFromDraft } from "@metahunt/resume";

import { renderResume } from "./typst-renderer";

describe("renderResume", () => {
  it("renders markup-looking and Cyrillic text as plain data", async () => {
    const parsed = contentFromDraft({
      basics: {
        name: 'Owner #panic("x")',
        headline: "Backend Engineer",
        summary: "Київ ] $x$ [[team_size]]",
        contacts: [{ type: "EMAIL", value: "owner@example.com" }],
      },
      sections: [
        {
          type: "EXPERIENCE",
          items: [
            {
              organization: "Acme",
              role: "Engineer",
              period: { start: { year: 2022, month: 3 }, end: "PRESENT" },
              stack: [{ name: "Go" }],
              bullets: [{ text: '#eval("1") shipped *it*' }],
            },
          ],
        },
        { type: "LANGUAGES", items: [{ language: "English", level: "B2" }] },
      ],
    });
    if (!parsed.success) throw parsed.error;
    const { pdf, pageCount } = await renderResume(parsed.data, DEFAULT_DESIGN);
    expect(pdf.subarray(0, 5).toString("latin1")).toBe("%PDF-");
    expect(pageCount).toBe(1);
  }, 20_000);
});
