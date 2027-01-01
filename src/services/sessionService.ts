import type { EditorMode } from "@raasta/core";
import type { RecoverySnapshot } from "../app/types";
import { isRecoveryId } from "../app/store";
import { invokeTauri, isTauri } from "./settingsService";

export interface SessionDoc {
  id: string;
  filePath: string | null;
  fileName: string;
  content: string;
  savedContent: string | null;
  hasBom: boolean;
  lineEnding: "lf" | "crlf" | "cr";
  mode: EditorMode;
  mtimeMs: number | null;
  size: number | null;
  lastSavedAt: number | null;
  cursorLine: number;
  updatedAt: number;
}

export interface SessionFile {
  version: 1;
  cleanExit: boolean;
  savedAt: number;
  activeId: string | null;
  docs: SessionDoc[];
}

interface RecoveryEntry {
  id: string;
  payload: string;
}

const BROWSER_SESSION_KEY = "markdown-studio.session";
const BROWSER_RECOVERY_KEY = "markdown-studio.recovery";

const MODES: readonly EditorMode[] = ["wysiwyg", "source", "split"];
const LINE_ENDINGS = ["lf", "crlf", "cr"] as const;
type LineEndingValue = (typeof LINE_ENDINGS)[number];

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

function asString(value: unknown, fallback: string): string {
  return typeof value === "string" ? value : fallback;
}

function asNullableString(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

function asNullableNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function asMode(value: unknown): EditorMode {
  return typeof value === "string" && (MODES as readonly string[]).includes(value) ? (value as EditorMode) : "wysiwyg";
}

function asLineEnding(value: unknown): LineEndingValue {
  return typeof value === "string" && (LINE_ENDINGS as readonly string[]).includes(value) ? (value as LineEndingValue) : "lf";
}

function asBoolean(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback;
}

function sanitizeSessionDoc(raw: unknown): SessionDoc | null {
  const input = asRecord(raw);
  if (!input) return null;
  if (!isRecoveryId(input.id)) return null;
  if (typeof input.content !== "string") return null;
  const filePath = asNullableString(input.filePath);
  const fileName = asString(input.fileName, "") || (filePath ? filePath.split(/[\\/]/).pop() || "Untitled.md" : "Untitled.md");
  return {
    id: input.id,
    filePath,
    fileName,
    content: input.content,
    savedContent: asNullableString(input.savedContent),
    hasBom: asBoolean(input.hasBom, false),
    lineEnding: asLineEnding(input.lineEnding),
    mode: asMode(input.mode),
    mtimeMs: asNullableNumber(input.mtimeMs),
    size: asNullableNumber(input.size),
    lastSavedAt: asNullableNumber(input.lastSavedAt),
    cursorLine: Math.max(1, Math.round(asNullableNumber(input.cursorLine) ?? 1)),
    updatedAt: asNullableNumber(input.updatedAt) ?? Date.now(),
  };
}

export function sanitizeSessionFile(raw: unknown): SessionFile | null {
  const input = asRecord(raw);
  if (!input || !Array.isArray(input.docs)) return null;
  const docs: SessionDoc[] = [];
  const seen = new Set<string>();
  for (const item of input.docs) {
    const doc = sanitizeSessionDoc(item);
    if (!doc || seen.has(doc.id)) continue;
    seen.add(doc.id);
    docs.push(doc);
  }
  const activeId = asNullableString(input.activeId);
  return {
    version: 1,
    cleanExit: asBoolean(input.cleanExit, true),
    savedAt: asNullableNumber(input.savedAt) ?? Date.now(),
    activeId: activeId && seen.has(activeId) ? activeId : (docs[0]?.id ?? null),
    docs,
  };
}

function sanitizeRecoveryPayload(raw: unknown, fallbackId?: string): RecoverySnapshot | null {
  const input = asRecord(raw);
  if (!input) return null;
  const id = isRecoveryId(input.id) ? input.id : fallbackId && isRecoveryId(fallbackId) ? fallbackId : null;
  if (!id) return null;
  if (typeof input.content !== "string") return null;
  const filePath = asNullableString(input.filePath);
  const fileName = asString(input.fileName, "") || (filePath ? filePath.split(/[\\/]/).pop() || "Untitled.md" : "Untitled.md");
  const updatedAt = asNullableNumber(input.updatedAt) ?? Date.now();
  return {
    version: 1,
    id,
    filePath,
    fileName,
    content: input.content,
    savedContent: asNullableString(input.savedContent),
    hasBom: asBoolean(input.hasBom, false),
    lineEnding: asLineEnding(input.lineEnding),
    mode: asMode(input.mode),
    mtimeMs: asNullableNumber(input.mtimeMs),
    size: asNullableNumber(input.size),
    updatedAt,
    savedAt: asNullableNumber(input.savedAt) ?? updatedAt,
  };
}

/* --------------------------------- Session --------------------------------- */

function readBrowserSession(): SessionFile | null {
  try {
    const raw = window.localStorage.getItem(BROWSER_SESSION_KEY);
    if (!raw) return null;
    return sanitizeSessionFile(JSON.parse(raw));
  } catch {
    return null;
  }
}

export async function loadSession(): Promise<SessionFile | null> {
  if (!isTauri()) return readBrowserSession();
  try {
    const raw = await invokeTauri<string | null>("session_load");
    if (!raw) return null;
    return sanitizeSessionFile(JSON.parse(raw));
  } catch {
    return null;
  }
}

export async function saveSession(session: SessionFile): Promise<void> {
  const json = JSON.stringify(session);
  if (isTauri()) {
    await invokeTauri<void>("session_save", { json });
    return;
  }
  try {
    window.localStorage.setItem(BROWSER_SESSION_KEY, json);
  } catch {
    /* storage unavailable */
  }
}

/* --------------------------------- Recovery --------------------------------- */

function readBrowserRecovery(): Record<string, string> {
  try {
    const raw = window.localStorage.getItem(BROWSER_RECOVERY_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    const input = asRecord(parsed);
    if (!input) return {};
    const entries: Record<string, string> = {};
    for (const [id, payload] of Object.entries(input)) {
      if (isRecoveryId(id) && typeof payload === "string") entries[id] = payload;
    }
    return entries;
  } catch {
    return {};
  }
}

function writeBrowserRecovery(entries: Record<string, string>): void {
  try {
    if (Object.keys(entries).length === 0) window.localStorage.removeItem(BROWSER_RECOVERY_KEY);
    else window.localStorage.setItem(BROWSER_RECOVERY_KEY, JSON.stringify(entries));
  } catch {
    /* storage unavailable */
  }
}

export async function writeRecovery(snapshot: RecoverySnapshot): Promise<void> {
  if (!isRecoveryId(snapshot.id)) throw new Error("Invalid recovery entry id.");
  const payload = JSON.stringify(snapshot);
  if (isTauri()) {
    await invokeTauri<void>("recovery_write", { id: snapshot.id, payload });
    return;
  }
  const entries = readBrowserRecovery();
  entries[snapshot.id] = payload;
  writeBrowserRecovery(entries);
}

export async function deleteRecovery(id: string): Promise<void> {
  if (!isRecoveryId(id)) return;
  if (isTauri()) {
    await invokeTauri<void>("recovery_delete", { id });
    return;
  }
  const entries = readBrowserRecovery();
  if (id in entries) {
    delete entries[id];
    writeBrowserRecovery(entries);
  }
}

export async function loadRecovery(): Promise<RecoverySnapshot[]> {
  const snapshots: RecoverySnapshot[] = [];
  if (isTauri()) {
    try {
      const entries = await invokeTauri<RecoveryEntry[]>("recovery_list");
      if (Array.isArray(entries)) {
        for (const entry of entries) {
          const record = asRecord(entry);
          if (!record || typeof record.payload !== "string") continue;
          const id = typeof record.id === "string" ? record.id : undefined;
          try {
            const snapshot = sanitizeRecoveryPayload(JSON.parse(record.payload), id);
            if (snapshot) snapshots.push(snapshot);
          } catch {
            /* skip damaged recovery entry */
          }
        }
      }
    } catch {
      /* recovery folder unavailable */
    }
  } else {
    for (const [id, payload] of Object.entries(readBrowserRecovery())) {
      try {
        const snapshot = sanitizeRecoveryPayload(JSON.parse(payload), id);
        if (snapshot) snapshots.push(snapshot);
      } catch {
        /* skip damaged recovery entry */
      }
    }
  }
  snapshots.sort((a, b) => b.updatedAt - a.updatedAt);
  return snapshots;
}

export async function clearRecovery(): Promise<void> {
  if (isTauri()) {
    await invokeTauri<void>("recovery_clear");
    return;
  }
  try {
    window.localStorage.removeItem(BROWSER_RECOVERY_KEY);
  } catch {
    /* storage unavailable */
  }
}
