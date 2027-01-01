import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS, type Settings } from "../settings/settings";
import {
  commandShortcutLabel,
  findCommandForEvent,
  getCommand,
  getEffectiveShortcuts,
  primaryShortcut,
  validateShortcutFor,
} from "./commands";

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

describe("shortcut lookup", () => {
  it("returns normalized defaults and primary shortcuts", () => {
    expect(getCommand("file.save")?.label).toBe("Save");
    expect(getCommand("missing.command")).toBeNull();
    expect(getEffectiveShortcuts(getCommand("file.save")!, DEFAULT_SETTINGS)).toEqual(["Mod+S"]);
    expect(getEffectiveShortcuts(getCommand("edit.redo")!, DEFAULT_SETTINGS)).toEqual(["Mod+Shift+Z", "Mod+Y"]);
    expect(primaryShortcut(getCommand("file.saveAs")!, DEFAULT_SETTINGS)).toBe("Mod+Shift+S");
    expect(commandShortcutLabel("file.save", DEFAULT_SETTINGS)).toBe("Ctrl+S");
    expect(commandShortcutLabel("unknown.id", DEFAULT_SETTINGS)).toBe("");
  });

  it("prefers user overrides over defaults", () => {
    const settings: Settings = { ...DEFAULT_SETTINGS, shortcuts: { "file.save": "Mod+Alt+S" } };
    expect(getEffectiveShortcuts(getCommand("file.save")!, settings)).toEqual(["Mod+Alt+S"]);
    expect(commandShortcutLabel("file.save", settings)).toBe("Ctrl+Alt+S");
  });
});

describe("validateShortcutFor", () => {
  it("rejects incomplete or modifier-less combinations", () => {
    expect(validateShortcutFor("file.new", "", DEFAULT_SETTINGS).ok).toBe(false);
    expect(validateShortcutFor("file.new", "Mod+", DEFAULT_SETTINGS)).toMatchObject({
      ok: false,
      reason: "Press a key combination that includes Ctrl/Cmd or a function key.",
    });
    expect(validateShortcutFor("file.new", "K", DEFAULT_SETTINGS)).toMatchObject({
      ok: false,
      reason: "Shortcuts must include Ctrl/Cmd or be a function key (F1–F12).",
    });
  });

  it("rejects reserved keys and OS-reserved combinations", () => {
    expect(validateShortcutFor("file.new", "Mod+Escape", DEFAULT_SETTINGS).reason).toBe(
      "Esc, Enter and Tab cannot be assigned to commands.",
    );
    expect(validateShortcutFor("file.new", "Mod+Enter", DEFAULT_SETTINGS).reason).toBe(
      "Esc, Enter and Tab cannot be assigned to commands.",
    );
    expect(validateShortcutFor("file.new", "Alt+F4", DEFAULT_SETTINGS).reason).toBe(
      "This combination is reserved by the operating system.",
    );
  });

  it("detects conflicts with other commands but allows a command's own shortcut", () => {
    expect(validateShortcutFor("file.new", "Mod+S", DEFAULT_SETTINGS)).toEqual({
      ok: false,
      reason: "Already used by “Save”.",
    });
    expect(validateShortcutFor("file.new", "F1", DEFAULT_SETTINGS)).toEqual({
      ok: false,
      reason: "Already used by “Keyboard Shortcuts”.",
    });
    expect(validateShortcutFor("file.new", "Mod+N", DEFAULT_SETTINGS)).toEqual({ ok: true, normalized: "Mod+N" });
  });

  it("accepts function keys and normalized custom combinations", () => {
    expect(validateShortcutFor("file.save", "F2", DEFAULT_SETTINGS)).toEqual({ ok: true, normalized: "F2" });
    expect(validateShortcutFor("file.save", "shift+ctrl+alt+x", DEFAULT_SETTINGS)).toEqual({
      ok: true,
      normalized: "Mod+Alt+Shift+X",
    });
  });

  it("treats an existing override as occupied and frees the default", () => {
    const settings: Settings = { ...DEFAULT_SETTINGS, shortcuts: { "file.save": "Mod+Alt+S" } };
    expect(validateShortcutFor("file.new", "Mod+Alt+S", settings)).toEqual({
      ok: false,
      reason: "Already used by “Save”.",
    });
    expect(validateShortcutFor("file.new", "Mod+S", settings)).toEqual({ ok: true, normalized: "Mod+S" });
  });
});

describe("findCommandForEvent", () => {
  it("resolves default shortcuts using physical key codes", () => {
    expect(findCommandForEvent(keyEvent({ key: "s", code: "KeyS", ctrlKey: true }), DEFAULT_SETTINGS)?.id).toBe(
      "file.save",
    );
    expect(findCommandForEvent(keyEvent({ key: "س", code: "KeyS", ctrlKey: true }), DEFAULT_SETTINGS)?.id).toBe(
      "file.save",
    );
    expect(findCommandForEvent(keyEvent({ key: "F1", code: "F1" }), DEFAULT_SETTINGS)?.id).toBe("help.shortcuts");
    expect(findCommandForEvent(keyEvent({ key: "s", code: "KeyS" }), DEFAULT_SETTINGS)).toBeNull();
  });

  it("honours overridden shortcuts", () => {
    const settings: Settings = { ...DEFAULT_SETTINGS, shortcuts: { "file.save": "Mod+Alt+S" } };
    expect(
      findCommandForEvent(keyEvent({ key: "s", code: "KeyS", ctrlKey: true, altKey: true }), settings)?.id,
    ).toBe("file.save");
    expect(findCommandForEvent(keyEvent({ key: "s", code: "KeyS", ctrlKey: true }), settings)).toBeNull();
  });
});
