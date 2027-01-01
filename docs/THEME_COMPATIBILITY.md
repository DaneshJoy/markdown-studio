# Theme Compatibility Report (1.0)

How the built-in themes (GitHub Light, GitHub Dark, Night, Newsprint,
Academic), the token architecture, and the custom Typora-style CSS adapter work
in Markdown Studio 1.0.

> **Status:** sections describing the PoC token values, selector mapping and
> screenshot measurements were written for 0.1.0 and remain valid for the
> built-in themes; 1.0 added the Academic theme, the custom theme adapter
> (`themeAdapter.ts` / `themeService.ts`), custom theme storage and the
> application-chrome polarity override described below.

## 1. What was required

- Minimal, distraction-free, Typora-like UI with a theme selector offering
  **GitHub Light, GitHub Dark, Night, Newsprint** and a new **Academic** theme
  as visual targets (not copies of Typora's proprietary assets).
- Investigate adapting Typora community CSS themes; prefer CSS adaptation.
- Identify incompatible selectors.
- Use Raasta-supported CSS variables.
- Keep application UI styling separate from document styling.
- Style document background, text colour, headings, font family/size/line
  height, content width, code blocks, inline code, blockquotes, tables and link
  colours.
- Support a controlled Typora CSS theme adapter: original files unchanged,
  unsupported selectors documented and reported, no arbitrary JavaScript, live
  switching.
- Stay extensible for later themes.

## 2. How Raasta theming works (documented, verified in the package)

Sources: Raasta docs "Themes and CSS" (`https://raastaeditor.ir/docs/config/theming`),
"Languages", and `docs/CONTRACTS.md` in the Raasta repository
(`github.com/ahmz1833/raasta`, `@raasta/*` 1.0.0).

- All Raasta CSS is shipped inside the CSS cascade layer **`@layer raasta`**.
  Any host rule outside a layer wins without `!important` and without patching
  Raasta.
- Raasta does **not** download fonts; the app loads them (1.0 bundles
  Vazirmatn, Inter and JetBrains Mono via `@fontsource-variable/*`).
- Theme variables are set on `.rst-editor` itself ("Values on a parent element
  have no effect, because the editor defines its own defaults") and can be
  scoped per theme on `.rst-editor`.
- Documented variables used or relevant here:
  `--rst-bg`, `--rst-fg`, `--rst-fg-muted`, `--rst-surface`, `--rst-surface-2`,
  `--rst-bar-bg`, `--rst-gutter-bg`, `--rst-border`, `--rst-accent`,
  `--rst-accent-fg`, `--rst-danger`, `--rst-warning`, `--rst-success`,
  `--rst-selection`, `--rst-code-bg`, `--rst-invisible`, `--rst-shadow`,
  `--rst-focus-ring`, `--rst-radius`, `--rst-font-sans`, `--rst-font-mono`,
  `--rst-font-size`, `--rst-line-height`, `--rst-ui-font-size`,
  `--rst-content-font`, `--rst-content-font-mono`, `--rst-content-max-width`,
  `--rst-syntax-{keyword,string,number,comment,function,type,property}`.
- Stable DOM selectors (Raasta `docs/CONTRACTS.md`): root `.rst-editor`,
  Visual surface `.rst-wysiwyg .ProseMirror`, Source surface
  `.rst-source .cm-editor .cm-content`, Split `.rst-split` with
  `.rst-split-source` and `.rst-split-preview > .rst-preview > .rst-content`,
  code islands `.rst-island[data-island="code"]` in Visual and `.rst-code-block`
  in rendered preview, inline code `code`, inline math `.rst-math-inline`,
  callouts `.rst-callout[data-callout]`, tables inside `.rst-table-frame`.
- `theme` option: `"light" | "dark" | "auto"`. Raasta sets
  `.rst-editor[data-theme="light|dark"]` and uses it for its own colour-scheme
  defaults and syntax palettes. The app passes the resolved theme scheme.

## 3. Typora community themes: why raw files cannot be loaded, and how 1.0 adapts them

Typora's "themes" are CSS files (sometimes with fonts/images, occasionally a
`theme.js`) that Typora loads into its own editor DOM. A typical community
theme is built around:

| Typora pattern | Example | Why it does not apply unchanged |
| --- | --- | --- |
| `#write` content container | `#write { max-width: 860px; padding: 30px 30px 40px; }` | No `#write` element exists; Raasta's writing surfaces are `.rst-wysiwyg .ProseMirror`, `.rst-source .cm-editor`, `.rst-content`. |
| `html`, `body`, `content` element IDs | `#content { font-family: … }` | Raasta does not own the page; the app shell is separate. |
| Typora CSS variables on `:root` | `--bg-color`, `--text-color`, `--side-bar-bg-color`, `--control-text-color`, `--primary-color`, `--monospace` | Raasta reads only `--rst-*`; the app reads `--ms-*`. |
| Renderer-injected `md-*` classes | `.md-fences`, `.md-table`, `.md-alert`, `.md-meta-block`, `.md-toc`, `.md-comment` | Raasta does not emit `md-*` classes; its equivalent elements are `.rst-code-block` / `.rst-island`, `table` / `.rst-table-frame`, `.rst-callout`, `.rst-math-inline`, etc. |
| Typora's source mode CodeMirror 5 classes | `.CodeMirror`, `.cm-s-typora-default`, `.CodeMirror-gutters` | Raasta's Source mode and code islands use CodeMirror 6 under `.rst-source .cm-editor` / `.rst-island .cm-editor`. |
| Sidebar / chrome | `#typora-sidebar`, `.typora-export`, `.typora-quick-open`, `#typora-source` | Not part of Raasta or of this app's chrome. |
| `@font-face` blocks pointing at local theme fonts | `url("github/fonts/…")` | Not loaded: Raasta does not download fonts and the adapter removes `@font-face`. |
| Print/export rules | `@media print { … }`, `.typora-export-content` | Export is not implemented. |

**Conclusion:** Typora theme files cannot be used as-is. The app therefore
includes a **controlled CSS adapter** that compiles an imported/authored CSS
file into a safely scoped theme. The original file is copied (desktop import)
or stored as an in-app copy (browser authoring); it is never modified.

### 3.1 Adapter pipeline (`src/themes/themeAdapter.ts`)

`compileCustomTheme(fileName, source)` returns `{css, warnings, scheme}`:

1. **Parse** with PostCSS (`postcss`). On a syntax error the result is neutral
   light fallback tokens plus a CSS comment `Theme could not be parsed` and one
   warning `CSS syntax error: …` instead of throwing.
2. **Collect tokens** from root-level custom properties:
   - `--bg-color` → `--ms-bg`, `--ms-doc-bg`, `--rst-bg`, code-surface tokens
   - `--text-color` → `--ms-fg`, `--ms-doc-fg`, `--rst-fg`
   - `--primary-color` → `--ms-accent`, `--ms-doc-link`, `--rst-accent`
   - `--select-text-bg-color` → `--ms-doc-selection`, `--rst-selection`
   Missing colours fall back to light-theme defaults; the scheme is dark when
   the luminance of `--bg-color` is below 0.45. The emitted root block also sets
   `color-scheme`, `--rst-*` aliases and defaults for the remaining tokens.
3. **Scope and transform** every other rule under the theme id and the document
   surface:
   `:root[data-theme="custom:<safeName>"] .app .rst-editor :is(.rst-wysiwyg .ProseMirror, .rst-content)`
   with the Typora→Raasta selector mapping in §3.2.
4. **Strip root-level declarations**: on `html`, `body`, `:root`, `#write`,
   `font-family`, `font-size`, `line-height` are skipped with
   `Typography declarations on html/body|#write were skipped so Settings → Typography stays in control.`
   Layout declarations (`margin`, `padding`, `position`, `width`, `display`, …)
   on `html`/`body`/`:root` are skipped with
   `Layout declarations on html/body were skipped; style document elements instead.`
   Colour/background declarations still feed the tokens. `#write` keeps layout
   declarations such as `max-width`, which are applied to the scoped content
   surface.
5. **Remove unsupported at-rules** (`@import`, `@charset`, `@font-face`,
   `@namespace`, `@page`, unknown at-rules) with a warning per kind
   (`@import was removed (unsupported in custom themes).`). Kept and sanitised
   inside: `@media`, `@supports`, `@layer`, `@container`, `@keyframes`.
6. **Sanitise declarations** (rules and keyframes alike): remove properties
   `behavior`, `-moz-binding`, `binding` with
   `Unsafe CSS property "<name>" was removed.`; remove values containing
   `expression(`, `javascript:`, `vbscript:` with
   `A CSS value for "<prop>" used a disallowed construct and was removed.`;
   remove `url(...)` unless it is `data:image/`, `#fragment` or empty, with
   `External url(...) in "<prop>" was removed. Only data:image/ and #fragment URLs are allowed in custom CSS.`
7. **Sanitise the scope name**: `[\\"]` is removed from the file name inside
   the `data-theme` attribute.
8. **Warnings** are deduplicated and capped at 24.

### 3.2 Selector and class mapping

| Typora target | Typora selector/class | Mapped to in custom themes |
| --- | --- | --- |
| Content column | `#write` | The content scope itself (`… :is(.rst-wysiwyg .ProseMirror, .rst-content)`) |
| Code blocks | `.md-fences` | `:is(.rst-island, .rst-code-block)` |
| Tables | `.md-table` | `table` (inside the content scope; `.rst-table-frame` wrappers inherited) |
| Blockquotes | `.md-quote` | `blockquote` |
| Links | `.md-link` | `a` |
| Images | `.md-image` | `.rst-image` |
| Math | `.md-math-block`, `.md-math-inline` | `.rst-math-display`, `.rst-math-inline` |
| Source mode | `.CodeMirror*` | `.cm-*` equivalents |
| Document elements | `h1`–`h6`, `p`, `a`, `code`, `pre`, `blockquote`, `table`, `th`, `td`, `hr`, `ul`, `ol`, `li`, `img` | Scoped under the content scope unchanged |
| Typora variables | `--bg-color`, `--text-color`, `--primary-color`, `--select-text-bg-color` | Tokens listed in §3.1 |
| Chrome/sidebar/export | `#typora-sidebar`, `.typora-export`, … | Not mapped (scoped as inert selectors that match nothing in the app) |

### 3.3 How the built-in themes were adapted (Typora → app tokens)

| Typora target | Typora selector (typical) | Markdown Studio / Raasta selector | Status |
| --- | --- | --- | --- |
| Content column width | `#write { max-width }` | `layout.contentMaxWidth` → `--rst-content-max-width`, plus `.app .rst-editor .rst-wysiwyg .ProseMirror { max-width: var(--ms-content-width) }` and `.rst-split-preview .rst-preview` padding from `--ms-page-pad-x` | Adapted |
| Page background / text | `html { background; color }`, `#write` | `--rst-bg`, `--rst-fg` on `.rst-editor` (`--ms-doc-bg`, `--ms-doc-fg`); chrome tokens `--ms-bg`, `--ms-fg` on `:root[data-theme]` | Adapted (separate tokens) |
| Headings | `#write h1…h6`, `h1 { border-bottom }` | `:is(.rst-wysiwyg .ProseMirror, .rst-content) :is(h1,…,h6)` with `--ms-doc-heading-*`; base font via `--rst-content-font` | Adapted |
| Links | `#write a` | `:is(…) a` with `--ms-doc-link`, `--ms-doc-link-hover` | Adapted |
| Inline code | `#write code`, `code { background }` | `:is(…) code` with `--ms-doc-inline-code-bg/fg` | Adapted |
| Code blocks | `#write .md-fences`, `.CodeMirror` | `.rst-island`, `.rst-code-block`, header `.rst-island-header` / `.rst-code-header`; colours `--ms-doc-code-block-bg`, `--ms-doc-code-border`; syntax colours `--rst-syntax-*` | Adapted (different structure) |
| Blockquotes | `#write blockquote` | `:is(…) blockquote` with `--ms-doc-blockquote-bg/border/fg` | Adapted |
| Tables | `#write table`, `.md-table` | `:is(…) table`, `th`, `td`, `tbody tr:nth-child(2n)` with `--ms-doc-table-*` | Adapted |
| Horizontal rule | `#write hr` | `:is(…) hr` with `--ms-doc-hr` | Adapted |
| Source mode colours | `.cm-s-typora-default .cm-*` | `--rst-syntax-*`, `--rst-gutter-bg`, `--rst-active-line` | Adapted via variables |
| Sidebar / quick open / export | `#typora-sidebar`, … | — | Not applicable |

All selectors targeting document typography live in the **unlayered**
`src/styles/document.css`; being unlayered they beat `@layer raasta` without
`!important`. No Raasta source file was modified.

## 4. Theme architecture in 1.0

```
public/theme-init.js       pre-paint: sets <html data-theme> from localStorage["markdown-studio.theme"]
                           (built-in ids + `custom:<safe name>`) to avoid a flash
src/themes/types.ts        BuiltinThemeId, THEMES (5 entries), DEFAULT_THEME_ID, isBuiltinThemeId, isCustomThemeId
src/themes/index.ts        imports the five built-in stylesheets, re-exports types
src/themes/<id>.css        one file per theme: :root[data-theme="<id>"] { --ms-* chrome + --ms-doc-* tokens }
                           and :root[data-theme="<id>"] .rst-editor { --rst-* editor variables }
src/themes/themeAdapter.ts compileCustomTheme(): Typora CSS → scoped, sanitised CSS + warnings + scheme
src/themes/themeService.ts custom theme list/save/delete/import (desktop `themes/` folder or browser
                           localStorage["markdown-studio.custom-themes"]), file-name validation, compileThemeCached
src/app/themeRuntime.ts    resolveActiveTheme + applyThemeToDocument: sets data-theme, data-ui, injects the
                           custom <style id="markdown-studio-custom-theme">, sets inline typography/width vars
src/styles/document.css    shared document geometry + typography rules (unlayered)
src/styles/app.css         Tailwind v4 + @theme inline mapping --color-* → --ms-*, chrome component classes,
                           and :root[data-theme][data-ui="light"|"dark"] chrome palette overrides
```

Token separation:

- **Application chrome** (menus, toolbar, tabs, sidebar, status bar, modals)
  uses only `--ms-bg`, `--ms-bar-bg`, `--ms-surface*`, `--ms-fg`,
  `--ms-fg-muted`, `--ms-border`, `--ms-accent*`, `--ms-danger`, `--ms-shadow`,
  `--ms-font-ui` (Tailwind utilities generated from these tokens). It never
  reads `--rst-*` or `--ms-doc-*`.
- **Document** uses `--ms-doc-*`, `--ms-content-width`, `--ms-page-pad-*` and
  Raasta's `--rst-*` variables. `document.css` never styles the chrome.
- **Chrome polarity:** `index.html` + `themeRuntime.ts` set
  `documentElement.dataset.ui` to the theme scheme (`light`/`dark`) when
  *Interface colors* is "Match document theme", or to the forced value. Rules
  `:root[data-theme][data-ui="light"|"dark"]` (specificity 0,3,0) override the
  theme files' chrome tokens (0,2,0), so window chrome always comes from the
  neutral light/dark palette while the document keeps the theme's own colours.
  This is intentional (see the Settings description "Follow the document
  theme's light or dark polarity, or force one for the window chrome").
- **Typography:** Settings values are applied as inline CSS variables on
  `documentElement` (`--ms-font-persian`, `--ms-font-english`, `--ms-font-code`,
  `--ms-font-size-fa/en/code`, `--ms-line-height`, `--ms-content-width`) and
  win over theme defaults.
- **Custom themes:** a custom theme has id `custom:<fileName>`. Its compiled
  CSS is inserted into `<style id="markdown-studio-custom-theme">` and scoped
  to `:root[data-theme="custom:<safeName>"]`; the root block defines the app's
  `--ms-*` / `--ms-doc-*` / `--rst-*` tokens so chrome and document both pick
  up its colours.
- Compilation results are cached by `compileThemeCached` (Map keyed by
  `fileName + content`, capped at 24 entries) so switching themes does not
  re-parse CSS.

Adding a built-in theme later: create `src/themes/<id>.css` with the two
blocks above, import it in `src/themes/index.ts`, add the id to
`BuiltinThemeId` and `THEMES` in `src/themes/types.ts`, and add the id to the
allow-list in `public/theme-init.js`. No component or document CSS changes are
needed.

Custom theme file-name rules (`isValidCustomThemeFileName` in TS and
`valid_theme_name` in Rust): must end with `.css` (case-sensitive), at most 120
characters, not start with `.`, and contain only ASCII letters, digits, `.`,
`-`, `_` and spaces; content at most 512 KB and must be UTF-8. Import cleans
the source file name to a safe `.css` name (`theme_file_name_from_source`).

## 5. The five themes

All values are original colours chosen for this project; no Typora files, fonts
or images were copied.

| Token (purpose) | GitHub Light | GitHub Dark | Night | Newsprint | Academic |
| --- | --- | --- | --- | --- | --- |
| Scheme | light | dark | dark | light | light |
| Page background `--ms-bg` / `--ms-doc-bg` | `#ffffff` | `#0d1117` | `#10131a` | `#f6f1e4` | `#fbf9f4` |
| Text `--ms-fg` / `--ms-doc-fg` | `#1f2328` | `#e6edf3` | `#d6dce8` | `#2a241b` | `#24211c` |
| Toolbar/status bar `--ms-bar-bg` | `#f6f8fa` | `#010409` | `#0b0e14` | `#ece5d3` | `#f3efe5` |
| Border `--ms-border` / `--rst-border` | `#d1d9e0` | `#30363d` | `#262e3d` | `#d3c7ad` | `#d9d1bf` |
| Accent `--ms-accent` / `--rst-accent` | `#0969da` / `#0969da` | `#1f6feb` / `#4493f8` | `#7c9cf5` / `#7c9cf5` | `#9a3412` / `#9a3412` | `#7b2d26` / `#7b2d26` |
| Content width `--ms-content-width` | `50rem` | `50rem` | `44rem` | `44rem` | `46rem` |
| Page padding (block / inline) | `2.5rem / 3rem` | `2.5rem / 3rem` | `3rem / 3rem` | `3rem / 3.5rem` | `3.25rem / 3.5rem` |
| Font size / line height (theme fallback) | `16px` / `1.7` | `16px` / `1.7` | `16px` / `1.8` | `17px` / `1.85` | `17px` / `1.7` |
| Heading font | theme content font | theme content font | theme content font | serif (Georgia, Iowan, Palatino, then Vazirmatn) | `"Iowan Old Style", "Palatino Linotype", "Book Antiqua", Georgia, "Vazirmatn Variable", serif` |
| Heading weight | `600` | `600` | `700` | `700` | `700` |
| H1 / H2 rule | `#d1d9e0` / `#d1d9e0` | `#30363d` / `#30363d` | transparent / `#262e3d` | `#2a241b` (2px) / `#b9a98c` | `#2f2a22` (2px) / `#cfc5b1` |
| Link / hover | `#0969da` / `#0550ae` | `#4493f8` / `#58a6ff` | `#82aaff` / `#a5c0ff` | `#8f3a1c` / `#6f2a10` | `#7b2d26` / `#5a1e18` |
| Inline code bg / fg | `rgba(175,184,193,.2)` / `#1f2328` | `rgba(110,118,129,.4)` / `#e6edf3` | `rgba(255,255,255,.07)` / `#e3e8f2` | `rgba(120,90,40,.12)` / `#3a2c1c` | `rgba(120,100,70,.13)` / `#3a3228` |
| Code block bg / border | `#f6f8fa` / `#d1d9e0` | `#161b22` / `#30363d` | `#0c0f15` / `#232b3a` | `#efe8d8` / `#d3c7ad` | `#f4f0e6` / `#d9d1bf` |
| Blockquote bg / bar / text | transparent / `#d1d9e0` / `#59636e` | transparent / `#3b434b` / `#8b949e` | `rgba(124,156,245,.06)` / `#3a4a6b` / `#9aa6bd` | `rgba(255,255,255,.35)` / `#b9a98c` / `#5e5344` (+ italic) | `rgba(123,45,38,.045)` / `#7b2d26` / `#514a3f` (+ italic) |
| Table head bg / border / stripe | `#f6f8fa` / `#d1d9e0` / transparent | `#161b22` / `#30363d` / transparent | `#171c26` / `#2a3242` / `rgba(255,255,255,.02)` | `#ece5d3` / `#c9bca0` / `rgba(120,90,40,.04)` | `#f0ebde` / `#cfc5b1` / `rgba(80,60,30,.03)` |
| HR `--ms-doc-hr` | `#d1d9e0` | `#30363d` | `#2a3242` | `#b9a98c` | `#c8bea9` |
| Radius `--rst-radius` | `6px` | `6px` | `8px` | `4px` | `3px` |
| Selection `--rst-selection` | `rgba(84,174,255,.35)` | `rgba(56,139,253,.4)` | `rgba(124,156,245,.32)` | `rgba(154,52,18,.2)` | `rgba(123,45,38,.2)` |
| Syntax: keyword / string / number / comment / function / type / property | `#cf222e` / `#0a3069` / `#0550ae` / `#59636e` / `#8250df` / `#116329` / `#953800` | `#ff7b72` / `#a5d6ff` / `#79c0ff` / `#8b949e` / `#d2a8ff` / `#7ee787` / `#ffa657` | `#c792ea` / `#c3e88d` / `#f78c6c` / `#6b7a90` / `#82aaff` / `#ffcb6b` / `#89ddff` | `#8b2c2c` / `#2f6b3a` / `#8a4b08` / `#7c7263` / `#5b3a8c` / `#1f5f7a` / `#8a4b08` | `#7b2d26` / `#3f6212` / `#8a4b08` / `#8a8172` / `#1f4f7a` / `#5b3a8c` / `#8a4b08` |

Each theme file also sets `--rst-fg-muted`, `--rst-surface`, `--rst-surface-2`,
`--rst-accent-fg`, `--rst-danger`, `--rst-warning`, `--rst-success`,
`--rst-shadow`, `--rst-focus-ring`, `--rst-invisible`, `--rst-gutter-bg`,
`--rst-active-line`, `--rst-ui-font-size`, `--rst-font-sans`,
`--rst-font-mono`, `--rst-content-font-mono`, `--rst-code-bg` — see
`src/themes/*.css`.

### 5.1 Notes on specific choices

- **Font fallback for Persian:** content stacks keep `"Vazirmatn Variable"`
  ahead of generic families; per Raasta's documented guidance the stacks avoid
  relying on a trailing generic keyword for Persian glyphs. `academic.css` and
  the other themes map `--rst-font-sans`, `--rst-content-font` and
  `--rst-font-mono` to the user's Settings fonts (`--ms-font-*`), with the
  theme's own stacks as fallback — so changing fonts in Settings changes every
  theme.
- **Academic:** warm ivory paper (`#fbf9f4`), burgundy accent (`#7b2d26`),
  classical serif headings with a 2px H1 rule, letter-spaced H1/H2, italic
  blockquotes (with nested emphasis set back to normal), quiet table rules and
  a narrow 46rem measure — aimed at papers, theses and long-form Persian or
  English writing.
- **GitHub themes** keep GitHub's neutral palettes and muted inline-code
  background; **Night** uses a narrower 44rem column, higher line-height and a
  soft indigo accent; **Newsprint** uses warm paper tones, a heavier ruled H1,
  serif body copy and italic blockquotes.
- **Code blocks:** `document.css` sets block/island background from
  `--ms-doc-code-block-bg` and inline code from `--ms-doc-inline-code-bg` so a
  theme can distinguish a block surface from a pale inline chip (GitHub Light:
  chip `rgba(175,184,193,.2)` vs block `#f6f8fa`).
- **No `!important`, no Raasta patching:** every document override relies on
  cascade layers (unlayered host CSS vs `@layer raasta`).

## 6. Verification

### 1.0 automated verification

- `src/themes/themeAdapter.test.ts` (8 tests): identifier helpers; token
  synthesis, scoping and Typora class mapping (`.md-fences` →
  `:is(.rst-island, .rst-code-block)`, `.md-table td` → `table td`,
  `.md-quote` → `blockquote`, `--ms-bg`/`--ms-doc-fg`/`--ms-accent`/
  `--ms-doc-selection`/`--rst-fg` tokens, `#write`/`.md-*`/`font-size: 16px`
  absent, both typography warnings present); dark detection (`--bg-color:
  #0d1117` → dark, `--ms-accent: #58a6ff`, no warnings); light fallback tokens
  when no colours are declared; root layout/typography stripping while keeping
  colours; removal of `@import`, `@font-face`, `behavior`, `expression(`,
  external `url(...)` with the exact warnings while keeping `data:` URLs,
  `@keyframes`, `@media` and mapping inside them; malformed CSS fallback and
  `CSS syntax error:` warning; file-name scoping sanitisation.
- `src/themes/themeService.test.ts` (6 tests): custom theme file-name
  validation, save/dedupe/sort/delete against a stub `localStorage`, rejection
  of invalid names, corrupt-storage handling, invalid-entry filtering and
  `compileThemeCached` reuse/recompilation.
- Manual browser check in 1.0 (dev server, Playwright): a custom theme
  (`Probe.css`) with `.md-fences`, `.md-table td`, `.md-quote`, `#write`,
  `:root` tokens and a malformed rule was imported via storage and selected;
  computed styles confirmed the custom tokens (`--ms-doc-bg: #fdf6e3`),
  scoped document rules (`:is(.rst-island, .rst-code-block)`, `table td`,
  `blockquote`) and the separate neutral chrome tokens from the polarity
  override.

### PoC-era visual verification (0.1.0, historical)

Applied in the production build (`vite preview`, Chromium/Playwright). For each
theme, selecting it in the toolbar `<select>` updated `<html data-theme>`, the
editor root's `data-theme`, and the computed colours:

| Theme selected | `html[data-theme]` | `.rst-editor[data-theme]` | Computed editor background | Computed document text colour |
| --- | --- | --- | --- | --- |
| GitHub Light | `github-light` | `light` | `rgb(255, 255, 255)` | `rgb(31, 35, 40)` |
| GitHub Dark | `github-dark` | `dark` | `rgb(13, 17, 23)` | `rgb(230, 237, 243)` |
| Night | `night` | `dark` | `rgb(16, 19, 26)` | `rgb(214, 220, 232)` |
| Newsprint | `newsprint` | `light` | `rgb(246, 241, 228)` | `rgb(42, 36, 27)` |

The screenshots in `docs/screenshots/` (`visual-github-light.png`,
`visual-github-dark.png`, `visual-night.png`, `visual-newsprint.png`,
`source-github-dark.png`, `split-github-light.png`,
`visual-table-code-math.png`, `visual-mixed-rtl-ltr.png`) were captured for the
PoC layout and predate the 1.0 interface, the Academic theme and custom
themes; they are kept as historical evidence of the theme tokens only.

## 7. Incompatibilities and limitations

1. **Typora theme packages are adapted, not drop-in.** In 1.0 an imported
   Typora CSS file is compiled by the adapter (§3): selectors and classes in
   §3.2 are mapped, tokens are synthesised, and what cannot be supported is
   removed or skipped with a warning. Chrome selectors (sidebar, quick open,
   export) have no counterpart and match nothing.
2. **Theme font files** referenced by Typora themes (`@font-face` /
   `url(...)`) are removed; only bundled fonts and installed system fonts
   selected in Settings are used.
3. **Print / PDF export styles** are not supported (no export feature in this
   scope); `@media print` still compiles as a media rule but nothing triggers
   printing.
4. **Root and `#write` typography** from custom themes are skipped with a
   warning so Settings → Typography stays authoritative; colours from those
   rules are used as tokens instead.
5. **Document typography overrides in built-in themes live in host CSS**
   (`document.css`) rather than pure `--rst-*` variables, because Raasta exposes
   variables for colours, fonts, sizes and width but not for heading rules,
   table cell padding or blockquote bars. This relies on Raasta's documented
   `.rst-*` DOM contract and the `@layer raasta` guarantee; a future Raasta
   major version could rename these selectors.
6. **Callouts, task lists, images and Mermaid** inherit Raasta's base styling
   and the theme's `--rst-surface`/`--rst-border`/`--rst-accent` colours; they
   are not individually themed in the built-in stylesheets.
7. The pre-paint allow-list in `public/theme-init.js` is duplicated data;
   adding a built-in theme requires updating it alongside
   `src/themes/types.ts` and `src/themes/index.ts`.
8. In browser development mode, custom themes live in `localStorage` and
   importing a CSS file is unavailable (a notice points to **New Theme** in
   Settings); the desktop app stores them in `themes/<name>.css` under the
   app-data folder.
