# EdgeLit

A UI framework where **light is structure**. Surfaces are flush and calm; state and boundaries are drawn as thin lines of light on the *edges* of things. No cards, no shadows, no rounded pills, no coloured icon packs. Dark and light themes, right-to-left support, and accessibility built in (WCAG 2.2 AA).

Plain CSS and JavaScript. No build step needed to use it, no dependencies, no framework required.

![The Plotline garden demo app: sidebar navigation, a frost warning, stat tiles, a bar chart and zone meters](docs/screenshots/garden-app.png)

<table>
<tr>
<td width="50%"><img src="docs/screenshots/gallery-dark.png" alt="The component gallery in the dark theme: buttons, form states and selection controls"><br><sub><b>Component gallery</b>, dark theme (<code>gallery.html</code>)</sub></td>
<td width="50%"><img src="docs/screenshots/gallery-light.png" alt="The same gallery in the light theme"><br><sub><b>Same gallery</b>, light theme: same structure, different physics (etched instead of glowing)</sub></td>
</tr>
<tr>
<td width="50%"><img src="docs/screenshots/icons.png" alt="The icon lab: a 103-icon sprite set with a size, colour and state playground"><br><sub><b>Icon lab</b> (<code>icons.html</code>): the sprite sets, sizes, states and the JS helper</sub></td>
<td width="50%"><img src="docs/screenshots/vortex-matches.png" alt="The VORTEX Esports match centre with two live scoreboards"><br><sub><b>VORTEX Esports match centre</b>: a multi-page example site built on EdgeLit with its own brand palette</sub></td>
</tr>
</table>

![VORTEX Esports home page: a bold hero headline over dark layered artwork](docs/screenshots/vortex-home.png)

<sub>The VORTEX Esports example site (ten pages, a custom purple, blue and pink palette) was built as a stress test of the framework and is not included in this repository. It shows what a full re-brand needs: a block of colour variables and no changes to the components.</sub>

## Try it in 30 seconds

Clone the repo and open any of these straight from the folder (no server needed):

| Page | What it shows |
|---|---|
| `garden.html` | A full demo app. Sign in with `admin@plotline.io` / `garden` |
| `dashboard.html` | A dashboard |
| `gallery.html` | Every component and state, with theme and density switches |
| `icons.html` | The icon lab |
| `agent-kit/examples/starter.html` | A small page that already follows the rules. Copy it |
| `agent-kit/templates/` | 7 opt-in, WCAG 2.2 AA tested page templates (`sign-in`, `form`, `dashboard`, `crud`, `settings`, `marketing`, `states`) |

**Scaffold your own project** — the zero-dependency config CLI (ships in the release zip and `agent-kit/`):

```
node edgelit-init.js init      # ~8 questions -> edgelit.config.json, edgelit.config.css, starter.html, DESIGN.md overlay
node edgelit-init.js config    # re-run with diffs and confirmation
node edgelit-init.js doctor    # 8 health checks; --fix regenerates edgelit.config.css only
```

No npm install needed — `edgelit-init.js` only requires `edgelit-color.js` and Node.

## Use it in your own page

```html
<!doctype html>
<html lang="en" data-theme="dark">          <!-- "dark", "light", or a preset: midnight / paper / contrast -->
<head>
  <meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
  <link rel="stylesheet" href="edgelit.css"> <!-- or single-file bundle: dist/edgelit.css -->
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

**Presets, zero CSS.** Theme presets `midnight`, `paper` and `contrast` are complete themes — `data-theme="midnight"` just works. Accent presets `violet`, `magenta`, `lime` and `moss` recolour every lit edge — `data-accent="violet"` on the same element. Font defaults offer **Editorial** (default: `Cormorant Garamond` + `Jost`) and **Studio** (`data-font="studio"`: `Saira` + `Inter` + `JetBrains Mono`), all self-hosted in `fonts/`. Density presets `compact`/`roomy`/`spacious`, reading scale `data-scale="reading"`, and motion presets `calm`/`full` are plain attributes too. Every preset is generated through the same WCAG contrast gate as the defaults; `garden2.html` is a live playground for all of them.

## What is in the repo

| Path | What it is |
|---|---|
| `edgelit.css` | The whole framework, in cascade layers |
| `edgelit.js`, `edgelit-elements.js` | Optional behaviour and `<me-*>` custom elements |
| `edgelit-icons.js`, `edgelit-icons-extended.js`, `icons/` | The icon sprites: 46 core + 57 extended |
| `edgelit-init.js`, `edgelit-color.js`, `edgelit.config.schema.json` | The config CLI (`init`/`config`/`doctor`) and its dependency-free colour module (vendored culori 4.0.2, MIT) |
| `tokens/`, `dist/` | Design tokens (W3C format) and the generated CSS, JS and JSON — including theme presets (`tokens/presets/`) and accent presets (`tokens/accents/` → `dist/accents.css`) |
| `fonts/` | Self-hosted **Editorial** (`Jost`, `Cormorant Garamond`) and **Studio** (`Saira`, `Inter`, `JetBrains Mono`) fonts (SIL Open Font License 1.1, see `fonts/OFL-*.txt`) |
| `agent-kit/` | A self-contained folder with `DESIGN.md`, the framework and a starter. Point an AI agent at it |
| `docs-src/` | The README, user guide and how-it-works that ship in the release zip |
| `scripts/`, `tests/` | Build scripts and the Playwright test suite |

## Brand it

Easiest: `edgelit-init.js init` offers the four accent presets (`violet`, `magenta`, `lime`, `moss`) plus a custom seed — the questionnaire derives a contrast-safe accent against your surfaces and writes `edgelit.config.css`.

In the source repo, the same derivation is available as a script. Give it one colour and it derives a contrast-safe accent for both themes, and warns when the colour is too close to a status colour:

```
node scripts/derive-accent.js "#7c3aed"            # preview
node scripts/derive-accent.js "#7c3aed" --write    # write into tokens/ and rebuild dist/
```

Or override the colour variables in your own stylesheet. See `docs-src/USER-GUIDE.md`, section 9.

## Develop

```
npm install
npm test                 # Playwright suite: layout, accessibility, RTL, tokens, release
npm run build            # icons, tokens, colour fallback, agent kit
npm run build:release    # release/EdgeLit-<version>.zip
npm run build:sri        # generate SRI hashes for CDN use
npm run version:bump patch|minor|major  # bump version and update related files
```

Playwright on this project uses persistent browser profiles (see `fixtures.js`); import `{ test, expect }` from there rather than from `@playwright/test`.

## Browsers

Current Chrome, Edge, Firefox and Safari (roughly 2023 and later). It uses cascade layers, container queries, `:has()`, the Popover API and `color-mix()` (with an automatic fallback). Tested on Chromium, Firefox and WebKit.

## Licence

[MIT](LICENSE). The bundled fonts keep their own licence (SIL Open Font License 1.1); see [`docs-src/NOTICE.md`](docs-src/NOTICE.md).

## Privacy

EdgeLit uses self-hosted fonts by default. Google Fonts is available as an opt-in for potentially better font rendering (see `docs-src/USER-GUIDE.md` section "Fonts and privacy").
