# Changelog

All notable changes to Markdown Studio are documented here.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/)
and the project uses [Semantic Versioning](https://semver.org/).

## [1.0.0] — 2027-01-01

First complete release, replacing the single-document proof of concept
(0.1.0). Markdown Studio is now a multi-document, Typora-inspired desktop
Markdown editor with first-class Persian/English RTL/LTR support for Windows
and Linux.

### Added

**Editing**
- Three editing modes — Visual (WYSIWYG, default), Source (CodeMirror 6) and
  Split (source + live preview with scroll sync and adjustable divider) — with
  per-document mode and cursor line preserved across switches and tabs.
- Mode switching through toolbar, View menu, command palette and
  `Ctrl+Alt+P` cycle.
- Formatting commands: paragraph style, headings 1–6, bold, italic,
  strikethrough, inline code, link, image, table, code block, math block,
  inline math, bulleted/numbered/task lists, blockquote, horizontal rule.
- Markdown pipeline (Raasta 1.0.0) with GFM tables, task lists, strikethrough,
  autolinks, fenced code highlighting, KaTeX `$…$` / `$$…$$` math, Mermaid
  diagrams, footnotes, TOC, callouts, front matter and sanitised raw HTML.

**Documents and files**
- Multiple tabs with per-tab content, path, dirty state, encoding metadata,
  mode, cursor line and recovery state.
- New, Open (multi-select), Save, Save As, Close Tab, Exit, Open Recent (with
  configurable limit and Clear Recent), drag-and-drop of Markdown files.
- Windows file associations (`.md`, `.markdown`, `.mdown`, `.mkd`) and
  single-instance forwarding of files opened from Explorer.
- UTF-8 reading with rejection of invalid bytes; UTF-8 BOM detection and
  restoration; LF/CRLF/CR detection and restoration on save.
- External modification detection (2.5 s polling of timestamp/size) with a
  review dialog (Save As…, Reload from Disk, Keep My Version, Cancel), missing
  file handling, and a pre-save overwrite guard.
- Unsaved-change prompts on tab close and application exit (Save / Don't Save
  / Cancel); guard against saving over a file already open in another tab.

**Auto-save and crash recovery**
- Always-on crash-recovery snapshots of dirty documents in the app-data
  `recovery/` folder, with status-bar indicator
  (`Unsaved · recovery snapshot saved`).
- Recovery dialog on startup listing snapshots with previews: Recover or
  Discard; recovery never overwrites files until the user saves.
- Optional auto-save (5–600 s interval) for documents with a path.
- Session restore on start (default on) with mode, cursor line and conflict
  checking against the disk; dirty session work is preserved as recovery when
  session restore is disabled.

**Interface**
- New Typora-like layout: compact menu bar (File, Edit, Format, View, Help),
  formatting toolbar with paragraph selector, mode switch, sidebar toggle,
  theme selector and Settings; tab strip with dirty dots and middle-click
  close; sidebar hidden by default; slim status bar.
- Status bar with save state, `BOM` indicator, cursor line, word / character /
  line counts, editing mode, encoding and line endings, and document name.
- Sidebar panels: Outline (heading navigation), Files (Open Documents +
  Recent), Search across open documents with highlighted matches.
- Command palette (`Ctrl+Shift+P`) listing all 46 commands.
- Settings modal with six sections: Appearance, Typography, Editor, Files,
  Custom Themes, Shortcuts.
- Keyboard Shortcuts window (`F1`), About window, notice toasts, promise-based
  confirmation dialogs, and an empty-state view.

**Themes and typography**
- Five built-in themes: GitHub Light (default), GitHub Dark, Night, Newsprint
  and the new **Academic** theme.
- Token architecture separating document (`--ms-doc-*`, `--rst-*`) and
  application chrome (`--ms-*`) styling; interface colours can match the
  theme's polarity or be forced light/dark; optional custom reading width
  (32–80 rem).
- **Custom Typora-style CSS themes**: import a `.css` file (copied into the
  app's `themes/` folder, original untouched) or author a theme in Settings →
  Custom Themes. CSS is compiled by a controlled adapter that scopes rules to
  the theme, maps Typora selectors/classes to Raasta equivalents, synthesises
  design tokens from Typora variables, strips unsafe constructs (`@import`,
  `@font-face`, `expression()`, `behavior`, external URLs) with warnings, skips
  root/`#write` typography so Settings stays authoritative, and reports syntax
  errors gracefully.
- Configurable Persian, English and Code fonts with bundled offline defaults
  (Vazirmatn, Inter, JetBrains Mono — SIL OFL) and installed system font
  selection (desktop); base font size, line height and per-language/code size
  scales.

**Images and files**
- Insert local images via dialog, drag-drop or paste; preview local images as
  data URLs; 30 MB limit; unique asset names.
- Two strategies: copy into an assets folder (default `assets`, relative or
  absolute path) with relative links, or link the original with a relative
  path; relative links are never converted to absolute paths.

**Settings, shortcuts, storage**
- JSON settings in the Tauri app-data directory (`settings.json`), validated
  and clamped on load (`coerceSettings`); JSON session (`session.json`);
  recovery snapshots (`recovery/<id>.json`); custom themes (`themes/*.css`);
  all writes atomic.
- Editable shortcuts for every command with capture UI, conflict detection
  (`Already used by "…".`), rules for modifier/function keys and reserved
  keys, reset per command and reset all.
- Browser development fallback using `localStorage` and file inputs/downloads.

**Branding**
- New application icon/logo (all Tauri icon sizes, favicon, touch icon, menu
  logo) from the supplied vector-style logo.
- New "Markdown Document" file-association icon (`icons/file-icon.ico`),
  bundled as a resource and registered by the NSIS installer hook
  (`nsis/hooks.nsh`).

**Security**
- Removed the Tauri filesystem plugin and all fs capabilities; all file
  access now goes through validated Rust commands (Markdown extension checks,
  strict recovery ids, strict theme names, image size/name checks, atomic
  writes).
- Capabilities limited to window title/minimize/close/destroy and native
  dialogs; strict CSP (`script-src 'self'`, `object-src 'none'`,
  `frame-src 'none'`); external links restricted to `https:`, `http:`,
  `mailto:` and opened via the OS browser; custom CSS sanitised before
  injection; no shell access.

**Packaging and docs**
- Windows build: portable `markdown-studio.exe` and NSIS installer
  `Markdown Studio_1.0.0_x64-setup.exe` (4.76 MiB, verified on Windows 10
  0.26300 x64).
- Linux build: AppImage `Markdown Studio_1.0.0_amd64.AppImage` (86.87 MiB) and
  Debian package `Markdown Studio_1.0.0_amd64.deb` (7.19 MiB), built from
  `tauri.linux.conf.json` and verified on Ubuntu 26.04 x64 (glibc 2.43
  baseline; see Known issues).
- Documentation set: `README.md`, `ARCHITECTURE.md`, `DEVELOPMENT.md`,
  `USER_GUIDE.md`, `CHANGELOG.md`, updated `docs/THEME_COMPATIBILITY.md` and
  release notes added to `docs/TECHNICAL_EVALUATION.md` and
  `docs/RTL_TEST_RESULTS.md`.

**Tests**
- 100 Vitest unit tests across 13 files covering paths, key combinations,
  text/line endings, text statistics, outline, extensions, Markdown
  round-trip/characterisation (sample and 5,000-line stress documents),
  settings coercion, store helpers, commands/shortcuts, custom theme adapter,
  theme service and session/recovery services.
- 12 Rust unit tests for command validation, atomic writes, encodings, theme
  import and launch arguments.
- Linux release smoke test on Ubuntu 26.04 x64: `npm test`, `npm run typecheck`,
  `npm run build` and `cargo test --release` pass; the release executable, the
  `.deb` payload and the AppImage (FUSE and `--appimage-extract-and-run`) start
  in WebKitGTK, open a Markdown file passed on the command line and render
  Persian/English content in the editor.

### Fixed

- **Custom theme adapter dropped declarations inside style rules.** A
  transformation step removed every declaration in transformed rules, leaving
  only synthesised tokens active. Declarations are now kept on style rules and
  only stripped from containers such as `:root`.
- **Unsafe CSS values could survive sanitisation.** Removing a declaration
  while iterating the live node list skipped the following declaration (for
  example `width: expression(...)` after `behavior`). Sanitisation now
  iterates a copied node list.
- **Windows backslash absolute paths were not recognised**
  (`C:\Docs\a.md`), causing wrong asset path resolution; the absolute-path
  check now accepts both path separators.
- **Incomplete key combinations parsed incorrectly** (`Mod+` became the key
  `Mod`); combination parsing now rejects empty segments, trailing modifiers
  and non-modifier keys before the final key.
- **Confirm dialogs could be covered by other modals**; `ConfirmDialog` now
  renders last (on top of every other modal).
- **Custom theme list buttons had no accessible names**; Edit/Delete buttons
  now carry `aria-label` and `title` text with the theme file name.
- Various early 1.0 development fixes: theme name validation, recovery payload
  repair from storage keys, session sanitisation of invalid/duplicate
  documents, and safe fallbacks when settings/session JSON is corrupt.

### Changed

- Architecture moved from the single-document PoC to the store/actions/runtime
  design described in `ARCHITECTURE.md`; former PoC components
  (`ThemeSelector`, `EditorPane`, single-document state) were replaced.
- Theme selection moved from `localStorage["markdown-studio.theme"]` alone to
  persisted settings plus the cached key used by the pre-paint script
  (`public/theme-init.js`).
- `tauri.conf.json` no longer grants filesystem permissions; window close is
  handled by the frontend guard before `destroy`.

### Known issues / limitations

- Math delimiters `\(…\)` / `\[…\]` are not recognised by Raasta 1.0.0 (use
  `$…$` / `$$…$$`); Visual-mode re-serialisation normalises `\(…\)` to `(…)`.
- Visual-mode serialisation normalises table delimiter rows to `| - |` and
  pads table cells, and may collapse a blank line after a `$$` block. Content
  is preserved; Source-mode text is saved verbatim.
- Very large documents (5,000 lines) are slow in Visual mode; see
  `docs/TECHNICAL_EVALUATION.md`.
- Linux desktop entries use the shared `text/markdown` MIME type, which maps
  `.md`, `.markdown` and `.mkd`; `.mdown` file association is installed by the
  Windows installer only.
- Linux packages are built on Ubuntu 26.04 x64 (glibc 2.43): the AppImage
  bundles libraries from that system and requires glibc 2.43+, while the `.deb`
  binary requires glibc 2.39+ (Ubuntu 24.04 or newer).
- Windows configuration bundles NSIS only; no MSI is produced.
- Custom Typora themes are adapted with documented limitations (no `@import`,
  `@font-face`, external URLs, scripts or root/`#write` typography).

## [0.1.0] — Proof of Concept

Internal baseline before the full product build:

- Single-document Tauri 2 + React + TypeScript + Vite + Tailwind app with
  Raasta 1.0.0 as the editor/renderer/highlighter.
- Visual/Source/Split modes, four themes (GitHub Light, GitHub Dark, Night,
  Newsprint), the RTL/LTR sample document and performance evaluation.
- Tauri fs plugin with broad filesystem access, simple toolbar and status bar.
- Evaluation reports: `docs/TECHNICAL_EVALUATION.md`,
  `docs/RTL_TEST_RESULTS.md`, `docs/THEME_COMPATIBILITY.md` and PoC
  screenshots in `docs/screenshots/`.
