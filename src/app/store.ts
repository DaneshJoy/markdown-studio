import { create } from "zustand";
import type { Settings } from "../settings/settings";
import { DEFAULT_SETTINGS } from "../settings/settings";
import type { CustomThemeInfo } from "../themes/themeService";
import type { DialogRequest, DocumentRecord, ModalState, Notice, RecoverySnapshot } from "./types";

export interface AppState {
  ready: boolean;
  bootError: string | null;
  settings: Settings;
  docs: DocumentRecord[];
  activeId: string | null;
  customThemes: CustomThemeInfo[];
  systemFonts: string[];
  modal: ModalState;
  notice: Notice | null;
  dialog: DialogRequest | null;
  pendingRecovery: RecoverySnapshot[];
}

export const useAppStore = create<AppState>(() => ({
  ready: false,
  bootError: null,
  settings: DEFAULT_SETTINGS,
  docs: [],
  activeId: null,
  customThemes: [],
  systemFonts: [],
  modal: null,
  notice: null,
  dialog: null,
  pendingRecovery: [],
}));

export function getState(): AppState {
  return useAppStore.getState();
}

export function getDoc(id: string | null | undefined): DocumentRecord | null {
  if (!id) return null;
  return useAppStore.getState().docs.find((doc) => doc.id === id) ?? null;
}

export function getActiveId(): string | null {
  return useAppStore.getState().activeId;
}

export function getActiveDoc(): DocumentRecord | null {
  return getDoc(getActiveId());
}

type DocPatch = Partial<DocumentRecord> | ((doc: DocumentRecord) => Partial<DocumentRecord>);

/** Patch one document immutably. Returns the updated record, or null when the id is gone. */
export function updateDoc(id: string, patch: DocPatch): DocumentRecord | null {
  let updated: DocumentRecord | null = null;
  useAppStore.setState((state) => {
    const index = state.docs.findIndex((doc) => doc.id === id);
    if (index < 0) return state;
    const current = state.docs[index]!;
    const delta = typeof patch === "function" ? patch(current) : patch;
    updated = { ...current, ...delta };
    const docs = state.docs.slice();
    docs[index] = updated;
    return { docs };
  });
  return updated;
}

let docCounter = 0;

export function newDocId(): string {
  docCounter += 1;
  return `doc-${Date.now().toString(36)}-${docCounter.toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function isRecoveryId(value: unknown): value is string {
  return typeof value === "string" && value.length > 0 && value.length <= 80 && /^[A-Za-z0-9_-]+$/.test(value);
}

export function nextUntitledName(docs: DocumentRecord[]): string {
  const names = new Set(docs.map((doc) => doc.fileName.toLowerCase()));
  if (!names.has("untitled.md")) return "Untitled.md";
  for (let index = 2; index < 1000; index += 1) {
    const candidate = `Untitled ${index}.md`;
    if (!names.has(candidate.toLowerCase())) return candidate;
  }
  return `Untitled ${Date.now()}.md`;
}

export function createDocRecord(partial: Partial<DocumentRecord> & { fileName: string; content: string }): DocumentRecord {
  const now = Date.now();
  return {
    id: partial.id ?? newDocId(),
    filePath: partial.filePath ?? null,
    fileName: partial.fileName,
    content: partial.content,
    savedContent: partial.savedContent === undefined ? null : partial.savedContent,
    hasBom: partial.hasBom ?? false,
    lineEnding: partial.lineEnding ?? "lf",
    mode: partial.mode ?? "wysiwyg",
    mtimeMs: partial.mtimeMs ?? null,
    size: partial.size ?? null,
    lastSavedAt: partial.lastSavedAt ?? null,
    createdAt: partial.createdAt ?? now,
    updatedAt: partial.updatedAt ?? now,
    missingOnDisk: partial.missingOnDisk ?? false,
    conflict: partial.conflict ?? null,
    snapshotAt: null,
    recovered: partial.recovered ?? false,
    cursorLine: partial.cursorLine ?? 1,
    cursorDir: partial.cursorDir ?? "rtl",
    active: partial.active ?? {},
  };
}
