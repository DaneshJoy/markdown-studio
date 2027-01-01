import type { EditorMode } from "@raasta/core";
import { updateSettings } from "../../app/actions";
import { useAppStore } from "../../app/store";
import { FieldRow } from "./controls";

export function EditorSection() {
  const settings = useAppStore((state) => state.settings);

  return (
    <>
      <section className="ms-settings-section">
        <h3 className="ms-settings-heading">Editing</h3>
        <FieldRow label="Default mode for new documents" description="Existing documents keep their own mode when switched.">
          <select
            className="ms-select"
            aria-label="Default editing mode"
            value={settings.defaultMode}
            onChange={(event) => updateSettings({ defaultMode: event.target.value as EditorMode })}
          >
            <option value="wysiwyg">Visual</option>
            <option value="source">Source</option>
            <option value="split">Split</option>
          </select>
        </FieldRow>
        <FieldRow label="Spell check" description="Browser/webview spell checking in the visual editor and source pane.">
          <input
            type="checkbox"
            className="ms-checkbox"
            aria-label="Spell check"
            checked={settings.spellCheck}
            onChange={(event) => updateSettings({ spellCheck: event.target.checked })}
          />
        </FieldRow>
        <FieldRow label="Word wrap in source mode" description="Wrap long lines instead of scrolling horizontally.">
          <input
            type="checkbox"
            className="ms-checkbox"
            aria-label="Word wrap in source mode"
            checked={settings.wordWrap}
            onChange={(event) => updateSettings({ wordWrap: event.target.checked })}
          />
        </FieldRow>
        <FieldRow label="Tab size" description="Indentation width in the source editor.">
          <select
            className="ms-select"
            aria-label="Tab size"
            value={String(settings.tabSize)}
            onChange={(event) => updateSettings({ tabSize: Number(event.target.value) === 4 ? 4 : 2 })}
          >
            <option value="2">2 spaces</option>
            <option value="4">4 spaces</option>
          </select>
        </FieldRow>
      </section>

      <section className="ms-settings-section">
        <h3 className="ms-settings-heading">Saving &amp; recovery</h3>
        <FieldRow label="Auto-save" description="Automatically save modified documents that already have a file on disk. Unsaved changes are always snapshotted for crash recovery separately.">
          <input
            type="checkbox"
            className="ms-checkbox"
            aria-label="Auto-save"
            checked={settings.autoSave}
            onChange={(event) => updateSettings({ autoSave: event.target.checked })}
          />
        </FieldRow>
        <FieldRow label="Auto-save interval" description="Seconds between auto-save passes (5–600). Paused while a dialog is open.">
          <input
            type="number"
            className="ms-input"
            style={{ maxWidth: "7rem" }}
            aria-label="Auto-save interval in seconds"
            min={5}
            max={600}
            step={5}
            disabled={!settings.autoSave}
            value={settings.autoSaveIntervalSec}
            onChange={(event) => updateSettings({ autoSaveIntervalSec: Number(event.target.value) || 30 })}
          />
        </FieldRow>
        <FieldRow label="Restore session on start" description="Reopen the documents from your last session. Dirty work is always offered for recovery after a crash.">
          <input
            type="checkbox"
            className="ms-checkbox"
            aria-label="Restore session on start"
            checked={settings.restoreSession}
            onChange={(event) => updateSettings({ restoreSession: event.target.checked })}
          />
        </FieldRow>
      </section>
    </>
  );
}
