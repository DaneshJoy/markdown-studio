// Generates sample-documents/stress-5000-lines.md for the performance evaluation.
// Usage: node scripts/generate-stress-document.mjs [targetLines]

import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const targetLines = Number(process.argv[2] ?? 5000);
const outFile = resolve(here, "../sample-documents/stress-5000-lines.md");

const persianSentences = [
  "این یک پاراگراف آزمایشی فارسی برای سنجش کارایی ویرایشگر در اسناد طولانی است.",
  "توسعه نرم‌افزار دسکتاپ با React و TypeScript و Tauri تجربه‌ای روان ایجاد می‌کند.",
  "مدیریت فایل‌های محلی، نمایش زنده Markdown و پشتیبانی از راست‌به‌چپ از ویژگی‌های کلیدی هستند.",
];
const englishSentences = [
  "This paragraph is part of a generated stress document used to measure editor performance.",
  "Markdown keeps content portable while Raasta renders WYSIWYG, source and split views from the same text.",
  "Long documents exercise parsing, serialization and scroll synchronization paths in the editor.",
];

/** Builds one chapter of self-contained blocks (never splitting fences or tables). */
function buildChapter(index) {
  const lines = [];
  lines.push(`## Chapter ${index} — فصل ${index}`, "");
  lines.push(`${englishSentences[index % 3]} ${englishSentences[(index + 1) % 3]}`, "");
  lines.push(`${persianSentences[index % 3]} ${persianSentences[(index + 1) % 3]}`, "");
  lines.push(`### Section ${index}.1 — بخش ${index}.1`, "");
  for (let i = 0; i < 3; i++) lines.push(`- ${persianSentences[(index + i) % 3]}`);
  lines.push("");
  for (let i = 0; i < 3; i++) lines.push(`${i + 1}. ${englishSentences[(index + i) % 3]}`);
  lines.push("");
  lines.push(`> ${persianSentences[index % 3]}`, "");
  lines.push(`> ${englishSentences[index % 3]}`, "");
  lines.push("```python", `def chapter_${index}(value: int) -> int:`, `    return value * ${index % 7 + 2}`, "```", "");
  lines.push(`| موضوع | Technology | وضعیت |`, "|---|---|---|");
  lines.push(`| فصل ${index} | React | فعال |`);
  lines.push(`| پردازش Markdown | Tauri | فعال |`);
  lines.push(`| ویرایشگر | Raasta | آزمایشی |`, "");
  lines.push("Inline code `chapter()` and a [link](https://example.com/) with **bold** and *italic* text.", "");
  lines.push("$$", `E_${index} = mc^2`, "$$", "");
  return lines;
}

const output = ["# Markdown Studio Stress Document", ""];
let chapter = 1;
while (output.length + 100 <= targetLines) {
  output.push(...buildChapter(chapter), "");
  chapter += 1;
}
while (output.length < targetLines) {
  output.push(
    chapter % 2 === 0
      ? `${persianSentences[output.length % 3]} (پاراگراف تکمیلی ${output.length})`
      : `${englishSentences[output.length % 3]} (padding paragraph ${output.length})`,
    "",
  );
}
while (output.length > targetLines) output.pop();

mkdirSync(dirname(outFile), { recursive: true });
writeFileSync(outFile, output.slice(0, targetLines).join("\n") + "\n", "utf8");
console.log(`Wrote ${outFile}: ${output.length} lines, ${chapter - 1} chapters`);
