import { useCallback, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { Check, FileText } from "lucide-react";
import logo from "../assets/logo.png";
import { getCommand, primaryShortcut, type AppCommand } from "../app/commands";
import { formatCombo } from "../lib/keys";
import { clearRecentFiles, openDocumentsByPath, setTheme } from "../app/actions";
import { errorMessage, notify } from "../app/notify";
import { isTauri } from "../services/settingsService";
import { useAppStore } from "../app/store";
import { THEMES } from "../themes";

type MenuId = "file" | "edit" | "format" | "view" | "help";

const MENU_ORDER: MenuId[] = ["file", "edit", "format", "view", "help"];
const MENU_LABELS: Record<MenuId, string> = { file: "File", edit: "Edit", format: "Format", view: "View", help: "Help" };

const MENU_COMMANDS: Record<MenuId, string[]> = {
  file: ["file.new", "file.open", "file.openSample", "@sep", "file.save", "file.saveAs", "@recent", "@sep", "file.close", "file.exit"],
  edit: ["edit.undo", "edit.redo", "@sep", "edit.find", "edit.replace", "@sep", "edit.commandPalette", "edit.settings"],
  format: [
    "format.paragraph",
    "format.heading1",
    "format.heading2",
    "format.heading3",
    "format.heading4",
    "format.heading5",
    "format.heading6",
    "@sep",
    "format.bold",
    "format.italic",
    "format.strike",
    "format.code",
    "format.link",
    "format.image",
    "@sep",
    "format.table",
    "format.codeBlock",
    "format.mathBlock",
    "format.inlineMath",
    "@sep",
    "format.bulletList",
    "format.orderedList",
    "format.taskList",
    "format.blockquote",
    "format.hr",
  ],
  view: [
    "view.mode.visual",
    "view.mode.source",
    "view.mode.split",
    "view.cycleMode",
    "@sep",
    "view.toggleSidebar",
    "view.sidebar.outline",
    "view.sidebar.files",
    "view.sidebar.search",
    "@sep",
    "@themes",
  ],
  help: ["help.shortcuts", "help.about"],
};

interface MenuItemProps {
  command: AppCommand;
  onDone: () => void;
}

function MenuItem({ command, onDone }: MenuItemProps) {
  const settings = useAppStore((state) => state.settings);
  const checked = command.isChecked?.() ?? false;
  const combo = primaryShortcut(command, settings);
  return (
    <button
      type="button"
      role="menuitem"
      className="ms-menu-item"
      onClick={() => {
        onDone();
        void command.run();
      }}
    >
      <span className="ms-menu-item-check">{checked ? <Check size={14} aria-hidden="true" /> : null}</span>
      <span className="ms-menu-item-label">{command.label}</span>
      {combo ? <span className="ms-menu-item-hint">{formatCombo(combo)}</span> : null}
    </button>
  );
}

export function MenuBar() {
  const [openMenu, setOpenMenu] = useState<MenuId | null>(null);
  const barRef = useRef<HTMLDivElement | null>(null);
  const settings = useAppStore((state) => state.settings);
  const customThemes = useAppStore((state) => state.customThemes);

  const close = useCallback(() => setOpenMenu(null), []);

  useEffect(() => {
    if (!openMenu) return;
    const onPointerDown = (event: MouseEvent) => {
      if (barRef.current && event.target instanceof Node && barRef.current.contains(event.target)) return;
      close();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        close();
      }
    };
    window.addEventListener("mousedown", onPointerDown, true);
    window.addEventListener("keydown", onKeyDown, true);
    return () => {
      window.removeEventListener("mousedown", onPointerDown, true);
      window.removeEventListener("keydown", onKeyDown, true);
    };
  }, [openMenu, close]);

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

  const renderThemeItems = (onDone: () => void): ReactNode[] => {
    const items: ReactNode[] = [];
    for (const theme of THEMES) {
      const active = settings.themeId === theme.id;
      items.push(
        <button
          key={theme.id}
          type="button"
          role="menuitemradio"
          aria-checked={active}
          className="ms-menu-item"
          onClick={() => {
            onDone();
            setTheme(theme.id);
          }}
        >
          <span className="ms-menu-item-check">{active ? <Check size={14} aria-hidden="true" /> : null}</span>
          <span className="ms-menu-item-label">{theme.label}</span>
        </button>,
      );
    }
    for (const theme of customThemes) {
      const id = `custom:${theme.fileName}`;
      const active = settings.themeId === id;
      items.push(
        <button
          key={id}
          type="button"
          role="menuitemradio"
          aria-checked={active}
          className="ms-menu-item"
          onClick={() => {
            onDone();
            setTheme(id);
          }}
        >
          <span className="ms-menu-item-check">{active ? <Check size={14} aria-hidden="true" /> : null}</span>
          <span className="ms-menu-item-label">{theme.fileName.replace(/\.css$/i, "")}</span>
          <span className="ms-menu-item-hint">Custom</span>
        </button>,
      );
    }
    return items;
  };

  const renderMenuContent = (menu: MenuId, onDone: () => void): ReactNode[] => {
    const nodes: ReactNode[] = [];
    for (const entry of MENU_COMMANDS[menu]) {
      if (entry === "@sep") {
        nodes.push(<div key={`sep-${nodes.length}`} className="ms-menu-sep" role="separator" />);
        continue;
      }
      if (entry === "@recent") {
        nodes.push(
          <div key="recent-title" className="ms-menu-section">
            Recent
          </div>,
        );
        if (settings.recentFiles.length === 0) {
          nodes.push(
            <button key="recent-empty" type="button" className="ms-menu-item" disabled>
              <span className="ms-menu-item-check" />
              <span className="ms-menu-item-label">No recent files</span>
            </button>,
          );
        } else {
          for (const file of settings.recentFiles.slice(0, 8)) {
            nodes.push(
              <button
                key={`recent-${file.path}`}
                type="button"
                className="ms-menu-item"
                title={file.path}
                onClick={() => {
                  onDone();
                  void openRecent(file.path);
                }}
              >
                <span className="ms-menu-item-icon">
                  <FileText size={14} aria-hidden="true" />
                </span>
                <span className="ms-menu-item-label">{file.name}</span>
              </button>,
            );
          }
        }
        nodes.push(
          <button
            key="recent-clear"
            type="button"
            role="menuitem"
            className="ms-menu-item"
            disabled={settings.recentFiles.length === 0}
            onClick={() => {
              onDone();
              clearRecentFiles();
            }}
          >
            <span className="ms-menu-item-check" />
            <span className="ms-menu-item-label">Clear Recent Files</span>
          </button>,
        );
        continue;
      }
      if (entry === "@themes") {
        nodes.push(
          <div key="theme-title" className="ms-menu-section">
            Theme
          </div>,
        );
        nodes.push(...renderThemeItems(onDone));
        continue;
      }
      const command = getCommand(entry);
      if (command) nodes.push(<MenuItem key={command.id} command={command} onDone={onDone} />);
    }
    return nodes;
  };

  // Referenced only to keep the full command registry tree-shake aware in dev builds.

  return (
    <div className="ms-menubar" ref={barRef}>
      <div className="ms-brand">
        <img className="ms-brand-logo" src={logo} alt="" draggable={false} />
        <span>Markdown Studio</span>
      </div>
      <div className="ms-menus" role="menubar" aria-label="Application menu">
        {MENU_ORDER.map((menu) => {
          const expanded = openMenu === menu;
          return (
            <div className="ms-menu-root" key={menu}>
              <button
                type="button"
                className="ms-menu-button"
                aria-haspopup="menu"
                aria-expanded={expanded}
                onClick={() => setOpenMenu(expanded ? null : menu)}
                onMouseEnter={() => {
                  if (openMenu && openMenu !== menu) setOpenMenu(menu);
                }}
              >
                {MENU_LABELS[menu]}
              </button>
              {expanded ? (
                <div className="ms-menu-popup" role="menu">
                  {renderMenuContent(menu, close)}
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
      <div className="ms-menubar-spacer" />
    </div>
  );
}
