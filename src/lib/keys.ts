export interface ParsedCombo {
  mod: boolean;
  alt: boolean;
  shift: boolean;
  key: string;
}

const KEY_ALIASES: Record<string, string> = {
  esc: "escape",
  escape: "escape",
  space: "space",
  spacebar: "space",
  " ": "space",
  enter: "enter",
  return: "enter",
  tab: "tab",
  backspace: "backspace",
  delete: "delete",
  del: "delete",
  insert: "insert",
  home: "home",
  end: "end",
  pageup: "pageup",
  pagedown: "pagedown",
  up: "arrowup",
  down: "arrowdown",
  left: "arrowleft",
  right: "arrowright",
  arrowup: "arrowup",
  arrowdown: "arrowdown",
  arrowleft: "arrowleft",
  arrowright: "arrowright",
  plus: "+",
  comma: ",",
  slash: "/",
  backslash: "\\",
  period: ".",
  minus: "-",
  equal: "=",
  backquote: "`",
  bracketleft: "[",
  bracketright: "]",
  semicolon: ";",
  quote: "'",
};

function normalizeKeyToken(token: string): string {
  const lower = token.toLowerCase();
  if (KEY_ALIASES[lower]) return KEY_ALIASES[lower]!;
  if (lower.startsWith("f") && /^f\d{1,2}$/.test(lower)) return lower;
  return lower;
}

const MODIFIER_TOKENS = new Set(["mod", "ctrl", "cmd", "command", "meta", "alt", "option", "shift"]);

export function parseCombo(combo: string): ParsedCombo | null {
  const trimmed = combo.trim();
  if (!trimmed) return null;
  const rawParts = trimmed.split("+");
  if (rawParts.some((part) => part.trim().length === 0)) return null;
  const parts = rawParts.map((part) => part.trim());
  if (MODIFIER_TOKENS.has(parts[parts.length - 1]!.toLowerCase())) return null;
  for (let index = 0; index < parts.length - 1; index += 1) {
    if (!MODIFIER_TOKENS.has(parts[index]!.toLowerCase())) return null;
  }
  const parsed: ParsedCombo = { mod: false, alt: false, shift: false, key: "" };
  for (let index = 0; index < parts.length; index += 1) {
    const token = parts[index]!.toLowerCase();
    const isLast = index === parts.length - 1;
    if (token === "mod" || token === "ctrl" || token === "cmd" || token === "command" || token === "meta") {
      if (isLast) parsed.key = token;
      else parsed.mod = true;
    } else if (token === "alt" || token === "option") {
      if (isLast) parsed.key = token;
      else parsed.alt = true;
    } else if (token === "shift") {
      if (isLast) parsed.key = token;
      else parsed.shift = true;
    } else {
      parsed.key = normalizeKeyToken(parts[index]!);
    }
  }
  return parsed.key ? parsed : null;
}

export function normalizeCombo(combo: string): string {
  const parsed = parseCombo(combo);
  if (!parsed) return combo.trim();
  const parts: string[] = [];
  if (parsed.mod) parts.push("Mod");
  if (parsed.alt) parts.push("Alt");
  if (parsed.shift) parts.push("Shift");
  const key = parsed.key.length === 1 ? parsed.key.toUpperCase() : parsed.key.charAt(0).toUpperCase() + parsed.key.slice(1);
  parts.push(key);
  return parts.join("+");
}

function keyFromEvent(event: KeyboardEvent): string {
  const code = event.code ?? "";
  const letter = code.match(/^Key([A-Z])$/);
  if (letter) return letter[1]!.toLowerCase();
  const digit = code.match(/^Digit([0-9])$/);
  if (digit) return digit[1]!;
  const numpad = code.match(/^Numpad([0-9])$/);
  if (numpad) return numpad[1]!;
  return normalizeKeyToken(event.key);
}

export function comboFromEvent(event: KeyboardEvent): string | null {
  if (["Shift", "Control", "Alt", "Meta", "OS"].includes(event.key)) return null;
  const parts: string[] = [];
  if (event.ctrlKey || event.metaKey) parts.push("Mod");
  if (event.altKey) parts.push("Alt");
  if (event.shiftKey) parts.push("Shift");
  const key = keyFromEvent(event);
  const bracketKey = key === "[" ? "BracketLeft" : key === "]" ? "BracketRight" : key === "," ? "Comma" : key === "\\" ? "Backslash" : key;
  parts.push(bracketKey.length === 1 ? bracketKey.toUpperCase() : bracketKey.charAt(0).toUpperCase() + bracketKey.slice(1));
  return parts.join("+");
}

export function matchesCombo(event: KeyboardEvent, combo: string): boolean {
  const parsed = parseCombo(combo);
  if (!parsed) return false;
  const mod = event.ctrlKey || event.metaKey;
  if (mod !== parsed.mod || event.altKey !== parsed.alt || event.shiftKey !== parsed.shift) return false;
  return keyFromEvent(event) === parsed.key;
}

export function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName;
  if (tag === "TEXTAREA" || tag === "SELECT") return true;
  if (tag === "INPUT") {
    const type = (target as HTMLInputElement).type;
    return !["button", "checkbox", "radio", "range", "color", "file"].includes(type);
  }
  return false;
}

export function isMacPlatform(): boolean {
  if (typeof navigator === "undefined") return false;
  return /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent);
}

export function formatCombo(combo: string, mac = isMacPlatform()): string {
  const parsed = parseCombo(combo);
  if (!parsed) return combo;
  if (mac) {
    const parts: string[] = [];
    if (parsed.mod) parts.push("⌘");
    if (parsed.alt) parts.push("⌥");
    if (parsed.shift) parts.push("⇧");
    parts.push(parsed.key.length === 1 ? parsed.key.toUpperCase() : parsed.key.charAt(0).toUpperCase() + parsed.key.slice(1));
    return parts.join("");
  }
  const parts: string[] = [];
  if (parsed.mod) parts.push("Ctrl");
  if (parsed.alt) parts.push("Alt");
  if (parsed.shift) parts.push("Shift");
  const key = parsed.key.length === 1 ? parsed.key.toUpperCase() : parsed.key.charAt(0).toUpperCase() + parsed.key.slice(1);
  parts.push(key === "Arrowup" ? "↑" : key === "Arrowdown" ? "↓" : key === "Arrowleft" ? "←" : key === "Arrowright" ? "→" : key);
  return parts.join("+");
}
