import { useAppStore } from "./store";
import type { DialogButton, DialogRequest } from "./types";

interface PendingDialog {
  request: DialogRequest;
  resolve: (choice: string) => void;
}

let dialogCounter = 0;
let pending: PendingDialog | null = null;

export interface DialogOptions {
  title: string;
  message: string;
  detail?: string;
  detailIsPath?: boolean;
  tone?: "default" | "danger";
  buttons: DialogButton[];
  cancelId: string;
}

/**
 * Show a modal confirmation dialog and resolve with the id of the clicked button.
 * If another dialog is still open it is resolved with its cancel id first, so callers
 * never hang waiting on a dialog that is no longer visible.
 */
export function askDialog(options: DialogOptions): Promise<string> {
  if (pending) {
    const previous = pending;
    pending = null;
    previous.resolve(previous.request.cancelId);
  }
  dialogCounter += 1;
  const request: DialogRequest = {
    id: dialogCounter,
    title: options.title,
    message: options.message,
    detail: options.detail,
    detailIsPath: options.detailIsPath,
    tone: options.tone ?? "default",
    buttons: options.buttons,
    cancelId: options.cancelId,
  };
  return new Promise<string>((resolve) => {
    pending = { request, resolve };
    useAppStore.setState({ dialog: request });
  });
}

export function resolveDialog(id: number, choice: string): void {
  const current = pending;
  if (!current || current.request.id !== id) return;
  pending = null;
  useAppStore.setState({ dialog: null });
  current.resolve(choice);
}

/** Cancel whichever dialog is open (used when the window is closing or a dialog is dismissed). */
export function cancelDialog(): void {
  const current = pending;
  if (!current) return;
  pending = null;
  useAppStore.setState({ dialog: null });
  current.resolve(current.request.cancelId);
}
