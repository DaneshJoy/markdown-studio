export const MARKDOWN_EXTENSIONS = ["md", "markdown", "mdown", "mkd"] as const;

export const MARKDOWN_EXTENSION_PATTERN = /\.(md|markdown|mdown|mkd)$/i;

export function isMarkdownFileName(fileName: string): boolean {
  return MARKDOWN_EXTENSION_PATTERN.test(fileName);
}

export function isMarkdownPath(path: string): boolean {
  return MARKDOWN_EXTENSION_PATTERN.test(path);
}

export const IMAGE_EXTENSIONS = ["png", "jpg", "jpeg", "gif", "webp", "bmp", "avif", "svg"] as const;

export function isImageFileName(fileName: string): boolean {
  return /\.(png|jpe?g|gif|webp|bmp|avif|svg)$/i.test(fileName);
}

export function isImagePath(path: string): boolean {
  return isImageFileName(path);
}

export const SESSION_ENCODING = "utf-8";
