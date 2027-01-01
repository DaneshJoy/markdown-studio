import { useMemo, useState } from "react";
import { Check, FileDown, Pencil, Plus, Trash2, Upload } from "lucide-react";
import {
  deleteCustomThemeFile,
  importCustomThemeFromDialog,
  saveCustomThemeFile,
  setTheme,
} from "../../app/actions";
import { askDialog } from "../../app/dialogs";
import { useAppStore } from "../../app/store";
import { isValidCustomThemeFileName } from "../../themes/themeService";
import { compileThemeCached } from "../../themes/themeService";

const THEME_TEMPLATE = `/* Custom Typora-compatible theme for Markdown Studio.
   Use CSS variables to override tokens, or write regular Typora-ish rules. */

:root {
  --ms-bg: #fbfaf7;
  --ms-bar-bg: #f3f1ea;
  --ms-surface: #ebe8df;
  --ms-surface-2: #e0dcd1;
  --ms-fg: #24292f;
  --ms-fg-muted: #6a737d;
  --ms-border: #d8d4c9;
  --ms-accent: #2f6f4f;
  --ms-accent-fg: #ffffff;
  --ms-doc-bg: #fbfaf7;
  --ms-doc-fg: #24292f;
  --ms-doc-heading-fg: #1c3b2c;
  --ms-doc-link: #2f6f4f;
}
`;

interface EditingState {
  fileName: string;
  content: string;
  isNew: boolean;
}

export function ThemesSection() {
  const customThemes = useAppStore((state) => state.customThemes);
  const activeThemeId = useAppStore((state) => state.settings.themeId);
  const [editing, setEditing] = useState<EditingState | null>(null);
  const [error, setError] = useState<string | null>(null);

  const compiled = useMemo(() => {
    if (!editing) return null;
    const name = isValidCustomThemeFileName(editing.fileName) ? editing.fileName : "draft.css";
    try {
      return compileThemeCached(name, editing.content);
    } catch {
      return null;
    }
  }, [editing]);

  const startNew = () => {
    let name = "my-theme.css";
    let counter = 2;
    const existing = new Set(customThemes.map((theme) => theme.fileName.toLowerCase()));
    while (existing.has(name.toLowerCase())) {
      name = `my-theme-${counter}.css`;
      counter += 1;
    }
    setError(null);
    setEditing({ fileName: name, content: THEME_TEMPLATE, isNew: true });
  };

  const startEdit = (fileName: string, content: string) => {
    setError(null);
    setEditing({ fileName, content, isNew: false });
  };

  const save = async () => {
    if (!editing) return;
    setError(null);
    let fileName = editing.fileName.trim();
    if (!fileName.toLowerCase().endsWith(".css")) fileName = `${fileName}.css`;
    if (!isValidCustomThemeFileName(fileName)) {
      setError("Use a file name ending in .css with letters, digits, dots, dashes, underscores or spaces (max 120 characters).");
      return;
    }
    await saveCustomThemeFile(fileName, editing.content, true);
    setEditing(null);
  };

  const remove = async (fileName: string) => {
    const choice = await askDialog({
      title: "Delete custom theme",
      message: `Delete “${fileName}”? The copy stored inside Markdown Studio is removed. The original CSS file on disk is not touched.`,
      tone: "danger",
      buttons: [
        { id: "delete", label: "Delete Theme", variant: "danger" },
        { id: "cancel", label: "Cancel" },
      ],
      cancelId: "cancel",
    });
    if (choice !== "delete") return;
    if (editing?.fileName === fileName) setEditing(null);
    await deleteCustomThemeFile(fileName);
  };

  return (
    <section className="ms-settings-section">
      <h3 className="ms-settings-heading">Custom CSS themes</h3>
      <p className="ms-note">
        Import Typora CSS themes or write your own. Imported files are copied into the app's theme folder and the original file is
        left untouched. CSS is compiled and sanitized before use: scripts, <code>@import</code> and external URLs are stripped,
        unsupported selectors are ignored and reported below, and nothing runs until it is applied — switching is instant and
        needs no restart.
      </p>
      <div className="ms-custom-theme-actions" style={{ marginBottom: "0.85rem", justifyContent: "flex-start" }}>
        <button type="button" className="ms-btn" onClick={() => void importCustomThemeFromDialog()}>
          <Upload size={14} aria-hidden="true" />
          Import CSS…
        </button>
        <button type="button" className="ms-btn" onClick={startNew}>
          <Plus size={14} aria-hidden="true" />
          New Theme
        </button>
      </div>

      {customThemes.length === 0 ? (
        <p className="ms-note">No custom themes yet.</p>
      ) : (
        <div className="ms-custom-theme-list">
          {customThemes.map((theme) => {
            const id = `custom:${theme.fileName}`;
            const active = activeThemeId === id;
            return (
              <div key={theme.fileName} className="ms-custom-theme-item">
                <span className="ms-custom-theme-name" title={theme.fileName}>
                  <FileDown size={14} aria-hidden="true" />
                  {theme.fileName}
                </span>
                <div className="ms-custom-theme-actions">
                  {active ? (
                    <span className="ms-theme-badge">
                      <Check size={12} aria-hidden="true" />
                      Active
                    </span>
                  ) : (
                    <button type="button" className="ms-btn" data-size="sm" onClick={() => setTheme(id)}>
                      Apply
                    </button>
                  )}
                  <button
                    type="button"
                    className="ms-btn"
                    data-size="sm"
                    title={`Edit ${theme.fileName}`}
                    aria-label={`Edit ${theme.fileName}`}
                    onClick={() => startEdit(theme.fileName, theme.content)}
                  >
                    <Pencil size={13} aria-hidden="true" />
                    Edit
                  </button>
                  <button
                    type="button"
                    className="ms-btn"
                    data-size="sm"
                    data-variant="danger"
                    title={`Delete ${theme.fileName}`}
                    aria-label={`Delete ${theme.fileName}`}
                    onClick={() => void remove(theme.fileName)}
                  >
                    <Trash2 size={13} aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {editing ? (
        <div className="ms-field-stack" style={{ marginTop: "1rem", gap: "0.65rem" }}>
          <label className="ms-field-label" htmlFor="custom-theme-name">
            Theme file name
          </label>
          <input
            id="custom-theme-name"
            className="ms-input"
            type="text"
            value={editing.fileName}
            disabled={!editing.isNew}
            placeholder="my-theme.css"
            onChange={(event) => setEditing({ ...editing, fileName: event.target.value })}
          />
          <label className="ms-field-label" htmlFor="custom-theme-css">
            CSS source
          </label>
          <textarea
            id="custom-theme-css"
            className="ms-textarea"
            rows={14}
            spellCheck={false}
            value={editing.content}
            onChange={(event) => setEditing({ ...editing, content: event.target.value })}
          />
          {compiled ? (
            <div className="ms-note">
              Detected polarity: <strong>{compiled.scheme}</strong>
              {compiled.warnings.length > 0 ? (
                <ul className="ms-warning-list">
                  {compiled.warnings.slice(0, 12).map((warning, index) => (
                    <li key={index}>{warning}</li>
                  ))}
                </ul>
              ) : (
                <span>{" — no unsupported rules found."}</span>
              )}
            </div>
          ) : null}
          {error ? <p className="ms-error-text">{error}</p> : null}
          <div className="ms-custom-theme-actions" style={{ justifyContent: "flex-start" }}>
            <button type="button" className="ms-btn" data-variant="primary" onClick={() => void save()}>
              Save &amp; Apply
            </button>
            <button
              type="button"
              className="ms-btn"
              onClick={() => {
                setError(null);
                setEditing(null);
              }}
            >
              Cancel
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );
}
