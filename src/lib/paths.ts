function toSlashes(path: string): string {
  return path.replace(/\\/g, "/");
}

export function fileNameFromPath(path: string): string {
  const normalized = toSlashes(path).replace(/\/+$/, "");
  const parts = normalized.split("/");
  return parts[parts.length - 1] || path;
}

export function dirname(path: string): string {
  const normalized = toSlashes(path).replace(/\/+$/, "");
  const index = normalized.lastIndexOf("/");
  if (index < 0) return ".";
  if (index === 0) return "/";
  return normalized.slice(0, index);
}

export function isAbsolutePath(path: string): boolean {
  return /^(\/|[A-Za-z]:[\\/]|\\\\)/.test(path);
}

export function isRemoteUrl(value: string): boolean {
  return /^(https?:)?\/\//i.test(value) || /^(data|blob|mailto):/i.test(value);
}

export function extname(path: string): string {
  const name = fileNameFromPath(path);
  const index = name.lastIndexOf(".");
  return index > 0 ? name.slice(index).toLowerCase() : "";
}

/** Join path segments with forward slashes, collapsing duplicate separators. */
export function joinPath(...parts: string[]): string {
  const filtered = parts.filter((part) => part.length > 0);
  if (filtered.length === 0) return "";
  let result = filtered[0]!.replace(/\\/g, "/");
  for (let index = 1; index < filtered.length; index += 1) {
    const part = filtered[index]!.replace(/\\/g, "/").replace(/^\/+/, "");
    result = result.replace(/\/+$/, "") + "/" + part;
  }
  return result.replace(/\/{2,}/g, (_match, offset) => (offset === 0 && result.startsWith("//") ? "//" : "/"));
}

function segments(path: string): { root: string; rest: string[] } {
  const normalized = path.replace(/\\/g, "/");
  const driveMatch = normalized.match(/^([A-Za-z]:)(\/?)(.*)$/);
  if (driveMatch) {
    return {
      root: `${driveMatch[1]!.toUpperCase()}/`,
      rest: driveMatch[3]!.split("/").filter(Boolean),
    };
  }
  if (normalized.startsWith("//")) {
    return { root: "//", rest: normalized.slice(2).split("/").filter(Boolean) };
  }
  if (normalized.startsWith("/")) {
    return { root: "/", rest: normalized.slice(1).split("/").filter(Boolean) };
  }
  return { root: "", rest: normalized.split("/").filter(Boolean) };
}

export function normalizePath(path: string): string {
  const { root, rest } = segments(path);
  const stack: string[] = [];
  for (const part of rest) {
    if (part === ".") continue;
    if (part === "..") {
      if (stack.length > 0 && stack[stack.length - 1] !== "..") stack.pop();
      else if (!root) stack.push("..");
      continue;
    }
    stack.push(part);
  }
  if (root === "/" || root === "//") return root + stack.join("/");
  if (root) return root + stack.join("/");
  return stack.join("/");
}

/** Resolve a relative path against a base directory. Absolute paths pass through normalized. */
export function resolvePath(baseDir: string, relative: string): string {
  if (isAbsolutePath(relative)) return normalizePath(relative);
  if (!baseDir) return normalizePath(relative);
  return normalizePath(joinPath(baseDir, relative));
}

/** Relative path from one directory to a file; null when the two are on different roots/drives. */
export function relativePath(fromDir: string, targetPath: string): string | null {
  const from = segments(normalizePath(fromDir));
  const target = segments(normalizePath(targetPath));
  if (from.root.toUpperCase() !== target.root.toUpperCase()) return null;
  let common = 0;
  while (common < from.rest.length && common < target.rest.length && from.rest[common] === target.rest[common]) {
    common += 1;
  }
  const up = new Array(from.rest.length - common).fill("..");
  const rest = target.rest.slice(common);
  const parts = [...up, ...rest];
  return parts.length === 0 ? "." : parts.join("/");
}

export function toMarkdownRelative(fromDir: string, targetPath: string): string {
  const relative = relativePath(fromDir, targetPath);
  if (relative === null) return normalizePath(targetPath);
  if (relative.startsWith("..")) return relative;
  return `./${relative.replace(/^\.\//, "")}`;
}

/**
 * Resolve the local file behind an image `src` written in a Markdown document.
 * Returns null for remote URLs, data/blob URLs, anchors and empty sources.
 */
export function resolveDocumentAssetPath(documentPath: string | null, src: string): string | null {
  const value = src.trim();
  if (!value || value.startsWith("#") || isRemoteUrl(value)) return null;
  if (value.toLowerCase().startsWith("file://")) {
    let filePath = value.slice("file://".length);
    try {
      filePath = decodeURIComponent(filePath);
    } catch {
      /* keep raw */
    }
    return normalizePath(filePath.replace(/^\/([A-Za-z]:)/, "$1"));
  }
  let decoded = value;
  try {
    decoded = decodeURIComponent(value.split("#")[0]!.split("?")[0]!);
  } catch {
    decoded = value.split("#")[0]!.split("?")[0]!;
  }
  if (isAbsolutePath(decoded)) return normalizePath(decoded);
  if (!documentPath) return null;
  return resolvePath(dirname(documentPath), decoded);
}

/** Strip characters that are unsafe in asset file names while keeping the extension. */
export function sanitizeAssetFileName(name: string): string {
  const cleaned = name
    .replace(/[^A-Za-z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^[-.]+|[-.]+$/g, "");
  if (!cleaned) return "image.png";
  return /\.[A-Za-z0-9]+$/.test(cleaned) ? cleaned : `${cleaned}.png`;
}

/** Compare two file paths. Windows-style drive/UNC paths compare case-insensitively. */
export function samePath(a: string, b: string): boolean {
  const na = normalizePath(a);
  const nb = normalizePath(b);
  if (na === nb) return true;
  const windowsStyle = /^[A-Za-z]:\//.test(na) || /^[A-Za-z]:\//.test(nb) || na.startsWith("//") || nb.startsWith("//");
  return windowsStyle && na.toLowerCase() === nb.toLowerCase();
}
