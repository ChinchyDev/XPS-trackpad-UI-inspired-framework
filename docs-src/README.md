# EdgeLit

A UI framework where **light is structure**. Surfaces are flush and calm; state and boundaries are drawn as thin lines of light on the *edges* of things. No cards, no shadows, no rounded pills, no coloured icon packs. Dark and light themes, right-to-left support, and accessibility built in (WCAG 2.2 AA).

Plain CSS and JavaScript. No build step, no dependencies, no framework required. Open the examples straight from the folder.

## Try it in 30 seconds

**Zero-config:** unzip, then open `examples/starter.html` in a browser (a small page that shows the basics). `examples/garden.html` is the full demo app (sign in with `admin@plotline.io` / `garden`), `examples/dashboard.html` is a dashboard, and `examples/saas-admin/` is a workspace admin that exercises every component, element and preset.

**Your own project:** `node edgelit-init.js init` asks ~8 questions (theme, density, direction, motion, accent, fonts, icons) and writes `edgelit.config.json` (the project's source of truth), `edgelit.config.css` (contrast-safe custom colours derived against your surfaces), a generated `starter.html`, and a config block inside `DESIGN.md`. `node edgelit-init.js config` re-runs it with diffs; `node edgelit-init.js doctor` checks your setup (8 checks, `--fix` regenerates `edgelit.config.css` only). The CLI is dependency-free — no npm install.

## Use it in your own page

```html
<!doctype html>
<html lang="en" data-theme="dark">          <!-- "dark", "light", or a preset: midnight / paper / contrast -->
<head>
  <meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
  <link rel="stylesheet" href="edgelit.css">
</head>
<body class="me">                              <!-- required: the scope class -->
  <script src="edgelit-icons.js"></script>   <!-- first thing in body -->

  <button class="me-btn me-btn--primary">Hello</button>

  <script src="edgelit.js"></script>           <!-- optional: charts, pickers, palette ... -->
  <script src="edgelit-elements.js"></script>  <!-- optional: <me-*> elements -->
</body>
</html>
```

Keep `dist/` and `icons/` next to `edgelit.css`: it loads its tokens from there.

**Presets, zero CSS:** theme presets `midnight`, `paper`, `contrast` (`data-theme`), accent presets `violet`, `magenta`, `lime`, `moss` (`data-accent`), densities `compact`/`roomy`/`spacious` (`data-density`) and motion `calm`/`full` (`data-motion`). All generated through the same WCAG contrast gate as the defaults.

## What is in the folder

| File | What it is |
|---|---|
| `edgelit.css` | The whole framework, in cascade layers |
| `edgelit.js` | Optional behaviour: charts, date picker, combobox, palette, upload, tree, toolbar, wizard, scrollbars |
| `edgelit-elements.js` | Optional custom elements: `<me-icon> <me-chart> <me-date> <me-combobox> <me-switch> <me-scroll>` |
| `edgelit-icons.js` | The 46-icon sprite (inline, works from `file://`) |
| `edgelit-icons-extended.js` | Optional extended icon set: commerce, analytics, navigation glyphs |
| `edgelit-init.js`, `edgelit-color.js` | The config CLI (`init` / `config` / `doctor`) and its dependency-free colour module |
| `edgelit.config.schema.json` | JSON Schema for `edgelit.config.json` (what `init` writes) |
| `dist/` | Design tokens (CSS, JS) and a `color-mix()` fallback for older browsers |
| `tokens.json`, `tailwind.preset.js` | The same tokens as JSON, and a Tailwind preset |
| `examples/` | `starter.html`, `garden.html`, `dashboard.html`, plus the `saas-admin/` sample |
| `docs/USER-GUIDE.md` | How to build with it, step by step |
| `docs/HOW-IT-WORKS.md` | The ideas and the architecture |
| `DESIGN.md` | The full design specification (the rules, every token, every component). It is also written so you can hand it to an AI agent: *"Read DESIGN.md, then build X in the EdgeLit style."* |
| `NOTICE.md`, `LICENSE.txt` | MIT licence and font notice |

## Fonts are opt-in

This zip bundles **no font files**. EdgeLit is designed for **Jost** (interface) and **Cormorant Garamond** (titles and big numbers); until you add them, pages use the fallback stacks (Futura / Century Gothic / Segoe UI and Georgia) and still look right, just less refined. Three options, all free under the SIL Open Font License:

1. **Google Fonts (opt-in):** add the preconnect + stylesheet links shown in `DESIGN.md` before `edgelit.css`. Note this sends visitor IPs to Google.
2. **Self-host:** download the woff2 files from fonts.google.com, keep them in your project, and add `@font-face` rules.
3. **Nothing:** the fallbacks are part of the design.

## Browsers

Current Chrome, Edge, Firefox and Safari (roughly 2023 and later). It uses cascade layers, container queries, `:has()`, the Popover API and `color-mix()` (with an automatic fallback). Tested on Chromium, Firefox and WebKit.

## Make it yours

Easiest: pick an accent preset — `data-accent="violet"` (also `magenta`, `lime`, `moss`) on `<html>` recolours every lit edge, no CSS needed. For a custom colour, set four variables, in both themes:

```css
:root, [data-theme="dark"]  { --accent: #f59e0b; --accent-rgb: 245 158 11; --accent-text: #f59e0b; --accent-text-rgb: 245 158 11; }
[data-theme="light"]        { --accent: #b45309; --accent-rgb: 180 83 9;   --accent-text: #b45309; --accent-text-rgb: 180 83 9; }
```

Put that in your own stylesheet *after* `edgelit.css` (your CSS always wins over the framework's layers). Check that your text colour has 4.5:1 contrast against the panel colour.

Version 2.0.0. Released under the MIT License (see `LICENSE.txt`).
