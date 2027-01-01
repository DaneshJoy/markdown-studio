import { EditorState, Prec } from "@codemirror/state";
import { indentUnit } from "@codemirror/language";
import type { ChromeConfig, EditorExtensions, EditorPreset, FeatureFlags, LayoutConfig } from "@raasta/core";
import type { Settings } from "../settings/settings";

/**
 * Custom preset built on Raasta's documented `cms` preset (the only built-in preset
 * exposing Visual, Source and Split together). Module constants keep the option
 * objects referentially stable, so RaastaEditor does not call updateOptions on every render.
 */
export const EDITOR_PRESET: EditorPreset = {
  name: "studio",
  extends: "cms",
  mode: "wysiwyg",
};

export const EDITOR_CHROME: Partial<ChromeConfig> = {
  toolbar: "none",
  modeSwitcher: false,
  statusBar: false,
  bubbleMenu: true,
  slashMenu: true,
  outline: false,
  blockHandles: false,
};

export const EDITOR_LAYOUT: Partial<LayoutConfig> = {
  height: "100%",
  minHeight: "0",
  maxHeight: "none",
  contentMaxWidth: "var(--ms-content-width, 50rem)",
  splitCollapseWidthPx: 560,
  splitRatio: 0.5,
  toolbarOverflow: "menu",
  lineNumberPosition: "auto",
  zoom: 1,
  lineSpacing: 1,
  fontFamily: "",
  codeFontFamily: "",
};

let featuresCacheKey = "";
let featuresCache: Partial<FeatureFlags> | null = null;

export function featuresFor(settings: Settings): Partial<FeatureFlags> {
  const key = `${settings.spellCheck}|${settings.wordWrap}`;
  if (featuresCache && featuresCacheKey === key) return featuresCache;
  featuresCacheKey = key;
  featuresCache = {
    modes: ["wysiwyg", "source", "split"],
    gfmTables: true,
    taskLists: true,
    strikethrough: true,
    autolinks: true,
    math: true,
    mermaid: true,
    callouts: true,
    codeBlocks: true,
    images: true,
    frontmatter: true,
    rawHtml: true,
    customJsx: false,
    unknownComponents: false,
    allowEsm: false,
    allowExpressions: false,
    inputRules: true,
    smartPairs: true,
    tabIndents: true,
    findReplace: true,
    zwnjShortcuts: true,
    showInvisibles: false,
    normalizePersianOnPaste: true,
    pasteDigits: "keep",
    scrollSync: true,
    justifyParagraphs: false,
    spellcheck: settings.spellCheck,
    sourceLineNumbers: true,
    sourceActiveLine: true,
    sourceWordWrap: settings.wordWrap,
    sourceMonospace: true,
  };
  return featuresCache;
}

const extensionsCache = new Map<number, EditorExtensions>();

export function extensionsFor(tabSize: number): EditorExtensions {
  const size = tabSize === 4 ? 4 : 2;
  const cached = extensionsCache.get(size);
  if (cached) return cached;
  const indent = size === 4 ? "    " : "  ";
  const extensions: EditorExtensions = {
    source: [Prec.highest(indentUnit.of(indent)), EditorState.tabSize.of(size)],
  };
  extensionsCache.set(size, extensions);
  return extensions;
}
