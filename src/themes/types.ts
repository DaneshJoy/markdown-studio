export type BuiltinThemeId = "github-light" | "github-dark" | "night" | "newsprint" | "academic";

/** A built-in theme id or a custom theme referenced as `custom:<file name>.css`. */
export type ThemeId = BuiltinThemeId | `custom:${string}`;

export type ThemeScheme = "light" | "dark";

export interface ThemeDefinition {
  id: BuiltinThemeId;
  label: string;
  /** Drives Raasta's `theme` option (syntax palette / color-scheme) and native controls. */
  scheme: ThemeScheme;
  description: string;
}

export const THEMES: readonly ThemeDefinition[] = [
  {
    id: "github-light",
    label: "GitHub Light",
    scheme: "light",
    description: "Clean white page, GitHub-style headings, tables and code blocks.",
  },
  {
    id: "github-dark",
    label: "GitHub Dark",
    scheme: "dark",
    description: "GitHub's dark canvas with softened borders and blue accents.",
  },
  {
    id: "night",
    label: "Night",
    scheme: "dark",
    description: "Distraction-free midnight palette with a narrower reading column.",
  },
  {
    id: "newsprint",
    label: "Newsprint",
    scheme: "light",
    description: "Warm paper and serif typography for long-form reading.",
  },
  {
    id: "academic",
    label: "Academic",
    scheme: "light",
    description: "Warm ivory paper, burgundy accents and classical serif headings for papers and theses.",
  },
] as const;

export const DEFAULT_THEME_ID: BuiltinThemeId = "github-light";

const CUSTOM_THEME_ID_PATTERN = /^custom:[A-Za-z0-9._ -]{1,120}$/;

export function isBuiltinThemeId(value: unknown): value is BuiltinThemeId {
  return typeof value === "string" && THEMES.some((theme) => theme.id === value);
}

export function isCustomThemeId(value: unknown): value is `custom:${string}` {
  return typeof value === "string" && CUSTOM_THEME_ID_PATTERN.test(value);
}

export function isThemeId(value: unknown): value is ThemeId {
  return isBuiltinThemeId(value) || isCustomThemeId(value);
}

export function getTheme(id: string): ThemeDefinition {
  return THEMES.find((theme) => theme.id === id) ?? THEMES[0]!;
}
