# RTL / LTR Test Results

Evaluation of how Raasta 1.0.0 renders and edits the required mixed Persian/English
content in Markdown Studio. All observations below were made in the running
application; nothing is inferred from Raasta's documentation unless marked
"documented".

> **1.0 update (2027-01-01).** This report was measured on the 0.1.0
> single-document PoC. The Raasta configuration and per-block direction results
> are unchanged in 1.0; the 1.0 differences (sample no longer auto-loaded at
> startup, multi-tab UI, typography settings, test coverage) are listed in §9.

- **Document under test:** `sample-documents/test-document.md` (1,863 characters,
  11 sections, 2 ZWNJ characters, auto-loaded at startup in 0.1.0; in 1.0 opened
  via File → Open Sample Document).
- **Build measured:** production web build (`npm run build` + `vite preview`,
  `VITE_DEBUG_HOOK=1`) in Chromium via Playwright on Windows 10 (build 26300).
- **Editor configuration:** see "Configuration" below. No `direction: rtl` is
  applied to the application shell.

## 1. Configuration (documented Raasta options)

The editor is created in `src/components/Editor/EditorPane.tsx` (0.1.0 path; in
1.0 the host is `src/components/Editor/DocumentEditor.tsx`) and
`src/components/Editor/editorConfig.ts`:

| Option | Value | Why |
| --- | --- | --- |
| `locale` | `"en"` | Raasta interface language (menus, slash menu, notices). The app UI is English. |
| `contentLanguage` | `"fa-IR"` | Raasta's documented option "for the document: spell checking, pasted text and the direction of blocks without letters". Persian is the document's default script. |
| `dir` | not set | "sets the direction of blocks without letters … rarely need either, because both follow from the languages" (Raasta docs). Blocks with letters get their direction from their own text. |
| `uiDir` | not set | Direction of Raasta's own toolbar/menus (hidden in this app). |
| `format` | `"md"` | Markdown (not MDX). |
| `features.normalizePersianOnPaste` | default (on, because content language is Persian) | Documented: pasted Persian is tidied (Arabic ye/kaf → Persian forms, repeated half-spaces removed, leftover direction control characters removed). Not exercised in this test. |
| `features.zwnjShortcuts` | default (on) | Shift+Space / Ctrl+Shift+2 insert a half-space. |
| `layout.lineNumberPosition` | `"auto"` | Documented: line numbers sit on the right for a mostly RTL document, left otherwise. Observed: right (see §5). |

No application-level `dir="rtl"` was set: `document.documentElement` and
`.app` compute to `direction: ltr`; only Raasta's document surfaces carry
per-block direction.

## 2. How Raasta decides direction (documented)

From the Raasta docs page "Persian and mixed text" (`/docs/editor/bidi`):

- Each paragraph, heading, list and table finds its own direction from its
  letters. A block is right-to-left when more than 30% of its letters are RTL,
  so a Persian sentence that starts with an English word still reads correctly.
  Code, math, link addresses, digits and punctuation do not count.
- `Ctrl+Shift+D` cycles the direction of the block at the caret: opposite of the
  current direction → natural direction, fixed → automatic. A fixed direction is
  saved as one invisible character (LRM or RLM) at the start of the block.
- Symbols typed against a word of the other language stay on that word's side.
- Caret: "Where Persian meets English, one spot on the screen can be two
  different places in the text. The caret stops at both." Arrow keys always move
  the way they point; Home/End go to the edge of the paragraph, wrapping row by
  row; Shift extends; Ctrl+←/→ move by word.
- Line numbers: right for a mostly RTL document, left otherwise.

## 3. Per-block results — Visual (WYSIWYG) mode

For every top-level block of the rendered document, `dir` attribute and
computed `direction` were read from the DOM (`.rst-wysiwyg .ProseMirror`).
Attribute and computed value agreed on every block.

| # | Section / block | `dir` / computed | Observation |
| --- | --- | --- | --- |
| 1 | `h1` "Markdown Studio Test Document" | `ltr` | English heading, LTR. |
| 2 | `h2` "1. Persian Content" | `ltr` | Heading text is English (section number + English title), LTR. |
| 3 | `p` "این یک نمونه برای آزمایش ویرایشگر Markdown است." | `rtl` | Persian paragraph, right-aligned; the English word `Markdown` reads left-to-right inside the RTL line. |
| 4 | `p` "این برنامه با React، TypeScript و Tauri ساخته می‌شود." | `rtl` | Mixed sentence: RTL base, Latin identifiers in place, Persian comma `،` after `React`. |
| 5 | `h3` "ویژگی‌ها" | `rtl` | Persian heading with ZWNJ, right-aligned. |
| 6 | `ul` (5 Persian items) | `rtl` | Bullets on the right; items include `Markdown` (English term) inside Persian text. All 5 `li` are `rtl`. |
| 7 | `h2` "2. English Content" | `ltr` | |
| 8–9 | 2 English paragraphs | `ltr` | Left-aligned. |
| 10 | `h2` "3. Mixed RTL and LTR" | `ltr` | |
| 11 | `p` "این پروژه با استفاده از React و TypeScript توسعه داده شده و از کتابخانه CodeMirror برای ویرایش متن استفاده می‌کند." | `rtl` | RTL paragraph with `React`, `TypeScript`, `CodeMirror`; line wraps to a second row that still reads RTL (see `docs/screenshots/visual-mixed-rtl-ltr.png`). |
| 12 | `p` "The application supports Persian and English content." | `ltr` | |
| 13 | `h2` "4. Formatting" | `ltr` | |
| 14 | `p` "**Bold Persian:** این متن ضخیم است." | `rtl` | Bold label in English, Persian sentence RTL. |
| 15 | `p` "*Italic Persian:* این متن ایتالیک است." | `rtl` | |
| 16 | `p` "`inline_code()` در متن فارسی." | `rtl` | Inline code is a left-to-right run at the start (right side) of the RTL line; the Persian words follow to its left. |
| 17 | `p` "A paragraph with **bold**, *italic*, and `inline code`." | `ltr` | |
| 18 | `h2` "5. Lists" | `ltr` | |
| 19 | `ul` (Persian: مورد اول/دوم/سوم) | `rtl` | Bullets on the right. |
| 20 | `ol` (English: First/Second/Third item) | `ltr` | Numbers on the left. |
| 21 | `h2` "6. Blockquote" | `ltr` | |
| 22 | `blockquote` (Persian) | `rtl` | Border on the right (inline-start); inner `p` also `rtl`. |
| 23 | `blockquote` (English) | `ltr` | Border on the left. |
| 24 | `h2` "7. Table" | `ltr` | |
| 25 | `table` | `rtl` (table and per cell) | Columns are ordered right-to-left: `موضوع` is rightmost, `Technology` middle, `وضعیت` leftmost. Every cell carries its own direction: Persian header/cells `rtl`, `Technology` / `React` / `Tauri` / `Raasta` / `Markdown` cells `ltr`. Header cells centered; body cells aligned to their own start edge (see `docs/screenshots/visual-table-code-math.png`). |
| 26 | `h2` "8. Code Block" | `ltr` | |
| 27 | `div.rst-island.rst-island-code` (python) | `ltr` | Code island is permanently LTR: `def hello(name: str):` / `return f"Hello {name}"` / `print(hello("Markdown Studio"))` left-aligned with syntax highlighting and a header (language label `python`, copy button). |
| 28 | `h2` "9. Mathematical Expressions" | `ltr` | |
| 29 | `p` "Inline equation: `\(E = mc^2\)`" | `ltr` | **Not rendered as math** — see §7. |
| 30 | `p` "Block equation:" | `ltr` | |
| 31 | `p` "`\[ P(A\|B) = \frac{P(B\|A)P(A)}{P(B)} \]`" | `ltr` | **Not rendered as math** — literal text, see §7. |
| 32 | `h2` "10. Links" | `ltr` | |
| 33–34 | `p` links "React Documentation", "Raasta Repository" | `ltr` | Link colors applied; hrefs preserved. |
| 35 | `h2` "11. Long Persian Paragraph" | `ltr` | |
| 36 | `p` long Persian paragraph (273 characters, 2 ZWNJ) | `rtl` | Wraps across 3 rows, all read RTL; no overflow or clipping. |

Additional probe: a paragraph containing only digits (`123 456`) resolved to
`ltr` (digits do not count as RTL letters, per the documented rule).

## 4. Split mode (source left, preview right)

The preview pane (`.rst-split .rst-split-preview .rst-content`) is rendered by
Raasta's renderer from the same document:

- `.rst-content` carries `dir="rtl"` for this document (derived from the
  document being mostly RTL).
- Headings, paragraphs and blockquotes carry per-block `dir` identical to
  Visual mode (`rtl` for Persian paragraphs/blockquote, `ltr` for English).
- Lists: the `ul`/`ol` container has no `dir` attribute and inherits the RTL
  content direction, but every `li` carries its own `dir` — the English ordered
  list items are `li[dir="ltr"]`, the Persian items `li[dir="rtl"]`.
- Tables: the table is wrapped in `.rst-table-frame` and is `dir="rtl"` with
  per-cell `dir` (`th`/`td`), matching Visual mode.
- Code block renders as `.rst-code-block` with `dir="ltr"` (left-aligned).
- Screenshot: `docs/screenshots/split-github-light.png`.

## 5. Source mode

- CodeMirror 6 surface `.rst-source .cm-editor .cm-content` computes to
  `direction: rtl` for this mostly-RTL document; English lines are laid out
  LTR inside it by the bidi algorithm.
- Line numbers: the gutter computes `rtl` and sits at the **right** edge of the
  source pane (measured in split: gutter x = 616–640 inside a 0–640 pane; in
  full source mode on the right too). 54 line numbers rendered for the 54-line
  sample at the 1280×820 viewport; 28 lines were visible in the split pane.
- Syntax highlighting is applied with the theme's `--rst-syntax-*` colours.
- Screenshot: `docs/screenshots/source-github-dark.png`.

## 6. Caret, selection and direction override (measured)

Measured on the sample document in Chromium at a 1280 px viewport in Visual
mode (production build; measurements from the evaluation session):

| Check | Result |
| --- | --- |
| Home / End in a Persian paragraph | The paragraph spanned x = 336–928. `Home` placed the caret at x = 928 (the right edge = logical start of the RTL paragraph). `End` placed it at x = 570 (left edge = logical end). |
| Shift+ArrowLeft × 3 from the end of a Persian paragraph | Selected exactly `این` (3 characters); `getSelectionInfo()` reported `selectedChars: 3`, `dir: "rtl"`. |
| `Ctrl+Shift+D` on a Persian paragraph | Cycle observed: automatic (`dir=rtl`, Markdown unchanged) → forced `ltr` (`dir=ltr`, Markdown gains a leading U+200E LRM; length 47 → 48) → forced `rtl` (natural direction fixed, leading RLM) → automatic (control character removed, original 47 characters restored). Matches Raasta's documented cycle. |
| `Shift+Space` | Inserted U+200C (ZWNJ): typing `سلام`, Shift+Space, `دنیا` produced `سلام‌دنیا`. |
| `getSelectionInfo()` | Returned `{ dir, dirOverride, empty, active: { bold, italic, strike, code, link, paragraph, heading, bulletList, orderedList, taskList, blockquote, callout, codeBlock, mathBlock, inlineMath, image, component, frontmatter, table, toggleInvisibles, toggleDir, alignColumn }, selectedChars, nearZwnj, line }`. |

Note on forced direction: the LRM/RLM prefix is part of the saved Markdown
(documented and intentional, so other Markdown tools show the same direction).
It is only written when the user explicitly forces a direction with
`Ctrl+Shift+D`; untouched automatic blocks serialize without any added
character.

## 7. Known RTL-related limitation: math delimiters

The required sample document writes math as `\(E = mc^2\)` and
`\[ P(A|B) = \frac{P(B|A)P(A)}{P(B)} \]`. Raasta 1.0.0 renders math written with
`$…$` / `$$…$$` (KaTeX) and does not recognise the `\(…\)` / `\[…\]` form:

| Input | Visual | Split preview | KaTeX nodes / errors |
| --- | --- | --- | --- |
| `\(E = mc^2\)` (sample) | literal `(E = mc^2)` | literal `(E = mc^2)` | 0 / 0 |
| `\[ P(A\|B) = \frac{…}{…} \]` (sample) | literal `[ P(A\|B) = \frac{P(B\|A)P(A)}{P(B)} ]` in a paragraph | same | 0 / 0 |
| `$E = mc^2$`, `$a^2 + b^2 = c^2$` (probe) | rendered by KaTeX (2 inline formulas) | rendered (2) | 2 inline + 1 display / 0 |
| `$$\nP(A\|B) = \frac{P(B\|A)P(A)}{P(B)}\n$$` (probe) | rendered as display math | rendered | |

The probe document round-tripped byte-identically through
`setValue → Visual → Split → Visual` (`$…$` and `$$…$$` syntax preserved). The
sample document was **not** altered to make math render: the limitation is
reported here and in `docs/TECHNICAL_EVALUATION.md`, as required.

Math inside RTL paragraphs could not be observed because the sample wraps its
math in English-labelled paragraphs ("Inline equation:", "Block equation:")
that Raasta resolves to `ltr`. Raasta supports `normalizePersianOnPaste` and
invisible-character display (`Ctrl+Shift+I`, `features.showInvisibles`
available), which are relevant for ZWNJ/control-character QA but were not part
of this PoC's UI.

## 8. Conclusion

- Per-block direction detection works as documented for Persian and English
  headings, paragraphs, lists, blockquotes and table cells; the application
  shell stays LTR and is not forced to RTL.
- Mixed content (`این برنامه با React و TypeScript ساخته شده است.`), inline
  code and English technical terms keep their natural direction inside Persian
  text; code blocks are always LTR.
- Table cells resolve direction individually; the table column order follows
  the table's RTL direction.
- The only failures found are (a) the `\(…\)` / `\[…\]` math delimiters used by
  the required sample (Raasta uses `$…$` / `$$…$$`), and (b) minor DOM
  inconsistency between Visual and Split preview for list containers (in the
  preview the `ul`/`ol` wrapper inherits the RTL content direction while each
  `li` carries its own correct `dir`).

## 9. 1.0 update (2027-01-01)

The observations in §2–§8 were not contradicted by 1.0; what changed around
them:

- **Configuration location:** the Raasta host is now
  `src/components/Editor/DocumentEditor.tsx` with stable `features`,
  `extensions`, `assets`, `onOpenLink`, the `studio` preset and
  `contentLanguage="fa-IR"`; the pipeline used outside the editor (outline,
  tests) mirrors `src/editor/editorConfig.ts`. The sample is no longer
  auto-loaded: it opens through **File → Open Sample Document** or the
  empty-state button, and the content of `sample-documents/test-document.md`
  was not modified in 1.0.
- **Typography:** the Persian/English/Code fonts and independent Persian,
  English and code size scales are configurable in Settings → Typography
  (defaults: Vazirmatn Variable, Inter Variable, JetBrains Mono Variable,
  bundled via `@fontsource-variable/*`; installed system fonts are listed in
  the desktop app). Code blocks and the source editor stay LTR while Persian
  and mixed blocks keep per-block direction from Raasta.
- **Keyboard layouts:** application shortcuts match physical key codes
  (`src/lib/keys.ts`, `findCommandForEvent`), so commands such as `Ctrl+S`
  keep working with a Persian keyboard layout; ZWNJ insertion (Shift+Space /
  `Ctrl+Shift+2`) remains Raasta's editor feature.
- **Coverage added in 1.0:** `src/lib/markdown.test.ts` verifies that the
  sample and the 5,000-line stress document round-trip through the Raasta
  pipeline with headings, headings order, word count and key Persian content
  (`پاراگراف تکمیلی 4998`) preserved, that `validate(sample)` returns no issues,
  and that the round-trip is idempotent; it also characterises the
  normalisations (table delimiters/padding, `\(…\)` → `(…)`, blank line after
  `$$`). `src/lib/text*.test.ts`, `src/lib/paths.test.ts` and the browser
  verification described in `ARCHITECTURE.md` §10 cover the surrounding text
  and file handling. 100 Vitest tests and 12 Rust tests pass for 1.0.
- **Known RTL-related limitation unchanged:** `\(…\)` / `\[…\]` math in the
  sample still renders literally under Raasta 1.0.0 (use `$…$` / `$$…$$`), and
  the minor Visual/Split list-wrapper DOM difference noted in §8 remains a
  Raasta behaviour.
