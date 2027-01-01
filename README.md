<p align="center">
  <img src="src/assets/logo.png" alt="Markdown Studio logo" width="128" height="128">
</p>

# Markdown Studio

<div dir="rtl">

یک ویرایشگر مارکداون سبک و آفلاین برای دسکتاپ با پشتیبانی کامل از فارسی، انگلیسی و متن‌های ترکیبی راست‌به‌چپ و چپ‌به‌راست — برای ویندوز و لینوکس.

</div>

A lightweight, offline, Markdown desktop editor with first-class Persian, English and mixed RTL/LTR support — built for Windows and Linux.

- **Desktop shell:** Tauri 2 (Rust) — Windows 10/11 and Linux
- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, Zustand
- **Editor engine:** Raasta 1.0.0 (`@raasta/react`, `@raasta/core`) — the only
  Markdown editor / renderer / highlighter in the app (KaTeX + Mermaid included
  through Raasta). No other editor or Markdown parser is implemented.
- **Storage:** plain files on disk, JSON settings/session in the Tauri app-data
  directory, custom CSS themes in a `themes/` folder next to them
- **License:** GPL-3.0-only (Raasta is GPL-3.0-only; the app as a whole is
  distributed under the same license)

Markdown Studio is a focused personal editor, not an Obsidian alternative: no
accounts, no cloud, no collaboration, no graph database, no plugin marketplace,
no built-in AI, no backend.

## Screenshots

| Visual mode (GitHub Light) | Source mode |
| --- | --- |
| ![Visual mode in GitHub Light](docs/screenshots/tauri-app-visual-github-light.png) | ![Source mode in GitHub Light](docs/screenshots/tauri-app-source-github-light.png) |

| Split mode | Mixed RTL and LTR |
| --- | --- |
| ![Split mode in GitHub Light](docs/screenshots/split-github-light.png) | ![Mixed Persian RTL and English LTR formatting](docs/screenshots/visual-mixed-rtl-ltr.png) |

| GitHub Dark theme | Tables, code and math |
| --- | --- |
| ![Visual mode in GitHub Dark](docs/screenshots/visual-github-dark.png) | ![Tables, fenced code and math in Visual mode](docs/screenshots/visual-table-code-math.png) |

## Features

### Editing modes

- **Visual** (default) — Typora-style WYSIWYG editing.
- **Source** — raw Markdown in CodeMirror 6 with syntax highlighting, line
  numbers, active-line highlight, word wrap and configurable tab size.
- **Split** — source on the left, live preview on the right, adjustable
  divider and scroll sync.
- Switching modes never loses content; cursor line, selection-driven block
  state and per-document mode are preserved.

### RTL / LTR first class

- Persian, English and mixed paragraphs, headings, lists, blockquotes, tables,
  links, inline code, identifiers, URLs and numbers; per-block automatic text
  direction from Raasta with `contentLanguage="fa-IR"`.
- Configurable **Persian**, **English** and **Code** fonts with safe fallback
  stacks; choose any installed system font from Settings. Bundled offline
  defaults under the SIL Open Font License: **Vazirmatn** (Persian), **Inter**
  (English), **JetBrains Mono** (code).
- Independent Persian/English/code size scales and line height.

### Themes

- Five built-in document themes: **GitHub Light** (default), **GitHub Dark**,
  **Night**, **Newsprint** and **Academic** — all live-switchable without
  restart.
- Separate document tokens (`--ms-doc-*`, `--rst-*`) and application chrome
  tokens (`--ms-bg`, `--ms-fg`, …); interface colours can match the theme
  polarity or be forced light/dark.
- **Custom Typora-style CSS themes**: import a `.css` file or write/edit one in
  Settings → Custom Themes. Files are compiled by a controlled adapter
  (`src/themes/themeAdapter.ts`): every rule is scoped to the theme id,
  `#write`/`.md-*`/legacy CodeMirror selectors are mapped to Raasta selectors,
  design tokens are synthesised from `--bg-color`, `--text-color`,
  `--primary-color`, `--select-text-bg-color`, and unsafe constructs
  (`@import`, `@font-face`, `expression()`, `behavior`, external `url(...)`)
  are removed with warnings. Original theme files are never modified and no
  JavaScript is executed. See [`docs/THEME_COMPATIBILITY.md`](docs/THEME_COMPATIBILITY.md).

### Document management

- **Multiple tabs**, each with a unique id, file path, content, last-saved
  content, dirty state, mode, cursor line and last-saved timestamp.
- New, Open, Save, Save As, Close Tab, Open Recent (configurable limit, cleared
  from the File menu or Settings), Reopen last session.
- `**.md`, `**.markdown`, `**.mdown`, `**.mkd`**; UTF-8, Unicode preserved, a
  leading BOM and LF/CRLF/CR line endings are detected and written back.
- **Drag and drop** Markdown files to open them (image files are inserted into
  the active document).
- **External modification detection**: open files are polled; changes or
  deletions on disk show a status-bar warning and a review dialog (keep local
  version, reload from disk, or save over) — the app never silently overwrites
  a file it has not verified.
- Closing a dirty tab or window asks Save / Don't Save / Cancel.

### Auto-save and crash recovery

- Optional **auto-save** with a configurable interval (5–600 s) for documents
  that already have a path on disk; unsaved indicators update live.
- **Crash-recovery snapshots** of dirty documents are written to temp files in
  the app-data directory while you type. After a crash or forced exit, the
  Recovery dialog lists each snapshot with a preview; you choose Recover or
  Discard. Recovery never overwrites an original file until you explicitly
  save, and session restore skips documents that are offered for recovery.
- Session restore on start (on by default) reopens tabs with their mode and
  cursor line.

### Interface

- Minimal Typora-like layout: compact menu bar (File / Edit / Format / View /
  Help), small formatting toolbar, tab strip, editor area, optional sidebar
  (hidden by default) and a slim status bar.
- **Toolbar:** New, Open, Save · Undo, Redo · Paragraph style (P, H1–H6) ·
  Bold, Italic, Code, Link, Image, Table, Code block, Math block · Visual /
  Source / Split · sidebar toggle · theme selector · Settings.
- **Status bar:** save state (`Saved`, `Unsaved changes`,
  `Unsaved · recovery snapshot saved`, `New document`, `Recovered`,
  `Changed on disk`, `File missing on disk`), BOM indicator, word / character /
  line counts, document name, mode.
- **Sidebar:** Outline (heading navigation), Open Documents + Recent files,
  and Search across all open documents with highlighted matches that jump to
  the line. No graph views, no file-tree database.
- **Command palette** (`Ctrl/Cmd+Shift+P`) lists all 46 commands with shortcut
  hints; the in-editor find/replace (`Ctrl/Cmd+F`, `Ctrl/Cmd+H`) works in the
  active document.
- **Window title** shows the file name with a `●` prefix while there are
  unsaved changes.

### Advanced Markdown

GitHub Flavored Markdown (tables, task lists, strikethrough), fenced code
blocks with syntax highlighting, inline and block KaTeX math, Mermaid diagrams,
footnotes, TOC generation, callouts, front matter, raw HTML (sanitised by
Raasta), images. Only standard Markdown syntax is used — no custom syntax is
introduced.

### Images

- Insert local images from disk (Image button), drag and drop, or paste where
  the editor supports it.
- Two strategies (Settings → Files → Images): **Assets folder** (default) copies
  the image into `assets/` next to the document (configurable folder name or
  absolute path) and inserts a relative link; **Relative path** links the
  original file with a relative path when it is on the same drive.
- Relative links are never silently converted to absolute paths; when a file is
  on another root it is copied instead so the document stays portable.
- Local image previews are served as data URLs by a validated Rust command.

### Settings

Persisted as JSON (`settings.json` in the app-data directory; `localStorage` in
plain-browser dev mode), grouped into **Appearance**, **Typography**, **Editor**,
**Files**, **Custom Themes** and **Shortcuts**. Every value is validated and
clamped on load so a damaged file cannot break the app.

### Keyboard shortcuts

All commands have editable shortcuts (Settings → Shortcuts, with conflict
detection and reset). See [`USER_GUIDE.md`](USER_GUIDE.md#keyboard-shortcuts)
for the full table. Primary defaults:

| Action | Shortcut |
| --- | --- |
| New / Open / Save / Save As / Close Tab | `Ctrl+N` / `Ctrl+O` / `Ctrl+S` / `Ctrl+Shift+S` / `Ctrl+W` |
| Undo / Redo | `Ctrl+Z` / `Ctrl+Shift+Z` (also `Ctrl+Y`) |
| Bold / Italic / Link | `Ctrl+B` / `Ctrl+I` / `Ctrl+K` |
| Find / Find and Replace | `Ctrl+F` / `Ctrl+H` |
| Command Palette / Settings | `Ctrl+Shift+P` / `Ctrl+,` |
| Cycle editing mode | `Ctrl+Alt+P` |
| Toggle sidebar | `Ctrl+Shift+B` |
| Keyboard shortcuts help | `F1` |

`Mod` is `Ctrl` on Windows/Linux and `Cmd` on macOS; shortcuts match physical
key codes so they keep working with a Persian keyboard layout.

### Security and reliability

- The frontend has **no filesystem permissions** — no Tauri fs plugin. All file
  access goes through validated Rust commands in [`src-tauri/src/lib.rs`](src-tauri/src/lib.rs):
  documents are restricted to Markdown extensions, recovery ids and custom
  theme names are strictly validated, image assets are size- and name-checked,
  settings/session/recovery writes are atomic (temp file + rename).
- Tauri capabilities are limited to window title/close/minimize and native
  dialogs ([`src-tauri/capabilities/default.json`](src-tauri/capabilities/default.json)).
- Strict CSP (`script-src 'self'`, `object-src 'none'`, `frame-src 'none'`);
  external links open only for `https:`, `http:` and `mailto:` via the OS
  browser; custom theme CSS is sanitised before injection; no shell access.
- Invalid Markdown never crashes the editor; file operations show errors as
  non-blocking notices.

### Branding

- The application icon/logo is generated from the supplied vector-style logo
  (`src-tauri/icons/*`, `public/favicon.png`, `public/apple-touch-icon.png`,
  `src/assets/logo.png`).
- Associated Markdown documents (`.md`, `.markdown`, `.mdown`, `.mkd`) use the
  supplied "Markdown Document" icon (`src-tauri/icons/file-icon.ico`, installed
  as a bundle resource and wired into the file association by
  [`src-tauri/nsis/hooks.nsh`](src-tauri/nsis/hooks.nsh)).

## Installation

### Windows 10/11

Download the latest release from [GitHub Releases](https://github.com/DaneshJoy/markdown-studio/releases):

1. Download `Markdown-Studio_<version>_x64-setup.exe` from the latest release.
2. Run the installer and follow the prompts.
3. Launch **Markdown Studio** from the Start menu or the desktop shortcut.

The installer registers `.md`, `.markdown`, `.mdown` and `.mkd` file
associations with their own **Markdown Document** icon. A portable
`markdown-studio.exe` is also attached to each release; it runs without
installation, but file associations are only registered by the installer.

### Linux

Download the latest release from [GitHub Releases](https://github.com/DaneshJoy/markdown-studio/releases):

- **AppImage (portable):** download `Markdown-Studio_<version>_amd64.AppImage`,
  make it executable (`chmod +x Markdown-Studio_<version>_amd64.AppImage`) and
  run it. No installation is required, and the GTK/WebKitGTK libraries are
  bundled. If FUSE is unavailable, run it with `--appimage-extract-and-run`.
- **Debian/Ubuntu package:** download `markdown-studio_<version>_amd64.deb` and
  install it with
  `sudo apt install ./markdown-studio_<version>_amd64.deb`. The package adds the
  application-menu entry, icons and a handler for Markdown documents
  (`text/markdown`: `.md`, `.markdown`, `.mkd`), and depends on
  `libwebkit2gtk-4.1-0` and `libgtk-3-0`.

Linux packages for 1.0.0 are built and verified on Ubuntu 26.04 x64; see
"Known limitations" for the glibc baseline of the `.deb` and AppImage.

## Prerequisites

| Tool | Version used | Notes |
| --- | --- | --- |
| Node.js | 20.19+ / 22 LTS+ | Vite 8 requirement |
| npm | 10+ | `package-lock.json` is included |
| Rust | 1.96.0 (stable) | `rustup` toolchain with `cargo` |
| Tauri CLI | `@tauri-apps/cli` 2.13.1 | dev dependency (`npm run tauri …`) |

Platform requirements for Tauri 2:

- **Windows 10/11:** Microsoft C++ Build Tools (Desktop development with C++)
  and WebView2 (preinstalled on Windows 11 / current Windows 10).
- **Linux (Ubuntu/Kubuntu 22.04+):**

  ```bash
  sudo apt update
  sudo apt install libwebkit2gtk-4.1-dev build-essential curl wget file \
    libxdo-dev libssl-dev libayatana-appindicator3-dev librsvg2-dev
  ```

> **Rust 1.96 note:** `src-tauri/Cargo.lock` pins `cargo-platform` to `0.3.3`
> because `0.3.5` requires rustc 1.97. Keep `Cargo.lock` under version control.

## Run from source

```bash
npm install            # frontend dependencies
npm run tauri dev      # builds the Rust shell (first run takes minutes) and opens the desktop app
```

The same frontend also runs in a plain browser for development:

```bash
npm run dev            # http://127.0.0.1:1420
```

In browser mode, file operations use `<input type=file>` and downloads, and
settings/session/custom themes are kept in `localStorage`; native dialogs,
window-close guards, drag-drop of OS paths and the `themes/` folder are active
only in the desktop build.

## Testing and checks

```bash
npm test               # 100 Vitest unit tests (paths, keys, text, stats, outline, markdown round-trip, settings, store, commands, themes, session/recovery)
npm run typecheck      # tsc --noEmit
npm run build          # typecheck + Vite production build → dist/
cd src-tauri && cargo test   # 12 Rust unit tests (file IO, permissions, recovery ids, theme import, urls)
```

## Building the desktop app

### Windows

```powershell
npm install
npm run tauri build
```

Outputs (verified for 1.0.0):

- executable: `src-tauri/target/release/markdown-studio.exe`
- NSIS installer: `src-tauri/target/release/bundle/nsis/Markdown Studio_1.0.0_x64-setup.exe` (4.70 MiB)

`src-tauri/tauri.windows.conf.json` restricts Windows bundling to NSIS (no
MSI target) and attaches the `nsis/hooks.nsh` installer hook that points the
Markdown file association at the installed `file-icon.ico`; the icon is also
shipped as a bundle resource next to the executable. The first bundling run
downloads the NSIS tooling from GitHub release assets. To build only the
executable:

```powershell
npx tauri build --no-bundle
```

### Linux (Ubuntu/Kubuntu)

With the prerequisites above installed:

```bash
npm install
npm run tauri build
```

`src-tauri/tauri.linux.conf.json` sets the bundle targets to `appimage` and
`deb`. Outputs (verified for 1.0.0 on Ubuntu 26.04 x64):

- executable: `src-tauri/target/release/markdown-studio` (17.3 MB)
- Debian package: `src-tauri/target/release/bundle/deb/Markdown Studio_1.0.0_amd64.deb` (7.19 MiB)
- AppImage: `src-tauri/target/release/bundle/appimage/Markdown Studio_1.0.0_amd64.AppImage` (86.87 MiB)

The first AppImage build downloads `linuxdeploy`, its AppImage plugin and the
AppRun helper from GitHub release assets, so it needs network access. AppImage
bundling needs FUSE on the test machine (or `--appimage-extract-and-run`), and
deb bundling needs `dpkg-deb`. To build one bundle type, use
`npx tauri build --bundles deb` or `npx tauri build --bundles appimage`.

## Project structure

```
markdown-studio/
├─ index.html                     entry HTML (+ pre-paint theme script)
├─ package.json / package-lock.json
├─ vite.config.ts / tsconfig.json
├─ ARCHITECTURE.md / DEVELOPMENT.md / USER_GUIDE.md / CHANGELOG.md
├─ src/
│  ├─ main.tsx                    React entry: fonts, styles, theme bootstrap
│  ├─ App.tsx                     layout: MenuBar, Toolbar, TabBar, Sidebar, editor, StatusBar, modals
│  ├─ app/
│  │  ├─ bootstrap.ts             settings/session/recovery startup, sample document
│  │  ├─ runtime.ts               window shortcuts, drag-drop, polling, housekeeping, close guard
│  │  ├─ actions.ts               document, file, image, theme and settings operations
│  │  ├─ commands.ts              command registry (46 commands) + shortcut validation
│  │  ├─ store.ts / types.ts      Zustand store, DocumentRecord, dirty checks
│  │  ├─ themeRuntime.ts          applies theme, custom CSS and typography tokens
│  │  └─ dialogs.ts / notify.ts / shortcutCapture.ts / meta.ts
│  ├─ components/
│  │  ├─ Editor/                  RaastaEditor host and empty state
│  │  ├─ MenuBar.tsx / Toolbar.tsx / TabBar.tsx / StatusBar.tsx / Sidebar.tsx
│  │  ├─ SettingsModal.tsx + settings/ (Appearance, Typography, Editor, Files, Themes, Shortcuts)
│  │  └─ CommandPalette.tsx / ShortcutsModal.tsx / AboutModal.tsx / RecoveryModal.tsx / ConfirmDialog.tsx / NoticeToast.tsx
│  ├─ editor/                     Raasta preset/features/extensions, registry, local image asset adapter
│  ├─ lib/                        paths, keys, text/line endings, text stats, outline, extensions, sample document
│  ├─ services/                   fileService (Tauri commands + browser fallback), settingsService, sessionService
│  ├─ settings/                   Settings model, defaults, coercion, font stacks
│  ├─ themes/                     index, five built-in CSS themes, themeAdapter (Typora CSS), themeService
│  └─ styles/                     app.css (Tailwind v4 + chrome) and document.css (document typography, unlayered)
├─ src-tauri/
│  ├─ Cargo.toml / Cargo.lock / build.rs
│  ├─ tauri.conf.json             window, CSP, bundle, file associations, resources
│  ├─ tauri.windows.conf.json     NSIS target + installer hook
│  ├─ tauri.linux.conf.json       AppImage + deb targets
│  ├─ capabilities/default.json   window + dialog permissions only
│  ├─ nsis/hooks.nsh              registers the Markdown Document file icon
│  ├─ icons/, branding/           app and file-association icons
│  └─ src/{main.rs, lib.rs}       Tauri builder and validated commands
├─ sample-documents/
│  ├─ test-document.md            bundled RTL/LTR sample (opened via File → Open Sample Document)
│  └─ stress-5000-lines.md        5,000-line performance document
├─ scripts/generate-stress-document.mjs
└─ docs/
   ├─ TECHNICAL_EVALUATION.md     Raasta integration and performance evaluation
   ├─ RTL_TEST_RESULTS.md         per-block RTL/LTR results
   ├─ THEME_COMPATIBILITY.md      theme architecture and Typora CSS adapter
   └─ screenshots/
```

## Documentation

| Document | Contents |
| --- | --- |
| [`ARCHITECTURE.md`](ARCHITECTURE.md) | Process model, modules, data flow, storage layout, security model, design decisions |
| [`DEVELOPMENT.md`](DEVELOPMENT.md) | Environment setup, scripts, testing, building, releasing, debugging |
| [`USER_GUIDE.md`](USER_GUIDE.md) | Installing, editing modes, files, recovery, images, themes, settings, full shortcut list, troubleshooting |
| [`CHANGELOG.md`](CHANGELOG.md) | Release history (1.0.0) |
| [`docs/TECHNICAL_EVALUATION.md`](docs/TECHNICAL_EVALUATION.md) | Raasta integration verification, Markdown fidelity, performance measurements, limitations |
| [`docs/RTL_TEST_RESULTS.md`](docs/RTL_TEST_RESULTS.md) | Per-block RTL/LTR results in Visual, Split and Source modes |
| [`docs/THEME_COMPATIBILITY.md`](docs/THEME_COMPATIBILITY.md) | Built-in themes, Typora→Raasta selector mapping, custom theme adapter rules |

## Sample documents

- `sample-documents/test-document.md` — the 11-section RTL/LTR sample (Persian
  Content, English Content, Mixed RTL and LTR, Formatting, Lists, Blockquote,
  Table, Code Block, Mathematical Expressions, Links, Long Persian Paragraph).
  It is bundled into the frontend at build time (`?raw` import). When there is
  no saved session the app starts with a blank `Untitled.md`; open the sample
  with **File → Open Sample Document**, the empty-state button, or the command
  palette.
- `sample-documents/stress-5000-lines.md` — generated by
  `node scripts/generate-stress-document.mjs` (5,000 lines, 129 chapters) for
  large-document testing.

## Known limitations

- **Math delimiters:** Raasta 1.0.0 renders `$…$` / `$$…$$` (KaTeX) and does not
  recognise the `\(…\)` / `\[…\]` form; the bundled sample keeps the specified
  `\(E = mc^2\)` and `\[ … \]` notation, so those two lines display as literal
  text. In addition, Re-serialising a document that uses `\(…\)` through the
  visual editor normalises the escaped brackets to `(…)` (see
  `src/lib/markdown.test.ts`). Use `$…$` / `$$…$$` for math that must render.
- **Visual-mode serialization normalisations:** Raasta re-serialises edited
  documents canonically — table cells are padded to aligned columns, table
  delimiter rows become `| - |`, and a blank line after a `$$` block may be
  collapsed. Markdown content is preserved; whitespace in tables may change
  when the document is saved from Visual mode. Documents edited only in Source
  mode are saved exactly as typed.
- **Large documents:** the 1,863-character sample is smooth, but a 5,000-line
  (~255 KB) document is heavy in Visual mode; see
  [`docs/TECHNICAL_EVALUATION.md`](docs/TECHNICAL_EVALUATION.md) for measured
  numbers from the evaluation machine.
- **Custom Typora themes** are adapted, not drop-in: `@import`, `@font-face`,
  external URLs, `behavior`, `expression()` and scripts are removed; root
  (`html`/`body`) and `#write` typography declarations are skipped with a
  warning so Settings → Typography stays authoritative; only `.md-*`,
  `#write` and CodeMirror-class selectors listed in
  [`docs/THEME_COMPATIBILITY.md`](docs/THEME_COMPATIBILITY.md) are mapped.
- **Linux packaging:** Linux packages must be built on a Linux machine (they
  are produced by `npm run tauri build` and attached to the GitHub release).
  The 1.0.0 packages are built on Ubuntu 26.04 x64 (glibc 2.43): the AppImage
  bundles libraries from that system and therefore requires glibc 2.43+, while
  the `.deb` binary requires glibc 2.39+ (Ubuntu 24.04 or newer) plus
  `libwebkit2gtk-4.1-0` and `libgtk-3-0`. Rebuild on an older distribution if
  you need an older glibc baseline. The `.mdown` extension is associated by the
  Windows installer only — the Linux desktop entry uses the shared
  `text/markdown` MIME type, which maps `.md`, `.markdown` and `.mkd`.
- **Out of scope by design:** accounts, cloud sync, collaboration, graph
  database, plugin marketplace, built-in AI, complex note systems, PDF/HTML
  export, global full-text search index.

## License

GPL-3.0-only. Raasta (`@raasta/*`) is licensed GPL-3.0-only. Bundled fonts:
Vazirmatn, Inter and JetBrains Mono under the SIL Open Font License 1.1.

## Acknowledgements

- **[Raasta](https://github.com/ahmz1833/raasta)** — the Markdown editor engine
  (`@raasta/core`, `@raasta/react`) that powers all editing, rendering and
  syntax highlighting in Markdown Studio. If you cite this project, please also
  cite the Raasta repository.
- **[Typora](https://typora.io)** — inspiration for the WYSIWYG editing model,
  minimal interface and custom CSS theme format (`#write`, `.md-*` selectors).
  Markdown Studio is an independent project, not affiliated with or endorsed by
  Typora.
