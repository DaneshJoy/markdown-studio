import { Keyboard, X } from "lucide-react";
import { closeModal } from "../app/actions";
import { getCommandsByCategory, getEffectiveShortcuts } from "../app/commands";
import { useAppStore } from "../app/store";
import { formatCombo } from "../lib/keys";

export function ShortcutsModal() {
  const settings = useAppStore((state) => state.settings);

  return (
    <div
      className="ms-modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) closeModal();
      }}
    >
      <div className="ms-modal" data-size="lg" role="dialog" aria-modal="true" aria-label="Keyboard shortcuts">
        <div className="ms-modal-header">
          <h2 className="ms-modal-title">
            <Keyboard size={18} aria-hidden="true" />
            Keyboard Shortcuts
          </h2>
          <button type="button" className="ms-modal-close" aria-label="Close keyboard shortcuts" onClick={() => closeModal()}>
            <X size={16} aria-hidden="true" />
          </button>
        </div>
        <div className="ms-modal-body">
          {getCommandsByCategory().map(({ category, commands }) => {
            const withShortcuts = commands.filter((command) => getEffectiveShortcuts(command, settings).length > 0);
            if (withShortcuts.length === 0) return null;
            return (
              <div key={category} className="ms-shortcuts-category">
                <div className="ms-shortcuts-category-title">{category}</div>
                <div className="ms-shortcut-list">
                  {withShortcuts.map((command) => (
                    <div key={command.id} className="ms-shortcut-row">
                      <span className="ms-shortcut-label">{command.label}</span>
                      <span className="ms-shortcut-keys">
                        {getEffectiveShortcuts(command, settings).map((combo) => (
                          <span key={combo} className="ms-kbd">
                            {formatCombo(combo)}
                          </span>
                        ))}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
          <p className="ms-note">
            Shortcuts can be changed in Settings → Shortcuts. The editor also supports standard text editing keys (arrows, Home/End,
            selection, copy and paste) in both visual and source modes.
          </p>
        </div>
        <div className="ms-modal-footer">
          <button type="button" className="ms-btn" data-variant="primary" onClick={() => closeModal()}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
