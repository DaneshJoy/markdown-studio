import type { ReactNode } from "react";
import {
  Bold,
  Code,
  Columns2,
  Eye,
  FileCode,
  FilePlus,
  FolderOpen,
  Image as ImageIcon,
  Italic,
  Link as LinkIcon,
  PanelLeft,
  Redo2,
  Save,
  Settings,
  Sigma,
  SquareCode,
  Table as TableIcon,
  Undo2,
} from "lucide-react";
import { getCommand, primaryShortcut } from "../app/commands";
import { insertHeadingLevel, setActiveDocumentMode, setTheme } from "../app/actions";
import { formatCombo } from "../lib/keys";
import { useAppStore } from "../app/store";
import { THEMES } from "../themes";
import type { EditorMode } from "@raasta/core";

interface ToolButtonProps {
  commandId: string;
  icon: ReactNode;
  label: string;
  disabled?: boolean;
  pressed?: boolean;
}

function ToolButton({ commandId, icon, label, disabled, pressed }: ToolButtonProps) {
  const settings = useAppStore((state) => state.settings);
  const command = getCommand(commandId);
  const combo = command ? primaryShortcut(command, settings) : "";
  const title = combo ? `${label} (${formatCombo(combo)})` : label;
  return (
    <button
      type="button"
      className="ms-tool-btn"
      title={title}
      aria-label={label}
      aria-pressed={pressed === undefined ? undefined : pressed}
      disabled={disabled || !command}
      onClick={() => void command?.run()}
    >
      {icon}
    </button>
  );
}

const MODE_OPTIONS: Array<{ mode: EditorMode; label: string; icon: ReactNode }> = [
  { mode: "wysiwyg", label: "Visual mode", icon: <Eye size={15} aria-hidden="true" /> },
  { mode: "source", label: "Source mode", icon: <FileCode size={15} aria-hidden="true" /> },
  { mode: "split", label: "Split mode", icon: <Columns2 size={15} aria-hidden="true" /> },
];

export function Toolbar() {
  const activeDoc = useAppStore((state) => state.docs.find((doc) => doc.id === state.activeId) ?? null);
  const settings = useAppStore((state) => state.settings);
  const customThemes = useAppStore((state) => state.customThemes);
  const hasDoc = activeDoc !== null;
  const active = activeDoc?.active ?? {};
  const headingValue = typeof active.heading === "number" ? String(active.heading) : "0";

  return (
    <div className="ms-toolbar" role="toolbar" aria-label="Formatting toolbar">
      <div className="ms-tool-group">
        <ToolButton commandId="file.new" icon={<FilePlus size={16} aria-hidden="true" />} label="New document" />
        <ToolButton commandId="file.open" icon={<FolderOpen size={16} aria-hidden="true" />} label="Open…" />
        <ToolButton commandId="file.save" icon={<Save size={16} aria-hidden="true" />} label="Save" disabled={!hasDoc} />
      </div>
      <div className="ms-tool-sep" aria-hidden="true" />
      <div className="ms-tool-group">
        <ToolButton commandId="edit.undo" icon={<Undo2 size={16} aria-hidden="true" />} label="Undo" disabled={!hasDoc} />
        <ToolButton commandId="edit.redo" icon={<Redo2 size={16} aria-hidden="true" />} label="Redo" disabled={!hasDoc} />
      </div>
      <div className="ms-tool-sep" aria-hidden="true" />
      <div className="ms-tool-group">
        <div className="ms-select-wrap">
          <select
            className="ms-select"
            aria-label="Paragraph style"
            value={headingValue}
            disabled={!hasDoc}
            onChange={(event) => insertHeadingLevel(Number(event.target.value) as 0 | 1 | 2 | 3 | 4 | 5 | 6)}
          >
            <option value="0">Paragraph</option>
            <option value="1">Heading 1</option>
            <option value="2">Heading 2</option>
            <option value="3">Heading 3</option>
            <option value="4">Heading 4</option>
            <option value="5">Heading 5</option>
            <option value="6">Heading 6</option>
          </select>
        </div>
      </div>
      <div className="ms-tool-sep" aria-hidden="true" />
      <div className="ms-tool-group">
        <ToolButton
          commandId="format.bold"
          icon={<Bold size={16} aria-hidden="true" />}
          label="Bold"
          disabled={!hasDoc}
          pressed={Boolean(active.bold)}
        />
        <ToolButton
          commandId="format.italic"
          icon={<Italic size={16} aria-hidden="true" />}
          label="Italic"
          disabled={!hasDoc}
          pressed={Boolean(active.italic)}
        />
        <ToolButton
          commandId="format.link"
          icon={<LinkIcon size={16} aria-hidden="true" />}
          label="Link"
          disabled={!hasDoc}
          pressed={Boolean(active.link)}
        />
        <ToolButton commandId="format.image" icon={<ImageIcon size={16} aria-hidden="true" />} label="Image" disabled={!hasDoc} />
        <ToolButton commandId="format.table" icon={<TableIcon size={16} aria-hidden="true" />} label="Table" disabled={!hasDoc} />
        <ToolButton
          commandId="format.codeBlock"
          icon={<SquareCode size={16} aria-hidden="true" />}
          label="Code block"
          disabled={!hasDoc}
        />
        <ToolButton
          commandId="format.code"
          icon={<Code size={16} aria-hidden="true" />}
          label="Inline code"
          disabled={!hasDoc}
          pressed={Boolean(active.code)}
        />
        <ToolButton
          commandId="format.mathBlock"
          icon={<Sigma size={16} aria-hidden="true" />}
          label="Math block"
          disabled={!hasDoc}
          pressed={Boolean(active.mathBlock)}
        />
      </div>
      <div className="ms-toolbar-spacer" />
      <div className="ms-mode-group" role="group" aria-label="Editing mode">
        {MODE_OPTIONS.map((option) => (
          <button
            key={option.mode}
            type="button"
            className="ms-mode-btn"
            title={option.label}
            aria-label={option.label}
            aria-pressed={activeDoc?.mode === option.mode}
            disabled={!hasDoc}
            onClick={() => setActiveDocumentMode(option.mode)}
          >
            {option.icon}
          </button>
        ))}
      </div>
      <div className="ms-select-wrap">
        <select
          className="ms-select"
          aria-label="Theme"
          title="Theme"
          value={settings.themeId}
          onChange={(event) => setTheme(event.target.value)}
        >
          {THEMES.map((theme) => (
            <option key={theme.id} value={theme.id}>
              {theme.label}
            </option>
          ))}
          {customThemes.length > 0 ? (
            <optgroup label="Custom themes">
              {customThemes.map((theme) => (
                <option key={theme.fileName} value={`custom:${theme.fileName}`}>
                  {theme.fileName.replace(/\.css$/i, "")}
                </option>
              ))}
            </optgroup>
          ) : null}
        </select>
      </div>
      <div className="ms-tool-sep" aria-hidden="true" />
      <div className="ms-tool-group">
        <button
          type="button"
          className="ms-tool-btn"
          title="Toggle sidebar (Ctrl+Shift+B)"
          aria-label="Toggle sidebar"
          aria-pressed={settings.sidebarVisible}
          onClick={() => void getCommand("view.toggleSidebar")?.run()}
        >
          <PanelLeft size={16} aria-hidden="true" />
        </button>
        <ToolButton commandId="edit.settings" icon={<Settings size={16} aria-hidden="true" />} label="Settings" />
      </div>
    </div>
  );
}
