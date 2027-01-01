import { X } from "lucide-react";
import logo from "../assets/logo.png";
import { closeModal } from "../app/actions";
import { APP_DESCRIPTION, APP_NAME, APP_VERSION } from "../app/meta";

const CHIPS = [
  "GPL-3.0-only",
  "Tauri 2",
  "React 19",
  "TypeScript",
  "Raasta",
  "KaTeX & Mermaid",
  "Vazirmatn · Inter · JetBrains Mono (OFL)",
  "100% offline",
];

export function AboutModal() {
  return (
    <div
      className="ms-modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) closeModal();
      }}
    >
      <div className="ms-modal" data-size="sm" role="dialog" aria-modal="true" aria-label={`About ${APP_NAME}`}>
        <div className="ms-modal-header">
          <span />
          <button type="button" className="ms-modal-close" aria-label="Close about dialog" onClick={() => closeModal()}>
            <X size={16} aria-hidden="true" />
          </button>
        </div>
        <div className="ms-modal-body">
          <div className="ms-about">
            <img className="ms-about-logo" src={logo} alt="" draggable={false} />
            <div className="ms-about-name">{APP_NAME}</div>
            <div className="ms-about-version">Version {APP_VERSION}</div>
            <p className="ms-about-desc">{APP_DESCRIPTION}</p>
            <div className="ms-about-chips">
              {CHIPS.map((chip) => (
                <span key={chip} className="ms-about-chip">
                  {chip}
                </span>
              ))}
            </div>
            <p className="ms-note">
              No accounts, no cloud, no telemetry. Documents stay on your computer and are written directly with native file
              APIs.
            </p>
          </div>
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
