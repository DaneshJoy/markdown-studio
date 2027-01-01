# Architecture

This document describes how Markdown Studio 1.0.0 is structured: the process
model, the modules on each side, how data flows through the app, what is stored
on disk, the security model, and the main design decisions and their trade-offs.

## 1. Overview

Markdown Studio is a Tauri 2 desktop application:

- a **Rust core** (`src-tauri/`) that owns the window, menus-less native shell,
  file system access, app-data storage, font enumeration and external links;
- a **React + TypeScript frontend** (`src/`) rendered in the system WebView
  (WebView2 on Windows, WebKitGTK on Linux), containing all UI, state, editor
  integration, Markdown pipeline access and themeing.

```
┌──────────────────────────────────────────────────────────────────────┐
│ Tauri shell (Rust)                                                   │
│  main.rs → lib.rs: plugins, 21 #[tauri::command] handlers,           │
│  single-instance, launch-file capture, atomic writes, validation     │
│                                                                      │
│  ┌────────────────────────────────────────────────────────────────┐  │
│  │ WebView: React frontend                                        │  │
│  │                                                                │  │
│  │  App.tsx (layout)                                              │  │
│  │   ├─ MenuBar / Toolbar / TabBar / Sidebar / StatusBar          │  │
│  │   ├─ Editor/DocumentEditor.tsx → <RaastaEditor> (Raasta 1.0)   │  │
│  │   └─ modals: Settings, CommandPalette, Shortcuts, About,       │  │
│  │              Recovery, ConfirmDialog, NoticeToast              │  │
│  │                                                                │  │
│  │  app/ (runtime, store, actions, commands, bootstrap, theme)    │  │
│  │  services/ (fileService, settingsService, sessionService)      │  │
│  │  themes/ (5 built-in CSS + themeAdapter + themeService)        │  │
│  │  editor/ (Raasta preset/features, image asset adapter)         │  │
│  │  lib/ (paths, keys, text, stats, outline, extensions)          │  │
│  │  settings/ (model, defaults, coercion, font stacks)            │  │
│  └────────────────────────────────────────────────────────────────┘  │
└──────────────────────────────────────────────────────────────────────┘
```

There is no server, no network access at runtime, no telemetry and no database.
All persistent state is plain files: Markdown documents where the user puts
them, JSON settings/session/recovery and CSS themes in the Tauri app-data
directory.

## 2. Process and runtime model

- **Single window, single instance.** `tauri-plugin-single-instance` focuses the
  existing window when the app is launched again; Markdown path arguments of the
  second launch are emitted to the frontend as the `open-files` event.
- **Launch files.** `std::env::args()` is filtered for existing Markdown files
  at process start (`markdown_paths_from_args`), stored in `LaunchFiles`, and
  fetched by the frontend once via `take_launch_files` during bootstrap. This is
  how Windows/Linux file associations open `.md` files in the running app.
- **Window close.** `onCloseRequested` is intercepted in the frontend
  (`runtime.ts`). The app asks to save dirty documents (`prepareForExit`), writes
  the session with `cleanExit: true`, then calls `window.destroy()`. Only while
  the Recovery modal is open is the window closed directly without the guard.
- **Timers** (frontend, only after `ready`):
  - every 2.5 s — `pollExternalChanges()` (stat open files against their
    baseline);
  - every 15 s — housekeeping: flush dirty recovery snapshots and save the
    session (`cleanExit: false`);
  - optional, `autoSaveIntervalSec` (5–600 s) — `runAutoSave()` for documents
    with a file path (desktop only).
- **Environment detection.** `isTauri()` checks `"__TAURI_INTERNALS__" in window`.
  Desktop-only features (native dialogs, window close guard, OS drag-drop, font
  list, `themes/` folder, auto-save, external-change polling) are skipped in
  plain-browser mode, where the services fall back to `localStorage`,
  `<input type=file>` and downloads.

## 3. Frontend module map

| Path | Responsibility |
| --- | --- |
| `src/main.tsx` | Entry: loads bundled fonts (`@fontsource-variable/{inter,vazirmatn,jetbrains-mono}`), built-in theme CSS, `app.css`; renders `<App/>`. |
| `src/App.tsx` | Layout and modal order: `NoticeToast`, `SettingsModal`, `CommandPalette`, `ShortcutsModal`, `AboutModal`, `RecoveryModal`, then `ConfirmDialog` on top. |
| `src/app/store.ts` | Zustand store `{ready, bootError, settings, docs, activeId, customThemes, systemFonts, modal, notice, dialog, pendingRecovery}`; pure helpers `createDocRecord`, `updateDoc`, `nextUntitledName`, `newDocId`, `isRecoveryId`. |
| `src/app/types.ts` | `DocumentRecord`, `RecoverySnapshot`, `dirtyOf`, `ModalState`, `DialogRequest`, `Notice`. |
| `src/app/bootstrap.ts` | Startup sequence (§4.1). |
| `src/app/runtime.ts` | `useAppRuntime()` hook: bootstrap, theme application, window title, global shortcut keydown handler, desktop listeners (drag-drop, `open-files`, close guard), polling and housekeeping timers, auto-save timer; browser drag-drop helpers. |
| `src/app/actions.ts` | All operations: settings/theme actions, recent files, sidebar, document open/new/close/save/save-as, image insertion, editor commands, links, mode switching, auto-save, external-change polling, recovery flush/recover/discard, exit preparation. |
| `src/app/commands.ts` | Command registry (46 commands with id, label, group, default shortcuts, `run`), shortcut label formatting, `validateShortcutFor`, `findCommandForEvent`. |
| `src/app/themeRuntime.ts` | Resolves the active theme (built-in or cached compiled custom theme) and applies it to `documentElement` + the custom `<style>` element. |
| `src/app/dialogs.ts`, `notify.ts`, `shortcutCapture.ts` | Promise-based confirm dialog, notice toast, coordination so shortcut capture in Settings is not swallowed by the global handler. |
| `src/components/Editor/DocumentEditor.tsx` | Hosts `<RaastaEditor>` for the active document; stable config objects, `onChange`, `onModeChange`, `onSelectionChange`; maps app state to Raasta props. |
| `src/components/Editor/EditorArea.tsx`, `EmptyState.tsx` | Editor container and the "no documents" view (new / open / sample). |
| `src/components/MenuBar.tsx`, `Toolbar.tsx`, `TabBar.tsx`, `StatusBar.tsx`, `Sidebar.tsx` | Chrome: menu definitions, formatting toolbar, tab strip with dirty dots, status bar states and text stats, sidebar with Outline / Files / Search panels. |
| `src/components/SettingsModal.tsx` + `settings/*.tsx` | Settings sections: Appearance, Typography, Editor, Files, Custom Themes, Shortcuts. |
| `src/components/CommandPalette.tsx`, `ShortcutsModal.tsx`, `AboutModal.tsx`, `RecoveryModal.tsx`, `ConfirmDialog.tsx`, `NoticeToast.tsx` | Modals and overlays. |
| `src/editor/editorConfig.ts` | Raasta preset (`{name:"studio", extends:"cms", mode:"wysiwyg"}`), stable `features`, `extensions`, `layout`, `chrome` (own toolbar/status off), `format="md"`, `locale="en"`, `contentLanguage="fa-IR"`. |
| `src/editor/registry.ts` | Reference to the active editor instance for command execution (`execOnActive`), selection and scroll/cursor queries. |
| `src/editor/assets.ts` | Local image handling: `storeLocalImage`, `resolvePreviewUrlFor`, `MAX_IMAGE_BYTES`, image extension checks. |
| `src/lib/*` | Pure helpers: `paths` (normalize, dirname, relative, absolute detection, asset resolution), `keys` (combo parse/format/match, editable-target detection), `text` (BOM, line endings), `textStats`, `outline`, `extensions` (Markdown/image), `sampleDocument`. |
| `src/services/fileService.ts` | Wraps Tauri commands and browser fallbacks: document read/write/stat, dialogs, image data/assets, CSS import, directory picker, system fonts, launch files, external URLs. |
| `src/services/settingsService.ts` | `isTauri`, `invokeTauri`, settings load/save (desktop JSON / browser `localStorage`), cached theme read for pre-paint. |
| `src/services/sessionService.ts` | Session and recovery persistence plus sanitizers (`sanitizeSessionFile`, payload repair), desktop or browser storage. |
| `src/settings/settings.ts` | `Settings` interface, `DEFAULT_SETTINGS`, `coerceSettings`, `fontStack`/`buildFontStacks`, `effectiveFontSizes`, `BUNDLED_FONTS`. |
| `src/themes/types.ts`, `index.ts`, `*.css` | Built-in theme definitions (GitHub Light, GitHub Dark, Night, Newsprint, Academic) and token stylesheets. |
| `src/themes/themeAdapter.ts` | Typora-style CSS compiler/sanitizer → scoped custom theme CSS. |
| `src/themes/themeService.ts` | Custom theme list/save/delete/import (desktop `themes/` or browser `localStorage`), name validation, `compileThemeCached`. |
| `src/styles/app.css` | Tailwind v4 + `@theme inline` mapping to chrome tokens, component classes, `:root[data-theme][data-ui="light"|"dark"]` chrome overrides. |
| `src/styles/document.css` | Unlayered document typography/layout rules driven by `--ms-doc-*`, `--ms-font-*`, `--ms-content-width`, `--rst-*`. |

## 4. Data flow and key mechanisms

### 4.1 Startup (bootstrap)

`bootstrapApp()` runs once (`runtime.ts` effect). In parallel it loads settings,
custom themes, recovery snapshots, the saved session and (desktop) system fonts.
Then it:

1. Validates `settings.themeId` against built-in ids and the existing custom
   theme list; falls back to `github-light`.
2. Applies the theme and typography tokens before documents are restored
   (`applyThemeToDocument`), so the first painted frame has the right colours.
3. Collects recovery snapshots into `pendingRecovery` (newest first, unique ids).
4. Restores session documents if `restoreSession` is true, **skipping ids that
   are offered for recovery** (the recovery dialog, not the session, owns that
   content). Restored documents with a path on disk are re-read and compared to
   their saved baseline: clean documents adopt the disk content; dirty documents
   keep the buffered content and get `conflict: "modified"` if the file changed
   on disk, or `missingOnDisk: true` if reading fails.
5. If `restoreSession` is false, dirty session documents are converted to
   recovery snapshots so interrupted work is not silently lost.
6. Opens launch files (file association / second instance) after restored
   documents are published, avoiding duplicate tabs.
7. If there are no documents and no recovery entries, creates a blank
   `Untitled.md` with `settings.defaultMode`.
8. Sets `ready: true`; opens the Recovery modal when snapshots exist; schedules
   a session save.

A thrown error in bootstrap falls back to one blank document and reports the
problem as a notice instead of leaving a blank window.

### 4.2 Document state machine

Each open tab is a `DocumentRecord` (plain data in the Zustand store):

- `content` — editing buffer, always LF-normalized;
- `savedContent` — last content read from or written to disk (LF-normalized),
  `null` for a never-saved untitled document;
- `filePath`, `fileName`, `hasBom`, `lineEnding` (`lf`/`crlf`/`cr`);
- `mtimeMs`, `size` — stat baseline captured at open/save;
- `mode` (`wysiwyg`/`source`/`split`), `cursorLine` (1-based),
  `cursorDir`, `active` (active command state for toolbar/menu);
- `snapshotAt`, `recovered`, `missingOnDisk`, `conflict`.

**Dirty state** is derived, never stored: `dirtyOf(doc)` returns
`content.length > 0` when `savedContent === null`, otherwise
`content !== savedContent`.

**Typing:** `RaastaEditor.onChange` → `handleEditorChange(docId, value)` updates
`content`, sets `updatedAt`, marks the document for recovery flush
(`scheduleRecoveryFlush`), schedules a debounced session save, and updates
recent-file/sidebar state. The dirty indicator in the tab, window title (`● `)
and status bar all derive from `dirtyOf`.

**Saving:** `saveDocument(docId, options)`:
- requires a path (or asks via Save As);
- converts LF → the document's original line ending and prepends a BOM when
  `hasBom` is set;
- refuses to overwrite a file whose on-disk `mtimeMs`/`size` differ from the
  baseline (external-change guard) unless the user confirms in the conflict
  dialog;
- writes atomically in Rust (`write_atomic`: temp file in the same directory,
  `sync_all`, rename);
- on success updates `savedContent`, `mtimeMs`, `size`, `lastSavedAt`, clears
  `conflict`/`missingOnDisk`, removes the recovery snapshot for that document
  and saves the session.

**Opening:** `openDocumentsViaDialog` / `openDocumentsByPath` / drag-drop /
launch files deduplicate by normalized path (`samePath`), read via
`read_document`, detect BOM and line ending, and add a document with
`savedContent === content`. Opening a path that is already open activates that
tab instead.

**Closing:** closing a dirty tab asks Save / Don't Save / Cancel; the last tab
closing leaves the empty state.

**External changes:** every 2.5 s `pollExternalChanges()` stats each open file
with a path. A changed `mtimeMs`/`size` while clean reloads or marks conflict
without discarding local edits; a missing file marks `missingOnDisk`; a
baseline that differs from local dirty work raises the conflict prompt
(`showConflictResolution`) where the user keeps local content, reloads from
disk, or overwrites. Nothing is written without an explicit choice.

### 4.3 Auto-save and crash recovery

- **Recovery snapshots** are written for dirty documents to
  `<app-data>/recovery/<docId>.json` (atomic write, validated id) on a short
  debounce after edits and, for anything left, by the 15 s housekeeping timer.
  `snapshotAt` records the last successful write; the status bar shows
  `Unsaved · recovery snapshot saved`.
- **Clean exit** writes the session with `cleanExit: true`, removes recovery
  entries for documents that are no longer dirty, and clears pending recovery.
- **Next start** offers every recovery snapshot in the Recovery modal
  (`pendingRecovery`). *Recover* re-creates the tab with `recovered: true`,
  dirty state preserved against its `savedContent`, and deletes the snapshot.
  *Discard* deletes the snapshot. Recovery never writes to the user's original
  file — the recovered tab is saved only when the user saves it.
- **Auto-save** (optional, dashboard off by default) saves documents that have a
  path on disk on an interval; untitled documents are never auto-saved to disk
  because no path was chosen.

### 4.4 Editor integration (Raasta)

Raasta 1.0.0 (`@raasta/react`, `@raasta/core`) is the sole editor, renderer and
highlighter. `DocumentEditor.tsx` keeps all configuration objects stable across
renders (changing identity would rebuild the editor) and passes:

- `preset={EDITOR_PRESET}` with `mode` from the document record;
- `format="md"`, `locale="en"`, `contentLanguage="fa-IR"`;
- `layout`: full height, `contentMaxWidth: var(--ms-content-width, 50rem)`,
  split ratio 0.5, collapse threshold 560 px;
- `chrome`: app's own toolbar, mode switcher and status bar disabled; Raasta
  bubble/slash menus enabled;
- `assets` (local image resolver), `onOpenLink` (external URL validation), and
  `features`/`extensions`.

Mode switching is done by changing the `mode` prop; Raasta keeps a single
document model and re-renders the alternate surface. The app records
`cursorLine`/`cursorDir` from `onSelectionChange` so switching modes or
returning to a tab restores the cursor line. The `@raasta/core` pipeline used
for outline extraction and tests matches the editor configuration
(`format: "md"`, GFM/tables/task lists/strikethrough/autolinks/math/frontmatter/
callouts/raw HTML; MDX, ESM, expressions and unknown components off).

Known Raasta 1.0.0 behaviours are characterised by `src/lib/markdown.test.ts`:
canonical re-serialization of tables (`|---|---|` → `| - | - |`, padded columns),
`\(…\)` escaping losing its backslash, and occasional collapse of a blank line
after a `$$` block. The pipeline is idempotent. Source mode edits are saved
verbatim.

### 4.5 Theme pipeline

Two separated token systems:

- **Document:** `--ms-doc-*` tokens (background, text, headings, links, inline
  code, code block, blockquote, table, selection, rules, width, padding) plus
  Raasta's `--rst-*` variables set on `.rst-editor`. `src/styles/document.css`
  is unlayered, so it overrides `@layer raasta` without `!important`.
- **Application chrome:** `--ms-bg`, `--ms-bar-bg`, `--ms-surface*`, `--ms-fg*`,
  `--ms-border`, `--ms-accent*`, `--ms-danger`, `--ms-shadow`, consumed through
  Tailwind `@theme inline` utilities.

`applyThemeToDocument(settings, customThemes)`:

1. Resolves the theme: built-in id or `custom:<fileName>` looked up in
   `state.customThemes`, compiled through `compileThemeCached` (LRU Map capped
   at 24 entries keyed by name + content).
2. Sets `documentElement.dataset.theme` to the resolved theme id (built-in CSS
   selectors and the compiled custom CSS scope both key off this attribute).
3. Sets `dataset.ui` to the theme scheme (`light`/`dark`) when `uiAppearance` is
   `"theme"`, or to the forced value. `app.css` rules
   `:root[data-theme][data-ui="light"|"dark"]` (specificity 0,3,0) override the
   theme files' chrome tokens (0,2,0), so chrome colours always come from the
   neutral light/dark palette matching the chosen polarity while document
   tokens keep the theme's own colours.
4. Inject/updates `<style id="markdown-studio-custom-theme">` with the compiled
   custom CSS (empty for built-ins).
5. Sets inline CSS variables on `documentElement`: `--ms-font-persian`,
   `--ms-font-english`, `--ms-font-code`, `--ms-font-size-{fa,en,code}`,
   `--ms-line-height`, and `--ms-content-width` (removed when "theme default").

Before React mounts, `public/theme-init.js` sets `data-theme` from
`localStorage["markdown-studio.theme"]` (allow-listed built-in ids or
`custom:<safe name>`) to avoid a flash of the wrong palette.

The `theme` prop passed to Raasta is the resolved scheme (`light`/`dark`), so
Raasta's own syntax palettes match the theme polarity.

### 4.6 Custom theme adapter

`compileCustomTheme(fileName, source)` in
`src/themes/themeAdapter.ts` turns a Typora-style stylesheet into a scoped,
sanitized theme:

- Parses with PostCSS (`postcss`); a syntax error yields fallback light tokens,
  a warning and a CSS comment instead of failing.
- Computes a scheme from the luminance of `--bg-color` (dark below 0.45).
- Emits a root block under `:root[data-theme="custom:<safeName>"]` with
  synthesized `--ms-*`, `--ms-doc-*`, `--rst-*` tokens from `--bg-color`,
  `--text-color`, `--primary-color`, `--select-text-bg-color`, plus
  `color-scheme` and defaults.
- Scopes every other rule under the theme id + editor content scope
  (`… .app .rst-editor :is(.rst-wysiwyg .ProseMirror, .rst-content)`), renames
  Typora classes (`#write`, `.md-fences`, `.md-table`, `.md-quote`, `.md-link`,
  `.md-image`, `.md-math-*`, `.CodeMirror*`) to Raasta/CM6 equivalents.
- Strips typography and layout declarations from `html`/`body`/`:root`/`#write`
  with warnings, so Settings → Typography stays authoritative.
- Removes `@import`, `@charset`, `@font-face`, `@namespace`, `@page` and
  unknown at-rules; keeps `@media`, `@supports`, `@layer`, `@container`,
  `@keyframes`.
- Drops dangerous properties/values (`behavior`, `-moz-binding`, `binding`,
  `expression(`, `javascript:`, `vbscript:`) and external `url(...)`, allowing
  only `data:image/`, `#fragment` and empty URLs.
- Deduplicates and caps warnings at 24.

Details and selector mapping are in [`docs/THEME_COMPATIBILITY.md`](docs/THEME_COMPATIBILITY.md).

### 4.7 Commands and shortcuts

`src/app/commands.ts` is a single registry of 46 commands grouped File / Edit /
Format / View / Help. Each command has default shortcuts (`Mod+…`, `F1`, …) and
a `run` callback that calls into `actions.ts`. Effective shortcuts merge
`settings.shortcuts` overrides with the defaults.

The global `keydown` listener (`runtime.ts`, capture phase) ignores IME
composition, shortcut capture in Settings, and open dialogs; when a modal is
open only `Escape` (except in Recovery) closes it. Otherwise it matches the
event against effective shortcuts using `event.code` (physical key), so
shortcuts still work with a non-Latin keyboard layout (e.g. Persian `س` on
`KeyS`). Commands that would conflict with editable inputs are skipped outside
the editor unless marked `allowInEditableInput`.

Settings → Shortcuts calls `validateShortcutFor` (rejects no-modifier
combinations except F1–F12, Esc/Enter/Tab, OS-reserved Alt+F4/Delete, and
conflicts with other commands).

## 5. Storage layout

### Desktop (Tauri app-data directory)

Tauri resolves `app_data_dir()` from the bundle identifier
`com.markdownstudio.app`:

- Windows: `%APPDATA%\com.markdownstudio.app\`
- Linux: `$XDG_DATA_HOME/com.markdownstudio.app/` (usually `~/.local/share/…`)

| Path | Content | Written by |
| --- | --- | --- |
| `settings.json` | `Settings` JSON (§ values validated by `coerceSettings` on load) | `settings_save` (atomic) |
| `session.json` | `{version:1, cleanExit, savedAt, activeId, docs:[SessionDoc]}` | `session_save` (atomic) |
| `recovery/<docId>.json` | `RecoverySnapshot` JSON per dirty document | `recovery_write` (atomic) |
| `themes/<name>.css` | Imported or authored custom themes (original files are copied, never modified) | `custom_theme_save`, `custom_theme_import` |

User documents and images live wherever the user keeps them; the app only
writes to paths chosen explicitly by the user (open/save dialogs, dropped files,
image insertion target, CSS import).

### Browser dev fallback (`localStorage`)

| Key | Content |
| --- | --- |
| `markdown-studio.settings` | Settings JSON |
| `markdown-studio.theme` | Cached theme id for the pre-paint script |
| `markdown-studio.session` | Session JSON |
| `markdown-studio.recovery` | Map `id → snapshot JSON` |
| `markdown-studio.custom-themes` | Map `fileName → CSS source` |

## 6. Tauri backend (Rust)

`src-tauri/src/lib.rs` registers the plugins (`single-instance`, `dialog`) and
the following commands. None of them takes a shell command or arbitrary path
without validation.

| Command | Purpose | Validation / safeguards |
| --- | --- | --- |
| `read_document(path)` | Read a Markdown file as UTF-8, strip BOM, detect line ending, return `{content, hasBom, lineEnding, mtimeMs, size}` | Path must be an existing file with Markdown extension; invalid UTF-8 rejected |
| `write_document(path, content, hasBom)` | Write with original EOF line ending preserved, optional BOM, atomic | Markdown extension check; atomic temp + rename; returns stat |
| `stat_file(path)` | `{mtimeMs, size}` or `null` | Markdown extension check |
| `read_image_data_url(path)` | Base64 data URL for preview | Image extension → MIME; file ≤ 30 MB |
| `save_image_asset(fileName, dataBase64, targetDir)` | Save pasted/browser image bytes | Sanitized file name, unique name, allowed extension, size limit |
| `copy_image_asset(sourcePath, targetDir)` | Copy a local image into the assets folder | Source must be an image file ≤ 30 MB; unique target name |
| `settings_load` / `settings_save(json)` | `settings.json` read / atomic write | Writes go through `write_atomic` |
| `session_load` / `session_save(json)` | `session.json` read / atomic write | Same |
| `recovery_write(id, payload)`, `recovery_delete(id)`, `recovery_list`, `recovery_clear` | Recovery folder operations | `valid_recovery_id`: 1–80 chars `[A-Za-z0-9_-]`; list ignores other files |
| `custom_themes_list`, `custom_theme_save(fileName, content)`, `custom_theme_import(sourcePath)`, `custom_theme_delete(fileName)` | `themes/` folder operations | `valid_theme_name`: ends `.css`, ≤ 120 chars, not starting with `.`, `[A-Za-z0-9._ -]` only; ≤ 512 KB; UTF-8; import cleans the source name and copies |
| `list_system_fonts` | Installed font family names for Settings (cached in `FontCache`) | Read-only `fontdb` enumeration |
| `take_launch_files` | Markdown paths passed at process start (taken once) | Filtered to existing Markdown files, non-flag args |
| `open_external(url)` | Open URL in the OS default handler | Scheme allow-list: `https:`, `http:`, `mailto:` only |

Helper invariants: `write_atomic` creates the parent directory, writes
`.<name>.<pid>.tmp` in the same folder, `sync_all`s and renames (removing the
temp file on failure); app-data paths are always built from `app_data_dir()` plus
a fixed file name or validated component.

## 7. Security model

- **No filesystem capability for the WebView.** There is no `tauri-plugin-fs`
  and no fs permission in `capabilities/default.json`; the frontend cannot read
  or write arbitrary paths except through the validated commands above.
- **Capabilities** (`src-tauri/capabilities/default.json`, window `main`):
  `core:default`, `core:window:allow-destroy`, `allow-set-title`,
  `allow-minimize`, `allow-close`, and `dialog:default` (native open/save
  dialogs). Nothing else.
- **CSP** (`tauri.conf.json`): `default-src 'self'`, `script-src 'self'`,
  `object-src 'none'`, `frame-src 'none'`, styles `'self' 'unsafe-inline'`
  (needed for runtime theme variables), images `'self' data: blob:`, fonts
  `'self' data:`.
- **Markdown rendering:** all Markdown is rendered by Raasta's pipeline with
  `rawHtml: true` sanitised by Raasta, and `allowEsm: false`,
  `allowExpressions: false`, `unknownComponents: false`, `mdx: false` — no
  script or component execution from document content.
- **Custom CSS:** compiled and sanitised by `themeAdapter` before injection;
  only CSS, never JavaScript; external URLs, imports and font faces removed;
  original theme files only read.
- **Links:** `openEditorLink` validates the URL before anything happens; http(s)
  and mailto open in the OS browser via `open_external` (validated again in
  Rust); in-document anchors navigate; `file:` and other schemes are refused.
- **Images:** local previews are read as data URLs with extension and 30 MB
  limits; asset copies get sanitized unique names.
- **No shell access**, no network requests (`connect-src 'self'` scope via
  `default-src 'self'`), no telemetry.
- **Integrity on write:** atomic writes for settings/session/recovery/themes;
  document saves use the same pattern; external modifications are detected and
  confirmed before overwriting.

## 8. Reliability protocol summary

| Risk | Mitigation |
| --- | --- |
| Crash or power loss while editing | Debounced recovery snapshots of dirty documents; next start offers them in the Recovery modal; originals are never overwritten by recovery. |
| Session restore after crash | `session.json` written periodically with `cleanExit: false`; dirty session docs are re-offered as recovery if restore is disabled. |
| Silent overwrite of an externally changed file | `mtimeMs`/`size` baseline compared before every save and every 2.5 s; conflict dialog decides keep/reload/overwrite. |
| Closing with unsaved work | Dirty tab close and window close require explicit Save / Don't Save / Cancel. |
| BOM and line endings lost | `hasBom` and `lineEnding` stored per document, restored on write. |
| Corrupt settings/session/recovery JSON | Sanitizers rebuild valid defaults and drop invalid entries instead of failing startup. |
| Invalid or hostile input | Validated commands, strict file-name/id patterns, CSP, sanitized CSS, URL allow-list, Raasta raw-HTML sanitization. |

## 9. Design decisions and trade-offs

1. **No Tauri fs plugin; custom Rust commands instead.** The spec asked to
   restrict filesystem permissions. Removing the fs plugin from the capability
   set removes the generic read/write surface entirely; every operation goes
   through a narrow command with its own extension/size/id checks. Cost: each
   new file feature needs a small Rust command.
2. **Raasta only.** No second editor, parser or highlighter is implemented; the
   `@raasta/core` pipeline is used only for non-interactive outline extraction
   and tests. Cost: accepting Raasta 1.0.0's serialization normalisations and
   math delimiter limits (documented in README).
3. **Typora CSS themes adapted, not loaded raw.** Loading community CSS directly
   would break on the different DOM, leak global styles, or load remote
   resources. The adapter scopes and sanitises, and reports warnings in
   Settings. Cost: some Typora-only features (imports, bundled fonts, print
   styles, chrome selectors) are unsupported.
4. **Chrome polarity override.** The interface deliberately takes only the
   theme's light/dark polarity from the neutral chrome palette, keeping
   readable controls independent of document colours (custom themes can set
   `--bg-color` to anything). Document surfaces keep the theme's exact colours.
5. **Derived dirty state.** `dirtyOf` compares content against `savedContent`
   instead of storing a boolean flag, so undo back to the saved state clears the
   dirty marker automatically and no edit path can forget to clear it.
6. **Frontend-side recovery protocol.** Windows/linux file operations are kept
   in Rust; the decision logic (what is dirty, what to offer, conflict
   resolution) lives in TypeScript where it is unit-tested and identical in
   browser and desktop modes.
7. **Browser fallback kept working.** Every service has a non-Tauri path so the
   UI can be developed and tested in a normal browser. Native-only features
   degrade explicitly.
8. **Font enumeration in Rust with cache.** `fontdb` lists installed family
   names without exposing any fs permission to JS; results are cached for the
   process lifetime.

## 10. Test architecture

- **Vitest** (Node environment, `src/**/*.test.ts`): 13 files, 100 tests.
  Pure logic tests cover paths, key combos, text/line endings, text stats,
  outline, extension checks, Markdown round-trip and characterization
  (sample + stress documents via `?raw`), settings coercion/font stacks, store
  helpers, command/shortcut validation and lookup, theme adapter (8 tests),
  theme service with fake `localStorage`, session/recovery sanitizers and
  round-trips.
- **Rust** (`cargo test` in `src-tauri`): 12 tests covering asset name
  sanitization, external URL validation, Markdown extension checks, recovery-id
  and theme-name strictness, document round-trip with BOM and line endings,
  rejection of non-Markdown paths and invalid UTF-8, unique image names, atomic
  write replacement, theme import sanitization and launch-arg filtering.
- **Build checks:** `npm run typecheck` (strict TypeScript 7, `noUnusedLocals`,
  `noUnusedParameters`, `verbatimModuleSyntax`) and `npm run build` (typecheck
  + Vite production build).
- **Manual/desktop checks:** browser-mode Playwright probes for RTL, themes and
  custom themes; desktop executable and installers/packages built with
  `npm run tauri build` (Windows exe + NSIS installer; Linux AppImage + `.deb`).
  See [`docs/TECHNICAL_EVALUATION.md`](docs/TECHNICAL_EVALUATION.md) and
  [`docs/RTL_TEST_RESULTS.md`](docs/RTL_TEST_RESULTS.md).
