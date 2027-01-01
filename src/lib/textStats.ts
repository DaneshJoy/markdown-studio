export function computeTextStats(text: string): TextStats {
  let words = 0;
  for (const token of text.split(/\s+/)) {
    if (/[\p{L}\p{N}]/u.test(token)) words += 1;
  }
  const lines = text.length === 0 ? 0 : text.split(/\r\n|\r|\n/).length;
  return {
    words,
    characters: Array.from(text.replace(/\r?\n/g, "")).length,
    lines,
  };
}

export interface TextStats {
  words: number;
  characters: number;
  lines: number;
}
