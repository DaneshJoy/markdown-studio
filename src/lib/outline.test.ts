import { describe, expect, it } from "vitest";
import { buildTableOfContents, extractHeadings, slugifyHeading } from "./outline";

describe("extractHeadings", () => {
  it("lists headings with level, text and 1-based source line", () => {
    const source = "# Title\n\nIntro\n\n## Section A\n\n### Detail\n\n## Section B\n";
    expect(extractHeadings(source)).toEqual([
      { id: "heading-0-1", level: 1, text: "Title", line: 1 },
      { id: "heading-1-5", level: 2, text: "Section A", line: 5 },
      { id: "heading-2-7", level: 3, text: "Detail", line: 7 },
      { id: "heading-3-9", level: 2, text: "Section B", line: 9 },
    ]);
  });

  it("keeps Persian headings and flattens inline formatting", () => {
    const source = "## ویژگی‌ها\n\n### Use `pnpm` and **bold**\n\n## [Link](https://example.com) text\n";
    const headings = extractHeadings(source);
    expect(headings.map((heading) => heading.text)).toEqual(["ویژگی‌ها", "Use pnpm and bold", "Link text"]);
    expect(headings.every((heading) => heading.text.length > 0)).toBe(true);
  });

  it("ignores headings inside fenced code blocks", () => {
    const source = "# Real\n\n```md\n# Not a heading\n```\n\n## Also real\n";
    const headings = extractHeadings(source);
    expect(headings.map((heading) => heading.text)).toEqual(["Real", "Also real"]);
  });

  it("returns an empty list for empty input", () => {
    expect(extractHeadings("")).toEqual([]);
    expect(extractHeadings("Just a paragraph.")).toEqual([]);
  });
});

describe("slugifyHeading", () => {
  it("builds GitHub-style anchors that keep Persian letters", () => {
    expect(slugifyHeading("1. Persian Content")).toBe("1-persian-content");
    expect(slugifyHeading("Mixed RTL and LTR")).toBe("mixed-rtl-and-ltr");
    expect(slugifyHeading("ویژگی‌ها")).toBe("ویژگیها");
    expect(slugifyHeading("سلام، دنیا!")).toBe("سلام-دنیا");
    expect(slugifyHeading("  ")).toBe("");
  });
});

describe("buildTableOfContents", () => {
  it("builds an indented list with unique anchors", () => {
    const headings = [
      { id: "a", level: 1, text: "Title", line: 1 },
      { id: "b", level: 2, text: "Overview", line: 3 },
      { id: "c", level: 2, text: "Overview", line: 5 },
      { id: "d", level: 3, text: "Details [v2]", line: 7 },
    ];
    expect(buildTableOfContents(headings)).toBe(
      [
        "- [Title](#title)",
        "  - [Overview](#overview)",
        "  - [Overview](#overview-1)",
        "    - [Details \\[v2\\]](#details-v2)",
      ].join("\n"),
    );
  });

  it("returns an empty string when there are no headings", () => {
    expect(buildTableOfContents([])).toBe("");
  });
});
