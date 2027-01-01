import type { CommandId, EditorMode, TextDirection } from "@raasta/core";

export type ActiveMap = Partial<Record<CommandId, boolean | string | number>>;

export type ConflictKind = "modified" | "deleted" | null;

export interface DocumentRecord {
  id: string;
  /** Absolute path of the file on disk, or null for untitled / browser-imported documents. */
  filePath: string | null;
  fileName: string;
  /** Editing buffer, always normalized to LF line endings. */
  content: string;
  /** Content as last read from or written to disk (normalized). null for a never-saved untitled document. */
  savedContent: string | null;
  hasBom: boolean;
  lineEnding: "lf" | "crlf" | "cr";
  mode: EditorMode;
  /** Stat baseline of the file on disk captured at open/save time. */
  mtimeMs: number | null;
  size: number | null;
  lastSavedAt: number | null;
  createdAt: number;
  updatedAt: number;
  missingOnDisk: boolean;
  conflict: ConflictKind;
  /** Timestamp of the last recovery snapshot written for this document. */
  snapshotAt: number | null;
  recovered: boolean;
  cursorLine: number;
  cursorDir: TextDirection;
  active: ActiveMap;
}

export function dirtyOf(doc: Pick<DocumentRecord, "content" | "savedContent">): boolean {
  if (doc.savedContent === null) return doc.content.length > 0;
  return doc.content !== doc.savedContent;
}

export interface RecoverySnapshot {
  version: 1;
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
  updatedAt: number;
  savedAt: number;
}

export interface Notice {
  id: number;
  message: string;
  kind: "info" | "error";
}

export interface DialogButton {
  id: string;
  label: string;
  variant?: "primary" | "danger" | "default";
}

export interface DialogRequest {
  id: number;
  title: string;
  message: string;
  detail?: string;
  detailIsPath?: boolean;
  tone?: "default" | "danger";
  buttons: DialogButton[];
  cancelId: string;
}

export type SettingsSection = "appearance" | "typography" | "editor" | "files" | "themes" | "shortcuts";

export type ModalState =
  | { kind: "settings"; section: SettingsSection }
  | { kind: "command-palette" }
  | { kind: "shortcuts" }
  | { kind: "about" }
  | { kind: "recovery" }
  | null;
