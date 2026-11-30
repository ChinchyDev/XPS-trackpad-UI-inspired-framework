# EdgeLit user guide

For someone who wants to build pages with EdgeLit. About 15 minutes to read. (For the *why*, see `HOW-IT-WORKS.md`; for the complete rulebook and every token, see `DESIGN.md`.)

## 1. The look in one paragraph

Flat dark-charcoal (or soft-grey) surfaces. Nothing floats and nothing casts a shadow. Where a control is, and what state it is in, is shown by **light on its edges**: buttons light their top edge, fields get short vertical ticks at each side, tabs light the selected item's leading edge, alerts light their whole outline. More engagement means more light (rest, hover, pressed). Colour is rare: one accent (cyan) plus four meaning-carrying signal colours: red (critical), amber (warning), green (ok), sky-blue (notice).

## 2. Set up a page

See the snippet in `README.md`. Three things people forget:

1. `<body class="me">`: without it you get no base type, background, reduced-motion or print styles.
2. `<script src="edgelit-icons.js">` must be the *first* thing inside `<body>` if you use icons.
3. Keep the `dist/` and `icons/` folders next to `edgelit.css`.

### The config CLI (recommended for real projects)

`node edgelit-init.js init` asks ~8 questions (theme, density, direction, motion, accent, fonts, icons) and writes:

- `edgelit.config.json` — your project's source of truth (JSON Schema: `edgelit.config.schema.json`).
- `edgelit.config.css` — generated contrast-safe custom accents derived against *your* surfaces. Load it after `edgelit.css`. It is generated; never hand-edit it.
- `starter.html` — a working page wired to your config (theme restored from `localStorage`, falls back to your default).
- A delimited `edgelit-config` block inside `DESIGN.md` — so agents reading the spec see your project config without touching generated content.

`node edgelit-init.js config` re-runs the questionnaire with diffs and confirmation (`--yes`/`--json`/`--dir`/`--kit`/`--force` for scripting). `node edgelit-init.js doctor` runs eight health checks — config validity, the `edgelit.config.css` contract, framework files, the `.me` scope, font/icon consistency, agent-kit freshness, accent contrast — and `doctor --fix` regenerates only `edgelit.config.css`. Everything is dependency-free: no npm install.

### Security headers

For production use, consider these security headers:

**Content Security Policy (CSP):**
EdgeLit has no inline scripts or styles in the core framework, making it CSP-friendly. If you use Google Fonts (opt-in), add:
```
Content-Security-Policy: default-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; script-src 'self'
```
If you don't use Google Fonts, remove the `https://fonts.googleapis.com` and `https://fonts.gstatic.com` from the CSP.

**Subresource Integrity (SRI):**
If you host the framework files on a CDN, use SRI hashes to prevent tampering. The release package includes `sri-hashes.json` with pre-computed SHA-384 hashes. To generate hashes for your own build:
```bash
npm run build:sri
```
Then use the hashes in your HTML:
```html
<link rel="stylesheet" href="edgelit.css" integrity="sha384-HASH_FROM_SRI_JSON">
<script src="edgelit.js" integrity="sha384-HASH_FROM_SRI_JSON"></script>
```

**Other recommended headers:**
- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: DENY` (or `SAMEORIGIN` if needed)
- `Referrer-Policy: strict-origin-when-cross-origin`

Switch theme with `ME.theme` (edgelit.js): `ME.theme.set('light')`, `ME.theme.get()`, `ME.theme.toggle()`. The choice persists in `localStorage`; call `ME.theme.apply()` once at startup to restore the saved theme, falling back to `prefers-color-scheme`, then dark. For declarative toggles, add `data-theme-toggle` to a button (flips the theme) or wrap buttons in `data-theme-group` with `data-theme-value="dark"|"light"` (picks a theme and keeps `aria-pressed` in sync). The low-level equivalent is `document.documentElement.dataset.theme = 'light' | 'dark'`.

**Theme presets** ship alongside dark and light: `midnight` (a cooler, deeper dark), `paper` (a warmer light) and `contrast` (pushed separations for readability). They need no JavaScript — `data-theme="midnight"` on `<html>` just works. To let `ME.theme.set()`/`apply()` accept them, declare the ones you offer: `<html data-edgelit-themes="dark light midnight paper contrast">` (default allowlist is `dark light`; unknown stored values still fall back to `prefers-color-scheme`).

**Accent presets** recolour every lit edge without touching CSS: `data-accent="violet"`, `"magenta"`, `"lime"` or `"moss"` on the same element that carries `data-theme` (usually `<html>`). They are derived through the same contrast gate as a custom seed and assume the stock surfaces — a custom surface rebrand should re-derive instead (section 9).

Switch direction with `dir="rtl"` on `<html>`. Switch density with `data-density="compact"`, `"roomy"` or `"spacious"` on any container (control heights 28 / 44 / 52px; default is 36px, and touch devices keep a 44px floor — spacious stays 52px because it already clears the floor). Switch motion with `data-motion="calm"` on any ancestor: every state still changes, but transitions shorten, the orbiting busy-light stops and edge fades become instant. `"full"` (the default) animates everything; `prefers-reduced-motion` overrides both.

### Fonts and privacy

EdgeLit is designed for two families: **Jost** (interface) and **Cormorant Garamond** (titles, big numbers). This package bundles **no font files** — until you add fonts, pages use the fallback stacks (Futura / Century Gothic / Segoe UI, Georgia) and still look right, just less refined. Three options:

1. **Self-host (recommended):** download the woff2 files from fonts.google.com (both families are SIL OFL), serve them yourself, and add `@font-face` rules. Works offline, zero third-party requests.
2. **Google Fonts (opt-in):** add these links BEFORE the `edgelit.css` link in your HTML `<head>`:

```html
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@500;600;700&family=Jost:wght@300;400;500;600&display=swap" rel="stylesheet">
```

   **Privacy trade-off:** Google receives visitor IP addresses and basic browser information.
3. **Nothing:** the fallbacks are part of the design.

## 3. Layout

| Class | Does |
|---|---|
| `.me-stack` | Vertical stack with a gap |
| `.me-row` | Horizontal row that wraps |
| `.me-grid` | Auto-fit grid; set `style="--cell-min:200px"` for the minimum cell width |
| `.me-panel` | A flat framed surface. Group related things in ONE panel |
| `.me-rule` | A hairline divider |

Pages adapt to the width of their *container* (not the screen), so a panel in a narrow column rearranges itself correctly.

## 4. The everyday components

```html
<!-- buttons: one primary per view -->
<button class="me-btn me-btn--primary">Save</button>
<button class="me-btn">Cancel</button>
<button class="me-btn me-btn--danger">Remove</button>

<!-- a field -->
<div class="me-field">
  <label class="me-label" for="n">Name</label>
  <div class="me-anchor"><input id="n"></div>
  <span class="me-hint">Shown under the field</span>
  <span class="me-error-msg">Shown when the field has data-signal="err"</span>
</div>

<!-- an alert (colour + a glyph: ✓ ! ✕ i) -->
<div class="me-alert" data-signal="warn" role="alert"><span class="me-glyph">!</span><div><div class="me-alert-title">Heads up</div>Details here.</div></div>

<!-- a status badge (only statuses get a fill) -->
<span class="me-badge me-badge--fill" data-signal="ok">Active</span>

<!-- a stat card -->
<div class="me-stat"><span class="me-label">Active</span><span class="me-stat-value">24</span><span class="me-delta me-dim">across 4 groups</span></div>

<!-- a table (always wrap it) -->
<div class="me-table-wrap" data-me-scroll>
  <table class="me-table"><thead><tr><th class="me-label" scope="col">Name</th></tr></thead><tbody><tr><td>North 1</td></tr></tbody></table>
</div>
```

Signal colours: put `data-signal="ok|warn|err|info"` on any element. Use `class="me-sig"` for text in the signal colour.

Also available: tabs, side navigation with collapse, breadcrumbs, pager, segmented control, switch, checkbox, radio, slider, meter, accordion, menu, tags, skeleton loaders, steps, and dialogs (`<dialog class="me-modal">`). `examples/garden.html` shows every one working; open it and read its source.

## 5. Dialogs

```html
<dialog class="me-modal me-lit" id="dlg" data-lit="t" aria-labelledby="h">
  <div class="me-modal-head"><span class="me-title" id="h">Add item</span></div>
  <div class="me-modal-body me-stack">...fields...</div>
  <div class="me-split" id="sp"><button data-c="l" aria-pressed="false">Save</button><button data-c="r" aria-pressed="false">Cancel</button></div>
</dialog>
<script>document.getElementById('dlg').showModal(); ME.split(document.getElementById('sp'));</script>
```

For a destructive confirmation use `data-signal="err" data-lit="t r l"` and put `autofocus` on the safe option.

## 6. Icons

```html
<svg class="me-ico" aria-hidden="true"><use href="#i-plus"/></svg>
<button class="me-btn me-btn--ghost me-btn--icon" aria-label="Close"><svg class="me-ico" aria-hidden="true"><use href="#i-close"/></svg></button>
```

Icon-only buttons must have an `aria-label`. Sizes: `me-ico--sm` / default / `--lg` / `--xl`. The list of names is in `DESIGN.md`. Or in JS: `ME.icon('plus', 'lg')`. Or in HTML: `<me-icon name="plus" size="lg">`.

A second optional sprite, `edgelit-icons-extended.js`, adds 57 commerce, analytics and navigation glyphs (`cart`, `chart-line`, `home`, `user`…). Load it right after `edgelit-icons.js`; it works standalone too, but the core set is the one every example assumes.

## 7. The JavaScript helpers (all optional)

```js
ME.chart(host, [3,5,4,7], { labels:['M','T','W','T'], unit:' L', axis:true, table:true })   // line / area / step / sparkline
ME.datepicker(input, { time:true, min:'2026-01-01' })
ME.combobox(input, { options:['Tomato','Kale'], multi:true, custom:true })
ME.palette(dialog, { items: () => [{ label:'Go to Beds', group:'Navigate', run(){ ... } }] })   // command palette dialog (open it on Ctrl/Cmd+K)
ME.upload(root)    ME.tree(root, nodes)    ME.toolbar(el)    ME.wizard(root)
ME.scroll(el)      // or just add data-me-scroll to any scroller
ME.toast('Saved', { signal:'ok', action:{ label:'Undo', run(){ ... } }, ms:4000 })
ME.table(table, { filter:'#flt' })   // sortable th[data-sort] headers + optional filter input
ME.validate(input, { required:true, pattern:/^\S+@\S+$/, min:1, max:99, message:'…' })   // returns { check(), destroy() }
ME.validate.form(form, { name:{ required:true }, qty:{ min:1, max:99 } })   // checks all, focuses first invalid
```

The same widgets exist as HTML elements, which is the easiest way to use them in a form:

```html
<me-date label="Due date" name="due"></me-date>
<me-combobox label="Crop" name="crop" options='["Tomato","Kale"]' multi></me-combobox>
<me-switch label="Notify me" name="notify" checked></me-switch>
<me-chart values="[3,5,4,7]" labels='["M","T","W","T"]' axis table label="Visits"></me-chart>
<me-toast signal="warn" sticky>Saved for later.</me-toast>
<me-dialog label="Add bed"><div class="me-field">…</div><span slot="footer"><button>Save</button><button>Cancel</button></span></me-dialog>
<me-drawer label="Filters" side="end" open>…filters…</me-drawer>
<me-data-table label="Orders" sortable filterable><table class="me-table">…</table></me-data-table>
```

`<me-dialog>` and `<me-drawer>` render the canonical `.me-modal` markup for you (head, close button, scrollable body, split footer wired to `ME.split`); call `.showModal()` / `.show()` on them, or toggle the drawer's `open` attribute. `<me-data-table filterable>` prepends its own search input; mark sortable columns with `th[data-sort="str|num|date"]`.

They contain real inputs, so ordinary `<form>` submission and screen readers just work.

## 8. Using it with Tailwind, React, Vue

- **Tailwind:** `tailwind.preset.js` exposes the colours, spacing and radii as theme values. Add it under `presets` in your Tailwind config.
- **React / Vue / Svelte:** write the same markup. Use the `<me-*>` elements for the interactive widgets (React 19 passes props through to custom elements; with older React set properties through a ref), or call `ME.*` in an effect.

## 9. Use your own brand colours

Everything is driven by colour tokens, so a company palette is a token change, not a rewrite. There are three routes, easiest first.

**0. Pick an accent preset (easiest, works in the downloaded package).** Four accents ship pre-derived through the same contrast gate: `violet`, `magenta`, `lime`, `moss`. One attribute, no CSS:

```html
<html lang="en" data-theme="dark" data-accent="violet">
```

They assume the stock surfaces. If your brand colour is not one of the four, or you rebrand the surfaces too, use route A or B.

**A. Change the accent only (recommended).** If you ran `edgelit-init.js init`, the questionnaire already offers the four accent presets plus a custom seed and writes the derived result to `edgelit.config.css` — no manual step. In the source repo, the same derivation is available as a script. Give it one colour, any CSS format:

```
node scripts/derive-accent.js "#7c3aed"            # preview: shows the derived colours and the contrast report
node scripts/derive-accent.js "#7c3aed" --write    # write them into tokens/*.tokens.json and rebuild dist/
```

It keeps your hue and saturation and moves only the lightness, and only as far as needed, so the accent clears 3:1 (light-bars, borders) and 4.5:1 (text) on every surface in both themes. Buttons, links, focus rings, charts and the light-bar glow all follow it.

**B. Change surfaces and text too (works anywhere, including the downloaded package).** Override the colour variables in your own stylesheet, for both themes. Your CSS beats the framework's, so no component code changes:

```css
:root, [data-theme="dark"]  { --color-canvas: #111; --color-canvas-rgb: 17 17 17; --accent: #f42330; --accent-rgb: 244 35 48; /* ... */ }
[data-theme="light"]        { --color-canvas: #efefef; --color-canvas-rgb: 239 239 239; --accent: #e50023; --accent-rgb: 229 0 35; /* ... */ }
```

Every colour has a matching `-rgb` variable (space-separated channels); set both or glows and tints keep the old colour. If you only have the package, run route A's preview once in the source repo to get contrast-safe accent values to paste in. Route B skips the build's contrast check, so check text on every surface yourself (4.5:1 for text, 3:1 for borders and light-bars).

### Warnings you should heed

- **Too close to a signal colour.** `derive-accent.js` prints a warning when your accent is easily mistaken for red (critical), amber (warning), green (ok) or sky-blue (notice). Passing the contrast check does not prevent this: with a red brand colour, a primary button and a "Delete" button look the same, and a "featured" badge looks like a "broken" one. Either pick a distinct accent, or move the clashing signal in `tokens/*.tokens.json` to a clearly different shade and rebuild. A warning does not stop `--write`; it is your decision.
- **Pale brand colours** (yellows, light pastels) are darkened on light surfaces to stay readable, so the light theme will show a deeper version of your colour.
- **Rule 4 still applies.** Use your accent and the four signal colours; do not introduce a second brand hue for decoration.

## 10. Rules to keep it looking right

1. No pure black or white backgrounds: use the surface tokens.
2. No box-shadow, no gradients on surfaces.
3. Radius 0 to 4px. Never a circle (no round avatars, no pill buttons).
4. Only the accent and the four signal colours. No other hues.
5. Only a status gets a filled badge; everything else is plain text.
6. Every control is locatable at rest: it shows at least one edge cue.
7. State is never colour alone: pair it with a glyph or a word.
8. One primary button per view.

The complete list (16 rules with reasons) and a pre-flight checklist are in `DESIGN.md`.

## 11. Troubleshooting

| Problem | Cause and fix |
|---|---|
| Page looks unstyled or tiny | Missing `<body class="me">`, or `dist/` is not next to `edgelit.css` |
| Icons missing | `edgelit-icons.js` is not the first child of `<body>`, or it did not load |
| My CSS does not override | Put it in a normal `<style>` or stylesheet; un-layered CSS always wins. Do not use `!important` |
| Fonts look different | This package bundles no fonts — add self-hosted `@font-face` rules or the Google Fonts links (see "Fonts and privacy") |
| A popover (calendar, suggestions) looks wrong | Use `ME.datepicker` / `ME.combobox` (or the `<me-*>` elements) rather than hand-rolling: they mount in the browser's top layer and inside open dialogs automatically |
| Right-to-left looks wrong | Use logical CSS in your own styles (`margin-inline-start`, `text-align: start`), never `left` / `right` |
| Custom accent looks wrong or does not apply | `node edgelit-init.js doctor` checks the `edgelit.config.css` contract and accent contrast; `doctor --fix` regenerates the CSS. Also check you load `edgelit.config.css` *after* `edgelit.css` |

### Editor snippets

`editors/vscode/edgelit.code-snippets` ships VS Code snippets for the common patterns (`me-btn`, `me-field`, `me-alert`, `me-stat`, `me-table`, `me-chart`, `me-dialog`, `me-drawer`, `me-combo`, `me-toast`, `me-validate`, `me-scripts`). To install: copy the file into your VS Code `snippets` folder (`Ctrl+Shift+P` → *Preferences: Configure User Snippets* → *New Global Snippets file* named `edgelit.code-snippets*, or drop it in `.vscode/` for a single project). Type `me-` to see them.
