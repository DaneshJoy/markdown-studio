import { isMarkdownPath } from "../lib/extensions";
import { fileNameFromPath, normalizePath, samePath } from "../lib/paths";
import { normalizeLineEndings } from "../lib/text";
import { loadSession, loadRecovery, writeRecovery, type SessionFile } from "../services/sessionService";
import { loadSettings, isTauri } from "../services/settingsService";
import { listCustomThemes, type CustomThemeInfo } from "../themes/themeService";
import { DEFAULT_THEME_ID, isBuiltinThemeId, isCustomThemeId } from "../themes";
import { applyThemeToDocument } from "./themeRuntime";
import { listSystemFonts, readDocument, takeLaunchFiles } from "../services/fileService";
import { notify, errorMessage } from "./notify";
import { scheduleSessionSave } from "./actions";
import { createDocRecord, useAppStore, type AppState } from "./store";
import { dirtyOf, type DocumentRecord, type RecoverySnapshot } from "./types";
import type { Settings } from "../settings/settings";

let bootstrapped = false;

function validateThemeId(themeId: string, customThemes: CustomThemeInfo[]): string {
  if (isBuiltinThemeId(themeId)) return themeId;
  if (isCustomThemeId(themeId) && customThemes.some((theme) => `custom:${theme.fileName}` === themeId)) return themeId;
  return DEFAULT_THEME_ID;
}

function snapshotFromSessionDoc(doc: DocumentRecord, fallbackSavedAt: number): RecoverySnapshot {
  const now = Date.now();
  return {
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
    updatedAt: Math.max(doc.updatedAt, fallbackSavedAt),
    savedAt: now,
  };
}

async function restoreSessionDocs(session: SessionFile, pendingIds: Set<string>): Promise<DocumentRecord[]> {
  const restored: DocumentRecord[] = [];
  for (const saved of session.docs) {
    if (pendingIds.has(saved.id)) continue;
    const filePath = saved.filePath ? normalizePath(saved.filePath) : null;
    const content = normalizeLineEndings(saved.content);
    const savedContent = saved.savedContent === null ? null : normalizeLineEndings(saved.savedContent);
    let record = createDocRecord({
      id: saved.id,
      filePath,
      fileName: saved.fileName,
      content,
      savedContent,
      hasBom: saved.hasBom,
      lineEnding: saved.lineEnding,
      mode: saved.mode,
      mtimeMs: saved.mtimeMs,
      size: saved.size,
      lastSavedAt: saved.lastSavedAt,
      cursorLine: saved.cursorLine,
      updatedAt: saved.updatedAt,
    });

    if (record.filePath && isTauri()) {
      try {
        const file = await readDocument(record.filePath);
        const disk = normalizeLineEndings(file.content);
        if (dirtyOf(record)) {
          const diskChanged = record.mtimeMs === null || record.mtimeMs !== file.mtimeMs || record.size !== file.size;
          record = {
            ...record,
            savedContent: disk,
            hasBom: file.hasBom,
            lineEnding: file.lineEnding,
            mtimeMs: file.mtimeMs,
            size: file.size,
            conflict: diskChanged ? "modified" : null,
          };
        } else {
          record = {
            ...record,
            content: disk,
            savedContent: disk,
            hasBom: file.hasBom,
            lineEnding: file.lineEnding,
            mtimeMs: file.mtimeMs,
            size: file.size,
            lastSavedAt: file.mtimeMs,
            missingOnDisk: false,
            conflict: null,
          };
        }
      } catch {
        record = { ...record, missingOnDisk: true };
      }
      restored.push(record);
      continue;
    }

    if (record.filePath) {
      // Browser builds cannot re-read local files; keep the buffered content as a detached document.
      restored.push({ ...record, filePath: null });
      continue;
    }
    // Skip pristine blank untitled tabs from previous sessions.
    if (record.content === "" && record.savedContent === null) continue;
    restored.push(record);
  }
  return restored;
}

async function openLaunchDocuments(errors: string[]): Promise<DocumentRecord[]> {
  if (!isTauri()) return [];
  const launchPaths = await takeLaunchFiles();
  if (launchPaths.length === 0) return [];
  const state = useAppStore.getState();
  const records: DocumentRecord[] = [];
  for (const rawPath of launchPaths) {
    const path = normalizePath(rawPath);
    if (!isMarkdownPath(path)) continue;
    if (state.docs.some((doc) => doc.filePath && samePath(doc.filePath, path))) continue;
    if (records.some((doc) => doc.filePath && samePath(doc.filePath, path))) continue;
    try {
      const file = await readDocument(path);
      const content = normalizeLineEndings(file.content);
      records.push(
        createDocRecord({
          filePath: path,
          fileName: fileNameFromPath(path),
          content,
          savedContent: content,
          hasBom: file.hasBom,
          lineEnding: file.lineEnding,
          mode: state.settings.defaultMode,
          mtimeMs: file.mtimeMs,
          size: file.size,
          lastSavedAt: file.mtimeMs,
        }),
      );
    } catch (error) {
      errors.push(errorMessage(error));
    }
  }
  return records;
}

async function bootstrapInner(): Promise<void> {
  const errors: string[] = [];
  const [loadedSettings, customThemes, recoverySnapshots, session, systemFonts] = await Promise.all([
    loadSettings().catch((error) => {
      errors.push(`Settings could not be loaded: ${errorMessage(error)}`);
      return null;
    }),
    listCustomThemes().catch(() => [] as CustomThemeInfo[]),
    loadRecovery().catch(() => [] as RecoverySnapshot[]),
    loadSession().catch(() => null),
    listSystemFonts().catch(() => [] as string[]),
  ]);

  const baseSettings = loadedSettings ?? useAppStore.getState().settings;
  const settings: Settings = { ...baseSettings, themeId: validateThemeId(baseSettings.themeId, customThemes) };

  // Publish theme and fonts before restoring documents so the UI paints correctly on first frame.
  applyThemeToDocument(settings, customThemes);
  useAppStore.setState({ settings, customThemes, systemFonts });

  const pendingById = new Map<string, RecoverySnapshot>();
  for (const snapshot of recoverySnapshots) {
    if (!pendingById.has(snapshot.id)) pendingById.set(snapshot.id, snapshot);
  }

  const docs: DocumentRecord[] = [];
  const freshSnapshots: RecoverySnapshot[] = [];
  if (session && settings.restoreSession) {
    docs.push(...(await restoreSessionDocs(session, new Set(pendingById.keys()))));
  } else if (session) {
    // Session restoration disabled: keep interrupted dirty work as recovery entries so nothing is lost silently.
    for (const saved of session.docs) {
      if (pendingById.has(saved.id)) continue;
      const content = normalizeLineEndings(saved.content);
      const savedContent = saved.savedContent === null ? null : normalizeLineEndings(saved.savedContent);
      const dirty = savedContent === null ? content.length > 0 : content !== savedContent;
      if (!dirty) continue;
      const record = createDocRecord({
        id: saved.id,
        filePath: saved.filePath ? normalizePath(saved.filePath) : null,
        fileName: saved.fileName,
        content,
        savedContent,
        hasBom: saved.hasBom,
        lineEnding: saved.lineEnding,
        mode: saved.mode,
        mtimeMs: saved.mtimeMs,
        size: saved.size,
        updatedAt: saved.updatedAt,
      });
      const snapshot = snapshotFromSessionDoc(record, session.savedAt);
      pendingById.set(saved.id, snapshot);
      freshSnapshots.push(snapshot);
    }
  }

  for (const snapshot of freshSnapshots) {
    try {
      await writeRecovery(snapshot);
    } catch {
      /* best effort */
    }
  }

  // Publish restored docs before opening launch files so duplicates are detected against them.
  const pending = Array.from(pendingById.values()).sort((a, b) => b.updatedAt - a.updatedAt);
  useAppStore.setState({
    docs,
    activeId: session?.activeId && docs.some((doc) => doc.id === session.activeId) ? session.activeId : (docs[0]?.id ?? null),
  });

  const launchDocs = await openLaunchDocuments(errors);
  if (launchDocs.length > 0) docs.push(...launchDocs);

  let activeId: string | null = null;
  if (launchDocs.length > 0) activeId = launchDocs[launchDocs.length - 1]!.id;
  else if (session?.activeId && docs.some((doc) => doc.id === session.activeId)) activeId = session.activeId;
  else activeId = docs[0]?.id ?? null;

  if (docs.length === 0 && pending.length === 0) {
    const blank = createDocRecord({ fileName: "Untitled.md", content: "", mode: settings.defaultMode });
    docs.push(blank);
    activeId = blank.id;
  }

  const modal: AppState["modal"] = pending.length > 0 ? { kind: "recovery" } : null;
  useAppStore.setState({ docs, activeId, pendingRecovery: pending, modal, ready: true, bootError: errors.length > 0 ? errors.join(" ") : null });

  if (errors.length > 0) notify(errors.join(" "), "error", 7000);
  scheduleSessionSave();
}

export async function bootstrapApp(): Promise<void> {
  if (bootstrapped) return;
  bootstrapped = true;
  try {
    await bootstrapInner();
  } catch (error) {
    const fallback = createDocRecord({ fileName: "Untitled.md", content: "", mode: useAppStore.getState().settings.defaultMode });
    useAppStore.setState({
      docs: [fallback],
      activeId: fallback.id,
      pendingRecovery: [],
      modal: null,
      ready: true,
      bootError: errorMessage(error),
    });
    notify(`Markdown Studio could not fully restore your session: ${errorMessage(error)}`, "error", 8000);
  }
}
