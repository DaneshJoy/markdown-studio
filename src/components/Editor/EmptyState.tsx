import { FilePlus, FolderOpen, FileText } from "lucide-react";
import logo from "../../assets/logo.png";
import { openDocumentsByPath, openDocumentsFromDialog, openSampleDocument, newDocument } from "../../app/actions";
import { errorMessage, notify } from "../../app/notify";
import { useAppStore } from "../../app/store";
import { isTauri } from "../../services/settingsService";

export function EmptyState() {
  const recentFiles = useAppStore((state) => state.settings.recentFiles);

  const openRecent = async (path: string) => {
    if (!isTauri()) {
      notify("Recent local files can be opened in the desktop app. Use Open to pick a file.", "info", 4000);
      return;
    }
    try {
      await openDocumentsByPath([path]);
    } catch (error) {
      notify(errorMessage(error), "error", 5000);
    }
  };

  return (
    <div className="ms-empty">
      <img className="ms-empty-logo" src={logo} alt="" draggable={false} />
      <h1 className="ms-empty-title">Markdown Studio</h1>
      <p className="ms-empty-subtitle">A focused, offline Markdown editor with first-class Persian and English support.</p>
      <div className="ms-empty-actions">
        <button type="button" className="ms-btn" data-variant="primary" onClick={() => newDocument()}>
          <FilePlus size={15} aria-hidden="true" />
          New Document
        </button>
        <button type="button" className="ms-btn" onClick={() => void openDocumentsFromDialog()}>
          <FolderOpen size={15} aria-hidden="true" />
          Open…
        </button>
        <button type="button" className="ms-btn" data-variant="ghost" onClick={() => openSampleDocument()}>
          <FileText size={15} aria-hidden="true" />
          Open Sample
        </button>
      </div>
      <p className="ms-empty-hint">
        <span className="ms-kbd">Ctrl</span>+<span className="ms-kbd">N</span> new document ·{" "}
        <span className="ms-kbd">Ctrl</span>+<span className="ms-kbd">O</span> open · drop a .md file here
      </p>
      {recentFiles.length > 0 ? (
        <div className="ms-empty-recent">
          <div className="ms-empty-recent-title">Open Recent</div>
          <ul className="ms-recovery-list" style={{ listStyle: "none", margin: 0, padding: 0 }}>
            {recentFiles.slice(0, 8).map((file) => (
              <li key={file.path}>
                <button type="button" className="ms-recent-item ms-empty-recent-item" onClick={() => void openRecent(file.path)}>
                  <FileText size={15} aria-hidden="true" />
                  <span className="ms-empty-recent-name">{file.name}</span>
                  <span className="ms-empty-recent-path">{file.path}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
