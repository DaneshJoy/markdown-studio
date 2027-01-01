import { getCurrentWindow } from "@tauri-apps/api/window";
import type { CommandArg, CommandId, EditorMode, SelectionInfo } from "@raasta/core";
import { isImageFileName, isMarkdownFileName, isImagePath, isMarkdownPath } from "../lib/extensions";
import {
  dirname,
  fileNameFromPath,
  isAbsolutePath,
  joinPath,
  normalizePath,
  resolveDocumentAssetPath,
  resolvePath,
  samePath,
} from "../lib/paths";
import { sampleDocument } from "../lib/sampleDocument";
import { applyLineEnding, detectLineEnding, normalizeLineEndings, stripBom } from "../lib/text";
import type { RecentFile, Settings, SidebarTab } from "../settings/settings";
import { coerceSettings } from "../settings/settings";
import { DEFAULT_THEME_ID, isBuiltinThemeId, isCustomThemeId } from "../themes";
import {
  deleteCustomTheme,
  importCustomTheme,
  listCustomThemes,
  saveCustomTheme,
  type CustomThemeInfo,
} from "../themes/themeService";
import { storeLocalImage } from "../editor/assets";
import { getEditor } from "../editor/registry";
import {
  fileToDataUrl,
  openDocumentsViaDialog,
  openExternalUrl,
  pickCssFile,
  pickSavePath,
  readDocument,
  writeDocument,
  ensureMarkdownExtension,
  statFile,
  type FileStat,
  type OpenedFile,
} from "../services/fileService";
import {
  clearRecovery,
  deleteRecovery,
  saveSession,
  writeRecovery,
  type SessionDoc,
  type SessionFile,
} from "../services/sessionService";
import { isTauri, saveSettings } from "../services/settingsService";
import { askDialog } from "./dialogs";
import { errorMessage, notify } from "./notify";
import { createDocRecord, getActiveDoc, getActiveId, getDoc, getState, nextUntitledName, updateDoc, useAppStore } from "./store";
import { dirtyOf, type ActiveMap, type DocumentRecord, type RecoverySnapshot, type SettingsSection } from "./types";

const SAMPLE_FILE_NAME = "test-document.md";
const savingIds = new Set<string>();
const exitDiscarded = new Set<string>();

interface TrackedRecovery {
  content: string;
  savedContent: string | null;
  filePath: string | null;
}

const recoveryTracked = new Map<string, TrackedRecovery>();

function untrackRecovery(docId: string): void {
  recoveryTracked.delete(docId);
}

/* --------------------------------- Settings --------------------------------- */

let settingsTimer: ReturnType<typeof setTimeout> | null = null;

export function updateSettings(patch: Partial<Settings>): void {
  const previous = getState().settings;
  const next = coerceSettings({ ...previous, ...patch });
  useAppStore.setState({ settings: next });
  if (settingsTimer !== null) clearTimeout(settingsTimer);
  settingsTimer = setTimeout(() => {
    settingsTimer = null;
    void saveSettings(getState().settings);
  }, 200);
}

export function flushSettingsSave(): void {
  if (settingsTimer !== null) {
    clearTimeout(settingsTimer);
    settingsTimer = null;
  }
  void saveSettings(getState().settings);
}

export function addRecentFile(path: string, fileName: string): void {
  const settings = getState().settings;
  const normalized = normalizePath(path);
  const entry: RecentFile = { path: normalized, name: fileName, openedAt: Date.now() };
  const recentFiles = [entry, ...settings.recentFiles.filter((item) => !samePath(item.path, normalized))].slice(
    0,
    Math.max(0, settings.recentLimit),
  );
  updateSettings({ recentFiles });
}

export function clearRecentFiles(): void {
  updateSettings({ recentFiles: [] });
}

export function setTheme(themeId: string): void {
  if (isBuiltinThemeId(themeId)) {
    updateSettings({ themeId });
    return;
  }
  if (isCustomThemeId(themeId) && getState().customThemes.some((theme) => `custom:${theme.fileName}` === themeId)) {
    updateSettings({ themeId });
    return;
  }
  notify("That theme is not available.", "error", 3500);
}

export async function refreshCustomThemes(): Promise<CustomThemeInfo[]> {
  const themes = await listCustomThemes();
  useAppStore.setState({ customThemes: themes });
  return themes;
}

export async function saveCustomThemeFile(fileName: string, content: string, apply: boolean): Promise<void> {
  try {
    await saveCustomTheme(fileName, content);
    await refreshCustomThemes();
    if (apply) setTheme(`custom:${fileName}`);
    notify(apply ? `Theme "${fileName.replace(/\.css$/i, "")}" saved and applied.` : `Theme "${fileName.replace(/\.css$/i, "")}" saved.`, "info", 3500);
  } catch (error) {
    notify(errorMessage(error), "error", 6000);
  }
}

export async function deleteCustomThemeFile(fileName: string): Promise<void> {
  try {
    await deleteCustomTheme(fileName);
    const themes = await refreshCustomThemes();
    const activeThemeId = getState().settings.themeId;
    if (activeThemeId === `custom:${fileName}`) {
      updateSettings({ themeId: themes.some((theme) => theme.fileName === fileName) ? activeThemeId : DEFAULT_THEME_ID });
    }
    notify(`Theme "${fileName.replace(/\.css$/i, "")}" deleted.`, "info", 3500);
  } catch (error) {
    notify(errorMessage(error), "error", 6000);
  }
}

export async function importCustomThemeFromDialog(): Promise<void> {
  if (!isTauri()) {
    notify("Importing Typora CSS files is available in the desktop app. You can write a theme here instead.", "info", 5500);
    return;
  }
  try {
    const sourcePath = await pickCssFile();
    if (!sourcePath) return;
    const entry = await importCustomTheme(sourcePath);
    await refreshCustomThemes();
    setTheme(`custom:${entry.fileName}`);
    notify(`Theme "${entry.fileName.replace(/\.css$/i, "")}" imported. Original file left untouched.`, "info", 4000);
  } catch (error) {
    notify(errorMessage(error), "error", 6000);
  }
}

/* ------------------------------ Modal and UI ------------------------------- */

export function openCommandPalette(): void {
  useAppStore.setState({ modal: { kind: "command-palette" } });
}

export function openSettings(section: SettingsSection = "appearance"): void {
  useAppStore.setState({ modal: { kind: "settings", section } });
}

export function openShortcutsModal(): void {
  useAppStore.setState({ modal: { kind: "shortcuts" } });
}

export function openAboutModal(): void {
  useAppStore.setState({ modal: { kind: "about" } });
}

export function closeModal(): void {
  const modal = getState().modal;
  if (!modal) return;
  if (modal.kind === "recovery") return;
  if (modal.kind === "settings") flushSettingsSave();
  useAppStore.setState({ modal: null });
}

export function toggleSidebar(): void {
  updateSettings({ sidebarVisible: !getState().settings.sidebarVisible });
}

export function setSidebarTab(tab: SidebarTab): void {
  updateSettings({ sidebarVisible: true, sidebarTab: tab });
}

export function setCommandShortcut(commandId: string, combo: string): void {
  updateSettings({ shortcuts: { ...getState().settings.shortcuts, [commandId]: combo } });
}

export function resetCommandShortcut(commandId: string): void {
  const settings = getState().settings;
  if (!(commandId in settings.shortcuts)) return;
  const shortcuts = { ...settings.shortcuts };
  delete shortcuts[commandId];
  updateSettings({ shortcuts });
}

export function resetAllShortcuts(): void {
  updateSettings({ shortcuts: {} });
}

/* -------------------------------- Documents -------------------------------- */

export function activateDocument(id: string): void {
  const state = getState();
  if (!state.docs.some((doc) => doc.id === id)) return;
  if (state.activeId !== id) useAppStore.setState({ activeId: id });
  scheduleSessionSave();
  requestAnimationFrame(() => focusDocument(id));
}

export function focusDocument(id: string): void {
  const editor = getEditor(id);
  if (!editor) return;
  try {
    editor.focus();
  } catch {
    /* editor not ready */
  }
}

export function newDocument(): void {
  const state = getState();
  const doc = createDocRecord({
    fileName: nextUntitledName(state.docs),
    content: "",
    mode: state.settings.defaultMode,
  });
  useAppStore.setState({ docs: [...state.docs, doc], activeId: doc.id });
  scheduleSessionSave();
  requestAnimationFrame(() => focusDocument(doc.id));
}

export function openSampleDocument(): void {
  const state = getState();
  const existing = state.docs.find((doc) => doc.savedContent === null && doc.content === sampleDocument);
  if (existing) {
    activateDocument(existing.id);
    return;
  }
  const doc = createDocRecord({
    fileName: SAMPLE_FILE_NAME,
    content: sampleDocument,
    savedContent: sampleDocument,
    mode: state.settings.defaultMode,
  });
  useAppStore.setState({ docs: [...state.docs, doc], activeId: doc.id });
  scheduleSessionSave();
  requestAnimationFrame(() => focusDocument(doc.id));
}

function recordFromOpened(opened: OpenedFile): DocumentRecord {
  const content = normalizeLineEndings(opened.content);
  return createDocRecord({
    filePath: opened.path ? normalizePath(opened.path) : null,
    fileName: opened.fileName,
    content,
    savedContent: content,
    hasBom: opened.hasBom,
    lineEnding: opened.lineEnding,
    mode: getState().settings.defaultMode,
    mtimeMs: opened.mtimeMs,
    size: opened.size,
    lastSavedAt: opened.mtimeMs,
  });
}

function addOpenedDocuments(records: DocumentRecord[], activateLast: boolean): void {
  if (records.length === 0) return;
  const state = getState();
  const docs = [...state.docs, ...records];
  const activeId = activateLast ? records[records.length - 1]!.id : (state.activeId ?? docs[0]?.id ?? null);
  useAppStore.setState({ docs, activeId });
  for (const record of records) {
    if (record.filePath) addRecentFile(record.filePath, record.fileName);
  }
  scheduleSessionSave();
  if (activeId) requestAnimationFrame(() => focusDocument(activeId));
}

export async function openDocumentsFromDialog(): Promise<void> {
  try {
    const { files, errors } = await openDocumentsViaDialog();
    for (const message of errors) notify(message, "error", 7000);
    if (files.length === 0) return;
    const records: DocumentRecord[] = [];
    let lastExistingId: string | null = null;
    for (const file of files) {
      if (file.path) {
        const existing = getState().docs.find((doc) => doc.filePath && samePath(doc.filePath, file.path!));
        if (existing) {
          lastExistingId = existing.id;
          continue;
        }
      }
      records.push(recordFromOpened(file));
    }
    if (records.length > 0) addOpenedDocuments(records, true);
    if (lastExistingId && records.length === 0) activateDocument(lastExistingId);
  } catch (error) {
    notify(errorMessage(error), "error", 7000);
  }
}

export async function openDocumentsByPath(paths: string[], options: { notifyErrors?: boolean } = {}): Promise<void> {
  const notifyErrors = options.notifyErrors !== false;
  const records: DocumentRecord[] = [];
  let lastActivatedId: string | null = null;
  for (const rawPath of paths) {
    const path = normalizePath(rawPath);
    if (!isMarkdownPath(path)) {
      if (notifyErrors) notify(`"${fileNameFromPath(path)}" is not a Markdown document.`, "error", 5000);
      continue;
    }
    const existing = getState().docs.find((doc) => doc.filePath && samePath(doc.filePath, path));
    if (existing) {
      lastActivatedId = existing.id;
      continue;
    }
    try {
      const data = await readDocument(path);
      const content = normalizeLineEndings(data.content);
      const record = createDocRecord({
        filePath: path,
        fileName: fileNameFromPath(path),
        content,
        savedContent: content,
        hasBom: data.hasBom,
        lineEnding: data.lineEnding,
        mode: getState().settings.defaultMode,
        mtimeMs: data.mtimeMs,
        size: data.size,
        lastSavedAt: data.mtimeMs,
      });
      records.push(record);
      lastActivatedId = record.id;
    } catch (error) {
      if (notifyErrors) notify(errorMessage(error), "error", 7000);
    }
  }
  if (records.length > 0) addOpenedDocuments(records, false);
  if (lastActivatedId) activateDocument(lastActivatedId);
}

export async function openBrowserFiles(files: File[]): Promise<void> {
  const records: DocumentRecord[] = [];
  for (const file of files) {
    if (isMarkdownFileName(file.name)) {
      try {
        const text = await file.text();
        const { text: body, hasBom } = stripBom(text);
        const content = normalizeLineEndings(body);
        records.push(
          createDocRecord({
            fileName: file.name,
            content,
            savedContent: content,
            hasBom,
            lineEnding: detectLineEnding(body),
            mode: getState().settings.defaultMode,
            mtimeMs: Number.isFinite(file.lastModified) && file.lastModified > 0 ? file.lastModified : null,
            size: file.size,
          }),
        );
      } catch (error) {
        notify(`Cannot read ${file.name}: ${errorMessage(error)}`, "error", 6000);
      }
    } else if (isImageFileName(file.name)) {
      await insertBrowserImageFile(file);
    } else {
      notify(`"${file.name}" is not a Markdown document or image.`, "info", 4000);
    }
  }
  if (records.length > 0) addOpenedDocuments(records, true);
}

export async function insertBrowserImageFile(file: File): Promise<void> {
  try {
    const url = await fileToDataUrl(file);
    const id = getActiveId();
    if (!id) return;
    const editor = getEditor(id);
    if (!editor) return;
    editor.focus();
    const alt = file.name.replace(/\.[^.]+$/, "") || "image";
    editor.exec("image", { src: url, alt });
  } catch (error) {
    notify(errorMessage(error), "error", 5000);
  }
}

export async function insertLocalImages(docId: string, paths: string[]): Promise<void> {
  const doc = getDoc(docId);
  const editor = getEditor(docId);
  if (!doc || !editor) return;
  const images = paths.filter((path) => isImagePath(path));
  if (images.length === 0) return;
  if (!doc.filePath) {
    notify("Save the document first so images can be stored next to it.", "info", 4500);
    return;
  }
  let inserted = 0;
  for (const sourcePath of images) {
    try {
      const ref = await storeLocalImage(docId, sourcePath);
      editor.focus();
      if (editor.exec("image", { src: ref.url, alt: ref.alt ?? "image" })) inserted += 1;
    } catch (error) {
      notify(errorMessage(error), "error", 6000);
    }
  }
  if (inserted > 0) scheduleSessionSave();
}

export function handleEditorChange(docId: string, value: string): void {
  const doc = getDoc(docId);
  if (!doc || doc.content === value) return;
  updateDoc(docId, { content: value, updatedAt: Date.now() });
  scheduleSessionSave();
  scheduleRecoveryFlush();
}

export function handleEditorModeChange(docId: string, mode: EditorMode): void {
  const doc = getDoc(docId);
  if (!doc || doc.mode === mode) return;
  updateDoc(docId, { mode });
  scheduleSessionSave();
}

function sameActiveMap(a: ActiveMap, b: ActiveMap): boolean {
  const keysA = Object.keys(a) as CommandId[];
  const keysB = Object.keys(b) as CommandId[];
  if (keysA.length !== keysB.length) return false;
  for (const key of keysA) {
    if (a[key] !== b[key]) return false;
  }
  return true;
}

export function handleSelectionChange(docId: string, info: SelectionInfo): void {
  const doc = getDoc(docId);
  if (!doc) return;
  const activeSame = sameActiveMap(doc.active, info.active);
  if (doc.cursorLine === info.line && doc.cursorDir === info.dir && activeSame) return;
  updateDoc(docId, {
    cursorLine: info.line,
    cursorDir: info.dir,
    ...(activeSame ? {} : { active: info.active }),
  });
}

/* ------------------------------ Modes and commands ------------------------------ */

export function setDocumentMode(docId: string, mode: EditorMode): void {
  const doc = getDoc(docId);
  if (!doc) return;
  const editor = getEditor(docId);
  if (!editor) {
    updateDoc(docId, { mode });
    return;
  }
  try {
    editor.focus();
  } catch {
    /* ignore */
  }
  editor.setMode(mode);
}

export function setActiveDocumentMode(mode: EditorMode): void {
  const id = getActiveId();
  if (id) setDocumentMode(id, mode);
}

export function cycleDocumentMode(): void {
  const doc = getActiveDoc();
  if (!doc) return;
  const order: EditorMode[] = ["wysiwyg", "source", "split"];
  const next = order[(order.indexOf(doc.mode) + 1) % order.length]!;
  setDocumentMode(doc.id, next);
}

export function execOnActive<C extends CommandId>(command: C, args?: CommandArg<C>): boolean {
  const id = getActiveId();
  if (!id) {
    notify("Open or create a document first.", "info", 2500);
    return false;
  }
  const editor = getEditor(id);
  if (!editor) {
    notify("The editor is still loading.", "info", 2000);
    return false;
  }
  try {
    editor.focus();
  } catch {
    /* ignore */
  }
  return editor.exec(command, args);
}

export function runEditorCommand<C extends CommandId>(command: C, args?: CommandArg<C>): void {
  const ok = execOnActive(command, args);
  if (!ok && command !== "undo" && command !== "redo") {
    notify("This command is not available in the current editing mode.", "info", 2800);
  }
}

export function insertHeadingLevel(level: 0 | 1 | 2 | 3 | 4 | 5 | 6): void {
  if (level === 0) runEditorCommand("paragraph");
  else runEditorCommand("heading", { level });
}

export function findInActiveDocument(replace: boolean): void {
  const id = getActiveId();
  if (!id) {
    notify("Open a document to search in.", "info", 2500);
    return;
  }
  const editor = getEditor(id);
  if (!editor) return;
  const opened = editor.openFind({ replace });
  if (!opened) notify("Find is not available right now.", "info", 2500);
}

/* ------------------------------- Links and files ------------------------------- */

export async function openEditorLink(rawHref: string): Promise<void> {
  const value = rawHref.trim();
  if (!value || value.startsWith("#")) return;
  if (/^(https?:|mailto:)/i.test(value)) {
    try {
      await openExternalUrl(value);
    } catch (error) {
      notify(errorMessage(error), "error", 6000);
    }
    return;
  }
  const scheme = value.match(/^([A-Za-z][A-Za-z0-9+.-]*):/);
  if (scheme && scheme[1]!.toLowerCase() !== "file") {
    notify("Only http, https and mailto links can be opened.", "error", 4500);
    return;
  }
  const doc = getActiveDoc();
  let targetPath: string | null = null;
  if (scheme) {
    targetPath = resolveDocumentAssetPath(doc?.filePath ?? null, value);
  } else {
    if (!doc?.filePath) {
      notify("Save the document first to follow relative links.", "info", 4000);
      return;
    }
    let decoded = value;
    try {
      decoded = decodeURIComponent(value);
    } catch {
      /* keep raw */
    }
    const clean = decoded.split("#")[0]!.split("?")[0]!;
    if (!clean) return;
    targetPath = resolvePath(dirname(doc.filePath), clean);
  }
  if (!targetPath) return;
  if (isMarkdownPath(targetPath)) {
    if (!isTauri()) {
      notify("Opening linked local documents requires the desktop app.", "info", 4000);
      return;
    }
    await openDocumentsByPath([targetPath]);
    return;
  }
  if (isImagePath(targetPath)) {
    notify(`"${fileNameFromPath(targetPath)}" is an image. Images are shown inside documents.`, "info", 3500);
    return;
  }
  notify("Only Markdown documents and web links can be opened.", "info", 3500);
}

/* ---------------------------------- Saving ---------------------------------- */

export interface SaveOptions {
  saveAs?: boolean;
}

async function promptOverwriteConflict(doc: DocumentRecord, targetPath: string): Promise<"overwrite" | "saveAs" | "cancel"> {
  const choice = await askDialog({
    title: "File changed on disk",
    message: `"${doc.fileName}" was modified outside Markdown Studio since it was opened. Overwriting will replace those changes.`,
    detail: targetPath,
    detailIsPath: true,
    tone: "danger",
    buttons: [
      { id: "saveAs", label: "Save As…", variant: "primary" },
      { id: "overwrite", label: "Overwrite File", variant: "danger" },
      { id: "cancel", label: "Cancel" },
    ],
    cancelId: "cancel",
  });
  return choice === "saveAs" || choice === "overwrite" ? choice : "cancel";
}

export async function saveDocument(docId: string, options: SaveOptions = {}): Promise<boolean> {
  const doc = getDoc(docId);
  if (!doc) return false;
  if (savingIds.has(docId)) return false;
  savingIds.add(docId);
  try {
    return await saveDocumentInner(doc, options);
  } catch (error) {
    notify(errorMessage(error), "error", 7000);
    return false;
  } finally {
    savingIds.delete(docId);
  }
}

async function saveDocumentInner(initialDoc: DocumentRecord, options: SaveOptions): Promise<boolean> {
  const docId = initialDoc.id;
  let doc = initialDoc;
  let targetPath: string | null = doc.filePath;
  let choosingNewPath = options.saveAs === true || targetPath === null;

  for (let attempt = 0; attempt < 4; attempt += 1) {
    if (choosingNewPath) {
      const settings = getState().settings;
      let suggested: string;
      if (doc.filePath) suggested = doc.filePath;
      else if (settings.defaultSaveLocation && isAbsolutePath(settings.defaultSaveLocation)) {
        suggested = joinPath(settings.defaultSaveLocation, doc.fileName);
      } else {
        suggested = doc.fileName;
      }
      const picked = await pickSavePath(suggested);
      if (!picked) return false;
      targetPath = ensureMarkdownExtension(picked);
      const target = targetPath;
      const other = getState().docs.find((item) => item.id !== docId && item.filePath && samePath(item.filePath, target));
      if (other) {
        const choice = await askDialog({
          title: "File is already open",
          message: `"${other.fileName}" is already open in another tab. Switch to that tab, or pick a different file name.`,
          detail: target,
          detailIsPath: true,
          buttons: [
            { id: "switch", label: "Switch to That Tab", variant: "primary" },
            { id: "cancel", label: "Cancel" },
          ],
          cancelId: "cancel",
        });
        if (choice === "switch") activateDocument(other.id);
        return false;
      }
      choosingNewPath = false;
      doc = getDoc(docId) ?? doc;
    }

    const path = targetPath!;
    const isExistingTarget = doc.filePath !== null && samePath(doc.filePath, path);
    if (isExistingTarget && doc.conflict !== null) {
      const choice = await promptOverwriteConflict(doc, path);
      if (choice === "cancel") return false;
      if (choice === "saveAs") {
        choosingNewPath = true;
        continue;
      }
    } else if (isExistingTarget && doc.filePath) {
      const stat = await statFile(doc.filePath);
      if (stat !== null && (stat.mtimeMs !== doc.mtimeMs || stat.size !== doc.size)) {
        updateDoc(docId, { conflict: "modified" });
        const choice = await promptOverwriteConflict(doc, path);
        if (choice === "cancel") return false;
        if (choice === "saveAs") {
          choosingNewPath = true;
          continue;
        }
      }
    }

    doc = getDoc(docId) ?? doc;
    const content = doc.content;
    const diskText = applyLineEnding(content, doc.lineEnding);
    const stat = await writeDocument(path, diskText, doc.hasBom);
    const realPath = isTauri() ? normalizePath(path) : null;
    const fileName = fileNameFromPath(path);
    const latest = getDoc(docId);
    if (!latest) return true;
    updateDoc(docId, {
      filePath: realPath ?? latest.filePath,
      fileName,
      savedContent: content,
      mtimeMs: stat.mtimeMs,
      size: stat.size,
      lastSavedAt: Date.now(),
      missingOnDisk: false,
      conflict: null,
      recovered: false,
      snapshotAt: null,
    });
    try {
      getEditor(docId)?.markClean();
    } catch {
      /* ignore */
    }
    untrackRecovery(docId);
    try {
      await deleteRecovery(docId);
    } catch {
      /* best effort */
    }
    if (realPath) addRecentFile(realPath, fileName);
    scheduleSessionSave();
    return true;
  }
  return false;
}

export async function saveActiveDocument(): Promise<boolean> {
  const id = getActiveId();
  if (!id) {
    notify("Nothing to save.", "info", 2500);
    return false;
  }
  return saveDocument(id);
}

export async function saveActiveDocumentAs(): Promise<boolean> {
  const id = getActiveId();
  if (!id) {
    notify("Nothing to save.", "info", 2500);
    return false;
  }
  return saveDocument(id, { saveAs: true });
}

/* --------------------------------- Closing --------------------------------- */

async function askUnsavedDialog(doc: DocumentRecord, action: "closing" | "exiting"): Promise<"save" | "discard" | "cancel"> {
  const choice = await askDialog({
    title: "Unsaved changes",
    message:
      action === "exiting"
        ? `Save changes to "${doc.fileName}" before closing Markdown Studio?`
        : `Save changes to "${doc.fileName}" before closing the tab?`,
    detail: "Your changes will be lost if you don't save them.",
    tone: "danger",
    buttons: [
      { id: "save", label: "Save", variant: "primary" },
      { id: "discard", label: "Don't Save", variant: "danger" },
      { id: "cancel", label: "Cancel" },
    ],
    cancelId: "cancel",
  });
  return choice === "save" || choice === "discard" ? choice : "cancel";
}

export async function closeDocument(docId: string): Promise<boolean> {
  const doc = getDoc(docId);
  if (!doc) return true;
  if (dirtyOf(doc)) {
    const choice = await askUnsavedDialog(doc, "closing");
    if (choice === "cancel") return false;
    if (choice === "save") {
      const saved = await saveDocument(docId);
      if (!saved) return false;
    } else {
      untrackRecovery(docId);
      try {
        await deleteRecovery(docId);
      } catch {
        /* best effort */
      }
    }
  } else {
    untrackRecovery(docId);
    try {
      await deleteRecovery(docId);
    } catch {
      /* best effort */
    }
  }
  const state = getState();
  const index = state.docs.findIndex((item) => item.id === docId);
  if (index < 0) return true;
  const docs = state.docs.filter((item) => item.id !== docId);
  let activeId = state.activeId;
  if (activeId === docId) activeId = docs[Math.min(index, docs.length - 1)]?.id ?? null;
  useAppStore.setState({ docs, activeId });
  scheduleSessionSave();
  if (activeId) requestAnimationFrame(() => focusDocument(activeId));
  return true;
}

export async function closeActiveDocument(): Promise<void> {
  const id = getActiveId();
  if (!id) return;
  await closeDocument(id);
}

export async function requestAppExit(): Promise<void> {
  if (!isTauri()) {
    window.close();
    return;
  }
  try {
    await getCurrentWindow().close();
  } catch (error) {
    notify(errorMessage(error), "error", 5000);
  }
}

/** Ask about every dirty document before the window closes. Returns false to abort the exit. */
export async function prepareForExit(): Promise<boolean> {
  const ids = getState().docs.map((doc) => doc.id);
  for (const id of ids) {
    const doc = getDoc(id);
    if (!doc || !dirtyOf(doc)) continue;
    const choice = await askUnsavedDialog(doc, "exiting");
    if (choice === "cancel") return false;
    if (choice === "save") {
      const saved = await saveDocument(id);
      if (!saved) return false;
    } else {
      exitDiscarded.add(id);
      untrackRecovery(id);
      try {
        await deleteRecovery(id);
      } catch {
        /* best effort */
      }
    }
  }
  return true;
}

/** Persist a clean shutdown session and clear recovery snapshots once exit is confirmed. */
export async function finishExit(): Promise<void> {
  sessionSuspended = true;
  if (sessionTimer !== null) {
    clearTimeout(sessionTimer);
    sessionTimer = null;
  }
  try {
    await saveSession(buildSession(true, exitDiscarded));
  } catch {
    /* best effort */
  }
  try {
    await clearRecovery();
  } catch {
    /* best effort */
  }
  recoveryTracked.clear();
}

/* ------------------------- Session and recovery snapshots ------------------------- */

let sessionTimer: ReturnType<typeof setTimeout> | null = null;
let sessionSuspended = false;

function buildSession(cleanExit: boolean, excludeIds?: Set<string>): SessionFile {
  const state = getState();
  const docs = state.docs
    .filter((doc) => !excludeIds?.has(doc.id))
    .map<SessionDoc>((doc) => ({
      id: doc.id,
      filePath: doc.filePath,
      fileName: doc.fileName,
      content: doc.content,
      savedContent: doc.savedContent,
      hasBom: doc.hasBom,
      lineEnding: doc.lineEnding,
      mode: doc.mode,
      mtimeMs: doc.mtimeMs,
      size: doc.size,
      lastSavedAt: doc.lastSavedAt,
      cursorLine: doc.cursorLine,
      updatedAt: doc.updatedAt,
    }));
  const activeId = state.activeId && docs.some((doc) => doc.id === state.activeId) ? state.activeId : (docs[0]?.id ?? null);
  return { version: 1, cleanExit, savedAt: Date.now(), activeId, docs };
}

export function scheduleSessionSave(): void {
  if (sessionSuspended || !getState().ready) return;
  if (sessionTimer !== null) clearTimeout(sessionTimer);
  sessionTimer = setTimeout(() => {
    sessionTimer = null;
    if (sessionSuspended || !getState().ready) return;
    void saveSession(buildSession(false)).catch(() => {
      /* best effort */
    });
  }, 600);
}

export async function flushSessionSave(cleanExit = false): Promise<void> {
  if (sessionTimer !== null) {
    clearTimeout(sessionTimer);
    sessionTimer = null;
  }
  if (!getState().ready) return;
  try {
    await saveSession(buildSession(cleanExit));
  } catch {
    /* best effort */
  }
}

let recoveryTimer: ReturnType<typeof setTimeout> | null = null;
let recoveryFlushing = false;

export function scheduleRecoveryFlush(): void {
  if (recoveryTimer !== null || !getState().ready) return;
  recoveryTimer = setTimeout(() => {
    recoveryTimer = null;
    void flushRecovery();
  }, 900);
}

export async function flushRecovery(): Promise<void> {
  if (!getState().ready || recoveryFlushing) return;
  if (getState().modal?.kind === "recovery") return;
  recoveryFlushing = true;
  try {
    const state = getState();
    const dirtyIds = new Set<string>();
    for (const doc of state.docs) {
      if (!dirtyOf(doc)) continue;
      dirtyIds.add(doc.id);
      const previous = recoveryTracked.get(doc.id);
      if (previous && previous.content === doc.content && previous.savedContent === doc.savedContent && previous.filePath === doc.filePath) {
        continue;
      }
      const now = Date.now();
      const snapshot: RecoverySnapshot = {
        version: 1,
        id: doc.id,
        filePath: doc.filePath,
        fileName: doc.fileName,
        content: doc.content,
        savedContent: doc.savedContent,
        hasBom: doc.hasBom,
        lineEnding: doc.lineEnding,
        mode: doc.mode,
        mtimeMs: doc.mtimeMs,
        size: doc.size,
        updatedAt: now,
        savedAt: now,
      };
      try {
        await writeRecovery(snapshot);
        recoveryTracked.set(doc.id, { content: doc.content, savedContent: doc.savedContent, filePath: doc.filePath });
        if (getDoc(doc.id)) updateDoc(doc.id, { snapshotAt: snapshot.savedAt });
      } catch {
        /* disk unavailable: retry on the next change or periodic flush */
      }
    }
    for (const id of Array.from(recoveryTracked.keys())) {
      if (dirtyIds.has(id) && getState().docs.some((doc) => doc.id === id)) continue;
      recoveryTracked.delete(id);
      const stillOpen = getState().docs.some((doc) => doc.id === id);
      try {
        await deleteRecovery(id);
      } catch {
        /* best effort */
      }
      if (stillOpen) updateDoc(id, { snapshotAt: null });
    }
  } finally {
    recoveryFlushing = false;
  }
}

export async function recoverPendingDocuments(): Promise<void> {
  const pending = getState().pendingRecovery;
  if (pending.length === 0) {
    useAppStore.setState({ modal: null });
    return;
  }
  const existing = getState().docs;
  const newDocs: DocumentRecord[] = [];
  for (const snapshot of pending) {
    if (existing.some((doc) => doc.id === snapshot.id) || newDocs.some((doc) => doc.id === snapshot.id)) continue;
    const content = normalizeLineEndings(snapshot.content);
    const savedContent = snapshot.savedContent === null ? null : normalizeLineEndings(snapshot.savedContent);
    let mtimeMs: number | null = snapshot.mtimeMs;
    let size: number | null = snapshot.size;
    let conflict: "modified" | null = null;
    let missingOnDisk = false;
    if (snapshot.filePath && isTauri()) {
      let stat: FileStat | null = null;
      try {
        stat = await statFile(snapshot.filePath);
      } catch {
        stat = null;
      }
      if (stat === null) {
        missingOnDisk = true;
        mtimeMs = null;
        size = null;
      } else {
        if (snapshot.mtimeMs === null || snapshot.mtimeMs !== stat.mtimeMs || snapshot.size !== stat.size) conflict = "modified";
        mtimeMs = stat.mtimeMs;
        size = stat.size;
      }
    }
    newDocs.push(
      createDocRecord({
        id: snapshot.id,
        filePath: snapshot.filePath,
        fileName: snapshot.fileName,
        content,
        savedContent,
        hasBom: snapshot.hasBom,
        lineEnding: snapshot.lineEnding,
        mode: snapshot.mode,
        mtimeMs,
        size,
        missingOnDisk,
        conflict,
        recovered: true,
        updatedAt: snapshot.updatedAt,
      }),
    );
  }
  const docs = [...existing, ...newDocs];
  const activeId = newDocs[0]?.id ?? getState().activeId ?? docs[0]?.id ?? null;
  useAppStore.setState({ docs, activeId, modal: null, pendingRecovery: [] });
  scheduleSessionSave();
  scheduleRecoveryFlush();
  if (newDocs.length > 0) requestAnimationFrame(() => focusDocument(newDocs[0]!.id));
  const notes: string[] = [];
  if (newDocs.some((doc) => doc.conflict === "modified")) notes.push("Saving documents that changed on disk will ask before overwriting.");
  if (newDocs.some((doc) => doc.missingOnDisk)) notes.push("Saving documents that are missing on disk will recreate the files.");
  if (notes.length > 0) notify(notes.join(" "), "info", 6500);
}

export async function discardPendingRecovery(): Promise<void> {
  const pending = getState().pendingRecovery;
  for (const snapshot of pending) {
    try {
      await deleteRecovery(snapshot.id);
    } catch {
      /* best effort */
    }
  }
  useAppStore.setState({ pendingRecovery: [], modal: null });
  if (getState().docs.length === 0) newDocument();
  scheduleSessionSave();
}

/* ------------------------- External changes and auto-save ------------------------- */

async function reloadDocumentFromDisk(docId: string): Promise<boolean> {
  const doc = getDoc(docId);
  if (!doc?.filePath) return false;
  try {
    const file = await readDocument(doc.filePath);
    const content = normalizeLineEndings(file.content);
    updateDoc(docId, {
      content,
      savedContent: content,
      hasBom: file.hasBom,
      lineEnding: file.lineEnding,
      mtimeMs: file.mtimeMs,
      size: file.size,
      missingOnDisk: false,
      conflict: null,
      lastSavedAt: file.mtimeMs,
      snapshotAt: null,
    });
    try {
      getEditor(docId)?.markClean();
    } catch {
      /* ignore */
    }
    untrackRecovery(docId);
    try {
      await deleteRecovery(docId);
    } catch {
      /* best effort */
    }
    scheduleSessionSave();
    return true;
  } catch (error) {
    notify(errorMessage(error), "error", 6000);
    return false;
  }
}

export async function promptExternalChange(docId: string): Promise<void> {
  const doc = getDoc(docId);
  if (!doc?.filePath) return;
  const path = doc.filePath;
  const choice = await askDialog({
    title: "File changed on disk",
    message: `"${doc.fileName}" was modified outside Markdown Studio. Reloading replaces the editor content with the file on disk; keeping your version saves over the disk copy later.`,
    detail: path,
    detailIsPath: true,
    tone: "default",
    buttons: [
      { id: "saveAs", label: "Save As…", variant: "primary" },
      { id: "reload", label: "Reload from Disk", variant: "danger" },
      { id: "keep", label: "Keep My Version" },
      { id: "cancel", label: "Cancel" },
    ],
    cancelId: "cancel",
  });
  const latest = getDoc(docId);
  if (!latest) return;
  if (choice === "reload") {
    const reloaded = await reloadDocumentFromDisk(docId);
    if (reloaded) notify(`Reloaded "${latest.fileName}" from disk.`, "info", 4000);
    return;
  }
  if (choice === "keep") {
    try {
      const stat = await statFile(path);
      updateDoc(docId, {
        mtimeMs: stat?.mtimeMs ?? null,
        size: stat?.size ?? null,
        conflict: null,
        missingOnDisk: stat === null,
      });
    } catch {
      updateDoc(docId, { conflict: null });
    }
    scheduleSessionSave();
    return;
  }
  if (choice === "saveAs") {
    await saveDocument(docId, { saveAs: true });
  }
}

export function showConflictResolution(): void {
  const doc = getActiveDoc();
  if (doc?.conflict === "modified") void promptExternalChange(doc.id);
}

let polling = false;

export async function pollExternalChanges(): Promise<void> {
  if (!isTauri() || polling) return;
  const state = getState();
  if (!state.ready || state.modal || state.dialog) return;
  polling = true;
  try {
    for (const snapshot of [...state.docs]) {
      if (!snapshot.filePath || savingIds.has(snapshot.id) || snapshot.conflict !== null) continue;
      const current = getDoc(snapshot.id);
      if (!current?.filePath) continue;
      let stat: FileStat | null = null;
      try {
        stat = await statFile(current.filePath);
      } catch {
        continue;
      }
      const latest = getDoc(snapshot.id);
      if (!latest?.filePath) continue;
      if (stat === null) {
        if (!latest.missingOnDisk) {
          updateDoc(latest.id, { missingOnDisk: true });
          notify(`"${latest.fileName}" was deleted or moved outside Markdown Studio. Saving will recreate it.`, "info", 6000);
          scheduleSessionSave();
        }
        continue;
      }
      const baselineMatches = latest.mtimeMs !== null && latest.mtimeMs === stat.mtimeMs && latest.size === stat.size;
      if (latest.missingOnDisk) {
        if (baselineMatches) {
          updateDoc(latest.id, { missingOnDisk: false });
        } else {
          updateDoc(latest.id, { missingOnDisk: false, conflict: "modified" });
          await promptExternalChange(latest.id);
        }
        continue;
      }
      if (baselineMatches) continue;
      if (!dirtyOf(latest)) {
        const reloaded = await reloadDocumentFromDisk(latest.id);
        if (reloaded) notify(`"${latest.fileName}" was updated on disk and reloaded.`, "info", 4000);
      } else {
        updateDoc(latest.id, { conflict: "modified" });
        await promptExternalChange(latest.id);
      }
    }
  } finally {
    polling = false;
  }
}

let autoSaving = false;

export async function runAutoSave(): Promise<void> {
  const state = getState();
  if (!state.settings.autoSave || !isTauri() || !state.ready || autoSaving) return;
  if (state.modal || state.dialog) return;
  autoSaving = true;
  try {
    for (const snapshot of [...state.docs]) {
      if (!snapshot.filePath || !dirtyOf(snapshot) || savingIds.has(snapshot.id) || snapshot.conflict !== null || snapshot.missingOnDisk) {
        continue;
      }
      if (getState().dialog || getState().modal) break;
      let stat: FileStat | null = null;
      try {
        stat = await statFile(snapshot.filePath);
      } catch {
        continue;
      }
      const current = getDoc(snapshot.id);
      if (!current?.filePath) continue;
      if (stat === null) {
        updateDoc(snapshot.id, { missingOnDisk: true });
        scheduleSessionSave();
        continue;
      }
      if (stat.mtimeMs !== current.mtimeMs || stat.size !== current.size) {
        updateDoc(snapshot.id, { conflict: "modified" });
        await promptExternalChange(snapshot.id);
        continue;
      }
      await saveDocument(snapshot.id);
    }
  } finally {
    autoSaving = false;
  }
}
