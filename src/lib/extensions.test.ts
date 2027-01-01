import { describe, expect, it } from "vitest";
import {
  IMAGE_EXTENSIONS,
  MARKDOWN_EXTENSIONS,
  isImageFileName,
  isImagePath,
  isMarkdownFileName,
  isMarkdownPath,
} from "./extensions";

describe("markdown extensions", () => {
  it("accepts .md, .markdown, .mdown and .mkd in any case", () => {
    expect(MARKDOWN_EXTENSIONS).toEqual(["md", "markdown", "mdown", "mkd"]);
    for (const extension of MARKDOWN_EXTENSIONS) {
      expect(isMarkdownFileName(`notes.${extension}`)).toBe(true);
      expect(isMarkdownPath(`C:\\Docs\\notes.${extension.toUpperCase()}`)).toBe(true);
    }
  });

  it("rejects other extensions and lookalike suffixes", () => {
    expect(isMarkdownFileName("notes.txt")).toBe(false);
    expect(isMarkdownFileName("notes.md.bak")).toBe(false);
    expect(isMarkdownFileName("markdown")).toBe(false);
    expect(isMarkdownPath("/home/user/readme.markdown")).toBe(true);
  });
});

describe("image extensions", () => {
  it("recognises supported image formats case-insensitively", () => {
    expect(IMAGE_EXTENSIONS).toContain("png");
    expect(isImageFileName("diagram.PNG")).toBe(true);
    expect(isImagePath("C:\\Docs\\photo.jpeg")).toBe(true);
    expect(isImageFileName("photo.jpe")).toBe(false);
    expect(isImagePath("/tmp/scan.svg")).toBe(true);
    expect(isImageFileName("notes.md")).toBe(false);
  });
});
