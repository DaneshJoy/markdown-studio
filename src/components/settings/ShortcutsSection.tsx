import { useEffect, useState } from "react";
import { RotateCcw } from "lucide-react";
import {
  applyCommandShortcut,
  getCommandsByCategory,
  getEffectiveShortcuts,
  resetAllShortcuts,
  resetCommandShortcut,
} from "../../app/commands";
import { setShortcutCapture } from "../../app/shortcutCapture";
import { useAppStore } from "../../app/store";
import { comboFromEvent, formatCombo } from "../../lib/keys";

export function ShortcutsSection() {
  const settings = useAppStore((state) => state.settings);
  const [listening, setListening] = useState<string | null>(null);
  const [error, setError] = useState<{ id: string; message: string } | null>(null);

  useEffect(() => {
    if (!listening) return;
    setShortcutCapture(true);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey) {
        event.preventDefault();
        event.stopPropagation();
        setListening(null);
        return;
      }
      const combo = comboFromEvent(event);
      if (!combo) return;
      event.preventDefault();
      event.stopPropagation();
      const result = applyCommandShortcut(listening, combo);
      if (!result.ok) {
        setError({ id: listening, message: result.reason ?? "That shortcut cannot be used." });
        return;
      }
      setError(null);
      setListening(null);
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => {
      window.removeEventListener("keydown", onKeyDown, true);
      setShortcutCapture(false);
    };
  }, [listening]);

  const hasOverrides = Object.keys(settings.shortcuts).length > 0;

  return (
    <section className="ms-settings-section">
      <h3 className="ms-settings-heading">Keyboard shortcuts</h3>
      <p className="ms-note">
        Click a shortcut button, then press the new combination. Shortcuts must include Ctrl/Cmd or be a function key (F1–F12).
        Click Reset to restore the default. Changes apply immediately everywhere in the app.
      </p>
      <div className="ms-custom-theme-actions" style={{ justifyContent: "flex-start", marginBottom: "0.75rem" }}>
        <button type="button" className="ms-btn" data-size="sm" disabled={!hasOverrides} onClick={() => resetAllShortcuts()}>
          <RotateCcw size={13} aria-hidden="true" />
          Reset All Shortcuts
        </button>
      </div>
      {getCommandsByCategory().map(({ category, commands }) => (
        <div key={category} className="ms-shortcut-category">
          <div className="ms-shortcuts-category-title">{category}</div>
          <div className="ms-shortcut-list">
            {commands.map((command) => {
              const combos = getEffectiveShortcuts(command, settings);
              const isListening = listening === command.id;
              const overridden = command.id in settings.shortcuts;
              return (
                <div key={command.id} className="ms-shortcut-row">
                  <span className="ms-shortcut-label">{command.label}</span>
                  <div className="ms-shortcut-keys">
                    <button
                      type="button"
                      className="ms-shortcut-capture"
                      data-listening={isListening}
                      title={isListening ? "Press a key combination, Esc to cancel" : "Click, then press a key combination"}
                      onClick={() => {
                        setError(null);
                        setListening(isListening ? null : command.id);
                      }}
                    >
                      {isListening ? (
                        "Press keys…"
                      ) : combos.length === 0 ? (
                        "Not set"
                      ) : (
                        combos.map((combo) => (
                          <span key={combo} className="ms-kbd">
                            {formatCombo(combo)}
                          </span>
                        ))
                      )}
                    </button>
                    <button
                      type="button"
                      className="ms-btn"
                      data-size="sm"
                      data-variant="ghost"
                      title={`Reset ${command.label} to its default shortcut`}
                      disabled={!overridden || isListening}
                      onClick={() => {
                        setError(null);
                        resetCommandShortcut(command.id);
                      }}
                    >
                      <RotateCcw size={13} aria-hidden="true" />
                    </button>
                  </div>
                  {error?.id === command.id ? <div className="ms-error-text">{error.message}</div> : null}
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </section>
  );
}
