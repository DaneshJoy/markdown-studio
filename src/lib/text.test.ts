import { describe, expect, it } from "vitest";
import {
  addBom,
  applyLineEnding,
  detectLineEnding,
  lineEndingLabel,
  normalizeLineEndings,
  stripBom,
} from "./text";

describe("line endings", () => {
  it("detects LF, CRLF and lone CR", () => {
    expect(detectLineEnding("a\nb\nc")).toBe("lf");
    expect(detectLineEnding("a\r\nb\r\nc")).toBe("crlf");
    expect(detectLineEnding("a\rb\rc")).toBe("cr");
    expect(detectLineEnding("single line")).toBe("lf");
    expect(detectLineEnding("mixed\r\nand\nlines")).toBe("crlf");
  });

  it("normalizes to LF and restores the original ending on save", () => {
    for (const original of ["line1\nline2\n", "line1\r\nline2\r\n", "line1\rline2\r"]) {
      const ending = detectLineEnding(original);
      const normalized = normalizeLineEndings(original);
      expect(normalized).toBe("line1\nline2\n");
      expect(applyLineEnding(normalized, ending)).toBe(original);
    }
  });

  it("handles mixed line endings without losing content", () => {
    expect(normalizeLineEndings("a\r\nb\rc\nd")).toBe("a\nb\nc\nd");
    expect(applyLineEnding("a\nb\n", "crlf")).toBe("a\r\nb\r\n");
    expect(applyLineEnding("a\nb\n", "lf")).toBe("a\nb\n");
  });

  it("labels line endings for the status bar", () => {
    expect(lineEndingLabel("lf")).toBe("LF");
    expect(lineEndingLabel("crlf")).toBe("CRLF");
    expect(lineEndingLabel("cr")).toBe("CR");
  });
});

describe("BOM handling", () => {
  it("strips and reports a leading BOM", () => {
    expect(stripBom("\uFEFF# Title")).toEqual({ text: "# Title", hasBom: true });
    expect(stripBom("# Title")).toEqual({ text: "# Title", hasBom: false });
    expect(stripBom("")).toEqual({ text: "", hasBom: false });
  });

  it("re-adds the BOM only when requested", () => {
    expect(addBom("# Title")).toBe("\uFEFF# Title");
    expect(stripBom(addBom("سلام")).text).toBe("سلام");
  });

  it("keeps Persian text and emoji intact through normalization", () => {
    const text = "سلام دنیا 👋\r\nخط دوم";
    const normalized = normalizeLineEndings(text);
    expect(normalized).toBe("سلام دنیا 👋\nخط دوم");
    expect(applyLineEnding(normalized, "crlf")).toBe(text);
  });
});
