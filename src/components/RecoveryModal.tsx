import { AlertTriangle, FileText } from "lucide-react";
import { discardPendingRecovery, recoverPendingDocuments } from "../app/actions";
import { useAppStore } from "../app/store";

function formatWhen(timestamp: number): string {
  try {
    return new Date(timestamp).toLocaleString();
  } catch {
    return "";
  }
}

function previewOf(content: string): string {
  const flat = content.replace(/\s+/g, " ").trim();
  if (!flat) return "(empty)";
  return flat.length > 140 ? `${flat.slice(0, 140)}…` : flat;
}

export function RecoveryModal() {
  const pending = useAppStore((state) => state.pendingRecovery);
  const count = pending.length;

  return (
    <div className="ms-modal-backdrop">
      <div className="ms-modal" data-size="lg" role="alertdialog" aria-modal="true" aria-labelledby="recovery-title">
        <div className="ms-modal-header">
          <span className="ms-dialog-icon" data-tone="danger">
            <AlertTriangle size={18} aria-hidden="true" />
          </span>
          <h2 className="ms-modal-title" id="recovery-title">
            Recover unsaved work
          </h2>
        </div>
        <div className="ms-modal-body">
          <p className="ms-dialog-message">
            Markdown Studio found {count} unsaved {count === 1 ? "document" : "documents"} from a session that did not close
            normally. Recovering restores the editor content only — original files on disk are not overwritten until you save.
          </p>
          <div className="ms-recovery-list">
            {pending.map((snapshot) => (
              <div key={snapshot.id} className="ms-recovery-item">
                <FileText size={16} aria-hidden="true" />
                <div className="ms-recovery-info">
                  <div className="ms-recovery-name">{snapshot.fileName}</div>
                  <div className="ms-recovery-path">{snapshot.filePath ?? "Untitled document (no file on disk yet)"}</div>
                  <div className="ms-recovery-meta">Last edited {formatWhen(snapshot.updatedAt)}</div>
                  <div className="ms-recovery-preview">{previewOf(snapshot.content)}</div>
                </div>
              </div>
            ))}
          </div>
          <p className="ms-note">
            If a file was also changed on disk while the app was closed, saving will ask before overwriting so neither version is
            lost. You can also open the snapshot as a copy with Save As.
          </p>
        </div>
        <div className="ms-modal-footer">
          <div className="ms-modal-footer-info">Recovery snapshots are kept in the app's temporary data folder.</div>
          <button
            type="button"
            className="ms-btn"
            data-variant="danger"
            onClick={() => {
              void discardPendingRecovery();
            }}
          >
            Discard Recovery
          </button>
          <button
            type="button"
            className="ms-btn"
            data-variant="primary"
            autoFocus
            onClick={() => {
              void recoverPendingDocuments();
            }}
          >
            Recover {count} {count === 1 ? "Document" : "Documents"}
          </button>
        </div>
      </div>
    </div>
  );
}
