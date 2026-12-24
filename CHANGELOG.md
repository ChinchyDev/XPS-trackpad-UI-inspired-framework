# Changelog

## 2.2.0 - 2026-12-24

### Changed
- **Agent guidance:** agents must ask the developer about theme, font pairing, accent, density and layout before building, and treat demo pages as references, not templates. DESIGN.md section 8 "Page recipes" is now "Page layout" (EdgeLit does not prescribe layouts); the old recipes moved to TODO.md as V3 template candidates.

### Fixed
- Test suite: font presets and the `--scroll-offset` hook no longer trip the token-delivery checks; refreshed the two phone snapshots for the 16px touch-input rule introduced in 2.1.0.

## 2.1.0 — 2026-12-22

### Added
- **Table pagination (`ME.table` & `<me-data-table page-size="N">`):** Built-in pagination wired to `.me-pager` (`Prev`, numbered pages, `Next`) that resets cleanly on sort and filter changes.
- **Focusable form-level error summary (`ME.validate.form(form, schema, { summary: true })`):** Renders and focuses a `role="alert" tabindex="-1"` `.me-error-summary` at the top of the form with clickable links to every invalid field while preserving inline `.me-error-msg`.
- **Reading scale (`data-scale="reading"`):** Opt-in `17px / 1.7` reading scale for long-form editorial, docs, and blog layouts (compensating for Jost's smaller x-height).
- **Self-hosted `Studio` font default (`data-font="studio"`):** Second official font preset pairing `Saira` (display/KPI), `Inter` (UI/body), and `JetBrains Mono` (data) — self-hosted in `fonts/` and `agent-kit/fonts/` with verbatim SIL OFL 1.1 licences.
- **Three new example labs in `examples/`:** `dev-console.html` (API & Log Inspector with `midnight` + `violet` + `contrast`, paginated table, and `<me-drawer>`), `booking-wizard.html` (multi-field intake with focusable error summary + `contrast`), and `editorial-journal.html` (`paper` + `contrast` + `data-scale="reading"`).

### Fixed
- **Double `<select>` arrow:** Added `-webkit-appearance: none`, `-moz-appearance: none`, `background-image: none`, and `::picker-icon { display: none; }` so only `.me-select-caret` renders across Chromium/Firefox/WebKit.
- **Indeterminate `.me-meter` overflow:** Added `overflow: hidden` so indeterminate progress bars never bleed past their channel into neighboring cards.
- **Disabled `.me-slider` track visibility:** Fixed `--pct: Infinity%` when `min`/`max` are omitted in `gallery.html`, thickened slider tracks to `2px`, and gave disabled tracks explicit contrast.
- **`<me-drawer>` stacking & `.open` setter:** Added `z-index: var(--z-modal)` to `dialog.me-drawer` so sticky headers and table `<thead>` no longer paint above open drawers, and added `set open(v)` on `MeDrawer`.
- **WCAG 2.2 focus & mobile polish:** Upgraded remaining `1px` focus-visible outlines to `2px`, added `scroll-padding-block-start` / `scroll-margin-block-start` for Focus Not Obscured, added `text-wrap: balance` on display headings, and bumped coarse-pointer inputs to `16px` to prevent iOS Safari auto-zoom.

## 2.0.0 — 2026-12-01

### Added
- **`edgelit-init.js` — the config CLI (zero dependencies).** `node edgelit-init.js init` asks ~8 questions (stack, theme, density, direction, motion, accent, fonts, icons) and writes a working project: `edgelit.config.json` (the project's source of truth, validated against `edgelit.config.schema.json`), `edgelit.config.css` (contrast-safe custom accents derived against *your* surfaces), a generated `starter.html`, and a delimited `edgelit-config` block in `agent-kit/DESIGN.md` so agents see the project config without touching generated content. `node edgelit-init.js config` re-runs with diffs and confirmation; `--yes`/`--json`/`--dir`/`--kit`/`--force` flags cover scripting. Ships inside `agent-kit/` and the release zip — no npm install needed.
- **`node edgelit-init.js doctor`** — eight health checks: config validity, the `edgelit.config.css` contract, framework files (root or `agent-kit/` layout), `<body class="me">` scope, Google-Fonts/config consistency, extended-icon script coverage, agent-kit freshness, and an accent contrast re-check against current surfaces. `--fix` regenerates `edgelit.config.css` only — never touches your HTML.
- **`edgelit-color.js`** — the colour math (OKLCH, WCAG contrast, the accessibility gate, accent derivation, OKLab signal distance) extracted into a dependency-free module the CLI can `require()` with zero installs. It vendors culori 4.0.2's MIT-licensed bundle verbatim, so `derive-accent.js` and the token build produce byte-identical output; `culori` remains a devDependency as the parity-test oracle only.
- **`edgelit.config.schema.json`** — JSON Schema (draft 2020-12) for the config file, shipped next to the CLI.
- **Accent presets in the questionnaire** — `init`/`config` offer the four shipped accent presets (`violet`, `magenta`, `lime`, `moss`) plus a custom seed validated through the same deriver and signal-distance warning as `scripts/derive-accent.js`.

### Changed
- `kit-src/starter.html` is now `kit-src/starter.template.html`: one template renders both the kit's `examples/starter.html` and the CLI's generated `starter.html` (theme boot script restores the saved `edgelit-theme` choice, then the configured default).
- `scripts/colors.js` re-exports `edgelit-color.js`; the runtime path no longer depends on `culori`.

## 1.4.0 — 2026-12-01

### Added
- **Theme presets** — `midnight` (a cooler, deeper dark), `paper` (a warmer light) and `contrast` (pushed separations) are complete themes in `tokens/presets/`, emitted as `[data-theme="…"]` blocks. They need no JavaScript: `data-theme="midnight"` on `<html>` just works, and every preset passes the same WCAG contrast gate as the defaults at build time. `ME.theme.set()`/`apply()` accept preset ids when the page declares them via `data-edgelit-themes="dark light midnight paper contrast"` (default allowlist stays `dark light`; unknown stored values still fall back to `prefers-color-scheme`). Adding a preset is one JSON file + `npm run build:tokens`.
- **Accent presets** — `data-accent="violet"`, `"magenta"`, `"lime"` or `"moss"` on the same element as `data-theme` recolours every lit edge with zero CSS. `scripts/build-accents.js` derives each seed through the same contrast + signal-distance gate as a custom accent and emits `dist/accents.css` with separate dark and light-scheme rules. Presets assume the stock surfaces; custom surface rebrands should re-derive.
- **Density `spacious`** — `data-density="spacious"` raises control height to 52px. It is declared after the 44px touch floor so it survives on coarse pointers (28 / 36 / 44 / 52 for compact / default / roomy / spacious).
- **Motion presets** — `data-motion="calm"` on any ancestor keeps every state change but shortens `--dur` to .12s, stops the orbiting busy-light and makes edge fades instant; `"full"` is the explicit default. `prefers-reduced-motion` still wins over both.
- **`garden2.html`** — a preset playground (repo root, dev page): segmented controls for theme, accent, density and motion with a live token readout, plus demos of every 1.3.0 element.

### Fixed
- `<me-drawer>` now returns focus to the invoker on WebKit: WebKit does not focus `<button>` on mouse click (mousedown blurs to `<body>`), so click-opened drawers captured no invoker. The last pointerdown on a focusable element is now tracked as a fallback.
- The `data-motion="calm"` overrides live in the components cascade layer so they actually beat the orbit animation and edge-light transitions they cancel.

## 1.3.0 — 2026-11-30

### Added
- `ME.toast(msg, { signal, action, ms })` and `<me-toast signal sticky ms>`: notch notifications hung from the top edge, one at a time, with an optional action button, auto-dismiss (~4.7s default) and Escape-to-close.
- `<me-dialog label signal lit>` and `<me-drawer label side="start|end" open>`: declarative overlays that render the canonical `.me-modal` markup (head + close, scrollable body, `.me-split` footer auto-wired to `ME.split`). Dialog proxies `showModal()`/`show()`/`close()`/`open`; the drawer is a non-modal docked variant with focus-in/focus-return and manual Esc handling.
- `ME.table(table, { filter })` and `<me-data-table label sortable filterable>`: sortable `th[data-sort="str|num|date"]` headers cycling ascending → descending → none with `aria-sort` and stable ordering (empty cells last), plus a case-insensitive row filter with a `.me-table-empty` row. `filterable` prepends its own search input. Pagination is not included yet.
- `ME.validate(input, rules)` and `ME.validate.form(form, schema)`: wires the `.me-field` error contract (`data-signal="err"`, `.me-error-msg`, `aria-invalid`, `aria-describedby`) with live-clear once invalid, blur checks and a `me-validate` event. Rules: `required`, `pattern`, `min`, `max`, `message`, `onChange`. The kit starter's hand-rolled validation now uses it.

### Fixed
- `<me-drawer>` now actually docks to the inline edge: the UA `dialog` stylesheet's `inset-inline-start: 0` over-constrained the fixed box, so `side="end"` drawers resolved to the start edge. Docked position is asserted in tests.

## 1.2.0 — 2026-11-30

### Added
- Extended icon set: `icons/sprite-extended.svg` is the new source of truth and `npm run build:icons` emits `edgelit-icons-extended.js`, an optional second sprite with 57 glyphs covering commerce (`cart`, `bag`, `tag`, `receipt`, `box`, `truck`, payment and wallet marks), analytics (`chart-column`, `chart-line`, `chart-bars`, `trend-up`, `trend-down`, `pulse`, `signal-bars`, `battery`), navigation (`home`, `grid`, `list`, `external`, `send`, `inbox`, `layers`, `panel-left`, `compass`, `map-pin`) and status/dev marks. Same spec as the core set: 16px grid, 1.25 stroke, straight segments only, one lit segment.
- The extended sprite is opt-in: load `edgelit-icons-extended.js` after `edgelit-icons.js` (or standalone) only when you need the extra glyphs. The injector is idempotent.
- The icon lab (`icons.html`) renders the full 103-icon set and tags extended icons.

### Changed
- `agent-kit/` and the release zip now ship `edgelit-icons-extended.js` and `icons/sprite-extended.svg`; `DESIGN.md` lists the extended names; SRI hashes cover the new file.
