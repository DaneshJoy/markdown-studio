import type { CommandId, EditorMode } from "@raasta/core";
import { formatCombo, matchesCombo, normalizeCombo, parseCombo } from "../lib/keys";
import type { Settings, SidebarTab } from "../settings/settings";
import {
  clearRecentFiles,
  closeActiveDocument,
  cycleDocumentMode,
  findInActiveDocument,
  insertHeadingLevel,
  newDocument,
  openAboutModal,
  openCommandPalette,
  openDocumentsFromDialog,
  openSampleDocument,
  openSettings,
  openShortcutsModal,
  requestAppExit,
  resetAllShortcuts,
  resetCommandShortcut,
  runEditorCommand,
  saveActiveDocument,
  saveActiveDocumentAs,
  setActiveDocumentMode,
  setCommandShortcut,
  setSidebarTab,
  toggleSidebar,
} from "./actions";
import { getActiveDoc, getState } from "./store";

export type CommandCategory = "File" | "Edit" | "Format" | "View" | "Help";

export interface AppCommand {
  id: string;
  label: string;
  category: CommandCategory;
  /** Primary shortcut followed by optional aliases, in "Mod+Shift+Key" notation. */
  defaultShortcuts: string[];
  description?: string;
  /** Still fires when focus sits in an app input (search box, settings field, ...). */
  allowInEditableInput?: boolean;
  run(): void | Promise<void>;
  isChecked?: () => boolean;
}

const active = (key: CommandId): boolean => Boolean(getActiveDoc()?.active[key]);

function headingCommand(level: 1 | 2 | 3 | 4 | 5 | 6): AppCommand {
  return {
    id: `format.heading${level}`,
    label: `Heading ${level}`,
    category: "Format",
    defaultShortcuts: [`Mod+Alt+${level}`],
    run: () => insertHeadingLevel(level),
    isChecked: () => getActiveDoc()?.active.heading === level,
  };
}

function modeCommand(mode: EditorMode, id: string, label: string): AppCommand {
  return {
    id,
    label,
    category: "View",
    defaultShortcuts: [],
    run: () => setActiveDocumentMode(mode),
    isChecked: () => getActiveDoc()?.mode === mode,
  };
}

function sidebarCommandTab(tab: SidebarTab, id: string, label: string): AppCommand {
  return {
    id,
    label,
    category: "View",
    defaultShortcuts: [],
    run: () => setSidebarTab(tab),
    isChecked: () => {
      const settings = getState().settings;
      return settings.sidebarVisible && settings.sidebarTab === tab;
    },
  };
}

export const APP_COMMANDS: AppCommand[] = [
  {
    id: "file.new",
    label: "New Document",
    category: "File",
    defaultShortcuts: ["Mod+N"],
    allowInEditableInput: true,
    run: () => newDocument(),
  },
  {
    id: "file.open",
    label: "Open…",
    category: "File",
    defaultShortcuts: ["Mod+O"],
    allowInEditableInput: true,
    run: () => openDocumentsFromDialog(),
  },
  {
    id: "file.openSample",
    label: "Open Sample Document",
    category: "File",
    defaultShortcuts: [],
    run: () => openSampleDocument(),
  },
  {
    id: "file.save",
    label: "Save",
    category: "File",
    defaultShortcuts: ["Mod+S"],
    allowInEditableInput: true,
    run: () => saveActiveDocument(),
  },
  {
    id: "file.saveAs",
    label: "Save As…",
    category: "File",
    defaultShortcuts: ["Mod+Shift+S"],
    allowInEditableInput: true,
    run: () => saveActiveDocumentAs(),
  },
  {
    id: "file.close",
    label: "Close Tab",
    category: "File",
    defaultShortcuts: ["Mod+W"],
    allowInEditableInput: true,
    run: () => closeActiveDocument(),
  },
  {
    id: "file.exit",
    label: "Exit",
    category: "File",
    defaultShortcuts: [],
    run: () => requestAppExit(),
  },
  {
    id: "file.clearRecent",
    label: "Clear Recent Files",
    category: "File",
    defaultShortcuts: [],
    run: () => clearRecentFiles(),
  },

  {
    id: "edit.undo",
    label: "Undo",
    category: "Edit",
    defaultShortcuts: ["Mod+Z"],
    run: () => {
      runEditorCommand("undo");
    },
  },
  {
    id: "edit.redo",
    label: "Redo",
    category: "Edit",
    defaultShortcuts: ["Mod+Shift+Z", "Mod+Y"],
    run: () => {
      runEditorCommand("redo");
    },
  },
  {
    id: "edit.find",
    label: "Find…",
    category: "Edit",
    defaultShortcuts: ["Mod+F"],
    run: () => findInActiveDocument(false),
  },
  {
    id: "edit.replace",
    label: "Find and Replace…",
    category: "Edit",
    defaultShortcuts: ["Mod+H"],
    run: () => findInActiveDocument(true),
  },
  {
    id: "edit.commandPalette",
    label: "Command Palette…",
    category: "Edit",
    defaultShortcuts: ["Mod+Shift+P"],
    allowInEditableInput: true,
    run: () => openCommandPalette(),
  },
  {
    id: "edit.settings",
    label: "Settings…",
    category: "Edit",
    defaultShortcuts: ["Mod+Comma"],
    allowInEditableInput: true,
    run: () => openSettings(),
  },

  headingCommand(1),
  headingCommand(2),
  headingCommand(3),
  headingCommand(4),
  headingCommand(5),
  headingCommand(6),
  {
    id: "format.paragraph",
    label: "Paragraph",
    category: "Format",
    defaultShortcuts: ["Mod+Alt+0"],
    run: () => insertHeadingLevel(0),
    isChecked: () => Boolean(getActiveDoc()?.active.paragraph) && !getActiveDoc()?.active.heading,
  },
  {
    id: "format.bold",
    label: "Bold",
    category: "Format",
    defaultShortcuts: ["Mod+B"],
    run: () => {
      runEditorCommand("bold");
    },
    isChecked: () => active("bold"),
  },
  {
    id: "format.italic",
    label: "Italic",
    category: "Format",
    defaultShortcuts: ["Mod+I"],
    run: () => {
      runEditorCommand("italic");
    },
    isChecked: () => active("italic"),
  },
  {
    id: "format.strike",
    label: "Strikethrough",
    category: "Format",
    defaultShortcuts: ["Mod+Shift+X"],
    run: () => {
      runEditorCommand("strike");
    },
    isChecked: () => active("strike"),
  },
  {
    id: "format.code",
    label: "Inline Code",
    category: "Format",
    defaultShortcuts: ["Mod+E"],
    run: () => {
      runEditorCommand("code");
    },
    isChecked: () => active("code"),
  },
  {
    id: "format.link",
    label: "Link…",
    category: "Format",
    defaultShortcuts: ["Mod+K"],
    run: () => {
      runEditorCommand("link");
    },
    isChecked: () => active("link"),
  },
  {
    id: "format.image",
    label: "Image…",
    category: "Format",
    defaultShortcuts: [],
    run: () => {
      runEditorCommand("image");
    },
    isChecked: () => active("image"),
  },
  {
    id: "format.table",
    label: "Table",
    category: "Format",
    defaultShortcuts: [],
    run: () => {
      runEditorCommand("table", { rows: 3, cols: 3 });
    },
    isChecked: () => active("table"),
  },
  {
    id: "format.codeBlock",
    label: "Code Block",
    category: "Format",
    defaultShortcuts: ["Mod+Alt+C"],
    run: () => {
      runEditorCommand("codeBlock");
    },
    isChecked: () => active("codeBlock"),
  },
  {
    id: "format.mathBlock",
    label: "Math Block",
    category: "Format",
    defaultShortcuts: ["Mod+Alt+M"],
    run: () => {
      runEditorCommand("mathBlock");
    },
    isChecked: () => active("mathBlock"),
  },
  {
    id: "format.inlineMath",
    label: "Inline Math",
    category: "Format",
    defaultShortcuts: [],
    run: () => {
      runEditorCommand("inlineMath");
    },
    isChecked: () => active("inlineMath"),
  },
  {
    id: "format.bulletList",
    label: "Bulleted List",
    category: "Format",
    defaultShortcuts: [],
    run: () => {
      runEditorCommand("bulletList");
    },
    isChecked: () => active("bulletList"),
  },
  {
    id: "format.orderedList",
    label: "Numbered List",
    category: "Format",
    defaultShortcuts: [],
    run: () => {
      runEditorCommand("orderedList");
    },
    isChecked: () => active("orderedList"),
  },
  {
    id: "format.taskList",
    label: "Task List",
    category: "Format",
    defaultShortcuts: [],
    run: () => {
      runEditorCommand("taskList");
    },
    isChecked: () => active("taskList"),
  },
  {
    id: "format.blockquote",
    label: "Blockquote",
    category: "Format",
    defaultShortcuts: [],
    run: () => {
      runEditorCommand("blockquote");
    },
    isChecked: () => active("blockquote"),
  },
  {
    id: "format.hr",
    label: "Horizontal Rule",
    category: "Format",
    defaultShortcuts: [],
    run: () => {
      runEditorCommand("hr");
    },
  },

  modeCommand("wysiwyg", "view.mode.visual", "Visual Mode"),
  modeCommand("source", "view.mode.source", "Source Mode"),
  modeCommand("split", "view.mode.split", "Split Mode"),
  {
    id: "view.cycleMode",
    label: "Cycle Editing Mode",
    category: "View",
    defaultShortcuts: ["Mod+Alt+P"],
    run: () => cycleDocumentMode(),
  },
  {
    id: "view.toggleSidebar",
    label: "Toggle Sidebar",
    category: "View",
    defaultShortcuts: ["Mod+Shift+B"],
    allowInEditableInput: true,
    run: () => toggleSidebar(),
    isChecked: () => getState().settings.sidebarVisible,
  },
  sidebarCommandTab("outline", "view.sidebar.outline", "Sidebar: Outline"),
  sidebarCommandTab("files", "view.sidebar.files", "Sidebar: Open Documents"),
  sidebarCommandTab("search", "view.sidebar.search", "Sidebar: Search Open Documents"),

  {
    id: "help.shortcuts",
    label: "Keyboard Shortcuts",
    category: "Help",
    defaultShortcuts: ["F1"],
    run: () => openShortcutsModal(),
  },
  {
    id: "help.about",
    label: "About Markdown Studio",
    category: "Help",
    defaultShortcuts: [],
    run: () => openAboutModal(),
  },
];

const commandMap = new Map(APP_COMMANDS.map((command) => [command.id, command]));

export function getCommand(id: string): AppCommand | null {
  return commandMap.get(id) ?? null;
}

export function getCommandsByCategory(): { category: CommandCategory; commands: AppCommand[] }[] {
  const order: CommandCategory[] = ["File", "Edit", "Format", "View", "Help"];
  return order.map((category) => ({
    category,
    commands: APP_COMMANDS.filter((command) => command.category === category),
  }));
}

/** Shortcuts currently bound to a command: the user override when present, otherwise defaults and aliases. */
export function getEffectiveShortcuts(command: AppCommand, settings: Settings): string[] {
  const custom = settings.shortcuts[command.id];
  if (custom) return [normalizeCombo(custom)];
  return command.defaultShortcuts.map((combo) => normalizeCombo(combo));
}

export function primaryShortcut(command: AppCommand, settings: Settings): string {
  return getEffectiveShortcuts(command, settings)[0] ?? "";
}

export function commandShortcutLabel(commandId: string, settings: Settings): string {
  const command = commandMap.get(commandId);
  if (!command) return "";
  const primary = primaryShortcut(command, settings);
  return primary ? formatCombo(primary) : "";
}

export interface ShortcutValidation {
  ok: boolean;
  normalized?: string;
  reason?: string;
}

const RESERVED_KEYS = new Set(["escape", "enter", "tab"]);

export function validateShortcutFor(commandId: string, combo: string, settings: Settings): ShortcutValidation {
  const parsed = parseCombo(combo);
  if (!parsed) return { ok: false, reason: "Press a key combination that includes Ctrl/Cmd or a function key." };
  const normalized = normalizeCombo(combo);
  const isFunctionKey = /^f([1-9]|1[0-2])$/.test(parsed.key);
  if (!parsed.mod && !isFunctionKey) {
    return { ok: false, reason: "Shortcuts must include Ctrl/Cmd or be a function key (F1–F12)." };
  }
  if (RESERVED_KEYS.has(parsed.key)) {
    return { ok: false, reason: "Esc, Enter and Tab cannot be assigned to commands." };
  }
  if (parsed.alt && (parsed.key === "f4" || parsed.key === "delete" || parsed.key === "tab")) {
    return { ok: false, reason: "This combination is reserved by the operating system." };
  }
  for (const command of APP_COMMANDS) {
    if (command.id === commandId) continue;
    if (getEffectiveShortcuts(command, settings).includes(normalized)) {
      return { ok: false, reason: `Already used by “${command.label}”.` };
    }
  }
  return { ok: true, normalized };
}

export function applyCommandShortcut(commandId: string, combo: string): ShortcutValidation {
  const command = commandMap.get(commandId);
  if (!command) return { ok: false, reason: "Unknown command." };
  const settings = getState().settings;
  const result = validateShortcutFor(commandId, combo, settings);
  if (!result.ok || !result.normalized) return result;
  const defaultPrimary = command.defaultShortcuts[0] ? normalizeCombo(command.defaultShortcuts[0]) : null;
  if (defaultPrimary === result.normalized) resetCommandShortcut(commandId);
  else setCommandShortcut(commandId, result.normalized);
  return result;
}

export { resetAllShortcuts, resetCommandShortcut };

/** Find the app command bound to a keyboard event, or null when nothing matches. */
export function findCommandForEvent(event: KeyboardEvent, settings: Settings): AppCommand | null {
  const hasMod = event.ctrlKey || event.metaKey;
  if (!hasMod && !event.altKey && !/^F([1-9]|1[0-2])$/.test(event.key)) return null;
  for (const command of APP_COMMANDS) {
    const combos = getEffectiveShortcuts(command, settings);
    for (const combo of combos) {
      if (matchesCombo(event, combo)) return command;
    }
  }
  return null;
}

