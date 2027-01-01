export type LineEnding = "lf" | "crlf" | "cr";

export function detectLineEnding(text: string): LineEnding {
  if (text.includes("\r\n")) return "crlf";
  if (text.includes("\r")) return "cr";
  return "lf";
}

export function stripBom(text: string): { text: string; hasBom: boolean } {
  if (text.charCodeAt(0) === 0xfeff) return { text: text.slice(1), hasBom: true };
  return { text, hasBom: false };
}

export function addBom(text: string): string {
  return `\uFEFF${text}`;
}

export function lineEndingLabel(ending: LineEnding): string {
  return ending === "crlf" ? "CRLF" : ending === "cr" ? "CR" : "LF";
}

/** Convert CRLF and CR line endings to LF (the in-memory editing format). */
export function normalizeLineEndings(text: string): string {
  return text.includes("\r") ? text.replace(/\r\n?/g, "\n") : text;
}

/** Convert normalized LF text back to the given line ending for writing to disk. */
export function applyLineEnding(text: string, ending: LineEnding): string {
  if (ending === "lf") return text;
  const lf = normalizeLineEndings(text);
  return ending === "crlf" ? lf.replace(/\n/g, "\r\n") : lf.replace(/\n/g, "\r");
}
