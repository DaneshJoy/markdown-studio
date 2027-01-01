import { invokeTauri, isTauri } from "../services/settingsService";
import { compileCustomTheme, type CompiledTheme } from "./themeAdapter";

export interface CustomThemeInfo {
  fileName: string;
  content: string;
}

interface ThemeEntry {
  fileName: string;
  content: string;
}

const BROWSER_THEMES_KEY = "markdown-studio.custom-themes";

export function isValidCustomThemeFileName(fileName: string): boolean {
  return (
    fileName.endsWith(".css") &&
    fileName.length <= 120 &&
    !fileName.startsWith(".") &&
    /^[A-Za-z0-9._ -]+\.css$/.test(fileName)
  );
}

function readBrowserThemes(): CustomThemeInfo[] {
  try {
    const raw = window.localStorage.getItem(BROWSER_THEMES_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return [];
    return Object.entries(parsed as Record<string, unknown>)
      .filter((entry): entry is [string, string] => typeof entry[1] === "string" && isValidCustomThemeFileName(entry[0]))
      .map(([fileName, content]) => ({ fileName, content }))
      .sort((a, b) => a.fileName.toLowerCase().localeCompare(b.fileName.toLowerCase()));
  } catch {
    return [];
  }
}

function writeBrowserThemes(themes: CustomThemeInfo[]): void {
  try {
    const record: Record<string, string> = {};
    for (const theme of themes) record[theme.fileName] = theme.content;
    window.localStorage.setItem(BROWSER_THEMES_KEY, JSON.stringify(record));
  } catch {
    /* storage unavailable */
  }
}

export async function listCustomThemes(): Promise<CustomThemeInfo[]> {
  if (!isTauri()) return readBrowserThemes();
  try {
    const entries = await invokeTauri<ThemeEntry[]>("custom_themes_list");
    return entries
      .filter((entry) => isValidCustomThemeFileName(entry.fileName))
      .map((entry) => ({ fileName: entry.fileName, content: entry.content }));
  } catch {
    return [];
  }
}

export async function saveCustomTheme(fileName: string, content: string): Promise<void> {
  if (!isValidCustomThemeFileName(fileName)) {
    throw new Error("Theme file name must end with .css and use only letters, digits, '.', '-', '_' and spaces.");
  }
  if (!isTauri()) {
    const themes = readBrowserThemes().filter((theme) => theme.fileName !== fileName);
    themes.push({ fileName, content });
    writeBrowserThemes(themes);
    return;
  }
  await invokeTauri<void>("custom_theme_save", { fileName, content });
}

export async function deleteCustomTheme(fileName: string): Promise<void> {
  if (!isValidCustomThemeFileName(fileName)) throw new Error("Invalid theme file name.");
  if (!isTauri()) {
    writeBrowserThemes(readBrowserThemes().filter((theme) => theme.fileName !== fileName));
    return;
  }
  await invokeTauri<void>("custom_theme_delete", { fileName });
}

export async function importCustomTheme(sourcePath: string): Promise<CustomThemeInfo> {
  if (!isTauri()) throw new Error("Importing theme files requires the desktop app.");
  const entry = await invokeTauri<ThemeEntry>("custom_theme_import", { sourcePath });
  return { fileName: entry.fileName, content: entry.content };
}

const compileCache = new Map<string, CompiledTheme>();
const COMPILE_CACHE_LIMIT = 24;

export function compileThemeCached(fileName: string, content: string): CompiledTheme {
  const key = `${fileName}\u0000${content}`;
  const cached = compileCache.get(key);
  if (cached) return cached;
  const compiled = compileCustomTheme(fileName, content);
  if (compileCache.size >= COMPILE_CACHE_LIMIT) {
    const oldest = compileCache.keys().next().value;
    if (oldest !== undefined) compileCache.delete(oldest);
  }
  compileCache.set(key, compiled);
  return compiled;
}
