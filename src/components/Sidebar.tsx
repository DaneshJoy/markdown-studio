import { useDeferredValue, useMemo, useState, type ReactNode } from "react";
import { FileText, ListTree, Search, X } from "lucide-react";
import { activateDocument, openDocumentsByPath, setSidebarTab, toggleSidebar } from "../app/actions";
import { errorMessage, notify } from "../app/notify";
import { useAppStore } from "../app/store";
import { dirtyOf } from "../app/types";
import { getEditor } from "../editor/registry";
import { buildTableOfContents, extractHeadings } from "../lib/outline";
import { isTauri } from "../services/settingsService";
import type { SidebarTab as SidebarTabId } from "../settings/settings";

const TABS: Array<{ id: SidebarTabId; label: string; icon: ReactNode }> = [
  { id: "outline", label: "Outline", icon: <ListTree size={14} aria-hidden="true" /> },
  { id: "files", label: "Files", icon: <FileText size={14} aria-hidden="true" /> },
  { id: "search", label: "Search", icon: <Search size={14} aria-hidden="true" /> },
];

function jumpToLine(docId: string, line: number): void {
  activateDocument(docId);
  window.setTimeout(() => {
    const editor = getEditor(docId);
    if (!editor) return;
    try {
      editor.focus();
      editor.getEngine()?.setCursorLine(line, { scroll: true });
    } catch {
      /* ignore */
    }
  }, 40);
}

function OutlinePanel() {
  const doc = useAppStore((state) => state.docs.find((item) => item.id === state.activeId) ?? null);
  const deferredContent = useDeferredValue(doc?.content ?? "");
  const headings = useMemo(() => extractHeadings(deferredContent), [deferredContent]);

  if (!doc) return <p className="ms-sidebar-hint">Open a document to see its headings.</p>;
  if (headings.length === 0) return <p className="ms-sidebar-hint">No headings yet. Add a heading with # or the toolbar.</p>;

  const insertToc = () => {
    const editor = getEditor(doc.id);
    if (!editor) return;
    const toc = buildTableOfContents(headings);
    if (!toc) return;
    try {
      editor.focus();
      editor.insertMarkdown(`${toc}\n`);
    } catch (error) {
      notify(`Could not insert the table of contents: ${errorMessage(error)}`, "error", 5000);
    }
  };

  return (
    <>
      <div className="ms-sidebar-section-title">
        <span>Headings ({headings.length})</span>
        <button type="button" className="ms-sidebar-section-action" onClick={insertToc}>
          Insert TOC
        </button>
      </div>
      <nav aria-label="Document outline">
        {headings.map((heading, index) => (
          <button
            key={`${heading.line}-${index}`}
            type="button"
            className="ms-outline-item"
            data-level={heading.level}
            title={heading.text}
            onClick={() => jumpToLine(doc.id, heading.line)}
          >
            <span className="ms-outline-text">{heading.text || "(Untitled heading)"}</span>
          </button>
        ))}
      </nav>
    </>
  );
}

function FilesPanel() {
  const docs = useAppStore((state) => state.docs);
  const activeId = useAppStore((state) => state.activeId);
  const recentFiles = useAppStore((state) => state.settings.recentFiles);

  const openRecent = async (path: string) => {
    if (!isTauri()) {
      notify("Recent local files can be opened in the desktop app.", "info", 3500);
      return;
    }
    try {
      await openDocumentsByPath([path]);
    } catch (error) {
      notify(errorMessage(error), "error", 5000);
    }
  };

  return (
    <>
      <div className="ms-sidebar-section-title">
        <span>Open Documents ({docs.length})</span>
      </div>
      {docs.length === 0 ? (
        <p className="ms-sidebar-hint">No open documents.</p>
      ) : (
        docs.map((doc) => (
          <button
            key={doc.id}
            type="button"
            className="ms-list-row"
            data-active={doc.id === activeId}
            title={doc.filePath ?? doc.fileName}
            onClick={() => activateDocument(doc.id)}
          >
            <span className="ms-list-row-icon">
              <FileText size={14} aria-hidden="true" />
            </span>
            <span className="ms-list-row-text">{doc.fileName}</span>
            <span className="ms-list-row-meta">
              {dirtyOf(doc) ? (
                <span className="ms-list-row-dirty" title="Unsaved changes" aria-label="Unsaved changes" />
              ) : doc.filePath ? (
                "Saved"
              ) : (
                "New"
              )}
            </span>
          </button>
        ))
      )}
      <div className="ms-sidebar-section-title" style={{ marginTop: "1rem" }}>
        <span>Recent</span>
      </div>
      {recentFiles.length === 0 ? (
        <p className="ms-sidebar-hint">Documents you open will appear here.</p>
      ) : (
        recentFiles.slice(0, 12).map((file) => (
          <button
            key={file.path}
            type="button"
            className="ms-list-row"
            title={file.path}
            onClick={() => void openRecent(file.path)}
          >
            <span className="ms-list-row-icon">
              <FileText size={14} aria-hidden="true" />
            </span>
            <span className="ms-list-row-text">{file.name}</span>
          </button>
        ))
      )}
    </>
  );
}

interface SearchHit {
  docId: string;
  fileName: string;
  line: number;
  before: string;
  match: string;
  after: string;
}

function SearchPanel() {
  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query.trim());
  const docs = useAppStore((state) => state.docs);
  const hits = useMemo<SearchHit[]>(() => {
    if (deferredQuery.length === 0) return [];
    const needle = deferredQuery.toLowerCase();
    const results: SearchHit[] = [];
    for (const doc of docs) {
      const lines = doc.content.split("\n");
      for (let index = 0; index < lines.length; index += 1) {
        const line = lines[index]!;
        const lower = line.toLowerCase();
        let from = 0;
        while (results.length < 250) {
          const at = lower.indexOf(needle, from);
          if (at < 0) break;
          const start = Math.max(0, at - 40);
          const end = Math.min(line.length, at + deferredQuery.length + 50);
          results.push({
            docId: doc.id,
            fileName: doc.fileName,
            line: index + 1,
            before: (start > 0 ? "…" : "") + line.slice(start, at),
            match: line.slice(at, at + deferredQuery.length),
            after: line.slice(at + deferredQuery.length, end) + (end < line.length ? "…" : ""),
          });
          from = at + Math.max(1, deferredQuery.length);
          break;
        }
        if (results.length >= 250) break;
      }
      if (results.length >= 250) break;
    }
    return results;
  }, [deferredQuery, docs]);

  return (
    <>
      <div className="ms-search-box">
        <Search size={14} aria-hidden="true" />
        <input
          className="ms-search-input"
          type="search"
          placeholder="Search open documents…"
          aria-label="Search open documents"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </div>
      {deferredQuery.length === 0 ? (
        <p className="ms-sidebar-hint">Type to search the text of all open documents.</p>
      ) : hits.length === 0 ? (
        <p className="ms-sidebar-hint">No matches for “{deferredQuery}” in open documents.</p>
      ) : (
        <>
          <div className="ms-sidebar-section-title">
            <span>
              {hits.length}
              {hits.length >= 250 ? "+" : ""} matches
            </span>
          </div>
          {hits.map((hit, index) => (
            <button
              key={`${hit.docId}-${hit.line}-${index}`}
              type="button"
              className="ms-search-result"
              onClick={() => jumpToLine(hit.docId, hit.line)}
            >
              <span className="ms-search-result-head">
                <span className="ms-search-result-doc">{hit.fileName}</span>
                <span className="ms-search-result-line">Line {hit.line}</span>
              </span>
              <span className="ms-search-result-snippet">
                {hit.before}
                <mark>{hit.match}</mark>
                {hit.after}
              </span>
            </button>
          ))}
        </>
      )}
    </>
  );
}

export function Sidebar() {
  const tab = useAppStore((state) => state.settings.sidebarTab);
  return (
    <aside className="ms-sidebar" aria-label="Sidebar">
      <div className="ms-sidebar-head" role="tablist" aria-label="Sidebar panels">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            className="ms-sidebar-tab"
            aria-selected={tab === item.id}
            onClick={() => setSidebarTab(item.id)}
          >
            {item.icon}
            {item.label}
          </button>
        ))}
        <button type="button" className="ms-sidebar-close" aria-label="Hide sidebar" title="Hide sidebar" onClick={() => toggleSidebar()}>
          <X size={15} aria-hidden="true" />
        </button>
      </div>
      <div className="ms-sidebar-body">
        {tab === "outline" ? <OutlinePanel /> : tab === "files" ? <FilesPanel /> : <SearchPanel />}
      </div>
    </aside>
  );
}
