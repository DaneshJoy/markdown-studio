# Technical Evaluation Report

**Project:** Markdown Studio — Technical Proof of Concept
**Question:** Is [Raasta](https://github.com/ahmz1833/raasta) 1.0.0 suitable as the core
editor engine of a lightweight Typora-like Markdown desktop app (Tauri 2 + React +
TypeScript)?

This report records what was verified, what was measured, what failed, and what
follows for a full application. Everything in the *Measured* and *Observed*
sections comes from the running app. Performance numbers are single runs on one
machine and are reported as such — no averages, no extrapolation.

Companion documents:

- [`RTL_TEST_RESULTS.md`](RTL_TEST_RESULTS.md) — per-block RTL/LTR results.
- [`THEME_COMPATIBILITY.md`](THEME_COMPATIBILITY.md) — theming and Typora CSS adaptation.
- [`screenshots/`](screenshots/) — screenshots of the app (browser build) and of the
  Tauri desktop window (`tauri-app-*.png`).

> **1.0 update (2027-01-01).** This report documents the 0.1.0 single-document
> PoC evaluation and is kept as historical evidence for the Raasta choice. The
> 1.0 application keeps the same Raasta 1.0.0 configuration and pipeline; the
> measured numbers in §6 (5,000-line document opening ≈3.2 s, mode switches
> 0.5–3.1 s, ≈54 ms average frame gap in Visual) were not re-measured for 1.0
> and should be treated as PoC-era single-run figures. What changed in 1.0 is
> summarised in §10.

---

## 1. Scope, environment and method

### 1.1 What was built

A single-document desktop Markdown editor with:

- a minimal toolbar (`New`, `Open`, `Save`, `Save As`, `Sample` | `Visual`,
  `Source`, `Split` | `Theme`) and a status bar (file, save state, words,
  characters, mode);
- Raasta as the only editor/renderer/highlighter (`RaastaEditor` from
  `@raasta/react`);
- four themes (GitHub Light, GitHub Dark, Night, Newsprint) built on Raasta's
  documented `--rst-*` variables;
- Tauri 2 shell with native file dialogs and file-system access;
- the required RTL/LTR sample document, bundled and loaded at startup.

### 1.2 Environment

| Component | Version |
| --- | --- |
| OS | Windows 10.0.26300 (x64), one machine |
| Node.js / npm | v24.13.1 / 11.21.0 |
| Rust | rustc 1.96.0 (ac68faa20 2026-05-25), cargo 1.96.0 |
| Tauri (crates) | tauri 2.13.1, tauri-build 2.8.1, tauri-plugin-dialog 2.9.0, tauri-plugin-fs 2.8.0, tao 0.38.1, wry 0.58.3, webview2-com 0.39.1 |
| Tauri CLI / JS APIs | @tauri-apps/cli 2.13.1, @tauri-apps/api 2.13.0, plugin-dialog 2.9.0, plugin-fs 2.8.0 |
| WebView2 runtime (desktop) | Microsoft Edge 159.0.4402.78 (`Edg/159.0.4402.78`) |
| Browser for measurements | Chromium 159 via Playwright (browser build of the same frontend) |
| React / Vite / TypeScript / Tailwind | react 19.3.1 / vite 8.4.6 / typescript 7.1.2 / tailwindcss 4.3.5 |
| Raasta | 1.0.0 — `@raasta/react`, `@raasta/core`, `@raasta/editor`, `@raasta/renderer`, `@raasta/source`, `@raasta/wysiwyg` (all 1.0.0) |
| Font | @fontsource-variable/vazirmatn 6.0.2 (bundled; Arabic + Latin subsets loaded) |

The measurements and functional checks in §2–§9 describe the 0.1.0 PoC on this
machine. The 1.0 update in §10.2 adds Linux build and launch smoke tests on
Ubuntu 26.04 x64 (WebKitGTK); performance was not re-measured on Linux.

### 1.3 Method

- **Browser build (production bundle, `vite preview`, `VITE_DEBUG_HOOK=1`)** —
  used for the DOM/RTL probes, math and table checks, theme checks and all
  performance measurements, driven by Playwright.
- **Desktop build (`markdown-studio.exe`, release, `--no-bundle`)** — launched
  as a real window and inspected through WebView2 remote debugging (CDP) and
  Windows UI Automation / window messages. Native dialogs were operated through
  keyboard input and window messages.
- **Final release build** — rebuilt without `VITE_DEBUG_HOOK`; confirmed the
  debug hook is absent (`"__markdownStudio" in window === false`).
- **Not done:** no measurement on Linux (the 1.0.0 update added Linux build and
  launch smoke tests only, §10.2); no long-duration/soak test; no multi-run
  statistics; no accessibility audit beyond the UIA tree dump.

---

## 2. Raasta integration verification

The Raasta repository and documentation were inspected **before** integrating:
the GitHub repository `ahmz1833/raasta` (`README`, `docs/INTEGRATION.md`,
`docs/CONTRACTS.md`, package manifests) and the documentation pages
`/docs/config/theming`, `/docs/editor/bidi`, `/docs/config/languages`.
Integration uses only documented APIs.

### 2.1 Packages and license

| Package | Version | License | Role in the app |
| --- | --- | --- | --- |
| `@raasta/react` | 1.0.0 | GPL-3.0-only | `<RaastaEditor>` React component and ref (controller) |
| `@raasta/core` | 1.0.0 | GPL-3.0-only | Types (`EditorController`, `EditorMode`, `EditorPreset`, `FeatureFlags`, `ChromeConfig`, `LayoutConfig`) and shared utilities |
| `@raasta/editor` | 1.0.0 | GPL-3.0-only | Engine (transitive, pulled by `@raasta/react`) |
| `@raasta/renderer` | 1.0.0 | GPL-3.0-only | Markdown → HTML rendering for preview (transitive) |
| `@raasta/source` | 1.0.0 | GPL-3.0-only | Source mode surface (CodeMirror 6) (transitive) |
| `@raasta/wysiwyg` | 1.0.0 | GPL-3.0-only | WYSIWYG surface (ProseMirror) (transitive) |

- **License finding:** every `@raasta/*` package is **GPL-3.0-only**. A product
  that ships Raasta must therefore be distributed under GPL-3.0-only (this
  project's `package.json`, `Cargo.toml` and README are set to GPL-3.0-only) or
  the vendor must offer a different license. This is a product/licensing
  decision that should be taken before building the full application.
- `@raasta/react` works with React 19.3.1 (the React in this project).
- No Raasta source file was modified, patched or forked.

### 2.2 Configuration used

All options in one place (0.1.0 path `src/components/Editor/EditorPane.tsx`; in
1.0 the same options live in `src/components/Editor/DocumentEditor.tsx`) and
`src/components/Editor/editorConfig.ts`.

| Option | Value | Verification / reason |
| --- | --- | --- |
| `preset` | `{ name: "studio", extends: "cms", mode: "wysiwyg" }` | The built-in default preset is WYSIWYG-only; `cms` is the documented built-in preset that exposes Visual, Source and Split together. Verified: all three modes render their own engine DOM. |
| `format` | `"md"` | Markdown (not MDX). |
| `locale` | `"en"` | Interface language for Raasta's own menus (bubble menu, slash menu, notices). App UI is English. |
| `contentLanguage` | `"fa-IR"` | Document language: spell check, pasted-text normalisation and direction of blocks without letters. |
| `dir` / `uiDir` | not set | Blocks with letters derive direction from their own text; no app-level `direction: rtl` is applied. |
| `features.modes` | `["wysiwyg", "source", "split"]` | All three modes are Raasta engines. |
| `features` (Markdown) | `gfmTables`, `taskLists`, `strikethrough`, `autolinks`, `math`, `codeBlocks` | Verified on the sample and probe documents. |
| `features` (split/source) | `scrollSync`, `sourceLineNumbers`, `sourceActiveLine`, `sourceWordWrap`, `sourceMonospace` | Verified: scroll sync works both ways; line numbers + active line + highlighting visible. |
| `chrome` | `toolbar: "none"`, `modeSwitcher: false`, `statusBar: false`, `bubbleMenu: true`, `slashMenu: true`, `outline: false`, `blockHandles: false` | The app provides its own minimal toolbar/status bar; Raasta's bubble and slash menus stay available. |
| `layout` | `height: "100%"`, `minHeight: "0"`, `maxHeight: "none"`, `contentMaxWidth: "var(--ms-content-width, 50rem)"`, `splitRatio: 0.5`, `splitCollapseWidthPx: 560`, `lineNumberPosition: "auto"`, `zoom: 1`, `lineSpacing: 1` | `contentMaxWidth` is theme-driven through a CSS variable. |
| `theme` | `"light"` / `"dark"` from the selected theme | Drives Raasta's `data-theme` and syntax palettes. |
| `value` / `onChange` | controlled document text | `onChange(value, controller)` fires on edits; `controller.isDirty()` drives dirty state. |
| `mode` / `onModeChange` | app state + callback | Toolbar buttons call `editor.setMode(next)`; UI state follows `onModeChange`. If Raasta refuses an unsafe switch it shows its own `.rst-notice[data-kind="mode-blocked"]` with a Force action (documented, not triggered by the sample or stress documents). |
| Controller methods used | `getValue()`, `setMode()`, `getMode()`, `isDirty()`, `markClean()`, `focus()` | Used by save/new/open, status bar and focus handling. |

### 2.3 Integration checks (all passed)

| Check | Result |
| --- | --- |
| Editor actually mounted and is Raasta | `.rst-editor[data-mode="wysiwyg"]` → `.rst-wysiwyg .ProseMirror`; Source → `.rst-source .cm-editor .cm-content`; Split → `.rst-split` with `.rst-split-source` + `.rst-split-preview > .rst-preview > .rst-content`. |
| Modes are real engines, not screenshots/static HTML | Source is a live CodeMirror 6 instance (editable, 27 rendered lines / 54 for the full sample, gutters, active line); Split preview is rendered by `@raasta/renderer`; Visual is ProseMirror. Edits made in one mode appear in the others. |
| Document preserved across modes | `getValue()` byte-identical before/after Visual→Source→Split→Visual (sample 1,863 chars; stress document 196,657 chars after two full rounds). |
| No fake fallbacks | The app contains no Markdown parser, renderer, highlighter or editor of its own; word/character counting is the only text processing it does. |
| Host CSS isolation | App document CSS is unlayered and wins over Raasta's `@layer raasta` without `!important` or source changes. |
| Theme variables | `--rst-*` set on `.rst-editor` per theme; computed colours verified per theme (`THEME_COMPATIBILITY.md` §6). |

---

## 3. Editor behaviour (observed)

| Behaviour | Observation |
| --- | --- |
| Startup | Bundled sample loads in Visual mode; title `test-document.md — Markdown Studio`; status `test-document.md · Sample document (not saved) · 258 words · 1,772 characters · Visual`; 36 top-level blocks, 11 `h2`. Same in the Tauri window. |
| Source mode | CodeMirror 6 with line numbers, active-line highlight, word wrap and syntax colours from the theme; editable. |
| Split mode | Source left, rendered preview right (panes 600 / 594 px at 1200 px width), scroll sync bidirectional (measured, §6.4). |
| Mode switching | Instant to the user on the sample document; toolbar state, `data-mode`, status bar label and `aria-pressed` all follow. |
| Undo | `Ctrl+Z` works in Visual mode; history is time-grouped (~500 ms): a fast 49-character burst was undone in two steps (48 chars, then the first character), after which the document was restored exactly and dirty became false / status `Saved`. |
| Dirty tracking | Any edit → title gets `●`, status `Unsaved changes`. `markClean()` after save resets both. Reverting an edit by undo back to the loaded text also cleared dirty (observed with the stress document after the complete undo). |
| Inline code typing | After typing a backtick-wrapped span, the `code` mark persisted for subsequent typing until toggled off (normal mark behaviour; verified in an earlier probe). |
| Enter in a list (Source mode) | Continuing a list with Enter produced the marker of the new line and a doubled prefix was observed at least once (`- - beta`) when the item text already began with `- ` — a CodeMirror markdown list-continuation quirk; content was correct after editing. |
| Direction override | `Ctrl+Shift+D` cycles automatic → forced opposite → forced natural → automatic; a forced block gains one leading LRM/RLM in the saved Markdown, and automatic removes it again (byte-identical original). |
| Opening a CRLF file | CRLF preserved in `getValue()` (`\r\n` retained, 91 chars, 3 blocks); file shown clean. Saving an LF file kept LF. |
| `force` notice | Raasta's documented mode-blocked notice (`.rst-notice[data-kind="mode-blocked"]`) was not triggered by any test document. |

### 3.1 Markdown fidelity findings

| Document element | Result |
| --- | --- |
| Headings, paragraphs, bold, italic, inline code, links, autolinks | Correct in all modes. |
| Bullet / ordered lists (incl. Persian items with ZWNJ and embedded English) | Correct; per-item direction (see RTL report). |
| Blockquotes | Correct; Persian blockquote RTL with the bar on the right, English LTR on the left. |
| GFM tables | Correct; editing a table in Visual re-serializes **all** rows and cells with aligned padding (`| موضوع           | Technology | وضعیت   |`), so cell spacing changes on save even in rows that were not edited. Cell content is preserved. |
| Fenced code blocks | Correct; rendered as an island in Visual (language label, copy button, CodeMirror editing, always LTR), as `.rst-code-block` in Split preview; python syntax highlighting present. |
| Math with `$…$` / `$$…$$` | Rendered by KaTeX in Visual (inline + display) and in Split preview, 0 KaTeX errors; round-trips byte-identically. |
| Math with `\(…\)` / `\[…\]` (as in the required sample) | **Not rendered** — shown as literal text in Visual and Split preview. Limitation, see §7. |
| Task lists, strikethrough | Enabled in features; no task-list/strikethrough item exists in the sample document, so only the feature flags were not exercised end-to-end. |
| Frontmatter, raw HTML, MDX, images | Not exercised by the sample. Raasta's contracts show islands for frontmatter/raw/MDX and the engine is mdast/remark based, but the PoC did not test them. |
| Paste normalisation | `normalizePersianOnPaste` is on by default with a Persian content language (documented: Arabic ye/kaf → Persian forms, repeated half-spaces collapsed, stray control characters removed). Not exercised in this PoC. |
| Unedited round-trip | Byte-identical through Visual → Source → Split → Visual (sample, stress document, math probe). |

---

## 4. RTL / LTR behaviour (summary)

Full data: [`RTL_TEST_RESULTS.md`](RTL_TEST_RESULTS.md).

- **Configuration:** `contentLanguage: "fa-IR"`; no application-level
  `dir="rtl"`; `html`, `body` and `.app` compute to `ltr`. Only Raasta's
  document surfaces carry direction.
- **Per-block direction** works as documented: Persian paragraphs, headings,
  list items and blockquotes are `dir="rtl"`; English ones are `ltr`; the
  mixed sentence `این برنامه با React، TypeScript و Tauri ساخته میشود.` is RTL
  with the Latin identifiers and the Persian comma in their natural places; a
  digits-only paragraph resolves to `ltr` (4.5 % RTL letters in
  `Mixed: React و TypeScript.` resolved to `ltr`, consistent with the >30 %
  rule).
- **Tables:** the table resolves `rtl` with right-to-left column order and
  per-cell direction (`موضوع`/`وضعیت` RTL, `Technology`, `React`, `Tauri`,
  `Raasta`, `Markdown` LTR).
- **Code blocks** are always LTR, left-aligned, with syntax highlighting.
- **Source mode:** CM content computes `rtl` for the mostly-RTL document,
  line numbers sit on the **right**, and each number is vertically aligned
  with its line (measured centre delta ≤ 0.1 px in the desktop app).
- **Split preview:** `.rst-content[dir="rtl"]`; blocks carry the same
  per-block directions; list containers inherit RTL while each `li` carries
  its own `dir`.
- **Caret/editing:** Home/End go to the visual edge of the paragraph in the
  reading order (RTL paragraph: Home at right x=928, End at left x=570);
  Shift+ArrowLeft selects the logical characters (`این`, `selectedChars: 3`,
  `dir: "rtl"`); `Shift+Space` inserts U+200C; `Ctrl+Shift+D` cycles block
  direction; `getSelectionInfo()` reports direction and active marks.
- **Limitation found:** the sample's `\(…\)` / `\[…\]` math is not recognised
  (see §7).

---

## 5. Desktop shell (Tauri 2) — build and runtime verification

### 5.1 Build

| Step | Result |
| --- | --- |
| Dependency resolution | `tauri` 2.13.1 etc. resolved (rsproxy mirror used on this network). `cargo-platform` was pinned from 0.3.5 to 0.3.3 because 0.3.5 requires rustc ≥ 1.97 and this machine has rustc 1.96.0 (`src-tauri/Cargo.lock` is part of the project). |
| First full release compile (`npx tauri build --no-bundle`, `VITE_DEBUG_HOOK=1`) | Success — `Finished release profile [optimized] target(s) in 5m 07s`; exe 12,799,488 bytes. |
| Final release build (`npx tauri build --no-bundle`, no debug hook) | Success — frontend `vite build` 1.89 s; Rust rebuild of the app crate 1m 28s; `EXIT: 0`; `src-tauri/target/release/markdown-studio.exe` (12.8 MB). |
| Installer bundling (`npx tauri build`, targets `all` → NSIS + MSI) | Success — app crate rebuild 1m 19s; NSIS `Markdown Studio_0.1.0_x64-setup.exe` 4.10 MiB and MSI `Markdown Studio_0.1.0_x64_en-US.msi` 5.20 MiB; `EXIT: 0` (see §5.4). |

### 5.2 Runtime verification (release exe, WebView2 159)

Each item was exercised in the real desktop window (CDP inspection of the
WebView + native dialog automation). Unless noted, "value" is
`editor.getValue()`.

| Check | Observed result |
| --- | --- |
| Launch | WebView at `http://tauri.localhost/`, title `test-document.md — Markdown Studio`, WebView2 159.0.4402.78. Sample auto-loaded — **pass**. |
| Initial state | `data-mode="wysiwyg"`, theme `github-light`, 36 blocks / 11 `h2`, Persian paragraph `dir="rtl"`, status `test-document.md · Sample document (not saved) · 258 words · 1,772 characters · Visual`; Vazirmatn Variable loaded (Arabic + Latin subsets, 16 px / 27.2 px computed on a Persian paragraph). |
| Final build has no debug hook | `"__markdownStudio" in window === false`, app still loads the sample. |
| Toolbar mode switches (sample, 1200×820 window) | Source: sync 173.5 ms, total 243.4 ms; 27 `.cm-line`, 28 gutter entries, gutter and content `direction: rtl`. Split: 85.0 ms sync / 205.9 ms total; preview 36 blocks, `dir="rtl"`, panes 600 px / 594 px. Visual: 46.4 ms sync / 116.8 ms total; 36 blocks. `getValue()` identical (1,863) after every switch; `aria-pressed`, `data-mode` and status label correct; dirty stays false. |
| Tauri fs scope (`fs:scope: [{ "path": "**" }]`) | `plugin:fs\|write_text_file` + `read_text_file` (via the real plugin code path) wrote and read back a UTF-8 file with a Persian filename at `C:\Users\Saeed\AppData\Local\Temp\ms-cdp\fs-probe-پارسی.md` outside the app directory, byte-for-byte. Also read 2,445 bytes of the project sample. **Pass** — the broad scope works for arbitrary absolute paths. |
| Open `.md` via native dialog | "Open Markdown document" dialog (Windows file dialog) → `open-me.md` selected → title `open-me.md — Markdown Studio`, `filePath` set, status `Saved`, 1,863 chars identical to the file, 36 blocks. **Pass.** |
| Open dialog cancel | Esc on the dialog → no change, no notice. **Pass.** |
| Open a CRLF file (Persian + mixed) | `open-me-crlf.md` → 3 blocks (`h1` ltr, Persian `p` rtl, `Mixed: React و TypeScript.` ltr), 15 words, 81 characters, CRLF preserved in value, clean. **Pass.** |
| Real typing + `Ctrl+S` (save to opened path) | Typed ` فارسیتست` (space + 9 letters + ZWNJ) character-by-character through the browser input pipeline into the first `h2`: heading became `1. Persian Content فارسیتست`; dirty true; title `● open-me.md — Markdown Studio`; status `Unsaved changes`; characters 1,772 → 1,782. `Ctrl+S` (trusted key event) wrote the file: dirty false, status `Saved`, title without `●`, no dialog. File on disk (2,465 bytes) equals the original file + that one insertion (1,873 code points, LF endings preserved, Persian UTF-8 bytes for the insertion incl. ZWNJ `E2 80 8C`). **Pass.** |
| `Save As` → native Save dialog | From that document: "Save Markdown document" dialog → `saved-as-test.md` written (identical content, 2,465 bytes); app switches `fileName`/`filePath` to the new path, status `Saved`. **Pass.** |
| `Save` on a document with no path (sample) | Native Save dialog appears → `saved-from-sample.md` written, 2,445 bytes, text identical to the bundled sample; status `Saved`, title updated. **Pass.** |
| `New` | Empty document, `Untitled.md`, `origin: "new"`, 0 words / 0 characters, status `New document (not saved)`, Visual mode. Typing `Draft line` → value `Draft line`, dirty true. **Pass.** |
| Discard confirmation (dirty → Open) | Native TaskDialog, title `Markdown Studio`, text `You have unsaved changes in this document. Discard them?`, buttons `Discard changes` / `Cancel`. Choosing `Discard changes` opens the file dialog. **Pass.** |
| Discard confirmation → cancel file dialog | After `Discard changes`, cancelling the Open dialog leaves the unsaved draft untouched (`Draft line`, dirty true, no notice). **Pass.** |
| Dirty → Sample | Confirmation appears; `Discard changes` loads the sample (1,863 chars, clean, `Sample document (not saved)`). **Pass.** |
| Close guard (dirty) | `WM_CLOSE` on the window → TaskDialog `Markdown Studio`: `You have unsaved changes. Close without saving?` with `Close without saving` / `Cancel`. `Cancel` → dialog closes, window stays open, document still dirty. `Close without saving` → window destroyed, process exits, WebView gone. **Pass.** |
| Close (clean) | `WM_CLOSE` with no unsaved changes → window closes immediately, no dialog. **Pass.** |
| Native dialog automation note | Synthesised mouse clicks did not reach a non-foreground TaskDialog from the test shell; the confirmation buttons were driven with the documented `TDM_CLICK_BUTTON` window message and the file dialogs with keyboard input. This is a test-automation detail, not an app defect — manual clicks and keyboard work normally. |
| Error surface | `runFileTask` shows a dismissible `role="alert"` banner for failed operations; no failure occurred during the tests (no notice was ever shown). |

### 5.3 Accessibility tree (observed)

The WebView2 UI Automation tree of the window exposed the toolbar
(`Main toolbar` with buttons New/Open/Save/Save As/Sample, group
`Editing mode` with Visual/Source/Split, combobox `Theme`), a `Document`
(`RootWebArea`) containing an `Edit [Editor]`, lists with list items, a `Table`
with data items per cell, hyperlinks for links, a combobox `Language` + button
`Copy` + `Edit [Code block]` for the code block, and the `Status bar` texts.
Persian strings appear in the tree (the `?` glyphs in the captured console
output were the PowerShell console's code page, not the app).

### 5.4 Installer bundling

`npx tauri build` (default targets `all` on Windows → MSI + NSIS) was run
on the project. Exit code `0`.

| Item | Observation |
| --- | --- |
| Frontend | `vite build` completed in 1.22 s; then the app crate was rebuilt for bundling (`Finished release profile [optimized] target(s) in 1m 19s`). |
| MSI (WiX) | Bundler verified and downloaded `wix314-binaries.zip` from `github.com/wixtoolset/wix3` (wix3141rtm), ran `candle` on `target/release/wix/x64/main.wxs` and `light`, produced `src-tauri/target/release/bundle/msi/Markdown Studio_0.1.0_x64_en-US.msi` — **5.20 MiB (5,451,776 bytes)**. |
| NSIS | Bundler downloaded `nsis-3.13.zip` (`github.com/tauri-apps/binary-releases`) and `nsis_tauri_utils.zip` (v0.6.1, `github.com/tauri-apps/nsis-tauri-utils`), ran `makensis`, produced `src-tauri/target/release/bundle/nsis/Markdown Studio_0.1.0_x64-setup.exe` — **4.10 MiB (4,298,481 bytes)**. |
| Final binary | `src-tauri/target/release/markdown-studio.exe` — 12,799,488 bytes (patched with bundle type information during bundling). |
| Network | First bundling run requires access to the three GitHub release assets above (hashes are validated by the bundler). |
| Not verified | The installers were **produced but not installed or launched** — the functional runtime tests in §5.2 were run against the unpackaged `markdown-studio.exe` from the same build. Installation behaviour (install path, Start-menu shortcut, WebView2 bootstrap, uninstall) is therefore unverified. |

### 5.5 Platform compatibility

- **Windows:** built, launched and functionally verified on Windows 10 build
  26300 with WebView2 159 (see §5.2).
- **Linux (Ubuntu/Kubuntu):** **not executed for the 0.1.0 PoC** — no Linux
  machine was available for this evaluation. Nothing in the app is
  Windows-specific (Tauri 2, the Tauri dialog/fs plugins and the frontend are
  cross-platform), and README gives the Tauri 2 prerequisites and build
  commands, but Linux behaviour (WebKitGTK rendering of RTL, font loading,
  native dialogs) was unverified at that point. The 1.0.0 update built and
  smoke-tested Linux packages on Ubuntu 26.04 x64 (§10.2); Linux performance
  and automated native-dialog checks remain unverified.
- The frontend also runs in a plain browser with a fallback file path
  (`<input type=file>` / download) that was used for most automated checks.

---

## 6. Performance (actual observations)

**Method.** Production web build (`npm run build`, `VITE_DEBUG_HOOK=1`) served
by `vite preview` and driven by Playwright in Chromium 159 on the machine in
§1.2, other applications running. **One run per measurement**, no warm-up
iterations beyond those named, rounded to 0.1 ms. The desktop app uses the same
production frontend and the same Chromium engine family (WebView2 159); its
sample-document mode switches were also timed (§5.2: 0.12–0.24 s) but the
large-document numbers below were **not** re-measured inside the desktop
window.

### 6.1 Documents

| Document | Size | Lines | Characters | Words | Structure |
| --- | --- | --- | --- | --- | --- |
| `sample-documents/test-document.md` | 2,445 bytes | 91 | 1,863 (1,772 excl. line breaks) | 258 | 11 `h2`, 36 blocks |
| `sample-documents/stress-5000-lines.md` | 255,275 bytes | 5,001 | 196,657 (191,657 excl. line breaks) | 27,878 | 129 `h2` |

### 6.2 Opening the 5,000-line document (Visual mode)

| Stage | Time |
| --- | --- |
| File read (fs) | 6.3 ms |
| Read → editor mounted and rendered (36 ms rAF-based wait) | ≈ 3,238 ms |
| **Total read → ready** | **3,246.2 ms** |

Loaded clean (`dirty: false`), value length exact (196,657), 129 `h2` rendered.

### 6.3 Mode switching on the 5,000-line document

`ed.setMode(mode)`; *sync* = duration of the call itself; *total* = until the
mode-specific DOM exists and two animation frames have passed.

| Switch | Round 1 (first switch after load) sync / total | Round 2 (warm) sync / total |
| --- | --- | --- |
| Visual → Source | 690 ms / 770 ms | 474 ms / 515 ms |
| Source → Split | 1,858 ms / 2,007 ms | 1,570 ms / 1,717 ms |
| Split → Visual | 2,964 ms / 3,221 ms | 2,890 ms / 3,139 ms |

After both rounds `getValue()` was identical to the original (196,657 chars,
129 `h2`). In the desktop app on the **sample** document the same switches via
the toolbar took 243 ms / 206 ms / 117 ms (§5.2).

### 6.4 Typing and scroll sync

| Test | Result |
| --- | --- |
| Typing 49 chars (`The quick brown fox jumps over the lazy dog 01234`) into the first `h2` of the **5,000-line** document, Visual mode, `keyboard.type(text, {delay: 0})` | Wall 5,310 ms; 98 rAF gaps: avg 53.9 ms, p95 100.1 ms, max 550.2 ms. Text appended correctly; dirty true; length 196,706. |
| Undo after that burst | 1st `Ctrl+Z` removed 48 chars (left `T`, time-grouped history); 2nd `Ctrl+Z` restored the exact original (196,657), dirty false, status `Saved`, title without `●`. |
| Same typing test on the **sample** document (baseline) | Wall 442 ms; 26 rAF gaps: avg 16.6 ms, p95 16.8 ms, max 16.8 ms (≈ 60 fps — smooth). Undo restored 1,863 / clean. |
| Scroll sync, Split mode, **5,000-line** doc | Source scroller → 6,168 px ⇒ preview scroller → 7,331.2 px (4.39 % → 4.11 % of scroll height 141,079 / 178,455). Preview → 40,000 px (22.51 %) ⇒ source → 32,066 px (22.86 %). Bidirectional; proportional, not line-exact. |
| Desktop (Tauri) sample, Source → Visual → Split, typing | Not separately benchmarked; sample mode switches measured (see above). |

For contrast, the same tests on the **dev server build** (unminified, React
StrictMode) were much slower: Visual→Source 746.1 ms sync / 2,007.1 ms total;
Source→Split 1,964.9 / 4,795.1 ms; Split→Visual 3,279.5 / 5,810 ms (warm:
609.2 / 1,191.4, 1,869 / 4,636.4, 2,983.4 / 5,603.5); typing 50 chars: wall
2,879 ms with only 2 animation frames (avg gap 1,011.8 ms, max 1,013.4 ms).
Always evaluate Raasta with a production build.

### 6.5 Bundle size

- Main JS chunk `dist/assets/index-Bg_9wOeX.js`: **2,766.73 kB (gzip 867.37 kB)**;
  Vite emits the "chunks larger than 500 kB" warning.
- CSS `dist/assets/index-BJfLJKeG.css`: 26.4 kB.
- `dist/assets/` holds 224 files: the main chunk plus many lazily loaded
  chunks (syntax grammars, diagram/Mermaid variants, KaTeX fonts, Vazirmatn
  subsets).
- Desktop executable without installers: **12.8 MB**
  (`src-tauri/target/release/markdown-studio.exe`).
- Cold start of the desktop app was not timed with a stopwatch; from launch to
  the sample being visible was a few seconds in manual use, including WebView2
  start-up.

### 6.6 Interpretation

- The sample document is fluid: ≈60 fps typing, sub-250 ms mode switches even
  in the desktop WebView.
- A 5,000-line (≈255 KB) document is **usable but not comfortable**: opening
  takes ≈3.2 s; Source is reachable in ≈0.5 s; Split and Visual re-parse the
  whole document on every switch (≈1.6–1.7 s and ≈2.9–3.1 s); typing in Visual
  has an average frame gap of ≈54 ms (vs 16.6 ms baseline) with a worst gap of
  ≈0.55 s in a 49-character burst. Because the measurements are single runs,
  treat ±10–20 % as noise; the order of magnitude is the finding.
- Everything that is slow scales with document size and is dominated by
  re-parsing/serialising the full document (a fresh ProseMirror document for
  Visual; a full re-render for Split preview).

---

## 7. Known limitations and failures

1. **Math delimiters `\(…\)` / `\[…\]` are not supported by Raasta 1.0.0.**
   The required sample document writes `\(E = mc^2\)` and
   `\[ P(A|B) = \frac{…}{…} \]`. Raasta renders `$…$` / `$$…$$` math with KaTeX
   (verified: 3 formulas, 0 errors, byte-identical round-trip) and shows the
   `\(…\)` / `\[…\]` forms as literal text. The sample was **not** changed; the
   limitation is reported here and in `RTL_TEST_RESULTS.md` §7.
2. **Large-document performance** (§6): 5,000 lines → ≈3.2 s open, 0.5–3.1 s
   mode switches, typing frame gap ≈54 ms average. No large-document mode or
   lazy parsing was found among the inspected options; `zoom`, `lineSpacing`
   exist but do not affect parsing cost.
3. **Table re-serialisation:** editing a table in Visual re-aligns every cell
   of the table with padding (content preserved, whitespace changes across the
   whole table).
4. **Source-mode list continuation quirk:** a doubled marker (`- - beta`) was
   observed once when continuing a list whose text already started with `- `.
5. **Undo grouping ≈500 ms:** a rapid typing burst is undone in chunks, not
   character-by-character (standard time-grouped history; a two-step undo was
   needed for a 49-character burst).
6. **Forced direction writes invisible characters:** `Ctrl+Shift+D` adds one
   LRM/RLM at the start of the block to the saved Markdown (documented and
   intentional); automatic mode removes it.
7. **Typora themes cannot be imported as-is** — see `THEME_COMPATIBILITY.md`.
   The four themes are original CSS for Raasta's documented theming API.
8. **Linux is unverified** for the 0.1.0 PoC (§5.5); packaging and launch
   smoke tests were added in 1.0.0 (§10.2), while Linux performance and native
   dialog checks remain unverified.
9. **Broad fs scope:** the capability grants `fs:scope` `**` because the native
   dialog can return any path; acceptable for a PoC, should be narrowed for
   production. CSP is `null` in `tauri.conf.json`.
10. **No search/replace UI, outline, tabs, autosave, recent files, export/PDF,
    preferences dialog** — out of scope for the PoC; Raasta provides some of
    these as own features/options (e.g. its outline, `.rst-notice` force
    action) that were disabled to keep the UI minimal.
11. **Frontend bundle weight:** 2.77 MB main chunk (867 kB gzip) + many lazy
    chunks, driven by Raasta's grammars (CodeMirror/Lezer languages, KaTeX,
    diagram support, mdast/remark).

---

## 8. Recommendations for the full application

1. **Use Raasta as the core engine — with eyes open on licensing and large
   documents.** Technically it delivered every required editing mode, true
   WYSIWYG editing, Source with highlighting/line numbers, Split with scroll
   sync, per-block RTL/LTR handling and clean round-tripping on the realistic
   sample. Two areas need a decision:
   - **License:** all `@raasta/*` packages are GPL-3.0-only. Either ship
     Markdown Studio under GPL-3.0-only or obtain a different license from the
     Raasta author.
   - **Large-document performance:** 5,000 lines is the edge of comfortable.
     Before a full app, (a) check newer Raasta releases for large-document or
     incremental-parse work, (b) open large files in Source mode by default,
     (c) debounce/queue mode switches and show a busy indicator, or
     (d) contribute/virtualise the full-document re-parse upstream. Avoid
     switching to Visual on every launch for big files.
2. **Math delimiters:** the mismatch between `\(…\)`/`\[…\]` and Raasta's
   `$…$`/`$$…$$` is a fidelity risk for users' existing documents. Options:
   request upstream support for the LaTeX-style delimiters; or, at file open,
   detect and keep them (no silent rewrite) while offering a one-click
   conversion; never rewrite on save without telling the user.
3. **Preserve Markdown formatting:** to avoid table re-padding surprises,
   either expose a Raasta serializer option if one is documented for compact
   tables, or tell the user that tables are normalised when edited in Visual
   mode (Typora has a similar behaviour). Re-check the `- - ` list quirk
   against the current release and report upstream with a reproduction.
4. **File layer hardening for production:** replace the broad `fs:scope: **`
   with dynamic scopes granted on dialog result (Rust side
   `FsExt::fs_scope().allow_file/allow_directory`) or dedicated Rust commands
   that do the read/write after a dialog; enable a real CSP; store preferences
   (theme, last folder) in the app config directory via Tauri instead of
   `localStorage` if a filesystem-backed profile is wanted; consider
   `tauri-plugin-persisted-scope` for recent files.
5. **Installer and CI:** keep `--no-bundle` for local checks; build real
   installers in CI on Windows (NSIS/MSI) and Linux (deb/rpm/AppImage) where
   the bundler downloads and packaging tools are available; add an
   end-to-end smoke test of the kind used in §5.2 (launch exe → CDP →
   open/type/save/close). 1.0.0 added Windows NSIS and Linux AppImage/deb
   builds plus launch smoke tests (§10.2); CI automation is still missing.
6. **Linux verification:** run the RTL document and themes on WebKitGTK
   (Ubuntu 24.04) — bidi layout, font fallback (Vazirmatn), CodeMirror line
   numbers on the right, and the native GTK dialogs must be checked there
   before claiming Linux support. Partially addressed in 1.0.0: packages build
   and launch on Ubuntu 26.04 x64 and render a Persian/English document
   (§10.2); theme-by-theme checks, native GTK dialogs and large-document
   performance on WebKitGTK are still to be checked.
7. **Expose Raasta features that fit a minimal Typora-like app** rather than
   writing them: find/replace (CodeMirror search is already in the engine
   dependencies), outline/quick-open as an optional panel, export/print,
   and Raasta's force mode switch notice action. Keep the app's own UI minimal.
8. **Theming:** the token approach (`--ms-*` chrome + `--rst-*` per theme, one
   CSS file per theme) scales; keep Typora themes as *visual references* only.
   If pixel-parity with Typora themes is a goal, budget for per-theme CSS in
   Raasta's DOM contract, not theme import.

---

## 9. Is Raasta suitable as the core editor for Markdown Studio?

**Yes for editing capability; conditionally for large documents and after a
licensing decision.**

What works, verified in the running app (browser and Tauri desktop):

- Raasta 1.0.0 is a genuine, complete Markdown editor engine: real WYSIWYG
  (ProseMirror), real Source mode (CodeMirror 6, highlighting, line numbers,
  word wrap), real Split mode with bidirectional scroll sync, all sharing one
  document that round-trips byte-identically when untouched.
- Mixed Persian/English content is handled per block, including mixed
  sentences, lists, blockquotes, tables (per-cell direction), inline code,
  code blocks (always LTR), ZWNJ insertion, direction override and RTL-aware
  caret/selection — without forcing direction on the application.
- Its theming API (`--rst-*` on `.rst-editor` + `@layer raasta`) allowed four
  distinct themes and Typora-style document typography with no `!important`
  and no fork.
- It integrated cleanly into Tauri 2 + React 19 + TypeScript + Vite 8; the
  desktop app builds, launches, auto-loads the sample, and its native file
  dialogs, file reads/writes (UTF-8, Persian, CRLF), unsaved-change guards and
  close guard all work.

What does not work or needs attention:

- The required sample's `\(…\)` / `\[…\]` math is **not rendered** by Raasta
  1.0.0 (it renders `$…$` / `$$…$$` instead).
- A 5,000-line document opens in ≈3.2 s, switches modes in 0.5–3.1 s and types
  at ≈54 ms average frame gap in Visual — usable, not fluid. The sample
  document is fluid at ≈60 fps.
- Table re-serialisation changes whitespace across edited tables; minor undo
  grouping and source-list quirks exist; Typora themes are not importable.
- GPL-3.0-only licensing of Raasta propagates to the product unless licensed
  otherwise.
- Linux was not tested in this 0.1.0 evaluation; the 1.0.0 update adds Linux
  package builds and launch smoke tests (§10.2).

---

*Report compiled from measurements and observations on the machine described in
§1.2. Raw observation scripts were run only for verification and are not part
of the repository; the commands to reproduce the browser measurements are the
debug hook (`window.__markdownStudio.getEditor()`) with
`VITE_DEBUG_HOOK=1 npm run build && npm run preview`.*

---

## 10. 1.0 update (2027-01-01)

Markdown Studio 1.0 builds on the Raasta evaluation above with the complete
application described in [`../ARCHITECTURE.md`](../ARCHITECTURE.md). This
section records what was re-verified for 1.0 and what in this report is now
outdated.

### 10.1 What is still true

- **Raasta 1.0.0 remains the only editor/renderer/highlighter.** The preset
  (`{name:"studio", extends:"cms", mode:"wysiwyg"}`), `format="md"`,
  `locale="en"`, `contentLanguage="fa-IR"`, the GFM/table/task-list/math/raw
  HTML pipeline flags and the documented theming/layout approach are unchanged;
  they now live in `src/editor/editorConfig.ts` and
  `src/components/Editor/DocumentEditor.tsx`.
- **Math delimiters:** `$…$` / `$$…$$` render; `\(…\)` / `\[…\]` from the
  sample are not rendered by Raasta 1.0.0. 1.0 additionally characterises the
  re-serialisation normalisations in `src/lib/markdown.test.ts`: tables are
  re-written canonically (`|---|---|` → `| - | - |`, cells padded), escaped
  `\(…\)` loses its backslash (`Inline \(E = mc^2\)` → `Inline (E = mc^2)`), a
  blank line after a `$$` block may be dropped, and the pipeline is idempotent.
  The sample document itself was not changed in 1.0.
- **RTL/LTR behaviour** is documented in [`RTL_TEST_RESULTS.md`](RTL_TEST_RESULTS.md);
  the per-block direction results and the math limitation are unchanged.

### 10.2 What changed in 1.0

- **Themes:** a fifth built-in theme (**Academic**) was added; a controlled
  Typora CSS adapter (`src/themes/themeAdapter.ts`) now imports/authored custom
  `.css` themes with scoping, selector mapping, token synthesis and
  sanitisation (the PoC conclusion "Typora themes are not importable" is
  superseded by this adapter; see [`THEME_COMPATIBILITY.md`](THEME_COMPATIBILITY.md)).
  Two adapter defects found during testing were fixed: declarations inside
  transformed style rules are kept (only containers lose them), and
  declaration sanitisation iterates a copied node list so a removed `behavior`
  declaration cannot let a following `expression(...)` through.
- **Filesystem security:** the Tauri fs plugin and its capability were removed.
  Document, image, settings, session, recovery and theme file access now goes
  through 21 validated commands in `src-tauri/src/lib.rs` with atomic writes and
  extension/name/size checks.
- **Documents:** multi-tab sessions, external-change polling, conflict
  resolution, crash-recovery snapshots, auto-save, recent files, file-association
  launch and single-instance forwarding (see `ARCHITECTURE.md` §4).
- **Interface:** new menu bar, toolbar, tab strip, sidebar (Outline / Files /
  Search), status bar, command palette (46 commands), settings modal and
  editable shortcuts. The PoC components `ThemeSelector` and `EditorPane` no
  longer exist (the editor is hosted in `DocumentEditor.tsx`); the PoC
  single-document UI and screenshots describe 0.1.0 only.
- **Tests:** 100 Vitest unit tests (`npm test`) and 12 Rust tests
  (`cargo test` in `src-tauri`) pass; `npm run typecheck` and `npm run build`
  pass. The same frontend tests, typecheck, production build and
  `cargo test --release` (12 tests) also pass on Linux.
- **Windows build (verified 1.0.0):** `npm run tauri build` finished with exit
  code 0, producing `src-tauri/target/release/markdown-studio.exe` and the NSIS
  installer `src-tauri/target/release/bundle/nsis/Markdown Studio_1.0.0_x64-setup.exe`
  (4.76 MiB), with `file-icon.ico` present as a bundled resource next to the
  exe. Windows bundling is NSIS-only (`tauri.windows.conf.json`); no MSI is
  produced. The built release exe was launch-smoke-tested: it started without
  crashing, stayed running for at least 5 seconds (38 MB working set) and
  created `%APPDATA%\com.markdownstudio.app\session.json`.
- **Linux build (verified 1.0.0):** on Ubuntu 26.04 x64,
  `npx tauri build --bundles appimage,deb` finished with exit code 0,
  producing `src-tauri/target/release/markdown-studio` (17,257,040 bytes), the
  Debian package `src-tauri/target/release/bundle/deb/Markdown Studio_1.0.0_amd64.deb`
  (7,537,676 bytes / 7.19 MiB) and the AppImage
  `src-tauri/target/release/bundle/appimage/Markdown Studio_1.0.0_amd64.AppImage`
  (91,089,400 bytes / 86.87 MiB). The `.deb` depends on `libwebkit2gtk-4.1-0`
  and `libgtk-3-0`, installs `file-icon.ico` and the `gstreamer-1.0` asset
  plugin under `/usr/lib/Markdown Studio/`, a `.desktop` entry
  (`Exec=markdown-studio %F`, `MimeType=text/markdown`) and hicolor icons.
  Because the build host is Ubuntu 26.04 (glibc 2.43), the executable requires
  `GLIBC_2.39` and the libraries bundled into the AppImage require
  `GLIBC_2.43`; the `.deb` is usable on glibc 2.39+ systems, while the AppImage
  targets glibc 2.43+ systems.
- **Linux launch smoke test (verified 1.0.0):** the release executable, the
  payload extracted from the `.deb` and the AppImage (both directly with FUSE
  and with `APPIMAGE_EXTRACT_AND_RUN=1`) started on X11/WebKitGTK, opened a
  Markdown file passed on the command line (window title
  `smoke-test.md — Markdown Studio`), created
  `~/.local/share/com.markdownstudio.app/session.json`, and rendered a
  Persian/English document (heading, list, code block) correctly in the
  Visual editor. The system `text/markdown` MIME globs map `.md`, `.markdown`
  and `.mkd` (not `.mdown`), so `.mdown` file association is Windows-only.
- **Not re-measured / not verified in 1.0:** the PoC performance numbers in §6
  were not re-run on either Windows or Linux; Linux was build- and
  launch-smoke-tested only (no theme-by-theme check, native GTK dialog
  automation or performance measurement on WebKitGTK); the Windows and Linux
  installers were built but not executed through an install/uninstall cycle
  in this update.
