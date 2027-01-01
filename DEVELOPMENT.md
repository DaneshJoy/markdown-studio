# Development Guide

How to set up, run, test, debug, extend and build Markdown Studio 1.0.0.
For how the code is organised, read [`ARCHITECTURE.md`](ARCHITECTURE.md) first.

## 1. Prerequisites

| Tool | Version used for 1.0.0 | Notes |
| --- | --- | --- |
| Node.js | v24.13.1 (20.19+ / 22 LTS+ also supported) | Vite 8 requires Node 20.19+ or 22.12+ |
| npm | 11.21.0 (10+ works) | `package-lock.json` is committed |
| Rust / Cargo | 1.96.0 stable (`rustup`) | MSRV of the locked dependency tree |
| Tauri CLI | `@tauri-apps/cli` 2.13.1 | Installed by `npm install`; use `npm run tauri …` or `npx tauri …` |

Platform toolchains:

- **Windows 10/11:** Visual Studio Build Tools with "Desktop development with
  C++" (MSVC linker + Windows SDK) and the WebView2 Runtime (preinstalled on
  Windows 11 and current Windows 10).
- **Linux (Ubuntu/Kubuntu 22.04+):**

  ```bash
  sudo apt update
  sudo apt install libwebkit2gtk-4.1-dev build-essential curl wget file \
    libxdo-dev libssl-dev libayatana-appindicator3-dev librsvg2-dev
  ```

> **`cargo-platform` pin.** `src-tauri/Cargo.lock` pins `cargo-platform` to
> `0.3.3`. Newer `0.3.5` requires rustc 1.97, which the 1.96 toolchain rejects.
> Keep `Cargo.lock` under version control and do not run `cargo update` without
> checking this.

## 2. First setup

```bash
git clone <repository> markdown-studio
cd markdown-studio
npm install
```

`npm install` fetches the frontend dependencies including the bundled Raasta
packages, fonts, and the Tauri CLI. The Rust crates are fetched on the first
`cargo`/`tauri` command.

## 3. Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Vite dev server at `http://127.0.0.1:1420` (browser mode, no desktop shell). |
| `npm run tauri dev` | Starts Vite and builds/runs the Tauri desktop window in debug mode. First Rust build takes several minutes. |
| `npm run build` | `tsc --noEmit && vite build` → production frontend in `dist/` (the Tauri `beforeBuildCommand`). |
| `npm run preview` | Serves the production `dist/` build locally. |
| `npm run typecheck` | Strict TypeScript check only (`tsc --noEmit`). |
| `npm test` | Vitest run of all unit tests (100 tests, 13 files). |
| `npm run test:watch` | Vitest watch mode. |
| `npm run tauri …` | Tauri CLI passthrough (`build`, `dev`, `icon`, `info`, …). |
| `cd src-tauri && cargo test` | Rust unit tests (12 tests). |

## 4. Development workflows

### Desktop development

```bash
npm run tauri dev
```

This runs `npm run dev` (Vite on 127.0.0.1:1420) and launches the debug window
against it. Hot reload works for frontend changes; Rust changes trigger a
rebuild and window restart. In debug builds the WebView devtools can be opened
with the usual shortcut (F12 / right-click → Inspect on Windows WebView2).

### Browser development

```bash
npm run dev
```

Useful for UI work, RTL checks and themes without rebuilding Rust. Behaviour
differences in browser mode (detected by `isTauri()` in
`src/services/settingsService.ts`):

| Feature | Desktop | Browser |
| --- | --- | --- |
| Open/Save | Native dialogs + Rust commands | `<input type=file>` + download |
| Settings, session, recovery, custom themes | App-data JSON / folders | `localStorage` keys |
| Custom theme import | File dialog + copy into `themes/` | Not available (notice tells you to author the CSS in Settings → Custom Themes → New Theme instead) |
| OS drag-drop of paths | Tauri drag-drop event | HTML5 file drop |
| File-association opening / second-instance | Yes | No |
| External-change polling, auto-save, recovery snapshots | Yes (recovery writes also happen in browser to localStorage) | Partial (no fs polling/auto-save) |
| Installed system fonts list | Rust `fontdb` | Bundled + current only |
| Window close guard | Tauri `onCloseRequested` | `beforeunload` prompt |

### Test-driven changes

1. Run `npm test` and `npm run typecheck` before starting.
2. Pure logic goes in `src/lib/`, `src/settings/`, `src/themes/themeAdapter.ts`,
   `src/app/commands.ts`, `src/app/store.ts`, `src/services/sessionService.ts`
   — all are covered by Vitest tests. Add or update the neighbouring
   `*.test.ts` first.
3. UI-only behaviour is verified manually in the browser and desktop builds
   (see §9).
4. Frontend changes must pass `npm run build`; Rust changes must pass
   `cargo test`.

## 5. Repository map

See [`ARCHITECTURE.md`](ARCHITECTURE.md) §3 and §6 for the full module and
command tables. Short version:

- `src/app/` — runtime store, actions, commands, bootstrap;
- `src/components/` — chrome and modals (only `Editor/DocumentEditor.tsx`
  touches Raasta);
- `src/services/` — the only place that calls `invokeTauri` for file/session
  operations;
- `src/editor/` — Raasta configuration + local image adapter;
- `src/themes/` — built-in CSS themes + custom theme compiler and service;
- `src/styles/` — `app.css` (Tailwind + chrome) and unlayered `document.css`
  (document typography);
- `src/lib/` — pure helpers with tests;
- `src-tauri/src/lib.rs` — all backend commands, validation and Rust tests;
- `sample-documents/` — the RTL/LTR sample and the generated 5,000-line stress
  document (`node scripts/generate-stress-document.mjs` regenerates it);
- `docs/` — evaluation reports and theme compatibility details;
- `public/theme-init.js` — pre-paint theme script (allow-list is duplicated
  here when adding a built-in theme).

## 6. Common tasks

### Add or change a command / shortcut

1. Add an entry to the `COMMANDS` array in `src/app/commands.ts` with `id`,
   `label`, `category`, `defaultShortcuts` (0 or more combos) and `run()`.
2. Implement the behaviour in `src/app/actions.ts` (or a component callback) and
   call it from `run`.
3. If the command should appear in menus/toolbars, update
   `src/components/MenuBar.tsx` / `Toolbar.tsx` (they reference ids).
4. Add a command-palette test or shortcut-validation test in
   `src/app/commands.test.ts` when behaviour changes.
5. Shortcut rules enforced by `validateShortcutFor`: must include `Mod` or be a
   function key F1–F12; Esc/Enter/Tab are refused; Alt+F4/Delete are reserved;
   conflicts with other commands are reported by label; overrides are stored in
   `settings.shortcuts` (`commandId → normalized combo`).
6. Default shortcuts are matched against physical `event.code` so non-Latin
   layouts keep working.

### Add a built-in theme

1. Create `src/themes/<id>.css` containing
   `:root[data-theme="<id>"] { … --ms-* chrome and --ms-doc-* tokens … }`
   and `:root[data-theme="<id>"] .rst-editor { … --rst-* variables … }`, following
   the tokens documented in [`docs/THEME_COMPATIBILITY.md`](docs/THEME_COMPATIBILITY.md).
2. Import the stylesheet in `src/themes/index.ts`.
3. Add the id to the `BuiltinThemeId` union and to `THEMES` (id, label, scheme,
   description) in `src/themes/types.ts`.
4. Add the id to the built-in allow-list in `public/theme-init.js`.
5. If the theme's default width differs, set `--ms-content-width` in the theme
   file; Settings overrides it inline when a custom reading width is chosen.
6. Verify in the browser (`npm run dev`) and take a sample-document screenshot
   for `docs/screenshots/` if the theme set changes visibly.

No Tailwind, component or document stylesheet changes are needed because
`document.css` and `app.css` only read tokens.

### Change the custom theme adapter

`src/themes/themeAdapter.ts` is pure and fully unit-tested in
`themeAdapter.test.ts` (scoping, selector mapping, token synthesis, root/#write
stripping, unsafe removal, malformed CSS, file-name sanitizing). When you change
a rule, update the tests first and keep these invariants:

- compiled CSS only ever targets `:root[data-theme="custom:<safeName>"]` or
  descendants scoped under `.app .rst-editor`;
- no `@import`, `@font-face`, `expression()`, `behavior`, `-moz-binding`, or
  external `url(...)` may survive;
- `--bg-color` / `--text-color` / `--primary-color` / `--select-text-bg-color`
  keep producing the `--ms-*`, `--ms-doc-*` and `--rst-*` tokens;
- warnings stay human-readable, deduplicated, capped at 24.

### Add or change a setting

1. Add the field to `Settings`, its default to `DEFAULT_SETTINGS`, and its
   validation/clamping to `coerceSettings` in `src/settings/settings.ts`.
2. Add a test in `src/settings/settings.test.ts`.
3. Add a control in the matching `src/components/settings/*Section.tsx`
   (section ids: `appearance`, `typography`, `editor`, `files`, `themes`,
   `shortcuts`).
4. If it affects runtime, read it from the store where needed (e.g.
   `themeRuntime.ts` for typography/theme fields, `runtime.ts` for auto-save,
   `actions.ts` for save/images/session).

### Add a Tauri command

1. Implement `#[tauri::command] fn name(...) -> Result<T, String>` in
   `src-tauri/src/lib.rs`, validating every input (extension, safe name/id,
   size limits). Use `app_data_dir()` + fixed names for app-data files and
   `write_atomic` for writes.
2. Register it in `tauri::generate_handler![…]`.
3. Wrap it in `src/services/*` using `invokeTauri<T>("name", { … })` and provide
   a browser fallback or graceful error when `!isTauri()`.
4. Add a `#[cfg(test)]` test in `lib.rs` for the validation rule.
5. Do **not** add `tauri-plugin-fs` or broad capabilities; the security model
   depends on the narrow command surface.

### Update the sample documents

- `sample-documents/test-document.md` is the RTL/LTR sample (11 sections). It is
  imported with `?raw` in `src/lib/sampleDocument.ts` and exercised by
  `src/lib/markdown.test.ts`; changing it may require updating expectations
  there. Keep its content valid Markdown; use `$…$`/`$$…$$` for math that must
  render in Raasta.
- `sample-documents/stress-5000-lines.md` is generated:
  `node scripts/generate-stress-document.mjs`.

## 7. Testing

```bash
npm test
```

Runs Vitest (node environment) over `src/**/*.test.ts`:

| File | Focus |
| --- | --- |
| `src/lib/paths.test.ts` | Path normalization, dirname, relative paths, absolute path detection (incl. Windows backslash), asset path resolution |
| `src/lib/keys.test.ts` | Combo parsing/formatting/matching, editable target detection |
| `src/lib/text.test.ts` | BOM stripping, line-ending detection/normalization |
| `src/lib/textStats.test.ts` | Word/character/line counting |
| `src/lib/outline.test.ts` | Heading extraction and structure |
| `src/lib/extensions.test.ts` | Markdown/image extension checks |
| `src/lib/markdown.test.ts` | Raasta pipeline validates sample; GFM/math byte-for-byte round-trip; table delimiter/escaping/blank-line normalisation characterised; malformed Markdown does not throw; stress document preservation and idempotency |
| `src/settings/settings.test.ts` | Defaults, coercion/clamping, font stacks, effective sizes |
| `src/app/store.test.ts` | `dirtyOf`, recovery ids, untitled naming, doc record defaults, immutable updates |
| `src/app/commands.test.ts` | Defaults, overrides, shortcut validation, physical-key matching (incl. Persian layout) |
| `src/themes/themeAdapter.test.ts` | Custom theme compilation, scoping, mapping, safety, malformed CSS |
| `src/themes/themeService.test.ts` | Name validation, localStorage CRUD, corrupt storage, compile cache |
| `src/services/sessionService.test.ts` | Session/recovery sanitizers, round-trips, invalid entries |

Browser-dependent modules are tested by stubbing globals:

```ts
const storage = new Map<string, string>();
vi.stubGlobal("window", { localStorage: { getItem, setItem, removeItem } });
```

Rust tests:

```bash
cd src-tauri
cargo test
```

12 tests: asset names, external URLs, Markdown extensions, strict theme names,
strict recovery ids, document path rejection, launch-arg filtering, invalid
UTF-8 rejection, unique image names, atomic write replacement, theme import
sanitization, document round-trip with BOM and line endings.

## 8. Building and releasing

### Version locations

Update the version in all of these when releasing:

1. `package.json` (`version`) and `package-lock.json` (root version entries);
2. `src-tauri/tauri.conf.json` (`version`);
3. `src-tauri/Cargo.toml` (`version`; `Cargo.lock` updates on next build);
4. `src/app/meta.ts` (`APP_VERSION`, shown in About);
5. `CHANGELOG.md` and installer names in `README.md`.

Keep them in sync: the bundle file names come from `tauri.conf.json`.

### Windows

```powershell
npm install
npm run tauri build
```

Verified for 1.0.0 on Windows 10.0.26300 (x64):

- `src-tauri/target/release/markdown-studio.exe`
- `src-tauri/target/release/bundle/nsis/Markdown Studio_1.0.0_x64-setup.exe`
  (4.70 MiB, produced by `makensis`)
- resource `src-tauri/target/release/file-icon.ico` next to the exe

`src-tauri/tauri.windows.conf.json` sets `bundle.targets` to `["nsis"]` and
`installerHooks: "nsis/hooks.nsh"`. The hook writes
`HKCU\Software\Classes\Markdown Document\DefaultIcon` to
`$INSTDIR\file-icon.ico` and notifies the shell (`SHChangeNotify`) so associated
`.md`/`.markdown`/`.mdown`/`.mkd` documents show the Markdown Document icon. No
MSI is produced with this configuration. The first bundling run downloads NSIS
tooling from GitHub release assets, so it needs network access.

Executable only (faster, no bundling): `npx tauri build --no-bundle`.

### Linux

Build on Linux (Ubuntu/Kubuntu 22.04+ recommended) with the packages from §1:

```bash
npm install
npm run tauri build
```

`src-tauri/tauri.linux.conf.json` sets `bundle.targets` to
`["appimage", "deb"]`. Outputs (verified for 1.0.0 on Ubuntu 26.04 x64):

- `src-tauri/target/release/markdown-studio` (17.3 MB)
- `src-tauri/target/release/bundle/deb/Markdown Studio_1.0.0_amd64.deb`
  (7.19 MiB)
- `src-tauri/target/release/bundle/appimage/Markdown Studio_1.0.0_amd64.AppImage`
  (86.87 MiB)

The first bundling run downloads `linuxdeploy`, `linuxdeploy-plugin-appimage`
and `AppRun` from GitHub release assets, so it needs network access. AppImage
bundling needs FUSE on the test machine (or `--appimage-extract-and-run`), and
deb bundling needs `dpkg-deb`. Build one bundle type at a time with
`npx tauri build --bundles deb` or `npx tauri build --bundles appimage`.

### Icons and branding

Source images used to generate the 1.0.0 assets: the supplied vector-style app
logo and the supplied "Markdown Document" icon. Generated outputs in the repo:

- app icon: `src-tauri/icons/*` (32/64/128/256 PNGs, `icon.ico`, `icon.icns`,
  Windows Store logos), `public/favicon.png`, `public/apple-touch-icon.png`,
  `src/assets/logo.png`, `src/assets/logo-256.png`;
- file-association icon: `src-tauri/icons/file-icon.ico` (bundled resource,
  referenced by `nsis/hooks.nsh` and `fileAssociations` in `tauri.conf.json`).

Regenerate with `npx tauri icon <path-to-logo.png>` for the app icon; the file
icon must remain a multi-size `.ico` (16/32/48/256) at the same path.

## 9. Manual verification checklist

Before calling a release done, run at least:

1. `npm test`, `npm run typecheck`, `npm run build`, `cargo test`.
2. Browser (`npm run dev`):
   - open the sample document (File → Open Sample Document) and check Persian,
     English, mixed direction, tables, code blocks, math, links;
   - switch Visual / Source / Split and confirm content is unchanged;
   - switch each built-in theme and a custom theme; check document tokens and
     chrome polarity;
   - Settings → Typography font changes and scales; Settings → Shortcuts
     capture and conflict messages.
3. Desktop (`npm run tauri dev` or the built exe):
   - New/Open/Save/Save As/Close with unsaved prompts;
   - open two tabs, verify tab switching keeps content and mode;
   - modify an open file in another editor and confirm the conflict prompt;
   - kill the process with unsaved changes, restart, confirm the Recovery modal
     offers the snapshot and that recovering then saving writes only on Save;
   - insert an image with both strategies (assets folder and relative path);
   - drag-drop a `.md` file and an image onto the window;
   - verify `%APPDATA%\com.markdownstudio.app\` contains `settings.json`,
     `session.json`, `themes/`, `recovery/`;
   - in the installed build, double-click an associated `.md` file and check the
     icon and that the file opens in a tab;
   - on Linux, launch the built executable, the payload extracted from the
     `.deb` and the AppImage with a Markdown file argument; confirm the window
     opens with the file loaded and Persian/English content renders.

Do not claim desktop behaviour from a compile alone; record what was actually
run, in which mode, and on which OS.

## 10. Debugging

- **Notices:** most runtime failures surface as a non-blocking toast with the
  error text from the Rust command; check it first.
- **App data:** inspect `settings.json`, `session.json`, `recovery/` and
  `themes/` under the app-data folder (see
  [`ARCHITECTURE.md`](ARCHITECTURE.md) §5). Deleting `settings.json` resets to
  defaults; deleting `recovery/` discards pending crash recovery.
- **Browser mode storage:** `localStorage` keys `markdown-studio.settings`,
  `.theme`, `.session`, `.recovery`, `.custom-themes`. Clear them from DevTools
  to reset state.
- **Rust errors:** `npm run tauri dev` prints command panics and build errors
  to the terminal; `cargo check` inside `src-tauri` is the fastest compile
  check.
- **Port conflict:** Vite is fixed to `127.0.0.1:1420` (`vite.config.ts`,
  `strictPort`); free the port before `tauri dev`.
- **Theme looks wrong:** check `document.documentElement.dataset.theme` and
  `dataset.ui`, the injected `<style id="markdown-studio-custom-theme">`, and
  compiled warnings in Settings → Custom Themes.
- **Editor missing / not updating:** the Raasta config objects in
  `DocumentEditor.tsx` must stay referentially stable; recreating them per
  render resets the editor.

## 11. Code conventions

- TypeScript strict mode, `verbatimModuleSyntax` (use `import type`), no unused
  locals/parameters, no `any` without reason.
- React 19 function components; state in the Zustand store
  (`src/app/store.ts`); patch documents only through `updateDoc` (immutable).
- Services are the only layer calling `invokeTauri`; components and actions call
  services. Every native call needs a non-Tauri branch.
- Pure logic in `src/lib` / `src/settings` / `src/themes` without DOM access
  where possible, with a colocated test.
- CSS: chrome tokens `--ms-*` only in `app.css`/components; document styles in
  the unlayered `document.css` using `--ms-doc-*` / `--rst-*`; no `!important`
  and no patching of Raasta sources.
- No filesystem plugin, no shell, no network, no telemetry. New features must
  fit the existing narrow command surface and document validation rules.
- Comments only for non-obvious constraints (e.g. why unlayered CSS or the
  duplicate allow-list is required), not for restating code.

## 12. Documentation to keep in sync

When behaviour changes, update: `README.md` (features, outputs, limitations),
this file (scripts, build steps, adding things), `ARCHITECTURE.md` (modules,
commands, storage, security), `USER_GUIDE.md` (user-visible behaviour,
shortcuts), `docs/THEME_COMPATIBILITY.md` (theme tokens/adapter),
`CHANGELOG.md`.
