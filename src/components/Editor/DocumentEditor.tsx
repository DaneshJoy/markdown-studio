import { useCallback, useEffect, useMemo, useRef } from "react";
import { RaastaEditor } from "@raasta/react";
import type { EditorController, EditorMode } from "@raasta/core";
import { createAssetAdapter } from "../../editor/assets";
import { EDITOR_CHROME, EDITOR_LAYOUT, EDITOR_PRESET, extensionsFor, featuresFor } from "../../editor/editorConfig";
import { getEditor, registerEditor, unregisterEditor } from "../../editor/registry";
import { handleEditorChange, handleEditorModeChange, handleSelectionChange, openEditorLink } from "../../app/actions";
import { useAppStore } from "../../app/store";
import type { DocumentRecord } from "../../app/types";
import type { ThemeScheme } from "../../themes";

interface DocumentEditorProps {
  doc: DocumentRecord;
  isActive: boolean;
  scheme: ThemeScheme;
}

export function DocumentEditor({ doc, isActive, scheme }: DocumentEditorProps) {
  const docId = doc.id;
  const settings = useAppStore((state) => state.settings);
  const features = featuresFor(settings);
  const extensions = extensionsFor(settings.tabSize);
  const assets = useMemo(() => createAssetAdapter(docId), [docId]);
  const handleOpenLink = useCallback((href: string) => {
    void openEditorLink(href);
  }, []);

  // Mode changes go through the controller imperatively; the initial mode is only read once.
  const initialMode = useRef<EditorMode>(doc.mode).current;
  const cursorLineRef = useRef(doc.cursorLine);
  cursorLineRef.current = doc.cursorLine;
  const unsubscribeRef = useRef<(() => void) | null>(null);
  const controllerRef = useRef<EditorController | null>(null);
  const wasActiveRef = useRef(false);

  const setController = useCallback(
    (controller: EditorController | null) => {
      unsubscribeRef.current?.();
      unsubscribeRef.current = null;
      controllerRef.current = controller;
      if (!controller) return;
      registerEditor(docId, controller);
      try {
        unsubscribeRef.current = controller.on("selectionChange", (info) => handleSelectionChange(docId, info));
      } catch {
        /* selection events unavailable */
      }
    },
    [docId],
  );

  useEffect(() => {
    return () => {
      unsubscribeRef.current?.();
      unsubscribeRef.current = null;
      if (controllerRef.current) {
        unregisterEditor(docId, controllerRef.current);
        controllerRef.current = null;
      }
    };
  }, [docId]);

  useEffect(() => {
    if (!isActive) {
      wasActiveRef.current = false;
      return;
    }
    const frame = requestAnimationFrame(() => {
      const controller = getEditor(docId);
      if (!controller) return;
      if (!wasActiveRef.current) {
        const line = cursorLineRef.current;
        if (line > 1) {
          try {
            controller.getEngine()?.setCursorLine(line, { scroll: false });
          } catch {
            /* ignore */
          }
        }
        try {
          controller.focus();
        } catch {
          /* ignore */
        }
        wasActiveRef.current = true;
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [isActive, docId]);

  return (
    <div className="ms-doc-pane" data-active={isActive} aria-hidden={!isActive}>
      <RaastaEditor
        ref={setController}
        className="app-editor-host"
        value={doc.content}
        theme={scheme}
        preset={EDITOR_PRESET}
        format="md"
        locale="en"
        contentLanguage="fa-IR"
        placeholder="Start writing…"
        mode={initialMode}
        features={features}
        chrome={EDITOR_CHROME}
        layout={EDITOR_LAYOUT}
        extensions={extensions}
        assets={assets}
        onOpenLink={handleOpenLink}
        onChange={(value) => handleEditorChange(docId, value)}
        onModeChange={(mode) => handleEditorModeChange(docId, mode)}
      />
    </div>
  );
}
