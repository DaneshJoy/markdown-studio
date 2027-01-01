import { invoke } from "@tauri-apps/api/core";
import { invoke as tauriInvoke } from "@tauri-apps/api/core";
import { DEFAULT_SETTINGS, coerceSettings, type Settings } from "../settings/settings";

const BROWSER_SETTINGS_KEY = "markdown-studio.settings";
const THEME_CACHE_KEY = "markdown-studio.theme";

export function isTauri(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

export async function invokeTauri<T>(command: string, args?: Record<string, unknown>): Promise<T> {
  return tauriInvoke<T>(command, args);
}

export async function loadSettings(): Promise<Settings> {
  try {
    if (isTauri()) {
      const raw = await invoke<string | null>("settings_load");
      if (raw) return coerceSettings(JSON.parse(raw));
      return { ...DEFAULT_SETTINGS };
    }
    const raw = window.localStorage.getItem(BROWSER_SETTINGS_KEY);
    return raw ? coerceSettings(JSON.parse(raw)) : { ...DEFAULT_SETTINGS };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export async function saveSettings(settings: Settings): Promise<void> {
  const json = JSON.stringify(settings, null, 2);
  try {
    if (isTauri()) await invoke<void>("settings_save", { json });
  } catch {
    /* settings persistence is best-effort; the session keeps working with in-memory values */
  }
  try {
    window.localStorage.setItem(BROWSER_SETTINGS_KEY, json);
    window.localStorage.setItem(THEME_CACHE_KEY, settings.themeId);
  } catch {
    /* storage unavailable */
  }
}

export function readCachedTheme(): string {
  try {
    const value = window.localStorage.getItem(THEME_CACHE_KEY);
    return value && value.trim() ? value : DEFAULT_SETTINGS.themeId;
  } catch {
    return DEFAULT_SETTINGS.themeId;
  }
}
