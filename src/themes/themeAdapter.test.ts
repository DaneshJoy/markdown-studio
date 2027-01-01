import { describe, expect, it } from "vitest";
import {
  compileCustomTheme,
  customThemeFileName,
  customThemeId,
  customThemeLabel,
} from "./themeAdapter";

function contentScope(fileName: string): string {
  return `:root[data-theme="custom:${fileName}"] .app .rst-editor :is(.rst-wysiwyg .ProseMirror, .rst-content)`;
}

describe("custom theme helpers", () => {
  it("builds and parses custom theme identifiers", () => {
    expect(customThemeId("Solarized.css")).toBe("custom:Solarized.css");
    expect(customThemeLabel("Solarized.css")).toBe("Solarized");
    expect(customThemeLabel("My.Theme.CSS")).toBe("My.Theme");
    expect(customThemeFileName("custom:Solarized.css")).toBe("Solarized.css");
  });
});

describe("compileCustomTheme", () => {
  it("synthesises design tokens, scopes selectors and maps Typora classes", () => {
    const source = [
      ":root {",
      "  --bg-color: #ffffff;",
      "  --text-color: #333333;",
      "  --primary-color: #0969da;",
      "  --select-text-bg-color: #b5d4ff80;",
      '  font-family: "Open Sans", sans-serif;',
      "}",
      "#write { max-width: 860px; font-size: 16px; color: #444444; }",
      ".md-fences { background: #f6f8fa; }",
      ".md-table td { border: 1px solid #ddd; }",
      ".md-quote { border-left: 4px solid #ccc; }",
      "a { color: var(--primary-color); }",
    ].join("\n");
    const compiled = compileCustomTheme("Solarized.css", source);
    expect(compiled.scheme).toBe("light");
    expect(compiled.css).toContain(':root[data-theme="custom:Solarized.css"] {');
    expect(compiled.css).toContain("--ms-bg: #ffffff;");
    expect(compiled.css).toContain("--ms-doc-fg: #333333;");
    expect(compiled.css).toContain("--ms-accent: #0969da;");
    expect(compiled.css).toContain("--ms-doc-selection: #b5d4ff80;");
    expect(compiled.css).toContain("--rst-fg: var(--ms-doc-fg);");

    expect(compiled.css).toContain(`${contentScope("Solarized.css")} {`);
    expect(compiled.css).toContain("max-width: 860px;");
    expect(compiled.css).toContain("color: #444444;");
    expect(compiled.css).toContain(`:is(.rst-island, .rst-code-block)`);
    expect(compiled.css).toContain("table td");
    expect(compiled.css).toContain("blockquote");
    expect(compiled.css).toContain("color: var(--primary-color);");

    // Typora-only selectors and the stripped typography must not leak through.
    expect(compiled.css).not.toContain("#write");
    expect(compiled.css).not.toContain(".md-fences");
    expect(compiled.css).not.toContain(".md-table");
    expect(compiled.css).not.toContain(".md-quote");
    expect(compiled.css).not.toContain("font-size: 16px");
    expect(compiled.warnings).toContain(
      "Typography declarations on html/body were skipped so Settings → Typography stays in control.",
    );
    expect(compiled.warnings).toContain(
      "Typography declarations on #write were skipped so Settings → Typography stays in control.",
    );
  });

  it("detects dark themes from the background colour and picks dark defaults", () => {
    const compiled = compileCustomTheme("Night.css", ":root { --bg-color: #0d1117; --text-color: #c9d1d9; }");
    expect(compiled.scheme).toBe("dark");
    expect(compiled.css).toContain("color-scheme: dark;");
    expect(compiled.css).toContain("--ms-bg: #0d1117;");
    expect(compiled.css).toContain("--ms-doc-fg: #c9d1d9;");
    expect(compiled.css).toContain("--ms-accent: #58a6ff;");
    expect(compiled.warnings).toEqual([]);
  });

  it("uses light fallback tokens when the theme declares no colours", () => {
    const compiled = compileCustomTheme("Plain.css", "p { color: red; }");
    expect(compiled.scheme).toBe("light");
    expect(compiled.css).toContain("--ms-bg: #ffffff;");
    expect(compiled.css).toContain("--ms-doc-fg: #1f2328;");
    expect(compiled.css).toContain("--ms-accent: #0969da;");
    expect(compiled.css).toContain(`${contentScope("Plain.css")} p {`);
  });

  it("drops layout and typography declarations from root selectors but keeps colours", () => {
    const compiled = compileCustomTheme(
      "Root.css",
      "html, body { margin: 0; padding: 0; background-color: #fafafa; color: #222222; font-size: 15px; }",
    );
    expect(compiled.css).toContain("--ms-bg: #fafafa;");
    expect(compiled.css).toContain("--ms-doc-fg: #222222;");
    expect(compiled.css).not.toContain("margin: 0");
    expect(compiled.css).not.toContain("padding: 0");
    expect(compiled.css).not.toContain("font-size: 15px");
    expect(compiled.warnings).toContain(
      "Layout declarations on html/body were skipped; style document elements instead.",
    );
    expect(compiled.warnings).toContain(
      "Typography declarations on html/body were skipped so Settings → Typography stays in control.",
    );
  });

  it("strips imports, font-face, unsafe values and external urls with warnings", () => {
    const source = [
      '@import url("https://evil.example/a.css");',
      '@font-face { font-family: X; src: url("https://evil.example/x.woff2"); }',
      "p {",
      "  behavior: url(x.htc);",
      "  width: expression(alert(1));",
      "  background: url(https://evil.example/bg.png);",
      "  cursor: url(data:image/png;base64,AAAA), auto;",
      "  color: red;",
      "}",
      "@keyframes pulse { from { opacity: 0; behavior: url(x.htc); } to { opacity: 1; } }",
      "@media (prefers-color-scheme: dark) { .md-quote { color: #999999; } }",
    ].join("\n");
    const compiled = compileCustomTheme("Unsafe.css", source);
    expect(compiled.css).not.toContain("evil.example");
    expect(compiled.css).not.toContain("@import");
    expect(compiled.css).not.toContain("@font-face");
    expect(compiled.css).not.toContain("expression(");
    expect(compiled.css).not.toContain("behavior:");
    expect(compiled.css).toContain("cursor: url(data:image/png;base64,AAAA), auto;");
    expect(compiled.css).toContain("color: red;");
    expect(compiled.css).toContain("@keyframes pulse");
    expect(compiled.css).toContain("@media (prefers-color-scheme: dark)");
    expect(compiled.css).toContain("blockquote");

    expect(compiled.warnings).toContain("@import was removed (unsupported in custom themes).");
    expect(compiled.warnings).toContain("@font-face was removed (unsupported in custom themes).");
    expect(compiled.warnings).toContain('Unsafe CSS property "behavior" was removed.');
    expect(compiled.warnings).toContain(
      'A CSS value for "width" used a disallowed construct and was removed.',
    );
    expect(compiled.warnings).toContain(
      'External url(...) in "background" was removed. Only data:image/ and #fragment URLs are allowed in custom CSS.',
    );
  });

  it("returns fallback tokens and a warning for malformed CSS", () => {
    const compiled = compileCustomTheme("Broken.css", "a { color: red;");
    expect(compiled.scheme).toBe("light");
    expect(compiled.css).toContain(':root[data-theme="custom:Broken.css"] {');
    expect(compiled.css).toContain("--ms-bg: #ffffff;");
    expect(compiled.css).toContain("Theme could not be parsed");
    expect(compiled.warnings).toHaveLength(1);
    expect(compiled.warnings[0]).toMatch(/^CSS syntax error: /);
  });

  it("sanitises the file name used inside the theme scope", () => {
    const compiled = compileCustomTheme('a"b\\c.css', "");
    expect(compiled.css).toContain(':root[data-theme="custom:abc.css"] {');
    expect(compiled.css).not.toContain('data-theme="custom:a"b');
  });
});
