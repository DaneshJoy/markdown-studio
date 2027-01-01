import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  compileThemeCached,
  deleteCustomTheme,
  isValidCustomThemeFileName,
  listCustomThemes,
  saveCustomTheme,
} from "./themeService";

const THEMES_KEY = "markdown-studio.custom-themes";

function createStorage() {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => {
      data.set(key, value);
    },
    removeItem: (key: string) => {
      data.delete(key);
    },
    clear: () => data.clear(),
    key: (index: number) => [...data.keys()][index] ?? null,
    get length() {
      return data.size;
    },
  };
}

let storage: ReturnType<typeof createStorage>;

beforeEach(() => {
  storage = createStorage();
  vi.stubGlobal("window", { localStorage: storage });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("isValidCustomThemeFileName", () => {
  it("accepts safe .css names", () => {
    expect(isValidCustomThemeFileName("Solarized.css")).toBe(true);
    expect(isValidCustomThemeFileName("My Theme 2.css")).toBe(true);
    expect(isValidCustomThemeFileName("a-b_c.d.css")).toBe(true);
  });

  it("rejects traversal, wrong extensions and hidden names", () => {
    expect(isValidCustomThemeFileName("theme.CSS")).toBe(false);
    expect(isValidCustomThemeFileName(".hidden.css")).toBe(false);
    expect(isValidCustomThemeFileName("../evil.css")).toBe(false);
    expect(isValidCustomThemeFileName("sub/theme.css")).toBe(false);
    expect(isValidCustomThemeFileName("theme.txt")).toBe(false);
    expect(isValidCustomThemeFileName("")).toBe(false);
    expect(isValidCustomThemeFileName(`${"a".repeat(117)}.css`)).toBe(false);
  });
});

describe("browser custom theme storage", () => {
  it("saves, deduplicates, sorts and deletes themes", async () => {
    await saveCustomTheme("Night.css", ":root { --bg-color: #000000; }");
    await saveCustomTheme("Academic.css", ":root { --bg-color: #ffffff; }");
    await saveCustomTheme("Night.css", ":root { --bg-color: #111111; }");

    const listed = await listCustomThemes();
    expect(listed.map((theme) => theme.fileName)).toEqual(["Academic.css", "Night.css"]);
    expect(listed[1]?.content).toBe(":root { --bg-color: #111111; }");

    await deleteCustomTheme("Academic.css");
    expect((await listCustomThemes()).map((theme) => theme.fileName)).toEqual(["Night.css"]);
  });

  it("rejects invalid names on save and delete", async () => {
    await expect(saveCustomTheme("../evil.css", "x")).rejects.toThrow(/must end with \.css/);
    await expect(deleteCustomTheme("bad name!.css")).rejects.toThrow("Invalid theme file name.");
  });

  it("ignores corrupt storage and invalid stored entries", async () => {
    storage.setItem(THEMES_KEY, "not json");
    expect(await listCustomThemes()).toEqual([]);

    storage.setItem(THEMES_KEY, JSON.stringify({ "../evil.css": "x", "ok.css": "y", "num.css": 4 }));
    expect(await listCustomThemes()).toEqual([{ fileName: "ok.css", content: "y" }]);
  });
});

describe("compileThemeCached", () => {
  it("returns the same compiled object for identical input and recompiles when content changes", () => {
    const first = compileThemeCached("Cache.css", "p { color: red; }");
    const second = compileThemeCached("Cache.css", "p { color: red; }");
    const third = compileThemeCached("Cache.css", "p { color: blue; }");
    expect(second).toBe(first);
    expect(third).not.toBe(first);
    expect(third.css).toContain("color: blue;");
  });
});
