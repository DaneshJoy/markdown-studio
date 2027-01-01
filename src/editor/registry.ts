import type { EditorController } from "@raasta/core";

const editors = new Map<string, EditorController>();

export function registerEditor(docId: string, controller: EditorController): void {
  editors.set(docId, controller);
}

export function unregisterEditor(docId: string, controller?: EditorController): void {
  if (controller && editors.get(docId) !== controller) return;
  editors.delete(docId);
}

export function getEditor(docId: string | null | undefined): EditorController | null {
  if (!docId) return null;
  return editors.get(docId) ?? null;
}
