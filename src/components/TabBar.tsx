import { FileText, Plus, X } from "lucide-react";
import { activateDocument, closeDocument, newDocument } from "../app/actions";
import { useAppStore } from "../app/store";
import { dirtyOf } from "../app/types";

export function TabBar() {
  const docs = useAppStore((state) => state.docs);
  const activeId = useAppStore((state) => state.activeId);

  if (docs.length === 0) return null;

  return (
    <div className="ms-tabbar" role="tablist" aria-label="Open documents">
      {docs.map((doc) => {
        const active = doc.id === activeId;
        const dirty = dirtyOf(doc);
        return (
          <div
            key={doc.id}
            className="ms-tab"
            role="tab"
            aria-selected={active}
            tabIndex={active ? 0 : -1}
            title={doc.filePath ?? doc.fileName}
            data-active={active}
            onClick={() => activateDocument(doc.id)}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                activateDocument(doc.id);
              }
            }}
            onAuxClick={(event) => {
              if (event.button === 1) {
                event.preventDefault();
                void closeDocument(doc.id);
              }
            }}
          >
            <span className="ms-tab-icon">
              <FileText size={14} aria-hidden="true" />
            </span>
            <span className="ms-tab-label">{doc.fileName}</span>
            {dirty ? <span className="ms-tab-dirty" aria-label="Unsaved changes" /> : null}
            <button
              type="button"
              className="ms-tab-close"
              aria-label={`Close ${doc.fileName}`}
              title="Close tab"
              onClick={(event) => {
                event.stopPropagation();
                void closeDocument(doc.id);
              }}
            >
              <X size={13} aria-hidden="true" />
            </button>
          </div>
        );
      })}
      <button type="button" className="ms-tab-add" aria-label="New document" title="New document (Ctrl+N)" onClick={() => newDocument()}>
        <Plus size={15} aria-hidden="true" />
      </button>
    </div>
  );
}
