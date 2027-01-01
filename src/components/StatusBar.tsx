import { useDeferredValue, useMemo } from "react";
import { AlertTriangle, Lock } from "lucide-react";
import { showConflictResolution } from "../app/actions";
import { useAppStore } from "../app/store";
import { dirtyOf } from "../app/types";
import { lineEndingLabel } from "../lib/text";
import { computeTextStats } from "../lib/textStats";

const MODE_LABELS: Record<string, string> = { wysiwyg: "Visual", source: "Source", split: "Split" };

export function StatusBar() {
  const doc = useAppStore((state) => state.docs.find((item) => item.id === state.activeId) ?? null);
  const deferredContent = useDeferredValue(doc?.content ?? "");
  const stats = useMemo(() => computeTextStats(deferredContent), [deferredContent]);

  if (!doc) {
    return (
      <footer className="ms-statusbar" aria-label="Status bar">
        <div className="ms-status-group">
          <span className="ms-status-value">Ready</span>
        </div>
        <div className="ms-status-spacer" />
      </footer>
    );
  }

  const dirty = dirtyOf(doc);
  let state: "saved" | "unsaved" | "snapshot" | "missing" | "conflict" | "new" = "saved";
  let label = "Saved";
  if (doc.conflict === "modified") {
    state = "conflict";
    label = "Changed on disk — click to review";
  } else if (doc.missingOnDisk) {
    state = "missing";
    label = "File missing on disk";
  } else if (dirty) {
    if (doc.snapshotAt !== null) {
      state = "snapshot";
      label = "Unsaved · recovery snapshot saved";
    } else {
      state = "unsaved";
      label = "Unsaved changes";
    }
  } else if (doc.filePath === null && doc.recovered === false && doc.savedContent === null) {
    state = "new";
    label = "New document";
  } else if (doc.recovered) {
    state = "unsaved";
    label = "Recovered";
  }
  const clickable = state === "conflict";

  return (
    <footer className="ms-statusbar" aria-label="Status bar">
      <div
        className="ms-status-group"
        data-clickable={clickable}
        role={clickable ? "button" : undefined}
        tabIndex={clickable ? 0 : undefined}
        title={clickable ? "Review the external change" : undefined}
        onClick={clickable ? () => showConflictResolution() : undefined}
        onKeyDown={
          clickable
            ? (event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  showConflictResolution();
                }
              }
            : undefined
        }
      >
        {state === "conflict" || state === "missing" ? (
          <AlertTriangle size={13} aria-hidden="true" />
        ) : (
          <span className="ms-status-dot" data-state={state} aria-hidden="true" />
        )}
        <span className="ms-status-value">{label}</span>
      </div>
      {doc.hasBom ? (
        <div className="ms-status-group" title="UTF-8 with byte order mark">
          <Lock size={12} aria-hidden="true" />
          <span className="ms-status-value">BOM</span>
        </div>
      ) : null}
      <div className="ms-status-spacer" />
      <div className="ms-status-group" title="Cursor line">
        <span className="ms-status-value">Ln {doc.cursorLine}</span>
      </div>
      <div className="ms-status-sep" aria-hidden="true" />
      <div className="ms-status-group" title={`${stats.words} words · ${stats.characters} characters · ${stats.lines} lines`}>
        <span className="ms-status-value">{stats.words} words</span>
        <span className="ms-status-value">{stats.characters} chars</span>
        <span className="ms-status-value">{stats.lines} lines</span>
      </div>
      <div className="ms-status-sep" aria-hidden="true" />
      <div className="ms-status-group" title="Editing mode">
        <span className="ms-status-value">{MODE_LABELS[doc.mode] ?? doc.mode}</span>
      </div>
      <div className="ms-status-sep" aria-hidden="true" />
      <div className="ms-status-group" title="Encoding and line endings">
        <span className="ms-status-value">UTF-8</span>
        <span className="ms-status-value">{lineEndingLabel(doc.lineEnding)}</span>
      </div>
      <div className="ms-status-sep" aria-hidden="true" />
      <div className="ms-status-group ms-status-doc" title={doc.filePath ?? doc.fileName}>
        <span className="ms-status-value">{doc.fileName}</span>
      </div>
    </footer>
  );
}
