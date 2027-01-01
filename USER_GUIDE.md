# User Guide

Markdown Studio 1.0.0 is a lightweight, offline desktop Markdown editor for
Windows and Linux with first-class Persian, English and mixed RTL/LTR support.
It is a focused personal editor: no account, no cloud, no telemetry, no
background services.

## 1. Installing

### Windows 10/11

- **Installer:** run `Markdown Studio_1.0.0_x64-setup.exe`. It installs the app
  and registers the `.md`, `.markdown`, `.mdown` and `.mkd` file associations
  with the "Markdown Document" icon.
- **Portable:** `markdown-studio.exe` can be started directly; keep
  `file-icon.ico` next to it if you want the file-association icon resource
  available.
- The WebView2 Runtime is required; it is preinstalled on Windows 11 and current
  Windows 10.

### Linux

Download the Linux release from
[GitHub Releases](https://github.com/DaneshJoy/markdown-studio/releases):

- **AppImage (portable):** `Markdown-Studio_1.0.0_amd64.AppImage`. Make it
  executable (`chmod +x Markdown-Studio_1.0.0_amd64.AppImage`) and run it. No
  installation is required, and the GTK/WebKitGTK libraries are bundled. If
  FUSE is unavailable, run it with `--appimage-extract-and-run`.
- **Debian/Ubuntu package:** `markdown-studio_1.0.0_amd64.deb`. Install with
  `sudo apt install ./markdown-studio_1.0.0_amd64.deb`; this adds the
  application-menu entry, icons and a handler for Markdown documents
  (`text/markdown`: `.md`, `.markdown`, `.mkd`). The package needs
  `libwebkit2gtk-4.1-0` and `libgtk-3-0`, which `apt` installs automatically.

The 1.0.0 Linux packages are built and verified on Ubuntu 26.04 x64. The
AppImage bundles libraries from that system (glibc 2.43+); the `.deb` binary
requires glibc 2.39+ (Ubuntu 24.04 or newer). See §17 for details.

### Starting the app

- Launch from the Start menu / application menu.
- Or double-click any associated Markdown file, or pass one or more Markdown
  files on the command line. If Markdown Studio is already running, the existing
  window is focused and the files open in new tabs (*single instance*).
- On first start with no saved session, a blank `Untitled.md` is created. Use
  **File → Open Sample Document** (or the empty-state buttons) to open the
  bundled Persian/English sample.

## 2. Window overview

```
┌ Menu bar: File  Edit  Format  View  Help ───────────────────────────────┐
├ Toolbar: New Open Save | Undo Redo | Paragraph style | B I Code Link    │
│          Image Table Code block Math block | Visual Source Split |      │
│          Sidebar | Theme ▾ | Settings                                   │
├ Tab strip: [● note.md ×] [Untitled.md ×] [+] ──────────────────────────┤
│ ┌ Sidebar (optional, hidden by default) ┐ ┌ Editor area ──────────────┐ │
│ │ Outline / Files / Search               │ │ Visual or Source or Split  │ │
│ └────────────────────────────────────────┘ └────────────────────────────┘ │
├ Status bar: save state · BOM · cursor line · words/chars/lines · mode · │
│             encoding/line endings · document name                       │
└──────────────────────────────────────────────────────────────────────────┘
```

- **Menu bar** — File (new, open, sample, save, save as, recent, close, exit),
  Edit (undo, redo, find, replace, command palette, settings), Format
  (paragraph style, headings 1–6, inline formats, link, image, table, code,
  math, lists, blockquote, horizontal rule), View (modes, sidebar panels,
  themes) and Help (keyboard shortcuts, about).
- **Toolbar** — the common commands as icon buttons with tooltips showing their
  shortcuts, a Paragraph style selector (`Paragraph`, `Heading 1`–`Heading 6`),
  the Visual/Source/Split switch, a sidebar toggle, the theme selector and
  Settings.
- **Tabs** — one tab per open document. A dot `●` means unsaved changes;
  middle-click or the `×` closes a tab.
- **Sidebar** — hidden by default; toggle with `Ctrl+Shift+B` or the toolbar
  button. Panels: Outline, Files (Open Documents + Recent) and Search.
- **Status bar** — clickable save state (`Saved`, `New document`,
  `Unsaved changes`, `Unsaved · recovery snapshot saved`, `Recovered`,
  `Changed on disk — click to review`, `File missing on disk`), BOM indicator
  (`BOM` when present, `UTF-8` otherwise), cursor line, word/character/line
  counts, editing mode, encoding and line endings (`UTF-8 · LF`, `CRLF` or
  `CR`), and the document name (hover shows the full path).
- The **window title** shows `● filename — Markdown Studio` while the document
  has unsaved changes.

## 3. Editing modes

| Mode | Surface | Best for |
| --- | --- | --- |
| **Visual** (default) | WYSIWYG editing where Markdown is rendered live | Everyday writing, Typora-style flow |
| **Source** | Raw Markdown in a CodeMirror 6 editor with syntax highlighting, line numbers, active-line highlight and word wrap | Precise control over syntax, large edits, exact whitespace |
| **Split** | Source on the left, live preview on the right, adjustable divider, scroll sync | Checking layout while editing source |

- Switch with the toolbar buttons, **View → Visual/Source/Split**, the command
  palette, or cycle modes with `Ctrl+Alt+P`.
- Each document remembers its own mode. Switching modes does not convert or
  lose content; cursor line and editing state are preserved when you switch or
  change tabs.
- The default mode for *new* documents is set in **Settings → Editor → Default
  mode for new documents**.
- Some formatting commands (for example heading levels, bold, table, link) are
  editor commands that apply where Raasta's editor supports them; the app shows
  a notice when a command is unavailable in the current mode or context.

### Notes about Visual mode and saving

Raasta re-serialises the document canonically when you edit in Visual mode:

- Table cells are padded to align columns and the delimiter row is written as
  `| - |` instead of `|---|`. Content is preserved; whitespace may change.
- Escaped math delimiters `\(…\)` are normalised to `(…)`. Use `$…$` for inline
  math and `$$…$$` for display math so it renders and survives saving.
- A blank line directly after a `$$` block may be removed.
- Source-mode edits are saved exactly as typed (apart from line-ending and BOM
  handling described below).

The text content itself (words, headings, code, tables, links) is not lost when
switching modes or saving. See [`docs/TECHNICAL_EVALUATION.md`](docs/TECHNICAL_EVALUATION.md)
for the measured characterisation.

## 4. Working with documents

### New, Open, Save

| Action | How |
| --- | --- |
| New document | `Ctrl+N`, toolbar **New**, **File → New Document**. Names increment `Untitled.md`, `Untitled 2.md`, … |
| Open | `Ctrl+O`, toolbar **Open…**, **File → Open…**. Multiple files can be selected. |
| Open Sample Document | **File → Open Sample Document** or the empty-state button |
| Save | `Ctrl+S`, toolbar **Save**. Untitled documents ask for a location (Save As). |
| Save As | `Ctrl+Shift+S`, **File → Save As…** |
| Close tab | `Ctrl+W`, the tab's `×`, or middle-click |
| Exit | **File → Exit** or the window close button |

Supported extensions: `.md`, `.markdown`, `.mdown`, `.mkd` (the extension is
checked case-insensitively; opening other file types is refused with a notice).
Non-Markdown files dropped on the window are rejected; image files are inserted
into the active document instead.

### Files, encodings and line endings

- Documents are read as UTF-8. Invalid UTF-8 is rejected with an error rather
  than guessed.
- A leading UTF-8 BOM is detected, removed from the editing buffer and written
  back on save; the status bar shows `BOM`.
- LF, CRLF and CR line endings are detected at open and reproduced on save; the
  status bar shows `UTF-8 · LF`, `UTF-8 · CRLF` or `UTF-8 · CR`.
- Saving a new document via Save As appends `.md` if no Markdown extension was
  typed.
- If the chosen Save As path is already open in another tab, you are offered to
  switch to that tab instead of creating a duplicate.
- If a save fails (permissions, disk full, path missing), the error is shown as
  a notice and the document stays dirty; nothing is silently dropped.

### Recent files

Opened and saved files are recorded in **File → Recent** (and the sidebar's
Files panel). The list length is controlled by **Settings → Files → Recent files
shown** (0–30, default 10). Clear it with **File → Clear Recent Files** or
**Settings → Files → Clear Recent**. A recent entry that no longer exists shows
an error notice instead of opening a blank tab.

### Drag and drop

- Drop one or more `.md`/`.markdown`/`.mdown`/`.mkd` files on the window to open
  them in tabs.
- Drop image files on the window to insert them into the active document (save
  the document first so images can be placed next to it).

### External changes

While a document with a path is open, the app checks its file every 2.5
seconds against the timestamp and size recorded at open/save.

- If the file changes on disk while your tab is **clean**, the editor reloads it
  and notifies `"name" was updated on disk and reloaded.`
- If the file changes while your tab has **unsaved edits**, the status bar shows
  `Changed on disk — click to review` and a dialog offers:
  - **Save As…** — write your version to a different file;
  - **Reload from Disk** — replace your editor content with the disk version;
  - **Keep My Version** — keep your edits and accept the disk file as outdated;
  - **Cancel** — decide later (the warning stays).
- If the file is deleted or moved, the status bar shows `File missing on disk`
  and saving recreates it (with a notice).
- Saving never overwrites a file that changed on disk since it was opened or
  last saved without asking first (`File changed on disk` dialog with Save As…,
  Reload from Disk, Keep My Version, Cancel).

### Closing and unsaved changes

Closing a dirty tab or exiting with dirty documents shows **Save / Don't Save /
Cancel** with the message that changes will be lost if not saved. Cancel stops
the operation. If saving fails or is cancelled inside the prompt, the tab is
not closed. Clean tabs close immediately.

## 5. Tabs and session restore

- Each tab keeps its own content, file path, unsaved state, editing mode,
  cursor line and recovery snapshot state.
- **Settings → Editor → Restore session on start** (on by default) reopens the
  documents from the last session, with their modes and cursor lines.
- If a restored document is clean, its tab reloads the current disk content. If
  it has unsaved changes from the previous session, the buffered content is
  kept and compared against the disk file (conflict warning if the disk file
  changed in the meantime).
- If *Restore session on start* is off, unsaved documents from an interrupted
  session are still preserved as recovery snapshots and offered by the Recovery
  dialog.

## 6. Auto-save and crash recovery

### Recovery snapshots (always on)

While a document has unsaved changes, Markdown Studio writes a recovery
snapshot of the editor content to its own temporary app-data folder (not next
to your document). The status bar shows `Unsaved · recovery snapshot saved`
when the snapshot is current. Snapshots are deleted when the document is saved
or closed cleanly.

After a crash, power loss or forced termination:

1. Start Markdown Studio. A **Recover unsaved work** dialog lists each
   snapshot with its file name and a preview.
2. Choose **Recover N Documents** to reopen them as tabs (marked
   `Recovered` in the status bar), or **Discard Recovery** to delete the
   snapshots.
3. Nothing on disk is overwritten by recovery. Recovered tabs are saved only
   when you press Save. If the original file changed on disk since the
   snapshot, saving asks before overwriting; if it is missing, saving recreates
   it.
4. Recovered documents that are clean session leftovers are never silently
   merged into an open tab with the same id.

Escape does not dismiss the Recovery dialog, so an accidental key press cannot
skip it. The snapshots live in the app-data `recovery/` folder; deleting files
there by hand also discards them.

### Auto-save (optional, off by default)

**Settings → Editor → Auto-save** periodically saves documents that already have
a file path on disk, every *Auto-save interval* seconds (5–600, default 30).
Untitled documents are not written to disk automatically because they have no
chosen location; their changes stay in recovery snapshots until you save them.
Auto-save pauses while a dialog is open.

## 7. Writing Markdown

Markdown Studio supports GitHub Flavored Markdown plus the extensions enabled
in Raasta's Markdown pipeline:

- headings (`#` … `######`), paragraphs, bold, italic, strikethrough, inline
  code, links, images, horizontal rules;
- bulleted, numbered and task lists (`- [ ]`, `- [x]`), nested lists;
- blockquotes;
- tables (GFM pipe tables);
- fenced code blocks with syntax highlighting;
- inline math `$E = mc^2$` and display math `$$ … $$` rendered with KaTeX;
- Mermaid diagrams in fenced `mermaid` code blocks;
- footnotes, callouts, front matter, autolinks and raw HTML (sanitised);
- TOC generation.

Only standard Markdown syntax is used — no proprietary syntax is added.

### Formatting commands

| Command | Default shortcut | Toolbar / menu |
| --- | --- | --- |
| Paragraph / Heading 1–6 | `Ctrl+Alt+0`, `Ctrl+Alt+1`…`6` | Paragraph style selector, Format menu |
| Bold / Italic / Strikethrough | `Ctrl+B` / `Ctrl+I` / `Ctrl+Shift+X` | Toolbar / Format |
| Inline code | `Ctrl+E` | Toolbar |
| Link… | `Ctrl+K` | Toolbar |
| Image… | — | Toolbar / Format |
| Table / Code block / Math block | `Ctrl+Alt+C` (code), `Ctrl+Alt+M` (math) | Toolbar / Format |
| Inline math, bulleted/numbered/task list, blockquote, horizontal rule | — | Format menu |

### Math delimiters

Use `$…$` and `$$…$$` for KaTeX math. Raasta 1.0.0 does not recognise the
`\(…\)` / `\[…\]` syntax: those appear as literal text, and re-saving through the
Visual mode rewrites `\(…\)` to `(…)`. The bundled sample document keeps the
`\(E = mc^2\)` / `\[ … \]` notation as a historical fixture, so those two lines
show literal text there.

## 8. Images

- **Insert:** click **Image** in the toolbar or use **Format → Image…** to pick
  one or more local images, or drop/paste image files. Inserting requires the
  document to be saved first (the app tells you: `Save the document first so
  images can be stored next to it.`).
- **Strategies** (Settings → Files → Images → *Images inserted from disk*):
  - **Copy into assets folder** (default): copies the image into the assets
    folder next to the document (default `assets`, configurable relative name or
    absolute folder) and inserts a relative link. Duplicate names get a unique
    name; the folder stays self-contained and portable.
  - **Link original using a relative path**: keeps the image where it is and
    inserts a relative path such as `./diagram.png` or `../images/diagram.png`.
    If the image is on a different drive/root, it is copied instead so no
    absolute path is written.
- Relative references are never rewritten to absolute paths.
- Supported image types: PNG, JPEG, GIF, WebP, BMP, AVIF and SVG, up to 30 MB.
- Local previews are read through the app's validated image command and shown
  as data URLs. Remote image URLs follow the CSP (`https:`/`http:` images may be
  displayed where the editor renders them; the app itself never uploads
  anything).

## 9. Themes

### Built-in themes

Pick a theme in the toolbar **Theme** selector, **View → Themes**, or
**Settings → Appearance → Document theme**:

- **GitHub Light** (default) — clean white page, GitHub-style headings, tables
  and code blocks;
- **GitHub Dark** — GitHub's dark palette with softened borders and blue
  accents;
- **Night** — dark, distraction-free palette with a narrower reading column;
- **Newsprint** — warm paper tones and serif typography for long-form reading;
- **Academic** — warm ivory paper, burgundy accents and classical serif
  headings for papers and theses.

Switching is instant and needs no restart. The theme applies to the document
surface; the surrounding application chrome (menus, toolbar, tabs, sidebar,
status bar) uses a neutral light or dark palette.

**Settings → Appearance → Application appearance**:

- **Interface colors**: *Match document theme* (follows the theme's light/dark
  polarity), *Always light*, or *Always dark*.
- **Reading width**: tick *Theme default* to use each theme's own column width,
  or untick it and set **Custom width** between 32 and 80 rem (0.5 rem steps).

### Custom CSS themes

Open **Settings → Custom Themes**.

- **Import CSS…** (desktop app) copies a Typora-style `.css` theme into the
  app's `themes/` folder. Your original file is never modified. The imported
  theme is compiled, sanitised, applied and selected immediately.
- **New Theme** lets you write a theme directly: enter a file name ending in
  `.css` (letters, digits, `.`, `-`, `_`, spaces; up to 120 characters) and the
  CSS source, then **Save & Apply**. A live preview under the editor shows the
  detected polarity (light/dark) and any warnings before you save.
- Saved themes appear in the Document theme grid and the toolbar selector under
  **Custom themes**. You can **Apply**, **Edit** or **Delete** them. Deleting
  removes the in-app copy only; the original file you imported from is not
  touched.

What the adapter does with your CSS:

- Scopes every rule to the theme, so it cannot affect the application chrome or
  other themes.
- Maps Typora selectors and classes to their Raasta equivalents: `#write` and
  `a`, `blockquote`, `table`, `h1`–`h6`, `code` etc. are scoped to the document
  surface; `.md-fences` → code blocks/islands, `.md-table` → tables, `.md-quote`
  → blockquotes, `.md-link` → links, `.md-image` → images, `.md-math-block` /
  `.md-math-inline` → math, old `.CodeMirror*` classes → CodeMirror 6 classes.
- Reads Typora variables `--bg-color`, `--text-color`, `--primary-color` and
  `--select-text-bg-color` and turns them into the app's theme tokens; the
  light/dark polarity is derived from the background colour's luminance.
- **Removed with a warning:** `@import`, `@charset`, `@font-face`,
  `@namespace`, `@page`, `expression()`, `behavior`, `-moz-binding`,
  `javascript:`/`vbscript:` values, and external `url(...)` (only
  `data:image/`, `#fragment` and empty URLs are allowed).
- **Skipped with a warning:** font-family/font-size/line-height declarations on
  `html`, `body`, `:root`, `#write` and layout declarations (margin, padding,
  position, …) on `html`/`body`/`:root` — Settings → Typography and the app
  layout stay in control. Colours and background on those selectors are kept as
  theme tokens.
- Kept: `@media`, `@supports`, `@layer`, `@container`, `@keyframes` (sanitised
  inside as well).
- A CSS syntax error is reported as a warning and the theme falls back to
  neutral light tokens instead of breaking the app.
- No JavaScript in a theme is ever executed; nothing in a theme can load remote
  content.

Warnings are shown in the New/Edit pane and in Settings → Custom Themes. For
the full selector mapping and token tables see
[`docs/THEME_COMPATIBILITY.md`](docs/THEME_COMPATIBILITY.md).

## 10. Typography and RTL/LTR

### Fonts

**Settings → Typography → Fonts**:

- **Persian font** — used for Persian/Arabic-script text and headings
  (default **Vazirmatn Variable**, bundled offline).
- **English font** — used for Latin text and headings (default **Inter
  Variable**, bundled offline).
- **Code font** — inline code, code blocks and the source editor (default
  **JetBrains Mono Variable**, bundled offline).

Each selector lists the bundled font, the current value and, in the desktop
app, installed system fonts read from the operating system. Bundled fonts need
no network and always work. Fallback stacks are built safely so a missing font
falls back through the bundled/Vazirmatn/Noto/Segoe/Tahoma chain.

**Size & spacing**:

- **Base font size** 12–24 px (default 16);
- **Line height** 1.30–2.20 (default 1.70);
- **Persian scale** 80–130 % (default 100 %), **English scale** 80–130 %
  (default 100 %), **Code scale** 75–120 % (default 100 %). Persian glyphs
  often read better slightly larger than Latin text.

Live previews of Persian, English and code text appear under the font selectors.

### Direction behaviour

- Direction is decided per block from the text's own letters: Persian, English
  and mixed paragraphs, headings, lists, blockquotes and table cells get the
  right direction automatically; there is no app-level RTL mode to toggle.
- Numbers, URLs, identifiers and inline code inside Persian text keep their
  natural LTR order.
- Keyboard shortcuts match physical key positions, so `Ctrl+S`, `Ctrl+B` etc.
  keep working while the keyboard layout is Persian.

For best Persian typography keep Vazirmatn or another good Persian font
selected and set the Persian scale slightly above 100 % if needed. Keyboard
shortcuts for inserting a half-space (ZWNJ) are provided by Raasta's editor
(Shift+Space or `Ctrl+Shift+2` in the editor) when that feature is active.

## 11. Sidebar

Open it with `Ctrl+Shift+B`, the toolbar sidebar button, or **View → Toggle
Sidebar**. It opens on the last-used panel (the choice is remembered in
settings):

- **Outline** — headings of the active document; click one to jump to it.
- **Files** — **Open Documents** list (click to activate, dirty dot shown) and
  **Recent** files you can reopen.
- **Search** — search across *all open documents*. Matching text is highlighted
  with `<mark>`; click a match to jump to that document and line. There is no
  global full-text index of your disk (by design).

## 12. Find, replace and the command palette

- **Find** (`Ctrl+F`) and **Find and Replace** (`Ctrl+H`) open the active
  editor's search panel.
- **Command Palette…** (`Ctrl+Shift+P`) lists every command with its category
  and current shortcut; type to filter and press Enter to run.
- **Keyboard Shortcuts** (`F1` or Help menu) shows the shortcut reference
  window.

## 13. Keyboard shortcuts

`Mod` means `Ctrl` on Windows/Linux (and `Cmd` on macOS). Shortcuts can be
changed in **Settings → Shortcuts**.

### File

| Command | Shortcut |
| --- | --- |
| New Document | `Ctrl+N` |
| Open… | `Ctrl+O` |
| Open Sample Document | — |
| Save | `Ctrl+S` |
| Save As… | `Ctrl+Shift+S` |
| Close Tab | `Ctrl+W` |
| Exit | — |
| Clear Recent Files | — |

### Edit

| Command | Shortcut |
| --- | --- |
| Undo | `Ctrl+Z` |
| Redo | `Ctrl+Shift+Z`, also `Ctrl+Y` |
| Find… | `Ctrl+F` |
| Find and Replace… | `Ctrl+H` |
| Command Palette… | `Ctrl+Shift+P` |
| Settings… | `Ctrl+,` |

### Format

| Command | Shortcut |
| --- | --- |
| Paragraph | `Ctrl+Alt+0` |
| Heading 1 | `Ctrl+Alt+1` |
| Heading 2 | `Ctrl+Alt+2` |
| Heading 3 | `Ctrl+Alt+3` |
| Heading 4 | `Ctrl+Alt+4` |
| Heading 5 | `Ctrl+Alt+5` |
| Heading 6 | `Ctrl+Alt+6` |
| Bold | `Ctrl+B` |
| Italic | `Ctrl+I` |
| Strikethrough | `Ctrl+Shift+X` |
| Inline Code | `Ctrl+E` |
| Link… | `Ctrl+K` |
| Image… | — |
| Table | — |
| Code Block | `Ctrl+Alt+C` |
| Math Block | `Ctrl+Alt+M` |
| Inline Math | — |
| Bulleted List | — |
| Numbered List | — |
| Task List | — |
| Blockquote | — |
| Horizontal Rule | — |

### View

| Command | Shortcut |
| --- | --- |
| Visual Mode | — |
| Source Mode | — |
| Split Mode | — |
| Cycle Editing Mode (`Visual → Source → Split`) | `Ctrl+Alt+P` |
| Toggle Sidebar | `Ctrl+Shift+B` |
| Sidebar: Outline | — |
| Sidebar: Open Documents | — |
| Sidebar: Search Open Documents | — |

### Help

| Command | Shortcut |
| --- | --- |
| Keyboard Shortcuts | `F1` |
| About Markdown Studio | — |

### Customizing shortcuts

**Settings → Shortcuts** lists every command grouped by category:

1. Click the shortcut button of a command (it shows `Press keys…`), then press
   the new combination. `Esc` cancels capture. The change applies immediately
   everywhere.
2. Validation rules:
   - the combination must include `Ctrl`/`Cmd` (or be a function key `F1`–`F12`);
   - `Esc`, `Enter` and `Tab` cannot be assigned to commands;
   - `Alt+F4` and similar OS-reserved combinations are refused;
   - a combination already used by another command is refused with
     `Already used by "Command".`
3. **Reset** restores one command's default; **Reset All Shortcuts** clears all
   overrides.

## 14. Settings reference

Open with `Ctrl+,` or the toolbar gear. Each section is on the left; values are
saved automatically and stored as JSON in the app-data folder.

### Appearance

- **Document theme** — built-in and custom theme cards (with polarity badge).
- **Interface colors** — *Match document theme* (default), *Always light*,
  *Always dark*.
- **Reading width** — *Theme default* checkbox (default on); **Custom width**
  slider 32–80 rem in 0.5 rem steps when unchecked.

### Typography

Fonts: Persian font, English font, Code font (bundled / current / installed
system fonts) with previews. Size & spacing: Base font size (12–24 px), Line
height (1.30–2.20), Persian scale (80–130 %), English scale (80–130 %), Code
scale (75–120 %).

### Editor

- **Default mode for new documents** — Visual (default), Source, Split.
- **Spell check** — webview spell checking in the visual editor and source pane
  (default off).
- **Word wrap in source mode** (default on).
- **Tab size** — 2 spaces (default) or 4 spaces.
- **Saving & recovery**:
  - **Auto-save** (default off);
  - **Auto-save interval** 5–600 s (default 30);
  - **Restore session on start** (default on).

### Files

- **Default save location** — suggested folder for new documents; empty uses
  the last used location (Browse… available in the desktop app).
- **Recent files shown** — 0–30 (default 10).
- **Clear recent files** — *Clear Recent* button showing how many entries are
  stored.
- **Images inserted from disk** — *Copy into assets folder* (default) or *Link
  original using a relative path*.
- **Assets folder** — folder name next to the document or an absolute path
  (default `assets`), used only in the copy strategy.

### Custom Themes

See §9 above: list of custom themes with Apply / Edit / Delete, **Import CSS…**,
**New Theme**, CSS editor with live polarity/warnings, **Save & Apply**.

### Shortcuts

See §13 above.

## 15. Where your data is stored

- **Documents and images** stay where you put them. The app only writes to
  paths you choose (open/save dialog, dropped file, image target).
- **App data** lives in the Tauri app-data folder for identifier
  `com.markdownstudio.app`:
  - Windows: `%APPDATA%\com.markdownstudio.app\`
  - Linux: `~/.local/share/com.markdownstudio.app/`

| File / folder | What it holds |
| --- | --- |
| `settings.json` | All settings and shortcut overrides |
| `session.json` | Open tabs, active tab, encoding/mode/cursor for session restore |
| `recovery/<docId>.json` | Unsaved-change snapshots for crash recovery |
| `themes/<name>.css` | Imported or authored custom themes (copies) |

Nothing is sent anywhere: the app makes no network requests and has no
telemetry, accounts or sync.

## 16. Troubleshooting

| Problem | What to do |
| --- | --- |
| App starts with settings missing or reset | `settings.json` in the app-data folder was unreadable or deleted; defaults are restored automatically. Check the folder is writable. |
| Recovery dialog appears after a crash | Choose **Recover N Documents** to restore the tabs, review them, then save what you need. **Discard Recovery** deletes the snapshots. |
| A recovered tab shows `Changed on disk` or `File missing on disk` | The file was edited or removed after the snapshot was taken. Saving asks before overwriting (or recreates a missing file). |
| `File changed on disk` on save | Another program modified the file. Choose Save As… to keep both, Reload from Disk to take the disk copy, or Keep My Version to overwrite on this save. |
| `File is already open` on Save As | The target path is open in another tab; switch to that tab or pick a different name. |
| Save does nothing / error notice | The document is read-only, the disk is full or the folder was removed. The tab stays dirty so nothing is lost; use Save As… to another location. |
| Math written with `\(…\)` or `\[…\]` shows as text | Use `$…$` / `$$…$$`. Re-saving in Visual mode rewrites `\(…\)` to `(…)`. |
| Tables look reformatted after saving | Visual-mode serialisation pads table columns and writes `| - |`. Content is unchanged; edit in Source mode if exact whitespace matters. |
| Imported Typora theme looks partly unstyled | Open Settings → Custom Themes → Edit on that theme; warnings explain skipped rules (`@import`, `@font-face`, root typography, unsupported selectors). See `docs/THEME_COMPATIBILITY.md`. |
| Text direction looks wrong in one block | Raasta decides direction per block by the majority of letters. Add a word in the intended script or split the block; mixed inline runs keep each script's direction. |
| Shortcut does nothing with a Persian layout | Shortcuts use physical key positions and should work; check Settings → Shortcuts for a conflict (a notice names the command that owns the combination). |
| A command says it is not available | Some formatting commands only apply in the editor surface or in supported modes/contexts; switch to Visual mode and retry. |
| Linux: cannot start AppImage | Install FUSE or run with `--appimage-extract`; make sure the file is executable (`chmod +x`). |
| Linux: missing webkit library | Install the packages listed in `DEVELOPMENT.md` §1. |

## 17. Known limitations

- **Math:** `$…$` / `$$…$$` only (Raasta 1.0.0); `\(…\)` displays literally and is
  normalised on Visual-mode re-save.
- **Visual-mode serialisation** normalises table spacing/delimiters, escaped
  math delimiters and an occasional blank line after `$$` blocks. Source-mode
  text is saved verbatim.
- **Very large documents** (e.g. the 5,000-line stress document) are slow in
  Visual mode; prefer Source mode or smaller files for very large notes. See
  `docs/TECHNICAL_EVALUATION.md` for measurements.
- **Custom Typora themes** are adapted, not drop-in: imports, font faces,
  external URLs, scripts and root/#write typography rules are removed or
  skipped with warnings. Original files are never modified.
- **Linux file associations and glibc baseline:** the desktop entry uses the
  shared `text/markdown` MIME type, which maps `.md`, `.markdown` and `.mkd`;
  `.mdown` file association is installed by the Windows installer only. The
  1.0.0 packages are built on Ubuntu 26.04 x64 (glibc 2.43): the AppImage
  requires glibc 2.43+ and the `.deb` binary requires glibc 2.39+ (Ubuntu 24.04
  or newer); rebuild on an older distribution for older systems.
- **Out of scope by design:** accounts, cloud sync, collaboration, graph view,
  plugin marketplace, built-in AI, note databases, PDF/HTML export, global
  full-text search across the disk.

## 18. License

Markdown Studio is distributed under **GPL-3.0-only**, the same license as
Raasta (`@raasta/*`), which it uses as its editor engine. Bundled fonts
(Vazirmatn, Inter, JetBrains Mono) are under the SIL Open Font License 1.1.
