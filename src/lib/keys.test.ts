import { describe, expect, it } from "vitest";
import { comboFromEvent, formatCombo, matchesCombo, normalizeCombo, parseCombo } from "./keys";

function keyEvent(init: Partial<KeyboardEvent>): KeyboardEvent {
  return {
    key: "",
    code: "",
    ctrlKey: false,
    metaKey: false,
    altKey: false,
    shiftKey: false,
    ...init,
  } as KeyboardEvent;
}

describe("parseCombo / normalizeCombo", () => {
  it("parses modifier prefixes and key names", () => {
    expect(parseCombo("Mod+Shift+Z")).toEqual({ mod: true, alt: false, shift: true, key: "z" });
    expect(parseCombo("Ctrl+Alt+P")).toEqual({ mod: true, alt: true, shift: false, key: "p" });
    expect(parseCombo("F1")).toEqual({ mod: false, alt: false, shift: false, key: "f1" });
    expect(parseCombo("Mod+Comma")).toEqual({ mod: true, alt: false, shift: false, key: "," });
    expect(parseCombo("Mod+ArrowDown")).toEqual({ mod: true, alt: false, shift: false, key: "arrowdown" });
    expect(parseCombo("")).toBeNull();
    expect(parseCombo("Mod+")).toBeNull();
  });

  it("normalizes aliases and modifier order", () => {
    expect(normalizeCombo("shift+ctrl+z")).toBe("Mod+Shift+Z");
    expect(normalizeCombo("Mod+Comma")).toBe("Mod+,");
    expect(normalizeCombo("Mod+Alt+1")).toBe("Mod+Alt+1");
    expect(normalizeCombo("Command+Option+P")).toBe("Mod+Alt+P");
    expect(normalizeCombo("F1")).toBe("F1");
  });
});

describe("comboFromEvent", () => {
  it("builds canonical combos from keyboard events", () => {
    expect(comboFromEvent(keyEvent({ key: "n", code: "KeyN", ctrlKey: true }))).toBe("Mod+N");
    expect(comboFromEvent(keyEvent({ key: "P", code: "KeyP", ctrlKey: true, altKey: true }))).toBe("Mod+Alt+P");
    expect(comboFromEvent(keyEvent({ key: "Z", code: "KeyZ", ctrlKey: true, shiftKey: true }))).toBe("Mod+Shift+Z");
    expect(comboFromEvent(keyEvent({ key: ",", code: "Comma", ctrlKey: true }))).toBe("Mod+Comma");
    expect(comboFromEvent(keyEvent({ key: "1", code: "Digit1", ctrlKey: true, altKey: true }))).toBe("Mod+Alt+1");
    expect(comboFromEvent(keyEvent({ key: "F1", code: "F1" }))).toBe("F1");
  });

  it("returns null for bare modifier presses", () => {
    expect(comboFromEvent(keyEvent({ key: "Control", ctrlKey: true }))).toBeNull();
    expect(comboFromEvent(keyEvent({ key: "Shift", shiftKey: true }))).toBeNull();
    expect(comboFromEvent(keyEvent({ key: "Alt", altKey: true }))).toBeNull();
  });

  it("round-trips through normalizeCombo", () => {
    const combo = comboFromEvent(keyEvent({ key: "b", code: "KeyB", ctrlKey: true, shiftKey: true }));
    expect(combo).toBe("Mod+Shift+B");
    expect(normalizeCombo(combo!)).toBe("Mod+Shift+B");
  });
});

describe("matchesCombo", () => {
  it("matches case-insensitively using physical key codes", () => {
    const event = keyEvent({ key: "س", code: "KeyS", ctrlKey: true });
    expect(matchesCombo(event, "Mod+S")).toBe(true);
    expect(matchesCombo(event, "Mod+Shift+S")).toBe(false);
    expect(matchesCombo(event, "Mod+K")).toBe(false);
  });

  it("requires exact modifier state", () => {
    expect(matchesCombo(keyEvent({ key: "z", code: "KeyZ", ctrlKey: true }), "Mod+Z")).toBe(true);
    expect(matchesCombo(keyEvent({ key: "z", code: "KeyZ", metaKey: true }), "Mod+Z")).toBe(true);
    expect(matchesCombo(keyEvent({ key: "z", code: "KeyZ", ctrlKey: true, altKey: true }), "Mod+Z")).toBe(false);
    expect(matchesCombo(keyEvent({ key: "F1", code: "F1" }), "F1")).toBe(true);
  });
});

describe("formatCombo", () => {
  it("formats for Windows/Linux and macOS", () => {
    expect(formatCombo("Mod+Shift+S", false)).toBe("Ctrl+Shift+S");
    expect(formatCombo("Mod+Comma", false)).toBe("Ctrl+,");
    expect(formatCombo("Mod+Alt+P", false)).toBe("Ctrl+Alt+P");
    expect(formatCombo("Mod+Shift+S", true)).toBe("⌘⇧S");
    expect(formatCombo("Mod+Alt+P", true)).toBe("⌘⌥P");
  });
});
