import { parse, type AtRule, type Declaration, type Root, type Rule } from "postcss";

/**
 * Typora CSS theme adapter.
 *
 * Imported or hand-written Typora-style themes are treated as untrusted data:
 * every rule is scoped under the active custom theme id, dangerous constructs are
 * stripped, and a small set of design tokens is synthesised from the variables
 * Typora themes conventionally declare (`--bg-color`, `--text-color`, `--primary-color`, …).
 * The original theme file is never modified.
 */

export interface CompiledTheme {
  css: string;
  warnings: string[];
  scheme: "light" | "dark";
}

export const CUSTOM_THEME_PREFIX = "custom:";

export function customThemeId(fileName: string): `custom:${string}` {
  return `custom:${fileName}`;
}

export function customThemeLabel(fileName: string): string {
  return fileName.replace(/\.css$/i, "");
}

export function customThemeFileName(id: string): string {
  return id.slice(CUSTOM_THEME_PREFIX.length);
}

const PASS_THROUGH_AT_RULES = new Set(["media", "supports", "layer", "container", "keyframes", "-webkit-keyframes"]);
const BLOCKED_AT_RULES = new Set([
  "import",
  "charset",
  "namespace",
  "font-face",
  "page",
  "document",
  "-moz-document",
  "viewport",
  "property",
  "counter-style",
  "font-feature-values",
]);
const DANGEROUS_VALUE = /expression\s*\(|javascript\s*:|vbscript\s*:|-moz-binding|behavior\s*:/i;
const URL_PATTERN = /url\(\s*(['"]?)(.*?)\1\s*\)/gi;
const TYPOGRAPHY_PROPS = new Set(["font-family", "font-size", "line-height"]);
const ROOT_KEEP_PROPS = new Set([
  "background",
  "background-color",
  "background-image",
  "color",
  "color-scheme",
  "accent-color",
  "scrollbar-color",
]);

const CLASS_MAP: Array<[RegExp, string]> = [
  [/(^|[^A-Za-z0-9_-])\.md-fences(?![\w-])/g, "$1:is(.rst-island, .rst-code-block)"],
  [/(^|[^A-Za-z0-9_-])\.md-table(?![\w-])/g, "$1table"],
  [/(^|[^A-Za-z0-9_-])\.md-image(?![\w-])/g, "$1.rst-image"],
  [/(^|[^A-Za-z0-9_-])\.md-math-block(?![\w-])/g, "$1.rst-math-display"],
  [/(^|[^A-Za-z0-9_-])\.md-math-inline(?![\w-])/g, "$1.rst-math-inline"],
  [/(^|[^A-Za-z0-9_-])\.md-link(?![\w-])/g, "$1a"],
  [/(^|[^A-Za-z0-9_-])\.md-quote(?![\w-])/g, "$1blockquote"],
  [/(^|[^A-Za-z0-9_-])\.CodeMirror-line(?![\w-])/g, "$1.cm-line"],
  [/(^|[^A-Za-z0-9_-])\.CodeMirror-lines(?![\w-])/g, "$1.cm-content"],
  [/(^|[^A-Za-z0-9_-])\.CodeMirror(?![\w-])/g, "$1.cm-editor"],
];

/* ---------------------------------- Colour ---------------------------------- */

interface Rgba {
  r: number;
  g: number;
  b: number;
  a: number;
}

function clampChannel(value: number): number {
  return Math.min(255, Math.max(0, value));
}

function parseColor(raw: string): Rgba | null {
  const value = raw.trim().toLowerCase();
  if (!value) return null;
  const hex = value.match(/^#([0-9a-f]{3,8})$/);
  if (hex) {
    let digits = hex[1]!;
    if (digits.length === 3 || digits.length === 4) {
      digits = digits
        .split("")
        .map((char) => char + char)
        .join("");
    }
    if (digits.length === 6) {
      return {
        r: parseInt(digits.slice(0, 2), 16),
        g: parseInt(digits.slice(2, 4), 16),
        b: parseInt(digits.slice(4, 6), 16),
        a: 1,
      };
    }
    if (digits.length === 8) {
      return {
        r: parseInt(digits.slice(0, 2), 16),
        g: parseInt(digits.slice(2, 4), 16),
        b: parseInt(digits.slice(4, 6), 16),
        a: parseInt(digits.slice(6, 8), 16) / 255,
      };
    }
    return null;
  }
  const functional = value.match(
    /^rgba?\(\s*([\d.]+)(%?)\s*[, ]\s*([\d.]+)(%?)\s*[, ]\s*([\d.]+)(%?)(?:\s*[,/]\s*([\d.]+)(%?))?\s*\)$/,
  );
  if (functional) {
    const channel = (number: string, percent: string | undefined): number =>
      clampChannel(percent === "%" ? (Number(number) / 100) * 255 : Number(number));
    const alphaRaw = functional[7];
    const alpha = alphaRaw === undefined ? 1 : functional[8] === "%" ? Number(alphaRaw) / 100 : Number(alphaRaw);
    if ([functional[1], functional[3], functional[5], alphaRaw].some((part) => part !== undefined && !Number.isFinite(Number(part)))) {
      return null;
    }
    return {
      r: channel(functional[1]!, functional[2]),
      g: channel(functional[3]!, functional[4]),
      b: channel(functional[5]!, functional[6]),
      a: Math.min(1, Math.max(0, alpha)),
    };
  }
  const hsl = value.match(
    /^hsla?\(\s*([\d.]+)(?:deg)?\s*[, ]\s*([\d.]+)%\s*[, ]\s*([\d.]+)%(?:\s*[,/]\s*([\d.]+)(%?))?\s*\)$/,
  );
  if (hsl) {
    const h = ((Number(hsl[1]) % 360) + 360) % 360;
    const s = Number(hsl[2]) / 100;
    const l = Number(hsl[3]) / 100;
    const alphaRaw = hsl[4];
    const a = alphaRaw === undefined ? 1 : hsl[5] === "%" ? Number(alphaRaw) / 100 : Number(alphaRaw);
    const c = (1 - Math.abs(2 * l - 1)) * s;
    const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
    const m = l - c / 2;
    const sector = Math.floor(h / 60) % 6;
    const table: Array<[number, number, number]> = [
      [c, x, 0],
      [x, c, 0],
      [0, c, x],
      [0, x, c],
      [x, 0, c],
      [c, 0, x],
    ];
    const [r, g, b] = table[sector] ?? [0, 0, 0];
    return {
      r: clampChannel((r + m) * 255),
      g: clampChannel((g + m) * 255),
      b: clampChannel((b + m) * 255),
      a: Math.min(1, Math.max(0, a)),
    };
  }
  return null;
}

function hexChannel(value: number): string {
  return Math.round(clampChannel(value)).toString(16).padStart(2, "0");
}

function toHex(color: Rgba, keepAlpha = false): string {
  const base = `#${hexChannel(color.r)}${hexChannel(color.g)}${hexChannel(color.b)}`;
  if (keepAlpha && color.a < 0.999) return `${base}${hexChannel(color.a * 255)}`;
  return base;
}

function mix(first: Rgba, second: Rgba, amount: number): Rgba {
  const t = Math.min(1, Math.max(0, amount));
  return {
    r: first.r + (second.r - first.r) * t,
    g: first.g + (second.g - first.g) * t,
    b: first.b + (second.b - first.b) * t,
    a: first.a + (second.a - first.a) * t,
  };
}

function rgba(color: Rgba, alpha: number): string {
  return `rgba(${Math.round(color.r)}, ${Math.round(color.g)}, ${Math.round(color.b)}, ${Math.round(alpha * 100) / 100})`;
}

function luminance(color: Rgba): number {
  const linear = (channel: number): number => {
    const value = channel / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * linear(color.r) + 0.7152 * linear(color.g) + 0.0722 * linear(color.b);
}

function contrastText(background: Rgba): string {
  return luminance(background) > 0.45 ? "#111111" : "#ffffff";
}

function resolveValue(input: string, vars: Record<string, string>, depth = 0): string {
  if (depth > 8 || !input.includes("var(")) return input.trim();
  let output = "";
  let cursor = 0;
  while (cursor < input.length) {
    const start = input.indexOf("var(", cursor);
    if (start === -1) {
      output += input.slice(cursor);
      break;
    }
    output += input.slice(cursor, start);
    let parens = 0;
    let end = start + 3;
    for (; end < input.length; end += 1) {
      const char = input[end];
      if (char === "(") parens += 1;
      else if (char === ")") {
        parens -= 1;
        if (parens === 0) break;
      }
    }
    const inner = input.slice(start + 4, end);
    let comma = -1;
    let nested = 0;
    for (let index = 0; index < inner.length; index += 1) {
      const char = inner[index];
      if (char === "(") nested += 1;
      else if (char === ")") nested -= 1;
      else if (char === "," && nested === 0) {
        comma = index;
        break;
      }
    }
    const name = (comma === -1 ? inner : inner.slice(0, comma)).trim();
    const fallback = comma === -1 ? "" : inner.slice(comma + 1).trim();
    const raw = vars[name];
    const replacement = raw !== undefined ? resolveValue(raw, vars, depth + 1) : fallback ? resolveValue(fallback, vars, depth + 1) : "";
    output += replacement;
    cursor = end + 1;
  }
  return output.trim();
}

function firstColor(value: string): Rgba | null {
  const cleaned = value.replace(/!important/gi, "").trim();
  if (!cleaned) return null;
  const direct = parseColor(cleaned);
  if (direct) return direct;
  const match = cleaned.match(/#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)|hsla?\([^)]*\)/);
  return match ? parseColor(match[0]) : null;
}

/* ------------------------------ Selector helpers ------------------------------ */

function splitSelectorList(selector: string): string[] {
  const parts: string[] = [];
  let current = "";
  let depth = 0;
  let quote = "";
  for (let index = 0; index < selector.length; index += 1) {
    const char = selector[index]!;
    if (quote) {
      current += char;
      if (char === quote && selector[index - 1] !== "\\") quote = "";
      continue;
    }
    if (char === '"' || char === "'") {
      quote = char;
      current += char;
      continue;
    }
    if (char === "(" || char === "[") depth += 1;
    else if (char === ")" || char === "]") depth = Math.max(0, depth - 1);
    if (char === "," && depth === 0) {
      parts.push(current);
      current = "";
      continue;
    }
    current += char;
  }
  parts.push(current);
  return parts.map((part) => part.trim()).filter(Boolean);
}

function mapTyporaClasses(selector: string): string {
  let result = selector;
  for (const [pattern, replacement] of CLASS_MAP) {
    result = result.replace(pattern, replacement);
  }
  return result;
}

function escapeAttr(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}

interface ScopeInfo {
  rootScope: string;
  contentScope: string;
}

interface MappedSelector {
  selector: string;
  rootOnly: boolean;
  contentRoot: boolean;
}

function mapSelector(rawSelector: string, scope: ScopeInfo): MappedSelector | null {
  const normalized = rawSelector.replace(/\s+/g, " ").trim();
  if (!normalized) return null;

  let rest = normalized;
  let sawRoot = false;
  for (;;) {
    const match = rest.match(/^(?::root|html|body)(?:\[[^\]]*\])?(?:\.[\w-]+|#[\w-]+)?(?=$|[\s>+~])/);
    if (!match) break;
    sawRoot = true;
    rest = rest
      .slice(match[0].length)
      .replace(/^\s*[>+~]\s*/, "")
      .replace(/^\s+/, "");
    if (!rest) break;
  }

  if (sawRoot && !rest) {
    return { selector: scope.rootScope, rootOnly: true, contentRoot: true };
  }

  let mapped = mapTyporaClasses(rest || normalized);
  const hadWrite = /#write(?![\w-])/.test(mapped);
  if (hadWrite) {
    mapped = mapped.replace(/#write(?![\w-])/g, scope.contentScope);
    return {
      selector: mapped,
      rootOnly: false,
      contentRoot: mapped === scope.contentScope,
    };
  }

  if (/^\.(?:app|rst-)/.test(mapped)) {
    return { selector: `${scope.rootScope} ${mapped}`, rootOnly: false, contentRoot: false };
  }

  if (sawRoot) {
    return { selector: `${scope.contentScope} ${mapped}`, rootOnly: false, contentRoot: false };
  }

  return { selector: `${scope.contentScope} ${mapped}`, rootOnly: false, contentRoot: false };
}

/* ------------------------------ Token synthesis ------------------------------ */

function buildTokenCss(scope: ScopeInfo, vars: Record<string, string>, rootBg: Rgba | null, rootFg: Rgba | null, rootAccent: Rgba | null, rootSelection: Rgba | null): { css: string; scheme: "light" | "dark" } {
  const resolvedBg = rootBg ?? firstColor(resolveValue(vars["--bg-color"] ?? "", vars));
  const resolvedFg = rootFg ?? firstColor(resolveValue(vars["--text-color"] ?? "", vars));
  const resolvedAccent = rootAccent ?? firstColor(resolveValue(vars["--primary-color"] ?? "", vars));
  const resolvedSelection = rootSelection ?? firstColor(resolveValue(vars["--select-text-bg-color"] ?? "", vars));

  const black = parseColor("#000000")!;
  const white = parseColor("#ffffff")!;

  let bg = resolvedBg;
  if (!bg) bg = resolvedFg && luminance(resolvedFg) > 0.5 ? parseColor("#111318")! : white;
  let fg = resolvedFg;
  if (!fg) fg = luminance(bg) < 0.45 ? parseColor("#e6edf3")! : parseColor("#1f2328")!;

  const scheme: "light" | "dark" = luminance(bg) < 0.45 ? "dark" : "light";
  const dark = scheme === "dark";
  const accent = resolvedAccent ?? parseColor(dark ? "#58a6ff" : "#0969da")!;

  const surface = mix(bg, fg, dark ? 0.07 : 0.045);
  const surface2 = mix(bg, fg, dark ? 0.13 : 0.095);
  const barBg = mix(bg, fg, dark ? 0.03 : 0.025);
  const border = mix(bg, fg, dark ? 0.22 : 0.16);
  const fgMuted = mix(fg, bg, 0.38);
  const linkHover = mix(accent, dark ? white : black, dark ? 0.22 : 0.2);
  const inlineCodeBg = rgba(fg, dark ? 0.14 : 0.08);
  const codeBlockBg = mix(bg, fg, dark ? 0.06 : 0.045);
  const blockquoteBg = rgba(accent, dark ? 0.08 : 0.05);
  const blockquoteBorder = mix(accent, bg, dark ? 0.25 : 0.3);
  const selection = resolvedSelection ? toHex(resolvedSelection, true) : rgba(accent, dark ? 0.36 : 0.24);
  const accentFg = contrastText(accent);
  const accentSoft = rgba(accent, dark ? 0.18 : 0.1);
  const danger = parseColor(dark ? "#f87171" : "#cf222e")!;
  const warning = parseColor(dark ? "#e3b341" : "#9a6700")!;
  const success = parseColor(dark ? "#3fb950" : "#1a7f37")!;
  const shadow = dark ? "0 10px 28px rgba(0, 0, 0, 0.55)" : "0 8px 24px rgba(15, 23, 42, 0.14)";
  const focusRing = `0 0 0 2px ${toHex(bg)}, 0 0 0 4px ${rgba(accent, 0.55)}`;

  const syntax = dark
    ? { keyword: "#ff7b72", string: "#a5d6ff", number: "#79c0ff", function: "#d2a8ff", type: "#7ee787", property: "#ffa657" }
    : { keyword: "#cf222e", string: "#0a3069", number: "#0550ae", function: "#8250df", type: "#116329", property: "#953800" };

  const uiFont = 'var(--ms-ui-font, "Inter Variable", "Vazirmatn Variable", -apple-system, "Segoe UI", "Noto Sans", system-ui, sans-serif)';

  const rootLines = [
    `  color-scheme: ${scheme};`,
    `  --ms-bg: ${toHex(bg)};`,
    `  --ms-bar-bg: ${toHex(barBg)};`,
    `  --ms-surface: ${toHex(surface)};`,
    `  --ms-surface-2: ${toHex(surface2)};`,
    `  --ms-fg: ${toHex(fg)};`,
    `  --ms-fg-muted: ${toHex(fgMuted)};`,
    `  --ms-border: ${toHex(border)};`,
    `  --ms-accent: ${toHex(accent)};`,
    `  --ms-accent-fg: ${accentFg};`,
    `  --ms-accent-soft: ${accentSoft};`,
    `  --ms-danger: ${toHex(danger)};`,
    `  --ms-shadow: ${shadow};`,
    `  --ms-font-ui: ${uiFont};`,
    `  --ms-doc-bg: ${toHex(bg)};`,
    `  --ms-doc-fg: ${toHex(fg)};`,
    `  --ms-doc-heading-fg: ${toHex(fg)};`,
    `  --ms-doc-heading-font: var(--ms-font-english, "Inter Variable", "Vazirmatn Variable", "Segoe UI", Arial, sans-serif);`,
    `  --ms-doc-heading-weight: 600;`,
    `  --ms-doc-h1-rule: ${toHex(border)};`,
    `  --ms-doc-h2-rule: ${toHex(border)};`,
    `  --ms-doc-link: ${toHex(accent)};`,
    `  --ms-doc-link-hover: ${toHex(linkHover)};`,
    `  --ms-doc-inline-code-bg: ${inlineCodeBg};`,
    `  --ms-doc-inline-code-fg: ${toHex(fg)};`,
    `  --ms-doc-code-block-bg: ${toHex(codeBlockBg)};`,
    `  --ms-doc-code-border: ${toHex(border)};`,
    `  --ms-doc-code-fg: ${toHex(fg)};`,
    `  --ms-doc-blockquote-bg: ${blockquoteBg};`,
    `  --ms-doc-blockquote-border: ${toHex(blockquoteBorder)};`,
    `  --ms-doc-blockquote-fg: ${toHex(fgMuted)};`,
    `  --ms-doc-table-head-bg: ${toHex(surface)};`,
    `  --ms-doc-table-border: ${toHex(border)};`,
    `  --ms-doc-table-stripe: ${rgba(fg, dark ? 0.03 : 0.025)};`,
    `  --ms-doc-hr: ${toHex(border)};`,
    `  --ms-doc-selection: ${selection};`,
  ];

  const editorLines = [
    `  --rst-bg: var(--ms-doc-bg);`,
    `  --rst-fg: var(--ms-doc-fg);`,
    `  --rst-accent: var(--ms-doc-link);`,
    `  --rst-selection: var(--ms-doc-selection);`,
    `  --rst-code-bg: var(--ms-doc-inline-code-bg);`,
    `  --rst-surface: ${toHex(surface)};`,
    `  --rst-surface-2: ${toHex(surface2)};`,
    `  --rst-fg-muted: ${toHex(fgMuted)};`,
    `  --rst-border: ${toHex(border)};`,
    `  --rst-accent-fg: ${accentFg};`,
    `  --rst-danger: ${toHex(danger)};`,
    `  --rst-warning: ${toHex(warning)};`,
    `  --rst-success: ${toHex(success)};`,
    `  --rst-shadow: ${shadow};`,
    `  --rst-focus-ring: ${focusRing};`,
    `  --rst-invisible: ${toHex(warning)};`,
    `  --rst-gutter-bg: ${toHex(codeBlockBg)};`,
    `  --rst-active-line: ${rgba(accent, dark ? 0.08 : 0.06)};`,
    `  --rst-radius: 6px;`,
    `  --rst-syntax-keyword: ${syntax.keyword};`,
    `  --rst-syntax-string: ${syntax.string};`,
    `  --rst-syntax-number: ${syntax.number};`,
    `  --rst-syntax-comment: ${toHex(fgMuted)};`,
    `  --rst-syntax-function: ${syntax.function};`,
    `  --rst-syntax-type: ${syntax.type};`,
    `  --rst-syntax-property: ${syntax.property};`,
    `  --rst-font-size: var(--ms-font-size-en, 17px);`,
    `  --rst-line-height: var(--ms-line-height, 1.7);`,
    `  --rst-ui-font-size: 13px;`,
    '  --rst-font-sans: var(--ms-font-persian, "Vazirmatn Variable", "Noto Sans Arabic", Tahoma, sans-serif);',
    '  --rst-content-font: var(--ms-font-english, "Inter Variable", "Vazirmatn Variable", "Segoe UI", Arial, sans-serif);',
    '  --rst-font-mono: var(--ms-font-code, "JetBrains Mono Variable", Consolas, "Liberation Mono", monospace);',
    '  --rst-content-font-mono: var(--ms-font-code, "JetBrains Mono Variable", Consolas, "Liberation Mono", monospace);',
  ];

  const css = [
    `/* Generated design tokens for ${scope.rootScope} (do not edit by hand). */`,
    `${scope.rootScope} {`,
    ...rootLines,
    `}`,
    `${scope.rootScope} .rst-editor {`,
    ...editorLines,
    `}`,
  ].join("\n");

  return { css, scheme };
}

/* --------------------------------- Compiler --------------------------------- */

function sanitizeDeclarations(rule: Rule, warnings: Set<string>): void {
  for (const node of [...(rule.nodes ?? [])]) {
    if (node.type === "comment") continue;
    if (node.type !== "decl") continue;
    const decl = node as Declaration;
    const prop = decl.prop.toLowerCase();
    if (prop === "behavior" || prop === "-moz-binding" || prop === "binding") {
      warnings.add(`Unsafe CSS property "${prop}" was removed.`);
      decl.remove();
      continue;
    }
    if (DANGEROUS_VALUE.test(decl.value)) {
      warnings.add(`A CSS value for "${prop}" used a disallowed construct and was removed.`);
      decl.remove();
      continue;
    }
    let blockedUrl: string | null = null;
    URL_PATTERN.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = URL_PATTERN.exec(decl.value)) !== null) {
      const target = (match[2] ?? "").trim();
      const allowed = target.startsWith("data:image/") || target.startsWith("#") || target === "";
      if (!allowed) {
        blockedUrl = target;
        break;
      }
    }
    if (blockedUrl !== null) {
      warnings.add(`External url(...) in "${prop}" was removed. Only data:image/ and #fragment URLs are allowed in custom CSS.`);
      decl.remove();
    }
  }
}

export function compileCustomTheme(fileName: string, source: string): CompiledTheme {
  const safeName = fileName.replace(/[\\"]/g, "");
  const id = customThemeId(safeName);
  const scope: ScopeInfo = {
    rootScope: `:root[data-theme="${escapeAttr(id)}"]`,
    contentScope: `:root[data-theme="${escapeAttr(id)}"] .app .rst-editor :is(.rst-wysiwyg .ProseMirror, .rst-content)`,
  };
  const warnings = new Set<string>();
  const vars: Record<string, string> = {};
  let rootBg: Rgba | null = null;
  let rootFg: Rgba | null = null;
  let rootAccent: Rgba | null = null;
  let rootSelection: Rgba | null = null;

  let root: Root;
  try {
    root = parse(source, { from: undefined });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const fallback = buildTokenCss(scope, vars, null, null, null, null);
    return {
      css: `${fallback.css}\n/* Theme could not be parsed: ${message.replace(/\*\//g, "* /")} */`,
      warnings: [`CSS syntax error: ${message}`],
      scheme: fallback.scheme,
    };
  }

  const originalSelectors = new WeakMap<Rule, string>();

  const transformRule = (rule: Rule, parentOriginal: string | null): void => {
    const original = rule.selector;
    let selectorSource = original;
    if (parentOriginal && original.includes("&")) {
      selectorSource = original.replace(/&/g, `:is(${parentOriginal})`);
    }
    originalSelectors.set(rule, selectorSource);

    const mapped: MappedSelector[] = [];
    for (const part of splitSelectorList(selectorSource)) {
      const result = mapSelector(part, scope);
      if (result) mapped.push(result);
    }
    if (mapped.length === 0) {
      rule.remove();
      return;
    }

    const allRoot = mapped.every((item) => item.rootOnly);
    const allScopedRoot = mapped.every((item) => item.contentRoot);

    sanitizeDeclarations(rule, warnings);

    if (allRoot) {
      let droppedLayout = false;
      let strippedTypography = false;
      for (const node of [...(rule.nodes ?? [])]) {
        if (node.type !== "decl") continue;
        const decl = node as Declaration;
        const prop = decl.prop.toLowerCase();
        if (prop.startsWith("--")) {
          vars[prop] = decl.value;
          continue;
        }
        if (TYPOGRAPHY_PROPS.has(prop)) {
          strippedTypography = true;
          decl.remove();
          continue;
        }
        if (!ROOT_KEEP_PROPS.has(prop)) {
          droppedLayout = true;
          decl.remove();
          continue;
        }
        if (prop === "color") rootFg ??= firstColor(decl.value);
        if (prop === "background-color" || prop === "background") rootBg ??= firstColor(decl.value);
      }
      if (strippedTypography) {
        warnings.add("Typography declarations on html/body were skipped so Settings → Typography stays in control.");
      }
      if (droppedLayout) {
        warnings.add("Layout declarations on html/body were skipped; style document elements instead.");
      }
    } else {
      if (allScopedRoot) {
        for (const node of [...(rule.nodes ?? [])]) {
          if (node.type !== "decl") continue;
          const decl = node as Declaration;
          if (TYPOGRAPHY_PROPS.has(decl.prop.toLowerCase())) {
            decl.remove();
            warnings.add("Typography declarations on #write were skipped so Settings → Typography stays in control.");
          }
        }
      }
      for (const node of rule.nodes ?? []) {
        if (node.type === "decl") {
          const decl = node as Declaration;
          if (decl.prop.startsWith("--") && mapped.some((item) => item.contentRoot)) {
            vars[decl.prop] = decl.value;
          }
        }
      }
    }

    // Collect colour hints declared in root-like rules even when they mix with other selectors.
    for (const node of rule.nodes ?? []) {
      if (node.type !== "decl") continue;
      const decl = node as Declaration;
      if (decl.prop.startsWith("--")) {
        if (mapped.some((item) => item.rootOnly || item.contentRoot)) vars[decl.prop] = decl.value;
        continue;
      }
      const prop = decl.prop.toLowerCase();
      if (prop === "color") rootFg ??= firstColor(decl.value);
      if (prop === "background-color" || prop === "background") rootBg ??= firstColor(decl.value);
    }

    rule.selector = mapped.map((item) => item.selector).join(", ");

    if (rule.nodes?.length === 0) {
      rule.remove();
      return;
    }
    transformContainer(rule, selectorSource, false);
  };

  const transformContainer = (container: Root | Rule | AtRule, parentOriginal: string | null, insideKeyframes: boolean): void => {
    for (const node of [...(container.nodes ?? [])]) {
      if (node.type === "comment") continue;
      if (node.type === "rule") {
        if (insideKeyframes) {
          sanitizeDeclarations(node as Rule, warnings);
        } else {
          transformRule(node as Rule, parentOriginal);
        }
        continue;
      }
      if (node.type === "atrule") {
        handleAtRule(node as AtRule, parentOriginal);
        continue;
      }
      if (node.type === "decl") {
        // Declarations of a style rule belong to that rule; only containers like :root or @media must not own any.
        if (container.type !== "rule") node.remove();
        continue;
      }
    }
  };

  const handleAtRule = (atRule: AtRule, parentOriginal: string | null): void => {
    const name = atRule.name.toLowerCase();
    if (BLOCKED_AT_RULES.has(name)) {
      warnings.add(`@${atRule.name} was removed (unsupported in custom themes).`);
      atRule.remove();
      return;
    }
    if (!PASS_THROUGH_AT_RULES.has(name)) {
      warnings.add(`@${atRule.name} was removed (unsupported in custom themes).`);
      atRule.remove();
      return;
    }
    if (name === "keyframes" || name === "-webkit-keyframes") {
      for (const frame of atRule.nodes ?? []) {
        if (frame.type === "rule") sanitizeDeclarations(frame as Rule, warnings);
      }
      return;
    }
    transformContainer(atRule, parentOriginal, false);
    if (!atRule.nodes || atRule.nodes.length === 0) atRule.remove();
  };

  // Collect root variables first so token synthesis sees every declaration, including later overrides.
  root.walkRules((rule) => {
    const parent = rule.parent;
    if (parent && parent.type === "atrule") return;
    for (const part of splitSelectorList(rule.selector)) {
      const normalized = part.replace(/\s+/g, " ").trim().toLowerCase();
      if (/^(?::root|html|body)(\s+(?:body))?$/.test(normalized) || normalized === "html body") {
        for (const node of rule.nodes ?? []) {
          if (node.type !== "decl") continue;
          const decl = node as Declaration;
          if (decl.prop.startsWith("--")) vars[decl.prop] = decl.value;
          else if (decl.prop.toLowerCase() === "color") rootFg = firstColor(decl.value) ?? rootFg;
          else if (decl.prop === "background-color" || decl.prop === "background") rootBg = firstColor(decl.value) ?? rootBg;
        }
      }
    }
  });
  for (const [name, value] of Object.entries(vars)) {
    if (name === "--primary-color") rootAccent = firstColor(resolveValue(value, vars));
    if (name === "--select-text-bg-color") rootSelection = firstColor(resolveValue(value, vars));
    if (name === "--bg-color") rootBg = firstColor(resolveValue(value, vars)) ?? rootBg;
    if (name === "--text-color") rootFg = firstColor(resolveValue(value, vars)) ?? rootFg;
  }

  transformContainer(root, null, false);

  const tokens = buildTokenCss(scope, vars, rootBg, rootFg, rootAccent, rootSelection);
  const css = `${tokens.css}\n\n${root.toString()}`;
  return { css, warnings: [...warnings].slice(0, 24), scheme: tokens.scheme };
}
