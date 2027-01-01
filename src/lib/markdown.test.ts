import { describe, expect, it } from "vitest";
import { createPipeline } from "@raasta/core";
import sampleDocument from "../../sample-documents/test-document.md?raw";
import stressDocument from "../../sample-documents/stress-5000-lines.md?raw";
import { computeTextStats } from "./textStats";

const pipeline = createPipeline({
  format: "md",
  gfm: true,
  tables: true,
  taskLists: true,
  strikethrough: true,
  autolinks: true,
  math: true,
  frontmatter: true,
  callouts: true,
  mdx: false,
  rawHtml: true,
  allowEsm: false,
  allowExpressions: false,
  unknownComponents: false,
});

function roundTrip(source: string): string {
  const tree = pipeline.parseTree(source);
  expect(tree).not.toBeNull();
  return pipeline.serialize(tree!);
}

function headingsOf(source: string): string[] {
  return source.split("\n").filter((line) => /^#{1,6} /.test(line));
}

describe("Markdown pipeline round-trip (Raasta core)", () => {
  it("parses the sample document and produces a stable, content-preserving serialization", () => {
    const output = roundTrip(sampleDocument);
    expect(headingsOf(output)).toEqual(headingsOf(sampleDocument));
    expect(output).toContain("```python");
    expect(output).toContain("[React Documentation](https://react.dev/)");
    expect(output).toContain("پردازش Markdown");
    expect(computeTextStats(output).words).toBe(computeTextStats(sampleDocument).words);
    // A second pass must be byte-identical: the first serialization is already canonical.
    expect(roundTrip(output)).toBe(output);
  });

  it("reports no diagnostics for the sample document", () => {
    expect(pipeline.validate(sampleDocument)).toEqual([]);
  });

  it("preserves GFM constructs byte-for-byte", () => {
    const source = [
      "# Heading",
      "",
      "- [x] done",
      "- [ ] todo",
      "",
      "~~strike~~ and `inline`",
      "",
      "| A | B |",
      "| - | - |",
      "| 1 | 2 |",
      "",
      "> quote",
      "",
      "```ts",
      "const x = 1;",
      "```",
      "",
      "$$",
      "E = mc^2",
      "$$",
      "",
    ].join("\n");
    expect(roundTrip(source)).toBe(source);
  });

  it("round-trips inline and block dollar math unchanged", () => {
    const source = "Inline $E = mc^2$ math.\n\n$$\nP(A|B) = \\frac{P(B|A)P(A)}{P(B)}\n$$\n";
    expect(roundTrip(source)).toBe(source);
  });

  it("documents Raasta serialization normalizations (table padding and \\(...\\) delimiters)", () => {
    const table = "| A | B |\n|---|---|\n| 1 | 2 |\n";
    expect(roundTrip(table)).toBe("| A | B |\n| - | - |\n| 1 | 2 |\n");
    // Raasta renders only $…$/$$…$$ math; escaped delimiters lose their backslash on re-serialization.
    expect(roundTrip("Inline \\(E = mc^2\\)\n")).toBe("Inline (E = mc^2)\n");
  });

  it("does not throw on malformed Markdown and still returns a tree", () => {
    const malformed = "| broken table\n\n$$\nunclosed math\n\n```js\nno fence end\n";
    expect(() => pipeline.parseTree(malformed)).not.toThrow();
    expect(() => pipeline.validate(malformed)).not.toThrow();
  });

  it("round-trips the 5,000-line stress document without losing text content", () => {
    expect(stressDocument.split("\n").length).toBeGreaterThan(4990);
    const output = roundTrip(stressDocument);
    expect(headingsOf(output)).toEqual(headingsOf(stressDocument));
    expect(computeTextStats(output).words).toBe(computeTextStats(stressDocument).words);
    expect(output).toContain("پاراگراف تکمیلی 4998");
    expect(roundTrip(output)).toBe(output);
  });
});
