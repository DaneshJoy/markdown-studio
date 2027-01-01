import { open as openDialog, save as saveDialog } from "@tauri-apps/plugin-dialog";
import { detectLineEnding, stripBom, type LineEnding } from "../lib/text";
import { MARKDOWN_EXTENSION_PATTERN, isMarkdownFileName } from "../lib/extensions";
import { fileNameFromPath } from "../lib/paths";
import { invokeTauri, isTauri } from "./settingsService";

export interface DocumentFile {
  content: string;
  hasBom: boolean;
  lineEnding: LineEnding;
  mtimeMs: number;
  size: number;
}

export interface FileStat {
  mtimeMs: number;
  size: number;
}

export interface OpenedFile {
  /** Absolute path on desktop; null for browser-picked files. */
  path: string | null;
  fileName: string;
  content: string;
  hasBom: boolean;
  lineEnding: LineEnding;
  mtimeMs: number | null;
  size: number | null;
}

export interface OpenDialogResult {
  files: OpenedFile[];
  errors: string[];
}

const MARKDOWN_FILTERS = [
  { name: "Markdown", extensions: ["md", "markdown", "mdown", "mkd"] },
  { name: "All files", extensions: ["*"] },
];

const IMAGE_FILTERS = [
  { name: "Images", extensions: ["png", "jpg", "jpeg", "gif", "webp", "bmp", "avif", "svg"] },
  { name: "All files", extensions: ["*"] },
];

const MARKDOWN_ACCEPT = ".md,.markdown,.mdown,.mkd,text/markdown,text/plain";

function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;
  return "Unexpected error.";
}

export function ensureMarkdownExtension(path: string): string {
  return MARKDOWN_EXTENSION_PATTERN.test(path) ? path : `${path}.md`;
}

/* ------------------------------- Documents ------------------------------- */

export async function readDocument(path: string): Promise<DocumentFile> {
  if (!isTauri()) throw new Error("Reading local files requires the Markdown Studio desktop app.");
  return invokeTauri<DocumentFile>("read_document", { path });
}

export async function writeDocument(path: string, content: string, hasBom: boolean): Promise<FileStat> {
  if (isTauri()) {
    return invokeTauri<FileStat>("write_document", { path, content, hasBom });
  }
  const blob = new Blob([hasBom ? `\uFEFF${content}` : content], { type: "text/markdown;charset=utf-8" });
  triggerBrowserDownload(blob, fileNameFromPath(path) || "Untitled.md");
  return { mtimeMs: Date.now(), size: blob.size };
}

export async function statFile(path: string): Promise<FileStat | null> {
  if (!isTauri()) return null;
  return invokeTauri<FileStat | null>("stat_file", { path });
}

function pickBrowserFiles(accept: string, multiple: boolean): Promise<File[]> {
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = accept;
    input.multiple = multiple;
    input.style.display = "none";
    let settled = false;
    const finish = (files: File[]) => {
      if (settled) return;
      settled = true;
      input.remove();
      resolve(files);
    };
    input.addEventListener("change", () => finish(input.files ? Array.from(input.files) : []));
    input.addEventListener("cancel", () => finish([]));
    document.body.append(input);
    input.click();
  });
}

async function browserFileToOpened(file: File): Promise<OpenedFile> {
  const text = await file.text();
  const { text: body, hasBom } = stripBom(text);
  return {
    path: null,
    fileName: file.name,
    content: body,
    hasBom,
    lineEnding: detectLineEnding(body),
    mtimeMs: Number.isFinite(file.lastModified) && file.lastModified > 0 ? file.lastModified : null,
    size: file.size,
  };
}

export async function openDocumentsViaDialog(): Promise<OpenDialogResult> {
  const files: OpenedFile[] = [];
  const errors: string[] = [];
  if (!isTauri()) {
    const picked = await pickBrowserFiles(MARKDOWN_ACCEPT, true);
    for (const file of picked) {
      if (!isMarkdownFileName(file.name)) {
        errors.push(`${file.name} is not a Markdown document.`);
        continue;
      }
      try {
        files.push(await browserFileToOpened(file));
      } catch (error) {
        errors.push(`Cannot read ${file.name}: ${errorMessage(error)}`);
      }
    }
    return { files, errors };
  }
  const picked = await openDialog({ multiple: true, directory: false, title: "Open Markdown documents", filters: MARKDOWN_FILTERS });
  const paths = Array.isArray(picked) ? picked : picked ? [picked] : [];
  for (const path of paths) {
    try {
      const data = await readDocument(path);
      files.push({
        path,
        fileName: fileNameFromPath(path),
        content: data.content,
        hasBom: data.hasBom,
        lineEnding: data.lineEnding,
        mtimeMs: data.mtimeMs,
        size: data.size,
      });
    } catch (error) {
      errors.push(errorMessage(error));
    }
  }
  return { files, errors };
}

export async function pickSavePath(suggestedPath: string): Promise<string | null> {
  if (!isTauri()) {
    const suggestedName = fileNameFromPath(suggestedPath) || "Untitled.md";
    const answer = window.prompt("File name for the downloaded copy:", suggestedName);
    if (answer === null) return null;
    const trimmed = answer.trim();
    if (!trimmed) return null;
    return ensureMarkdownExtension(trimmed);
  }
  const picked = await saveDialog({
    defaultPath: suggestedPath,
    title: "Save Markdown document",
    filters: [{ name: "Markdown", extensions: ["md", "markdown", "mdown", "mkd"] }],
  });
  if (!picked) return null;
  return ensureMarkdownExtension(picked);
}

/* --------------------------------- Images --------------------------------- */

export async function pickImagePaths(): Promise<string[]> {
  if (!isTauri()) return [];
  const picked = await openDialog({ multiple: true, directory: false, title: "Insert images", filters: IMAGE_FILTERS });
  if (Array.isArray(picked)) return picked;
  return picked ? [picked] : [];
}

export async function pickImageFiles(): Promise<File[]> {
  return pickBrowserFiles("image/*,.png,.jpg,.jpeg,.gif,.webp,.bmp,.avif,.svg", true);
}

export async function readImageDataUrl(path: string): Promise<string> {
  if (!isTauri()) throw new Error("Reading local images requires the desktop app.");
  return invokeTauri<string>("read_image_data_url", { path });
}

export async function saveImageAsset(fileName: string, dataBase64: string, targetDir: string): Promise<string> {
  return invokeTauri<string>("save_image_asset", { fileName, dataBase64, targetDir });
}

export async function copyImageAsset(sourcePath: string, targetDir: string): Promise<string> {
  return invokeTauri<string>("copy_image_asset", { sourcePath, targetDir });
}

export function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    const chunk = bytes.subarray(offset, offset + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

export async function fileToBase64(file: File): Promise<string> {
  const dataUrl = await fileToDataUrl(file);
  const comma = dataUrl.indexOf(",");
  return comma >= 0 ? dataUrl.slice(comma + 1) : "";
}

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error(`Cannot read ${file.name}.`));
    };
    reader.onerror = () => reject(new Error(`Cannot read ${file.name}.`));
    reader.readAsDataURL(file);
  });
}

/* --------------------------- Dialogs and system --------------------------- */

export async function pickCssFile(): Promise<string | null> {
  if (!isTauri()) return null;
  const picked = await openDialog({
    multiple: false,
    directory: false,
    title: "Import Typora CSS theme",
    filters: [{ name: "CSS themes", extensions: ["css"] }],
  });
  if (Array.isArray(picked)) return picked[0] ?? null;
  return picked ?? null;
}

export async function pickDirectory(): Promise<string | null> {
  if (!isTauri()) return null;
  const picked = await openDialog({ multiple: false, directory: true, title: "Choose folder" });
  if (Array.isArray(picked)) return picked[0] ?? null;
  return picked ?? null;
}

export async function listSystemFonts(): Promise<string[]> {
  if (!isTauri()) return [];
  try {
    const fonts = await invokeTauri<string[]>("list_system_fonts");
    return Array.isArray(fonts) ? fonts.filter((font) => typeof font === "string") : [];
  } catch {
    return [];
  }
}

export async function takeLaunchFiles(): Promise<string[]> {
  if (!isTauri()) return [];
  try {
    const files = await invokeTauri<string[]>("take_launch_files");
    return Array.isArray(files) ? files.filter((file) => typeof file === "string") : [];
  } catch {
    return [];
  }
}

export async function openExternalUrl(url: string): Promise<void> {
  const trimmed = url.trim();
  if (!/^(https?:\/\/|mailto:)/i.test(trimmed) || /[\u0000-\u001f\u007f]/.test(trimmed)) {
    throw new Error("Only http, https and mailto links can be opened.");
  }
  if (isTauri()) {
    await invokeTauri<void>("open_external", { url: trimmed });
    return;
  }
  window.open(trimmed, "_blank", "noopener,noreferrer");
}

export function triggerBrowserDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  anchor.rel = "noopener";
  anchor.style.display = "none";
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 5000);
}
