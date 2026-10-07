import { renderToStaticMarkup } from "react-dom/server";

import { SkillChip } from "./SkillChip";

describe("SkillChip component", () => {
  it("renders chip with lowercase name and tone styles", () => {
    const html = renderToStaticMarkup(<SkillChip name="React" tone="required" />);
    expect(html).toContain("react");
    expect(html).toContain("border-accent");
    expect(html).toContain("text-accent");
    expect(html).not.toContain("<svg");
  });

  it("renders have and missing tones without glyph marks", () => {
    const haveHtml = renderToStaticMarkup(<SkillChip name="Docker" tone="have" />);
    expect(haveHtml).toContain("docker");
    expect(haveHtml).toContain("border-success text-success");
    expect(haveHtml).not.toContain("✓");

    const missingHtml = renderToStaticMarkup(<SkillChip name="Python" tone="missing" />);
    expect(missingHtml).toContain("python");
    expect(missingHtml).toContain("border-danger text-danger");
    expect(missingHtml).not.toContain("✗");
  });

  it("includes hash when requested", () => {
    const html = renderToStaticMarkup(<SkillChip name="Docker" tone="have" hash />);
    expect(html).toContain("#");
    expect(html).toContain("docker");
  });

  it("supports dotted border for bonus skills", () => {
    const html = renderToStaticMarkup(<SkillChip name="Redis" tone="have" dotted />);
    expect(html).toContain("border-dotted");
  });
});
