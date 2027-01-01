import { describe, expect, it } from "vitest";
import {
  BUNDLED_FONTS,
  DEFAULT_SETTINGS,
  SETTINGS_VERSION,
  buildFontStacks,
  coerceSettings,
  effectiveFontSizes,
  fontStack,
} from "./settings";

describe("coerceSettings", () => {
  it("returns defaults for missing or non-object input", () => {
    expect(coerceSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(coerceSettings(undefined)).toEqual(DEFAULT_SETTINGS);
    expect(coerceSettings("broken")).toEqual(DEFAULT_SETTINGS);
    expect(coerceSettings([])).toEqual(DEFAULT_SETTINGS);
  });

  it("keeps valid values and clamps numbers into their safe ranges", () => {
    const settings = coerceSettings({
      version: 99,
      themeId: "custom:solarized.css",
      uiAppearance: "dark",
      contentWidthRem: 999,
      fontSizePx: 100,
      lineHeight: 0.2,
      persianFontScale: 9,
      englishFontScale: 0.1,
      codeFontScale: 3,
      autoSaveIntervalSec: 1,
      recentLimit: 500,
      tabSize: 4,
      autoSave: true,
      restoreSession: false,
    });
    expect(settings.version).toBe(SETTINGS_VERSION);
    expect(settings.themeId).toBe("custom:solarized.css");
    expect(settings.uiAppearance).toBe("dark");
    expect(settings.contentWidthRem).toBe(80);
    expect(settings.fontSizePx).toBe(24);
    expect(settings.lineHeight).toBe(1.3);
    expect(settings.persianFontScale).toBe(1.3);
    expect(settings.englishFontScale).toBe(0.8);
    expect(settings.codeFontScale).toBe(1.2);
    expect(settings.autoSaveIntervalSec).toBe(5);
    expect(settings.recentLimit).toBe(30);
    expect(settings.tabSize).toBe(4);
    expect(settings.autoSave).toBe(true);
    expect(settings.restoreSession).toBe(false);
  });

  it("falls back to defaults for invalid enum and string values", () => {
    const settings = coerceSettings({
      themeId: "  ",
      uiAppearance: "neon",
      defaultMode: "preview",
      imageStrategy: "inline",
      sidebarTab: "graph",
      persianFont: "   ",
      assetsDir: "",
      tabSize: "3",
      contentWidthRem: "",
      shortcuts: { "file.save": "Mod+Alt+S", empty: "  ", bad: 4 },
    });
    expect(settings.themeId).toBe(DEFAULT_SETTINGS.themeId);
    expect(settings.uiAppearance).toBe("theme");
    expect(settings.defaultMode).toBe("wysiwyg");
    expect(settings.imageStrategy).toBe("assets");
    expect(settings.sidebarTab).toBe("outline");
    expect(settings.persianFont).toBe(DEFAULT_SETTINGS.persianFont);
    expect(settings.assetsDir).toBe("assets");
    expect(settings.tabSize).toBe(2);
    expect(settings.contentWidthRem).toBeNull();
    expect(settings.shortcuts).toEqual({ "file.save": "Mod+Alt+S" });
  });

  it("rounds reading width to half-rem steps and ignores damaged recent entries", () => {
    const settings = coerceSettings({
      contentWidthRem: 50.3,
      recentFiles: [
        { path: "C:\\Docs\\a.md", name: "a.md", openedAt: 10 },
        { path: "C:\\Docs\\b.md" },
        null,
        { name: "missing-path.md" },
        "string entry",
      ],
    });
    expect(settings.contentWidthRem).toBe(50.5);
    expect(settings.recentFiles).toEqual([
      { path: "C:\\Docs\\a.md", name: "a.md", openedAt: 10 },
      { path: "C:\\Docs\\b.md", name: "b.md", openedAt: 0 },
    ]);
  });

  it("keeps null reading width when omitted", () => {
    expect(coerceSettings({}).contentWidthRem).toBeNull();
    expect(coerceSettings({ contentWidthRem: null }).contentWidthRem).toBeNull();
  });
});

describe("fonts", () => {
  it("bundles offline fonts with OFL substitutes", () => {
    expect(BUNDLED_FONTS.persian).toContain("Vazirmatn Variable");
    expect(BUNDLED_FONTS.english).toContain("Inter Variable");
    expect(BUNDLED_FONTS.code).toContain("JetBrains Mono Variable");
  });

  it("quotes family names and strips unsafe CSS characters", () => {
    expect(fontStack("Tahoma", ["Arial", "sans-serif"])).toBe('"Tahoma", Arial, sans-serif');
    expect(fontStack('Bad"; font-family: x', ["sans-serif"])).toBe('"Bad font-family: x", sans-serif');
    expect(fontStack('"IRANSans"', ["sans-serif"])).toBe('"IRANSans", sans-serif');
    expect(fontStack("  ", ["sans-serif"])).toBe("sans-serif");
  });

  it("builds stacks with Persian and code fallbacks", () => {
    const stacks = buildFontStacks({ ...DEFAULT_SETTINGS, persianFont: "Sahel", codeFont: "Fira Code" });
    expect(stacks.persian).toBe('"Sahel", "Vazirmatn Variable", "Noto Sans Arabic", Tahoma, Arial, sans-serif');
    expect(stacks.english).toBe('"Inter Variable", "Inter Variable", "Vazirmatn Variable", "Segoe UI", Arial, sans-serif');
    expect(stacks.code).toContain('"Fira Code"');
    expect(stacks.code).toContain("Vazirmatn Variable");
    expect(stacks.ui).toContain('"Inter Variable"');
  });

  it("computes per-language font sizes", () => {
    const sizes = effectiveFontSizes({
      ...DEFAULT_SETTINGS,
      fontSizePx: 17,
      persianFontScale: 1.1,
      englishFontScale: 1,
      codeFontScale: 0.9,
    });
    expect(sizes).toEqual({ persian: 18.7, english: 17, code: 15.3 });
  });
});
