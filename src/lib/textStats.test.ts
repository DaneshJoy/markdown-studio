import { describe, expect, it } from "vitest";
import { computeTextStats } from "./textStats";

describe("computeTextStats", () => {
  it("counts words, characters and lines for English text", () => {
    expect(computeTextStats("Hello world\nSecond line")).toEqual({ words: 4, characters: 22, lines: 2 });
  });

  it("counts Persian words separated by spaces and ZWNJ", () => {
    const stats = computeTextStats("این یک متن فارسی است.\nمی‌شود");
    expect(stats.words).toBe(6);
    expect(stats.lines).toBe(2);
  });

  it("ignores tokens without letters or digits", () => {
    expect(computeTextStats("— … *** 123 !").words).toBe(1);
  });

  it("counts characters as code points excluding line breaks", () => {
    expect(computeTextStats("سلام 👋").characters).toBe(6);
    expect(computeTextStats("a\r\nb").characters).toBe(2);
  });

  it("handles empty and whitespace-only documents", () => {
    expect(computeTextStats("")).toEqual({ words: 0, characters: 0, lines: 0 });
    expect(computeTextStats("   \n\t")).toEqual({ words: 0, characters: 4, lines: 2 });
  });

  it("counts mixed RTL/LTR content", () => {
    const stats = computeTextStats("React و TypeScript در Markdown Studio");
    expect(stats.words).toBe(6);
    expect(stats.lines).toBe(1);
  });
});
