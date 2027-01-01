import { createPipeline } from "@raasta/core";
import type { Root, RootContent } from "mdast";

export interface OutlineItem {
  id: string;
  level: number;
  text: string;
  /** 1-based line in the Markdown source. */
  line: number;
}

const pipeline = createPipeline({
  format: "md",
  gfm: true,
  tables: true,
  taskLists: true,
  strikethrough: true,
  autolinks: true,
  math: true,
  frontmatter: true,
  callouts: true,
  mdx: false,
  rawHtml: true,
  allowEsm: false,
  allowExpressions: false,
  unknownComponents: false,
});

function textFromNode(node: unknown): string {
  if (!node || typeof node !== "object") return "";
  const record = node as { type?: string; value?: string; alt?: string; children?: unknown[] };
  if (record.type === "text" || record.type === "inlineCode" || record.type === "math" || record.type === "html") {
    return record.value ?? "";
  }
  if (record.type === "break") return " ";
  if (record.type === "image") return record.alt ?? "";
  if (Array.isArray(record.children)) {
    return record.children.map(textFromNode).join("");
  }
  return "";
}

export function extractHeadings(source: string): OutlineItem[] {
  const tree: Root | null = pipeline.parseTree(source);
  if (!tree) return [];
  const items: Array<{ level: number; text: string; line: number }> = [];

  const visit = (node: RootContent | Root): void => {
    if ("type" in node && node.type === "heading") {
      const text = textFromNode(node).replace(/\s+/g, " ").trim();
      const line = node.position?.start.line ?? 1;
      if (text) items.push({ level: node.depth, text, line });
      return;
    }
    if ("children" in node && Array.isArray(node.children)) {
      for (const child of node.children) visit(child as RootContent);
    }
  };
  visit(tree);

  return items.map((item, index) => ({
    id: `heading-${index}-${item.line}`,
    level: item.level,
    text: item.text,
    line: item.line,
  }));
}

/** GitHub-style heading anchor, including Persian/Arabic letters and digits. */
export function slugifyHeading(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s_-]/gu, "")
    .replace(/\s+/g, "-");
}

export function buildTableOfContents(headings: OutlineItem[]): string {
  if (headings.length === 0) return "";
  const seen = new Map<string, number>();
  const lines = headings.map((heading) => {
    const base = slugifyHeading(heading.text) || "section";
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    const anchor = count === 0 ? base : `${base}-${count}`;
    const indent = "  ".repeat(Math.max(0, heading.level - 1));
    return `${indent}- [${heading.text.replace(/([\\\[\]])/g, "\\$1")}](#${anchor})`;
  });
  return lines.join("\n");
}
