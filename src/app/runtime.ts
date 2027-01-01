import { useEffect, type DragEvent as ReactDragEvent } from "react";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { isEditableTarget } from "../lib/keys";
import { isImagePath, isMarkdownPath } from "../lib/extensions";
import { isTauri } from "../services/settingsService";
import {
  closeModal,
  finishExit,
  flushRecovery,
  flushSessionSave,
  insertLocalImages,
  openBrowserFiles,
  openDocumentsByPath,
  pollExternalChanges,
  prepareForExit,
  runAutoSave,
} from "./actions";
import { bootstrapApp } from "./bootstrap";
import { findCommandForEvent } from "./commands";
import { errorMessage, notify } from "./notify";
import { isShortcutCapture } from "./shortcutCapture";
import { getActiveId, getState, useAppStore } from "./store";
import { applyThemeToDocument } from "./themeRuntime";
import { dirtyOf } from "./types";

const POLL_INTERVAL_MS = 2500;
const HOUSEKEEPING_INTERVAL_MS = 15000;

function handleKeydown(event: KeyboardEvent): void {
  if (event.isComposing) return;
  if (isShortcutCapture()) return;
  const state = getState();
  if (state.dialog) return;
  if (state.modal) {
    if (event.key === "Escape" && state.modal.kind !== "recovery") {
      event.preventDefault();
      event.stopPropagation();
      closeModal();
    }
    return;
  }
  if (!state.ready) return;
  const command = findCommandForEvent(event, state.settings);
  if (!command) return;
  const target = event.target instanceof HTMLElement ? event.target : null;
  const inEditor = Boolean(target?.closest(".rst-editor"));
  if (!inEditor && isEditableTarget(target) && !command.allowInEditableInput) return;
  event.preventDefault();
  event.stopPropagation();
  void command.run();
}

function updateWindowTitle(): void {
  const state = getState();
  const doc = state.docs.find((item) => item.id === state.activeId) ?? null;
  const title = doc ? `${dirtyOf(doc) ? "● " : ""}${doc.fileName} — Markdown Studio` : "Markdown Studio";
  if (document.title !== title) document.title = title;
  if (isTauri()) {
    getCurrentWindow()
      .setTitle(title)
      .catch(() => {
        /* window may be closing */
      });
  }
}

async function attachDesktopListeners(): Promise<() => void> {
  if (!isTauri()) return () => {};
  const disposers: Array<() => void> = [];

  try {
    const unlistenDrag = await getCurrentWebview().onDragDropEvent((event) => {
      if (event.payload.type !== "drop") return;
      const paths = event.payload.paths ?? [];
      const markdown = paths.filter((path) => isMarkdownPath(path));
      const images = paths.filter((path) => isImagePath(path));
      if (markdown.length > 0) void openDocumentsByPath(markdown);
      if (images.length > 0) {
        const activeId = getActiveId();
        if (activeId) void insertLocalImages(activeId, images);
      }
    });
    disposers.push(unlistenDrag);
  } catch {
    /* drag-drop unavailable */
  }

  try {
    const unlistenOpen = await listen<string[]>("open-files", (event) => {
      const paths = Array.isArray(event.payload) ? event.payload.filter((path) => typeof path === "string") : [];
      if (paths.length > 0) void openDocumentsByPath(paths);
    });
    disposers.push(unlistenOpen);
  } catch {
    /* single-instance event unavailable */
  }

  try {
    const unlistenClose = await getCurrentWindow().onCloseRequested(async (event) => {
      event.preventDefault();
      const state = getState();
      if (state.modal?.kind === "recovery") {
        try {
          await getCurrentWindow().destroy();
        } catch {
          /* ignore */
        }
        return;
      }
      try {
        const proceed = await prepareForExit();
        if (!proceed) return;
        await finishExit();
        await getCurrentWindow().destroy();
      } catch (error) {
        notify(`Could not close cleanly: ${errorMessage(error)}`, "error", 6000);
      }
    });
    disposers.push(unlistenClose);
  } catch {
    /* close handler unavailable */
  }

  return () => {
    for (const dispose of disposers) {
      try {
        dispose();
      } catch {
        /* ignore */
      }
    }
  };
}

/** Application-level effects: bootstrap, theme, title, shortcuts, drag and drop, polling. */
export function useAppRuntime(): void {
  const settings = useAppStore((state) => state.settings);
  const customThemes = useAppStore((state) => state.customThemes);
  const ready = useAppStore((state) => state.ready);
  const activeTitle = useAppStore((state) => {
    const doc = state.docs.find((item) => item.id === state.activeId);
    if (!doc) return "Markdown Studio";
    return `${dirtyOf(doc) ? "● " : ""}${doc.fileName} — Markdown Studio`;
  });

  useEffect(() => {
    void bootstrapApp();
  }, []);

  useEffect(() => {
    applyThemeToDocument(settings, customThemes);
  }, [settings, customThemes]);

  useEffect(() => {
    if (document.title !== activeTitle) document.title = activeTitle;
    if (!ready) return;
    updateWindowTitle();
  }, [activeTitle, ready]);

  useEffect(() => {
    if (!ready) return;
    let disposed = false;
    let disposeDesktop: (() => void) | null = null;
    void attachDesktopListeners().then((dispose) => {
      if (disposed) dispose();
      else disposeDesktop = dispose;
    });

    window.addEventListener("keydown", handleKeydown, true);
    const pollTimer = setInterval(() => {
      void pollExternalChanges();
    }, POLL_INTERVAL_MS);
    const housekeepingTimer = setInterval(() => {
      if (!getState().ready) return;
      void flushRecovery();
      void flushSessionSave(false);
    }, HOUSEKEEPING_INTERVAL_MS);

    let beforeUnload: ((event: BeforeUnloadEvent) => void) | null = null;
    if (!isTauri()) {
      beforeUnload = (event: BeforeUnloadEvent) => {
        if (getState().docs.some((doc) => dirtyOf(doc))) {
          event.preventDefault();
          event.returnValue = "";
        }
      };
      window.addEventListener("beforeunload", beforeUnload);
    }

    return () => {
      disposed = true;
      window.removeEventListener("keydown", handleKeydown, true);
      clearInterval(pollTimer);
      clearInterval(housekeepingTimer);
      if (beforeUnload) window.removeEventListener("beforeunload", beforeUnload);
      disposeDesktop?.();
    };
  }, [ready]);

  useEffect(() => {
    if (!ready || !settings.autoSave || !isTauri()) return;
    const interval = Math.max(5, settings.autoSaveIntervalSec) * 1000;
    const timer = setInterval(() => {
      void runAutoSave();
    }, interval);
    return () => clearInterval(timer);
  }, [ready, settings.autoSave, settings.autoSaveIntervalSec]);
}

/** HTML5 drag-and-drop for browser builds (desktop uses Tauri's native drag-drop events). */
export function handleBrowserDrop(event: ReactDragEvent<HTMLElement>): void {
  if (isTauri()) return;
  event.preventDefault();
  const files = Array.from(event.dataTransfer?.files ?? []);
  if (files.length > 0) void openBrowserFiles(files);
}

export function handleBrowserDragOver(event: ReactDragEvent<HTMLElement>): void {
  if (isTauri()) return;
  event.preventDefault();
  event.dataTransfer.dropEffect = "copy";
}
