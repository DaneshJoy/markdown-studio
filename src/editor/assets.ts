import type { AssetAdapter, AssetRef, PickerOptions, UploadContext } from "@raasta/core";
import { getDoc, getState } from "../app/store";
import { errorMessage, notify } from "../app/notify";
import { isTauri } from "../services/settingsService";
import {
  copyImageAsset,
  fileToBase64,
  fileToDataUrl,
  pickImageFiles,
  pickImagePaths,
  readImageDataUrl,
  saveImageAsset,
} from "../services/fileService";
import {
  dirname,
  fileNameFromPath,
  isRemoteUrl,
  normalizePath,
  relativePath,
  resolveDocumentAssetPath,
  resolvePath,
  toMarkdownRelative,
} from "../lib/paths";

export const IMAGE_ACCEPT = "image/png,image/jpeg,image/gif,image/webp,image/bmp,image/avif,image/svg+xml,.png,.jpg,.jpeg,.gif,.webp,.bmp,.avif,.svg";
export const MAX_IMAGE_BYTES = 30 * 1024 * 1024;

/** Cache of resolved local image data URLs, keyed by absolute file path. */
const previewCache = new Map<string, Promise<string>>();

function altFromPath(path: string): string {
  const name = fileNameFromPath(path);
  const dot = name.lastIndexOf(".");
  return (dot > 0 ? name.slice(0, dot) : name) || "image";
}

function encodeMarkdownUrl(path: string): string {
  return path
    .split("/")
    .map((segment) => (segment === "." || segment === ".." ? segment : encodeURIComponent(segment)))
    .join("/");
}

function markdownUrlFor(docDir: string, targetPath: string): string {
  const normalized = normalizePath(targetPath);
  const relative = relativePath(docDir, normalized);
  if (relative === null) return encodeMarkdownUrl(normalized);
  return encodeMarkdownUrl(toMarkdownRelative(docDir, normalized));
}

function resolvePreviewUrlFor(documentPath: string | null, src: string): string | Promise<string> {
  const target = resolveDocumentAssetPath(documentPath, src);
  if (!target || !isTauri() || isRemoteUrl(src)) return src;
  const cached = previewCache.get(target);
  if (cached) return cached;
  const promise = readImageDataUrl(target).catch(() => {
    const timer = setTimeout(() => {
      if (previewCache.get(target) === promise) previewCache.delete(target);
    }, 4000);
    // Do not keep the event loop alive for a retry timer.
    (timer as unknown as { unref?: () => void }).unref?.();
    return src;
  });
  previewCache.set(target, promise);
  return promise;
}

/**
 * Store or link one local image for a document and return the portable Markdown URL.
 * Strategy "relative" links the original relative path when it is on the same root;
 * otherwise the image is copied into the configured assets folder next to the document.
 */
export async function storeLocalImage(docId: string, sourcePath: string): Promise<AssetRef> {
  const doc = getDoc(docId);
  if (!doc?.filePath) throw new Error("Save the document first so images can be stored next to it.");
  const docDir = dirname(doc.filePath);
  const settings = getState().settings;
  const linkRelative = settings.imageStrategy === "relative" ? relativePath(docDir, sourcePath) : null;
  let savedPath: string;
  if (linkRelative !== null) {
    savedPath = normalizePath(sourcePath);
  } else {
    const targetDir = resolvePath(docDir, settings.assetsDir || "assets");
    savedPath = normalizePath(await copyImageAsset(sourcePath, targetDir));
  }
  return {
    url: markdownUrlFor(docDir, savedPath),
    alt: altFromPath(sourcePath),
    name: fileNameFromPath(savedPath),
  };
}

/**
 * Per-document Raasta asset adapter. Picking or uploading an image stores it
 * according to the configured strategy (link the original relative path, or copy
 * into the assets folder next to the document) and returns a portable relative URL.
 * The original file is never modified and relative references are never rewritten to absolute ones.
 */
export function createAssetAdapter(docId: string): AssetAdapter {
  const upload = async (file: File, ctx: UploadContext): Promise<AssetRef> => {
    const alt = altFromPath(file.name);
    if (!isTauri()) {
      const url = await fileToDataUrl(file);
      ctx.onProgress(1);
      return { url, alt, name: file.name, mime: file.type || undefined };
    }
    const doc = getDoc(docId);
    if (!doc?.filePath) {
      throw new Error("Save the document first so images can be stored next to it.");
    }
    const docDir = dirname(doc.filePath);
    const settings = getState().settings;
    const targetDir = resolvePath(docDir, settings.assetsDir || "assets");
    ctx.onProgress(0.1);
    const dataBase64 = await fileToBase64(file);
    ctx.onProgress(0.7);
    const savedPath = normalizePath(await saveImageAsset(file.name || "image.png", dataBase64, targetDir));
    ctx.onProgress(1);
    return {
      url: markdownUrlFor(docDir, savedPath),
      alt,
      name: fileNameFromPath(savedPath),
      mime: file.type || undefined,
    };
  };

  const openPicker = async (opts: PickerOptions): Promise<AssetRef[] | null> => {
    if (opts.kind !== "image") return null;
    if (!isTauri()) {
      const files = await pickImageFiles();
      if (files.length === 0) return [];
      const refs: AssetRef[] = [];
      for (const file of files) {
        try {
          const url = await fileToDataUrl(file);
          refs.push({ url, alt: altFromPath(file.name), name: file.name, mime: file.type || undefined });
        } catch (error) {
          notify(errorMessage(error), "error", 6000);
        }
      }
      return refs;
    }
    const doc = getDoc(docId);
    if (!doc?.filePath) {
      notify("Save the document first so images can be stored next to it.", "info", 4500);
      return null;
    }
    const sourcePaths = await pickImagePaths();
    if (sourcePaths.length === 0) return null;
    const refs: AssetRef[] = [];
    for (const sourcePath of sourcePaths) {
      try {
        refs.push(await storeLocalImage(docId, sourcePath));
      } catch (error) {
        notify(errorMessage(error), "error", 6000);
      }
    }
    return refs;
  };

  return {
    accept: IMAGE_ACCEPT,
    maxSize: MAX_IMAGE_BYTES,
    upload,
    openPicker,
    resolvePreviewUrl: (url: string) => {
      const doc = getDoc(docId);
      return resolvePreviewUrlFor(doc?.filePath ?? null, url);
    },
  };
}
