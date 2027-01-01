import { useAppStore } from "./store";
import type { Notice } from "./types";

let noticeSeq = 0;
let noticeTimer: ReturnType<typeof setTimeout> | null = null;

export function notify(message: string, kind: Notice["kind"] = "info", timeoutMs = 4500): void {
  noticeSeq += 1;
  const notice: Notice = { id: noticeSeq, message, kind };
  useAppStore.setState({ notice });
  if (noticeTimer !== null) clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => {
    noticeTimer = null;
    if (useAppStore.getState().notice?.id === notice.id) useAppStore.setState({ notice: null });
  }, timeoutMs);
}

export function dismissNotice(): void {
  if (noticeTimer !== null) {
    clearTimeout(noticeTimer);
    noticeTimer = null;
  }
  useAppStore.setState({ notice: null });
}

export function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;
  return "An unexpected error occurred.";
}
