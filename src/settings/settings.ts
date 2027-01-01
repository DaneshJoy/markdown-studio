import type { EditorMode } from "@raasta/core";

export type UiAppearance = "theme" | "light" | "dark";
export type ImageStrategy = "relative" | "assets";
export type SidebarTab = "outline" | "files" | "search";

export interface RecentFile {
  path: string;
  name: string;
  openedAt: number;
}

export interface Settings {
  version: number;
  themeId: string;
  uiAppearance: UiAppearance;
  /** null = use the active theme's default reading width. */
  contentWidthRem: number | null;
  fontSizePx: number;
  lineHeight: number;
  persianFontScale: number;
  englishFontScale: number;
  codeFontScale: number;
  persianFont: string;
  englishFont: string;
  codeFont: string;
  defaultMode: EditorMode;
  autoSave: boolean;
  autoSaveIntervalSec: number;
  spellCheck: boolean;
  wordWrap: boolean;
  tabSize: number;
  defaultSaveLocation: string;
  recentLimit: number;
  restoreSession: boolean;
  imageStrategy: ImageStrategy;
  assetsDir: string;
  sidebarVisible: boolean;
  sidebarTab: SidebarTab;
  recentFiles: RecentFile[];
  shortcuts: Record<string, string>;
}

export const SETTINGS_VERSION = 1;
export const DEFAULT_THEME_ID = "github-light";
export const DEFAULT_PERSIAN_FONT = "Vazirmatn Variable";
export const DEFAULT_ENGLISH_FONT = "Inter Variable";
export const DEFAULT_CODE_FONT = "JetBrains Mono Variable";

export const BUNDLED_FONTS = {
  persian: ["Vazirmatn Variable"] as const,
  english: ["Inter Variable"] as const,
  code: ["JetBrains Mono Variable"] as const,
};

export const DEFAULT_SETTINGS: Settings = {
  version: SETTINGS_VERSION,
  themeId: DEFAULT_THEME_ID,
  uiAppearance: "theme",
  contentWidthRem: null,
  fontSizePx: 16,
  lineHeight: 1.7,
  persianFontScale: 1,
  englishFontScale: 1,
  codeFontScale: 1,
  persianFont: DEFAULT_PERSIAN_FONT,
  englishFont: DEFAULT_ENGLISH_FONT,
  codeFont: DEFAULT_CODE_FONT,
  defaultMode: "wysiwyg",
  autoSave: false,
  autoSaveIntervalSec: 30,
  spellCheck: false,
  wordWrap: true,
  tabSize: 2,
  defaultSaveLocation: "",
  recentLimit: 10,
  restoreSession: true,
  imageStrategy: "assets",
  assetsDir: "assets",
  sidebarVisible: false,
  sidebarTab: "outline",
  recentFiles: [],
  shortcuts: {},
};

function clampNumber(value: unknown, fallback: number, min: number, max: number): number {
  const number = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, number));
}

function pickBoolean(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback;
}

function pickString(value: unknown, fallback: string): string {
  return typeof value === "string" ? value : fallback;
}

function pickEnum<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return typeof value === "string" && (allowed as readonly string[]).includes(value) ? (value as T) : fallback;
}

/** Merge raw JSON with defaults and clamp every value so a damaged settings file cannot break the app. */
export function coerceSettings(raw: unknown): Settings {
  const input = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const defaults = DEFAULT_SETTINGS;

  const recentFiles: RecentFile[] = Array.isArray(input.recentFiles)
    ? input.recentFiles
        .filter(
          (entry): entry is Record<string, unknown> =>
            Boolean(entry) && typeof entry === "object" && typeof (entry as Record<string, unknown>).path === "string",
        )
        .map((entry) => ({
          path: String(entry.path),
          name: typeof entry.name === "string" && entry.name ? entry.name : String(entry.path).split(/[\\/]/).pop() || "Untitled.md",
          openedAt: typeof entry.openedAt === "number" ? entry.openedAt : 0,
        }))
        .slice(0, 50)
    : [];

  const shortcuts: Record<string, string> = {};
  if (input.shortcuts && typeof input.shortcuts === "object") {
    for (const [key, value] of Object.entries(input.shortcuts as Record<string, unknown>)) {
      if (typeof key === "string" && typeof value === "string" && value.trim()) shortcuts[key] = value.trim();
    }
  }

  const themeId = pickString(input.themeId, defaults.themeId).trim() || defaults.themeId;

  return {
    version: SETTINGS_VERSION,
    themeId,
    uiAppearance: pickEnum(input.uiAppearance, ["theme", "light", "dark"] as const, defaults.uiAppearance),
    contentWidthRem:
      input.contentWidthRem === null || input.contentWidthRem === undefined || input.contentWidthRem === ""
        ? null
        : Math.round(clampNumber(input.contentWidthRem, 50, 32, 80) * 2) / 2,
    fontSizePx: Math.round(clampNumber(input.fontSizePx, defaults.fontSizePx, 12, 24)),
    lineHeight: Math.round(clampNumber(input.lineHeight, defaults.lineHeight, 1.3, 2.2) * 100) / 100,
    persianFontScale: Math.round(clampNumber(input.persianFontScale, defaults.persianFontScale, 0.8, 1.3) * 100) / 100,
    englishFontScale: Math.round(clampNumber(input.englishFontScale, defaults.englishFontScale, 0.8, 1.3) * 100) / 100,
    codeFontScale: Math.round(clampNumber(input.codeFontScale, defaults.codeFontScale, 0.75, 1.2) * 100) / 100,
    persianFont: pickString(input.persianFont, defaults.persianFont).trim() || defaults.persianFont,
    englishFont: pickString(input.englishFont, defaults.englishFont).trim() || defaults.englishFont,
    codeFont: pickString(input.codeFont, defaults.codeFont).trim() || defaults.codeFont,
    defaultMode: pickEnum(input.defaultMode, ["wysiwyg", "source", "split"] as const, defaults.defaultMode),
    autoSave: pickBoolean(input.autoSave, defaults.autoSave),
    autoSaveIntervalSec: Math.round(clampNumber(input.autoSaveIntervalSec, defaults.autoSaveIntervalSec, 5, 600)),
    spellCheck: pickBoolean(input.spellCheck, defaults.spellCheck),
    wordWrap: pickBoolean(input.wordWrap, defaults.wordWrap),
    tabSize: pickEnum(String(input.tabSize ?? defaults.tabSize), ["2", "4"] as const, String(defaults.tabSize) as "2" | "4") === "4" ? 4 : 2,
    defaultSaveLocation: pickString(input.defaultSaveLocation, defaults.defaultSaveLocation).trim(),
    recentLimit: Math.round(clampNumber(input.recentLimit, defaults.recentLimit, 0, 30)),
    restoreSession: pickBoolean(input.restoreSession, defaults.restoreSession),
    imageStrategy: pickEnum(input.imageStrategy, ["relative", "assets"] as const, defaults.imageStrategy),
    assetsDir: pickString(input.assetsDir, defaults.assetsDir).trim() || "assets",
    sidebarVisible: pickBoolean(input.sidebarVisible, defaults.sidebarVisible),
    sidebarTab: pickEnum(input.sidebarTab, ["outline", "files", "search"] as const, defaults.sidebarTab),
    recentFiles,
    shortcuts,
  };
}

/** Build a CSS font stack from a user-selected family name, keeping the value safe for a CSS declaration. */
export function fontStack(font: string, fallbacks: string[]): string {
  const safe = font.replace(/["\\;{}<>]/g, "").trim();
  const quoted = safe ? `"${safe}"` : "";
  return [quoted, ...fallbacks.map((fallback) => (fallback.includes(" ") ? `"${fallback}"` : fallback))].filter(Boolean).join(", ");
}

export function buildFontStacks(settings: Settings): {
  persian: string;
  english: string;
  code: string;
  ui: string;
} {
  const persian = fontStack(settings.persianFont, [
    "Vazirmatn Variable",
    "Noto Sans Arabic",
    "Tahoma",
    "Arial",
    "sans-serif",
  ]);
  const english = fontStack(settings.englishFont, [
    "Inter Variable",
    "Vazirmatn Variable",
    "Segoe UI",
    "Arial",
    "sans-serif",
  ]);
  const code = fontStack(settings.codeFont, [
    "JetBrains Mono Variable",
    "Consolas",
    "Cascadia Mono",
    "Liberation Mono",
    "Courier New",
    "Vazirmatn Variable",
    "Tahoma",
    "monospace",
  ]);
  const ui = `"Inter Variable", "Vazirmatn Variable", -apple-system, "Segoe UI", "Noto Sans", system-ui, sans-serif`;
  return { persian, english, code, ui };
}

export function effectiveFontSizes(settings: Settings): { persian: number; english: number; code: number } {
  return {
    persian: Math.round(settings.fontSizePx * settings.persianFontScale * 10) / 10,
    english: Math.round(settings.fontSizePx * settings.englishFontScale * 10) / 10,
    code: Math.round(settings.fontSizePx * settings.codeFontScale * 10) / 10,
  };
}
