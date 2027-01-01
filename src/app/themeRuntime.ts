import { buildFontStacks, effectiveFontSizes, type Settings } from "../settings/settings";
import { DEFAULT_THEME_ID, getTheme, isBuiltinThemeId, isCustomThemeId, type ThemeScheme } from "../themes";
import { compileThemeCached, type CustomThemeInfo } from "../themes/themeService";

const CUSTOM_STYLE_ID = "markdown-studio-custom-theme";
const THEME_CACHE_KEY = "markdown-studio.theme";

export interface ResolvedTheme {
  themeId: string;
  scheme: ThemeScheme;
  customCss: string | null;
  customFileName: string | null;
  warnings: string[];
  fallback: boolean;
}

export function resolveActiveTheme(settings: Settings, customThemes: CustomThemeInfo[]): ResolvedTheme {
  const themeId = settings.themeId;
  if (isBuiltinThemeId(themeId)) {
    return { themeId, scheme: getTheme(themeId).scheme, customCss: null, customFileName: null, warnings: [], fallback: false };
  }
  if (isCustomThemeId(themeId)) {
    const fileName = themeId.slice("custom:".length);
    const theme = customThemes.find((entry) => entry.fileName === fileName);
    if (theme) {
      const compiled = compileThemeCached(fileName, theme.content);
      return {
        themeId: `custom:${fileName}`,
        scheme: compiled.scheme,
        customCss: compiled.css,
        customFileName: fileName,
        warnings: compiled.warnings,
        fallback: false,
      };
    }
  }
  const fallback = getTheme(DEFAULT_THEME_ID);
  return { themeId: fallback.id, scheme: fallback.scheme, customCss: null, customFileName: null, warnings: [], fallback: true };
}

/** Apply the active theme, UI appearance and typography tokens to the document root. */
export function applyThemeToDocument(settings: Settings, customThemes: CustomThemeInfo[]): ResolvedTheme {
  const resolved = resolveActiveTheme(settings, customThemes);
  const root = document.documentElement;
  root.dataset.theme = resolved.themeId;
  root.dataset.ui = settings.uiAppearance === "theme" ? resolved.scheme : settings.uiAppearance;

  let styleEl = document.getElementById(CUSTOM_STYLE_ID) as HTMLStyleElement | null;
  if (resolved.customCss) {
    if (!styleEl) {
      styleEl = document.createElement("style");
      styleEl.id = CUSTOM_STYLE_ID;
      (document.head ?? root).append(styleEl);
    }
    styleEl.textContent = resolved.customCss;
  } else if (styleEl) {
    styleEl.remove();
  }

  const stacks = buildFontStacks(settings);
  const sizes = effectiveFontSizes(settings);
  root.style.setProperty("--ms-font-persian", stacks.persian);
  root.style.setProperty("--ms-font-english", stacks.english);
  root.style.setProperty("--ms-font-code", stacks.code);
  root.style.setProperty("--ms-font-size-fa", `${sizes.persian}px`);
  root.style.setProperty("--ms-font-size-en", `${sizes.english}px`);
  root.style.setProperty("--ms-font-size-code", `${sizes.code}px`);
  root.style.setProperty("--ms-line-height", String(settings.lineHeight));
  if (settings.contentWidthRem === null) root.style.removeProperty("--ms-content-width");
  else root.style.setProperty("--ms-content-width", `${settings.contentWidthRem}rem`);

  try {
    window.localStorage.setItem(THEME_CACHE_KEY, resolved.themeId);
  } catch {
    /* storage unavailable */
  }
  return resolved;
}
