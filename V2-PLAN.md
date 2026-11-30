# EdgeLit 2.0 — plan

> Status: decided, ready to execute. 1.x (currently 1.1.0) is the stable line; nothing here is committed.
>
> Decisions locked 2026-11-30: **CLI-only config** (no browser wizard), **config lives in the user's repo** (`edgelit.config.json` + agent overlay), **all six workstreams in scope**, plan format = phased roadmap with per-task file/interface/test detail.
>
> Follow-up decisions locked same day: **ship-only** (no npm publish — `node edgelit-init.js` from zip/agent-kit), **release zip ships a subset of examples**, **no `<me-field>` element** (`ME.validate` helper only), **table pagination deferred to 2.1** (unless it falls out trivially), **accent presets decided by the signal-distance gate** (if fewer than 3 survive, revisit seeds before cutting).

## How to read this

Each phase lists its tasks. A task names the files it creates or modifies, the interfaces other tasks rely on, the tests that prove it, and its acceptance bar. Phases ship independently — see **Release plan** below for the version train (1.2.0 icons → 1.3.0 elements → 1.4.0 presets → 2.0.0 config → 2.0.x samples/DX).

## Global constraints

These apply to every task. They are the repo's existing rules, restated so no task can quietly break them.

- **Design rules 1–16** in `agent-kit/DESIGN.md` / `kit-src/DESIGN.template.md` are non-negotiable and CI-tested. Radius hard cap 4px. Signal colours are fixed: red critical, amber warning, green ok, sky blue notice — **no other hues** beyond the accent.
- **Zero runtime dependencies.** `edgelit.css`, `edgelit.js`, `edgelit-elements.js` stay vanilla. The CLI is Node built-ins only (`node:readline`, `node:fs`, …).
- **Generated files are never hand-edited:** `edgelit-icons.js` (from `icons/sprite.svg`), `dist/*` (from `tokens/*.tokens.json` via Style Dictionary), `agent-kit/` (from `kit-src/` + live tokens), `dist/fallback.css`. Edit the source, run `npm run build`, and `npm run check:build` / the freshness tests keep it honest.
- **`.me` scope class is required** on `<body>` (or one wrapping root). Reduced-motion, forced-colors, print and base type all hang off it.
- **Coverage registry:** every `.me-*` class in `edgelit.css` must appear in `garden.html` or be listed in `tests/coverage-baseline.json` (currently empty — all 69 covered). Every `@keyframes` must be listed in `tests/animations.json`.
- **Playwright uses `fixtures.js`** (persistent profiles, per the machine rule — never `chromium.launch()` with a throwaway profile). Import `{ test, expect }` from `../fixtures`, not `@playwright/test`.
- **MIT licence.** Repo stays private for now; publishing is a decision point flagged in 2.0a.
- **Contrast gate:** `scripts/build-tokens.js` fails the build if any token pair drops below 4.5:1 (text) / 3:1 (graphics). Any change to colours or themes must pass it.

## Architecture notes (what the new work plugs into)

- **Token pipeline:** `tokens/{core,dark,light}.tokens.json` (W3C DTCG) → `scripts/build-tokens.js` → `dist/{tokens.css,tokens.js,tokens.json,tailwind.preset.js}`. The gate runs inside the build. `scripts/colors.js` holds OKLCH/contrast/derive math but depends on `culori` (devDep).
- **Accent today:** one accent per theme, authored in `tokens/{dark,light}.tokens.json` as `accent.base` / `accent.text`. `scripts/derive-accent.js` derives both from one seed and can `--write` them back. Rebrands currently require the source repo.
- **Agent kit:** `scripts/build-kit.js` generates `agent-kit/` from `kit-src/DESIGN.template.md` + live `dist/tokens.json` + `icons/sprite.svg`. `DESIGN.md` is generated — "do not hand-edit". A user-facing config overlay must therefore live *outside* the generated region or be applied to the user's copy after generation.
- **CLI distribution problem:** `package.json` is `"private": true` with no `bin`. `npx edgelit init` requires either publishing an npm package or shipping a standalone script. Phase 2.0a solves this with a single-file, zero-dep CLI that works both ways.
- **Theme today:** `ME.theme` (`edgelit.js:562`) persists `dark|light` in `localStorage` (`edgelit-theme` key), `apply()` falls back to `prefers-color-scheme` then dark. `data-density="compact|roomy"` maps to `--control-h` 28/44 (default 36, touch floor 44).

---

## Phase 2.0a — EdgeLit Config ("guided onboarding")

**Goal:** an integrator runs one command, answers ~8 questions, and gets a working, self-describing project: a committed config file, a generated starter page, a contrast-safe accent, and an agent-readable overlay — no hand-reading of DESIGN.md.

**Why CLI-only:** the questionnaire's output is files in a repo; a browser wizard can't write them. A docs-site wizard can come later as a thin client of the same schema if non-devs ask for it.

### Config schema — `edgelit.config.json`

```jsonc
{
  "$schema": "./edgelit.config.schema.json",
  "version": 1,
  "theme":    { "default": "dark", "choices": ["dark", "light"] },   // "system" allowed for default
  "density":  "default",                        // default | compact | roomy | spacious (spacious lands in 2.0d)
  "direction":"ltr",                           // ltr | rtl
  "accent":   { "seed": "#22d3ee" },            // OR { "preset": "cyan" } once 2.0d ships, OR { "custom": { "dark": {"fill","text"}, "light": {...} } }
  "signals":  null,                             // reserved: per-signal overrides; null = defaults
  "fonts":    "self-host",                      // self-host | google | fallback
  "stack":    "vanilla",                        // vanilla | react | vue | svelte | tailwind
  "icons":    ["cart", "chart-column"]          // glyphs the project uses; feeds icon roadmap + extended sprite
}
```

Schema file `edgelit.config.schema.json` ships next to the CLI (JSON Schema draft 2020-12, hand-written — no dependency).

### Task A1 — Dependency-free colour module

The CLI must derive accents in a user's project where `culori` isn't installed. Extract the colour math once.

- **Files:** Create `edgelit-color.js` (repo root, dependency-free: sRGB/hex/HSL/OKLCH parse + OKLCH↔sRGB, WCAG contrast, OKLab distance, `deriveSignal` ported from `scripts/colors.js`). Modify `scripts/colors.js` to re-export from it (keep `culori` only if a function can't be ported — decide during implementation, document in the file header).
- **Interfaces:** `edgelit-color.js` exposes `{ parse, hexOf, oklchStr, contrast, over, differenceOk, deriveSignal, gate }` — same names `scripts/colors.js` exports today, so `derive-accent.js`, `build-tokens.js`, tests keep working unchanged.
- **Tests:** `tests/color-parity.spec.js` (Node-side via Playwright or plain `node --test` — pick whichever the suite already supports for non-browser tests; if none, a Playwright spec that `require()`s both modules): for a fixture list of ~20 colours (hex, rgb, hsl, oklch strings incl. edge cases: `#fff`, `oklch(0.7 0.15 150)`, `rebeccapurple`), assert identical hex/OKLCH/contrast outputs between old culori path and new module — run **before** deleting the culori import, keep culori as the oracle in the test only.
- **Acceptance:** `npm test` green; `derive-accent.js "#7c3aed"` output byte-identical to before; `culori` removable from runtime path (may stay as devDep oracle or be dropped — decide and note).

### Task A2 — The CLI: `edgelit init` / `edgelit config`

- **Files:** Create `bin/edgelit.js` (shebang `#!/usr/bin/env node`, ~single-file CLI using `node:readline/promises`, `node:fs`, `node:path`, `node:url`). It embeds `edgelit-color.js` (concatenated at build time by a small `scripts/build-cli.js`, or shipped as two files — pick the simpler: **two files**, `bin/edgelit.js` + `edgelit-color.js` beside it; the release zip and agent-kit ship both).
- **Commands:**
  - `edgelit init` — first run: detects existing `edgelit.config.json` (→ delegates to `config`), runs the questionnaire, writes outputs.
  - `edgelit config` — re-run: reads existing config, asks only questions whose answers would change, shows a unified diff of every file it would write, asks before overwriting.
  - Flags: `--yes` (accept defaults), `--json` (non-interactive, answers from flags/`edgelit.config.json`).
- **Questionnaire (in order):** stack → theme default → density → direction → accent (preset list once 2.0d lands; until then: cyan default + "custom colour" free text validated through the deriver) → fonts → icons checklist.
- **Outputs (all written atomically — validate everything, then write; never leave a half-configured project):**
  1. `edgelit.config.json` — the schema above.
  2. `edgelit.config.css` — resolved overrides. For a custom accent: `[data-theme="dark"]{--accent:…;--accent-rgb:…;--accent-text:…;--accent-text-rgb:…}` and the light block, values from the deriver run against the project's surfaces (read nearest `dist/tokens.json`/`tokens.json`; fall back to embedded defaults = shipped token surfaces, and say so). For signal overrides (when enabled): same pattern per `data-signal` scope vars.
  3. `starter.html` — generated from a new `kit-src/starter.template.html` (extract today's `kit-src/starter.html` into a template with `{{placeholders}}`: `data-theme`, `dir`, `data-density`, font `<link>` block per `fonts` choice, `ME.theme.apply()` boot call, CSP hint comment). Generated file is the user's to edit; the template stays canonical.
  4. **Agent overlay:** if an `agent-kit/DESIGN.md` (or user-specified `--kit <path>`) exists, append a delimited block — never touch the generated region:
     ```markdown
     <!-- edgelit-config:start (generated by `edgelit config`; do not edit inside) -->
     ## Project configuration
     - Theme default: dark · Density: compact · Direction: RTL
     - Accent: custom #7c3aed (derived; see edgelit.config.css)
     - Fonts: self-host · Stack: react · Icons used: cart, chart-column
     <!-- edgelit-config:end -->
     ```
     Re-runs replace only the delimited block. If no kit exists, the CLI offers to copy `agent-kit/` from the release zip / repo, or writes `edgelit.config.json` alone and prints where to point agents.
  5. **CSP hint:** printed to console and as a comment in `starter.html` matching the font choice (self-host → no Google domains; google → the fonts.googleapis.com/gstatic.com style-src/font-src entries from USER-GUIDE §2).
- **Accent edge cases:** seed that can't reach 3:1/4.5:1 on any surface → CLI reports the deriver's failure and offers presets/default; seed too close to a signal colour (OKLab distance < 0.08, same rule as `derive-accent.js`) → print the same warning text, allow override with `--force`.
- **Interfaces:** `edgelit.config.schema.json` (consumed by doctor in 2.0f and by the questionnaire's own validation); `edgelit.config.css` contract: "link after `edgelit.css`, before page CSS"; `ME.theme.apply()` unchanged in 2.0a (presets arrive in 2.0d).
- **Tests:** `tests/init.spec.js` — spawn the CLI via `child_process` in `fs.mkdtemp` dirs: (a) fresh dir + `--yes` produces all four outputs and valid JSON; (b) pre-seeded `edgelit.config.json` + `--json` is non-interactive; (c) invalid accent seed exits non-zero with the deriver's message and writes nothing; (d) re-run with changed answers updates the delimited DESIGN.md block only; (e) run inside the repo's `agent-kit/examples/` context doesn't clobber kit files. Plus `tests/kit.spec.js` extension: `agent-kit/` ships `edgelit-init.js` + `edgelit-color.js` + schema.
- **Acceptance:** a stranger can `node edgelit-init.js init` in an empty folder and get a working starter + config; `npm test` green; `check:build` passes.

### Task A3 — Distribution decision + packaging

- **Ship-only distribution (decided):** no npm publish. The CLI ships as `edgelit-init.js` + `edgelit-color.js` inside the release zip and `agent-kit/`, run via `node edgelit-init.js`. `bin/edgelit.js` is still written with a shebang and a `--version` flag so a future `"bin"`/`private:false` flip is a one-line change — but nothing in 2.0 depends on it. The CLI prints `node edgelit-init.js …` (not `npx edgelit …`) in all user-facing output.
- **Files:** Modify `package.json` (`files`/`bin` fields prepared but commented or gated), `scripts/build-release.js` (zip gains `edgelit-init.js`, `edgelit-color.js`, `edgelit.config.schema.json`, updated docs), `scripts/build-kit.js` `FILES` list.
- **Tests:** `tests/release.spec.js` + `tests/kit.spec.js` assert the new files exist in zip/kit and the CLI runs from inside the extracted zip (`node edgelit-init.js --version`).
- **Acceptance:** release zip is self-contained — CLI works with zero node_modules.

---

## Phase 2.0b — Icon expansion

**Goal:** the sprite stops being smart-home-only. ~80–120 glyphs covering commerce, analytics, navigation and status, on the existing 16px grid / 1.25 stroke / straight-segments-only / one-lit-segment rule.

### Task B1 — Extended sprite

- **Files:** Create `icons/sprite-extended.svg` (source of truth for the new glyphs — keep `icons/sprite.svg` untouched so existing ids never change). Modify `scripts/build-icons.js` to emit **two** files: `edgelit-icons.js` (core, unchanged behaviour) and `edgelit-icons-extended.js` (same injector pattern, `id="me-icons-ext"`, injects after core if present). Both scripts may be loaded independently; extended without core is legal (its glyphs don't reference core ids).
- **Glyph list (target ~60 new, total ~106):**
  - Commerce: `cart`, `bag`, `tag`, `receipt`, `box`, `truck`, `star` (4-point, straight segments), `heart`? (curves — **no**; skip or redraw as angular), `tag-price`?
  - Analytics: `chart-column`, `chart-bars`, `chart-line` (polyline, straight segments OK), `trend-up`, `trend-down`, `filter-funnel`?
  - Navigation: `home`, `grid`, `list`, `external`, `send`, `inbox`, `layers`, `panel-left`
  - Status: `check-badge` (square badge + check — no circles), `x-badge`, `clock-alert`?, `package`, `truck`, `eye-off`, `user`, `users` (exists), `settings` (exists), `log-out`, `log-in`, `map-pin`? (pin = curves; use angular marker), `wifi`? (arcs — **no**; use `signal-bars` straight)
  - Media/misc as needed: `image`, `play` (exists), `pause` (exists), `volume`, `mic`? — only what examples actually need; YAGNI beyond the categories.
- **Rule check:** every glyph = 16px grid, 1.25 stroke, square caps, mitre joins, **straight segments only** (no arcs/circles/curves — this kills `heart`, `wifi`, `map-pin` in their natural form; redraw angular or drop), exactly one lit segment via `--ico-l`.
- **Interfaces:** `<use href="#i-cart">` works identically once `edgelit-icons-extended.js` is loaded; `ME.icon('cart','lg')` resolves it. Document load order: core first, extended second (both before page scripts).
- **Tests:** extend `tests/icons.spec.js` — (a) generated files fresh (`check:build` covers), (b) every extended symbol has unique id, one `stroke-width="1.25"`, no `<circle>`/`<ellipse>`/`<path>` with arc commands (`A`/`a` in path data — allow only `M L H V Z` commands: assertable!), (c) icon lab (`icons.html`) gains an "extended" section rendering every new glyph at all sizes with the lit segment visible, (d) `ME.icon('cart')` returns markup after extended loads.
- **Acceptance:** ~106 glyphs; automated straight-segment check proves rule 15 mechanically; icon gallery updated.

### Task B2 — Wire into kit + docs

- **Files:** `scripts/build-kit.js` `FILES` += `edgelit-icons-extended.js`, `icons/sprite-extended.svg`; `kit-src/DESIGN.template.md` icons paragraph mentions the optional second sprite; `docs-src/USER-GUIDE.md` §6 icon list updated (it's generated into the zip — edit `docs-src/`, not the zip).
- **Tests:** `tests/kit.spec.js` freshness; starter/kit examples unchanged (extended is opt-in).
- **Acceptance:** agent-kit ships both sprites; DESIGN.md icon list stays accurate (auto-generated from `sprite.svg` — **extend `iconsList()` to include extended**).

---

## Phase 2.0c — New elements

**Goal:** formalise the three most-duplicated hand-rolled patterns (toasts, confirm dialogs/drawers, data tables) plus field validation — each as `ME.*` helper + optional `<me-*>` element + CSS + garden coverage.

Every task follows the same shape: **ME helper in `edgelit.js` → styles in `edgelit.css` (new numbered section, e.g. `10n`) → element in `edgelit-elements.js` → exercised in `garden.html` Components view → tests in `tests/library.spec.js` + `tests/elements.spec.js` + axe in `tests/a11y.spec.js` + visual baselines in `tests/visual.spec.js`.** New `.me-*` classes must appear in garden (coverage test enforces it); new animations need `tests/animations.json` entries.

### Task C1 — `ME.toast` + `<me-toast>`

- **Files:** Modify `edgelit.js` (add `ME.toast(message, {signal, action, ms})` managing `.me-toasts` container — one at a time, notch timing per rule 5: ~1.5s in / 0.8s out / ~4.7s dwell, `role="status"`, polite live region); `edgelit-elements.js` (`<me-toast signal="warn">text</me-toast>` for declarative single toasts — auto-dismiss unless `sticky`); possibly `edgelit.css` if `.me-toasts` styles need formalising (they're currently copy-paste in `store.js` — move canonical styles into the framework and have `store.js` adopt them).
- **Interfaces:** `ME.toast(msg: string|Node, opts?: {signal?: 'ok'|'warn'|'err'|'info', action?: {label, run}, ms?: number}): void`; returns nothing (fire-and-forget); queueing = replace current (rule 5: one at a time).
- **Tests:** library spec — toast appears top-centre, auto-dismisses, signal glyph correct, action button works, second toast replaces first; elements spec — `<me-toast>` renders and dismisses; a11y — `role="status"` announced, axe clean; visual baseline dark+light.
- **Acceptance:** `examples/ecommerce/store.js` toast code deleted in favour of `ME.toast` (proves the pattern was real); garden Components view demos all four signals.

### Task C2 — `<me-dialog>` + `<me-drawer>`

- **Files:** Modify `edgelit-elements.js` (two new elements), `edgelit.css` (drawer styles — docked inline-end panel, lit on the edge facing content per rule 3 vocabulary; dialog reuses `.me-modal`), `edgelit.js` only if a `ME.dialog` helper earns its place (likely not — native `<dialog>` + `ME.split` already suffice; the element wraps them).
- **Interfaces:**
  - `<me-dialog label="Add bed" signal="err" lit="t r l">…fields…<span slot="footer">…buttons…</span></me-dialog>` — renders the canonical modal markup (head with title + close, scrollable body, split footer auto-wired to `ME.split`), opens via `.show()`/`.showModal()`, `close` event bubbles. `signal="err"` applies the critical-decision light pattern.
  - `<me-drawer label="Filters" side="end" open>` — same head/body contract, docked panel; focus moves in on open, returns to invoker on close; Esc closes (native dialog behaviour).
- **Tests:** elements spec — both render canonical markup, footer split neutral-state works, drawer traps/returns focus, `signal="err"` lights three edges not four (assert computed light edges or the data-lit attribute contract), axe clean in both themes, garden demo + visual baselines.
- **Acceptance:** the ecommerce admin's hand-rolled confirm dialogs and any side panels in examples adopt the elements; no `.me-modal` markup is hand-written in new code.

### Task C3 — `<me-data-table>` + `ME.table`

- **Files:** Modify `edgelit-elements.js`, `edgelit.css` (sort header affordance — caret + lit edge on sorted column; respects rule 9 row hover vs selected), `edgelit.js` (`ME.table(table, {sortable: true})` progressive enhancement for hand-written tables — the element is sugar over a real `<table>`, light DOM, so forms/AT/print all work).
- **Interfaces:**
  - `<me-data-table label="Orders" sortable filterable page-size="25">` containing a normal `<table class="me-table">` with `<th data-sort="name|num|date">`; or `ME.table(el)` on any `.me-table`.
  - Sorting: click cycles asc → desc → none; `aria-sort` on the `<th>`; numeric columns (`class="num"` or `data-sort="num"`) sort numerically; empty cells last; stable.
  - Filter: optional `<input>` bound via `data-filter` — case-insensitive substring across cells; shows `.me-empty` row state when nothing matches.
  - Pagination: **deferred to 2.1** (decided) — unless the existing `.me-pager` pattern makes it trivial during implementation; if so it ships, otherwise noted as follow-up.
- **Tests:** library spec — sort cycles and aria-sort correct, numeric vs string vs date, filter narrows + empty state, RTL column order preserved (logical properties), keyboard: th is a `<button>` so Enter/Space work; a11y axe; garden demo with a realistically sized dataset; visual baselines.
- **Acceptance:** ecommerce `admin/orders.html` and `admin/products.html` adopt `<me-data-table>` (deletes their hand-rolled sort/filter code — the strongest proof the API fits).

### Task C4 — `ME.validate` field states

- **Files:** Modify `edgelit.js` (`ME.validate(input, rules)` / `ME.validate.form(form, schema)` — small, no dependency), `edgelit.css` only if `.me-field[data-signal="err"]` needs nothing new (it already exists — likely zero CSS), `edgelit-elements.js` (**no `<me-field>` element — decided**: fields are already declarative HTML and a wrapper adds nothing; ship the helper only).
- **Interfaces:** `ME.validate(input, { required, pattern, min, max, message, onChange })` → wires `.me-field` `data-signal="err"`, `.me-error-msg` text, `aria-invalid`, `aria-describedby`; returns `{ check(): boolean, destroy() }`. `ME.validate.form(form, { fieldName: rules })` runs all, focuses first invalid.
- **Tests:** library spec — each rule, error message replaces hint per DESIGN.md ("name the fix"), clears on valid input, form-level focuses first error; a11y — `aria-invalid`/`describedby` correct, axe clean; starter.html's hand-rolled `#save` validation (kit-src/starter.template.html from A2) adopts `ME.validate`.
- **Acceptance:** no example hand-rolls `data-signal="err"` toggling anymore.

### Task C5 — Docs promotion

- **Files:** `kit-src/DESIGN.template.md` (component catalogue += toast/dialog/drawer/data-table/validate; helpers table += `ME.toast`, `ME.table`, `ME.validate`; `<me-*` element list updated), `docs-src/USER-GUIDE.md` §7, `kit-src/README.md` if it lists components.
- **Tests:** `tests/kit.spec.js` already fails if DESIGN.md names something that doesn't exist — the regeneration IS the test.
- **Acceptance:** an agent reading only DESIGN.md can use every new component correctly.

---

## Phase 2.0d — Presets: themes, accents, density, motion

**Goal:** variety within the rules — new looks that are still EdgeLit, generated through the token pipeline so the contrast gate covers them automatically.

### Task D1 — Theme presets (`midnight`, `paper`, `high-contrast`)

- **Files:** Create `tokens/presets/midnight.tokens.json`, `paper.tokens.json`, `contrast.tokens.json` (each a full theme file in the `dark.tokens.json`/`light.tokens.json` shape — surface steps, text, strokes, signals re-tuned; midnight = cooler/darker dark, paper = warmer light, contrast = pushed separations). Modify `scripts/build-tokens.js` to iterate `tokens/*.tokens.json` **plus** `tokens/presets/*.tokens.json`, emitting each preset as an additional `[data-theme="<name>"]` block (and `[data-theme="<name>"][data-theme="light"]`-style scoping only if a preset needs both modes — decide per preset; simplest: each preset file declares its own `color-scheme` and is a complete theme). The gate (`themeForGate`) must run **per preset**, not just dark/light. Modify `edgelit.js` `ME.theme`: `set()`/`apply()` must accept preset ids — add an allowlist read from `document.documentElement.dataset.edgelitThemes` or a `ME.theme.presets` array the page declares; unknown stored values fall back to `prefers-color-scheme` (current behaviour for non-light/dark — verify it doesn't silently force dark for a renamed preset).
- **Interfaces:** `data-theme="midnight"` etc. work with zero JS (tokens.css does it); `ME.theme.set('midnight')` persists and applies; `edgelit.config.json` `theme.choices` may list presets.
- **Tests:** `tests/quality.spec.js` or new `tests/presets.spec.js` — each preset passes axe in its own right (spot-check key components), gate covers presets (a deliberately failing preset fixture fails `build:tokens` — test the gate, then remove fixture), `ME.theme.apply()` with `localStorage edgelit-theme=midnight` restores it, with a bogus value falls back sanely; visual baselines for gallery in each preset (Chromium only, per existing convention).
- **Acceptance:** three presets ship; adding a fourth = drop a JSON file in `tokens/presets/` + rebuild.

### Task D2 — Accent presets (`[data-accent]`)

- **Files:** Create `tokens/accents/*.json` — one file per preset `{ name, seed }` (candidates: `ember` #f97316-ish, `violet`, `magenta`, `teal`?, `lime`? — **the deriver's signal-distance check (OKLab < 0.08 vs ok/warn/err/info) decides what ships**; amber is probably out (too close to warn), green-family probably out (too close to ok). If fewer than 3 survive, revisit candidate seeds before cutting the feature (decided). Create `scripts/build-accents.js`: for each accent file, run `derive()` from `derive-accent.js` against **default** surfaces (and note: user-overridden surfaces aren't covered — document that presets assume stock surfaces, custom surface rebrands use the CLI's deriver), emit `dist/accents.css`:
  ```css
  [data-accent="ember"], [data-theme="dark"][data-accent="ember"] { --accent: …; --accent-rgb: …; --accent-text: …; --accent-text-rgb: …; }
  [data-theme="light"][data-accent="ember"] { … }
  ```
  (exact selector shape decided in implementation — must override per-theme correctly). `edgelit.css` gains `@import "../dist/accents.css"` into the tokens layer (same pattern as tokens.css/fallback.css). `build-kit.js` FILES += `dist/accents.css`; `build-release.js` likewise.
- **Interfaces:** `<html data-accent="ember">` or on any container; composes with `data-theme` presets (accent vars are independent of theme vars — verify cascade order lets `[data-theme][data-accent]` win correctly).
- **Tests:** build fails if a preset seed can't reach the gate (fixture test like D1); `tests/presets.spec.js` — each shipped accent passes axe spot-checks in dark+light and doesn't trip the signal-distance warning; visual baseline for one accent; `check:build` covers `accents.css` freshness.
- **Acceptance:** `dist/accents.css` generated, gated, shipped in kit + zip; USER-GUIDE §9 documents presets as the easy path, custom seed via CLI as the power path.

### Task D3 — Density `spacious` + motion presets

- **Files:** Modify `edgelit.css` token blocks — `[data-density="spacious"] { --control-h: <48–52px, tune with screenshots>; }` (touch floor already 44px so spacious is safe); motion: `[data-motion="calm"]` overrides `--dur` to a reduced value and disables the orbit animation + edge-light fades (states still change — colour/opacity apply instantly, per reduced-motion philosophy but softer); `[data-motion="full"]` = current default, document as the explicit opt-in for users who want everything.
- **Interfaces:** `data-density="spacious"`, `data-motion="calm|full"` on any ancestor; config schema `density` enum gains `spacious`, add `motion` field (`"full"` default).
- **Tests:** `tests/quality.spec.js` — spacious renders (spot-check control heights via computed style), calm disables orbit (assert `animation-name` none on `.me-btn[aria-busy]`), `prefers-reduced-motion` still wins over both; a11y unaffected; visual baseline for spacious gallery.
- **Acceptance:** three densities, two motion modes, all token-driven, all documented.

### Task D4 — Config questionnaire picks up presets

- **Files:** Modify `bin/edgelit.js` — theme question offers presets (from a `PRESETS` constant mirroring `tokens/presets/` filenames — or read them if `dist/tokens.css` is alongside; embedded constant is simpler and the CLI already embeds colour math), accent question offers `tokens/accents` names + custom seed, density offers spacious, new motion question.
- **Tests:** `tests/init.spec.js` — `--json` run selecting `theme.default=midnight`, `accent.preset=ember` writes config + `edgelit.config.css` that contains no accent overrides for presets (presets need **no** CSS file — they're `[data-accent]`/`[data-theme]` attributes; the CLI writes the attribute guidance into starter.html instead — verify this design decision holds: preset answers change `starter.html` attributes, custom accent answers change `edgelit.config.css`. Clean split, no overlap).
- **Acceptance:** questionnaire covers every 2.0d option; re-run diff works.

---

## Phase 2.0e — Samples

**Goal:** prove the framework on real-feeling pages. Each sample is static HTML/CSS/JS under `examples/`, follows agent-kit rules, and (where distinctive) gets visual baselines.

### Task E1 — `examples/saas-admin/` — generalised admin template

- Generalise `examples/ecommerce/admin/` into a domain-neutral workspace: inbox/notifications, a `<me-data-table>` list, a `<me-dialog>` create/edit flow, `<me-drawer>` filters, settings with `<me-switch>`es. Uses 2.0c elements end-to-end (this is their proving ground).
- **Tests:** `tests/examples.spec.js` (new) — axe dark+light on the index page; visual baselines for index dark/light.

### Task E2 — `examples/docs-site/` — long-form reading layout

- Article/list layout: serif display headlines (finally a proper Cormorant showcase), `.me-crumbs`, table of contents, code blocks, footnotes. Proves the "premium not techy" typography story.
- **Tests:** axe + visual baselines; RTL variant page (`lang="ar"` or `"he"` + `dir="rtl"`) doubles as E4's proving ground — consider merging E2/E4 if the docs site ships an Arabic article.

### Task E3 — `examples/landing/` — marketing page

- Hero (display serif, wide-tracked labels, hairline rules), pricing tiers in `.me-panel`s, FAQ accordion, single accent-lit CTA. Per DESIGN.md §8 marketing recipe.
- **Tests:** axe + visual baselines.

### Task E4 — `examples/rtl/` — dedicated RTL showcase

- Hebrew or Arabic content across the component range; proves logical-property story end-to-end. If E2 ships an RTL article this may fold in — decide at implementation.
- **Tests:** `tests/rtl.spec.js` extension or the examples spec — axe in RTL, spot-check mirrored icons (`data-flip`), calendar/toolbar arrow keys.

### Task E5 — `examples/ecommerce/BACKEND.md`

- Document how the localStorage demo maps to a real API: `store.js` boundaries, where fetch calls would slot, cart/order data shapes (`data/orders.json` schema), auth notes. Doc-only task.

### Task E6 — Release zip contents (decided: subset)

- **Files:** `scripts/build-release.js` — the zip ships **starter + `examples/saas-admin/`** as the flagship showcase (it exercises every 2.0c element, so it's the best "what can EdgeLit do" demo per KB). `docs-site`, `landing`, `rtl`, and `ecommerce` stay repo-only — they're dev/reference material, not zip material. Revisit if the saas-admin grows dependencies the zip can't satisfy.
- **Tests:** `tests/release.spec.js` updated: asserts zip contains starter + saas-admin, asserts ecommerce/docs-site/landing/rtl are absent.

---

## Phase 2.0f — DX tooling

### Task F1 — `edgelit doctor`

- **Files:** `bin/edgelit.js` new subcommand. Checks (each prints ✓/✗ + fix hint):
  1. `edgelit.config.json` present + valid against schema; `edgelit.config.css` exists iff config has custom accent/signals.
  2. `edgelit.css` present; `dist/` adjacent (tokens.css, fallback.css, accents.css post-2.0d).
  3. `<body class="me">` (or `.me` root) found in scanned HTML files.
  4. Google Fonts links present ⇔ `fonts: "google"` in config (CSP/privacy consistency).
  5. Extended sprite loaded ⇔ config `icons` lists extended-only glyphs (best-effort: grep for `edgelit-icons-extended.js`).
  6. Kit freshness: if `agent-kit/` exists, compare `edgelit.css` hash to config's recorded `kitVersion` (record it in config at init).
  7. Accent re-check: if `dist/tokens.json` present, re-run the gate math on the effective accent (stock or `edgelit.config.css` overrides) — catches hand-edited CSS that broke contrast.
- **Interfaces:** `edgelit doctor [--fix]` (`--fix` only for safe repairs: regenerating `edgelit.config.css` from config; never edits user HTML).
- **Tests:** `tests/init.spec.js` or `tests/doctor.spec.js` — fixture projects per failure mode; each check has a passing and failing case.
- **Acceptance:** `edgelit doctor` on the repo itself reports clean; on a deliberately broken fixture reports the right check.

### Task F2 — Editor snippets

- **Files:** Create `editors/vscode/edgelit.code-snippets` (or `snippets/` — pick one location, document it): snippets for top components (`me-field`, `me-alert`, `me-modal`+split, `me-data-table`, `ME.chart`, `ME.toast`, `<me-*>` elements). Document install path in USER-GUIDE §11/troubleshooting.
- **Tests:** JSON validity (fold into `check:build` or a kit test); no behavioural test needed.
- **Acceptance:** snippets install into VS Code and expand correctly (manual verify once).

### Task F3 — Component workbench

- **Files:** Create `workbench.html` (repo root, alongside `gallery.html`) — per-component playground: pick signal/density/state/size, live preview + generated markup snippet to copy. Extends gallery's role; gallery stays the "everything at once" view, workbench is the "tweak one thing" view. Keep it dependency-free, reuse `ME.*`.
- **Tests:** `tests/visual.spec.js` baseline; coverage — workbench classes are framework classes already covered; axe spot-check.
- **Acceptance:** every component in DESIGN.md §7 has a workbench section (checklist in the task).

---

## Release plan

Everything in 2.0 is backwards-compatible (pure additions: new files, new attributes, new elements), so each phase can ship the moment its gate passes — we don't have to hold a big-bang 2.0.0. The release train:

| Release | Contents | Why this version |
|---|---|---|
| **1.2.0** | Phase B — icon expansion | Pure addition; ship as soon as B's gate passes, independent of everything else |
| **1.3.0** | Phase C — new elements (`ME.toast`, `<me-dialog>`/`<me-drawer>`, `<me-data-table>`, `ME.validate`) | New APIs, nothing existing changes |
| **1.4.0** | Phase D1–D3 — theme/accent/density/motion presets | New `data-theme`/`data-accent`/`data-density`/`data-motion` values; `ME.theme` learns preset ids (additive) |
| **2.0.0** | Phase A — config CLI + D4 (questionnaire offers presets) + kit/zip/docs updates | Major bump justified: establishes `edgelit.config.json` as the project's source of truth and changes how a project *starts* (`edgelit-init.js init`). D4 can't ship before A anyway |
| **2.0.x** | Phases E (samples) and F (DX) as they complete | Minor/patch releases; E6's zip subset applies from whichever release first rebuilds the zip |

Rules:

- **A phase ships only when its acceptance criteria pass and the full suite is green** (`npm test` across Chromium/Firefox/WebKit + `npm run check:build`). No partial phases, no "we'll fix it in the next release" for a failing gate.
- **The 1.x line stays stable.** Users who don't want config/presets never have to upgrade past 1.4.0; nothing in 2.0 removes or renames anything.
- **Execution order ≠ release order.** We can build A first (it's the headline) but still ship B/C/D as 1.2–1.4 while A is in progress — whichever phase finishes first gets the next available version number. D4 is the only hard ordering constraint (needs A2).

### Per-release checklist (every version, no exceptions)

1. Phase acceptance criteria met; `npm test` + `npm run check:build` green.
2. `CHANGELOG.md` entry under the new version (Keep a Changelog; create the file at 1.2.0 if it doesn't exist yet — it should exist before the first 2.0 release at latest).
3. `npm run version:bump <major|minor|patch>` — verify it updates `package.json`, the kit `{{version}}` substitution, and the release filename.
4. `npm run build` (icons → tokens → fallback → kit) then `npm run build:release` → `release/EdgeLit-<version>.zip`; the release spec smoke-tests the extracted zip.
5. `npm run build:sri` — regenerate SRI hashes for the CDN section.
6. Docs sweep for that phase's scope (per-phase tasks already own this; the checklist is the reminder).
7. Commit, tag `v<version>`. "Release" for now = tagged commit + zip artifact (repo is private; no registry publish — the ship-only decision).
8. Tick the phase's status in this file.

### Versioning edge cases

- **Hotfix on a shipped release** → patch bump (1.2.1), cherry-pick discipline, same checklist.
- **A phase slips its gate** → the release train doesn't wait; later phases take the next number. Version numbers track *what shipped*, not *what was planned*.
- **2.0.0 specifically** gets the full docs sweep (README quickstart becomes `edgelit-init.js init`, USER-GUIDE config section, HOW-IT-WORKS if the colour-module extraction changes the architecture story) — it's the release friends actually read.

## Sequencing & dependencies

```
A1 (colour module) ──► A2 (CLI) ──► A3 (packaging) ──────────────┐
B1 (icons) ──► B2 (kit/docs)          [independent]            │
C1..C5 (elements)                     [independent of A/B]     │
D1 (theme presets) ──► D4 (config picks up) ◄── needs A2        │
D2 (accents), D3 (density/motion)     [independent; D4 needs them]
E1..E6 (samples)                      [after C lands — samples use new elements]
F1..F3 (DX)                           [F1 needs A2; F3 last]
```

Suggested execution order: **A1→A2→A3, B1→B2, C1→C5, D1→D3→D4, then E, then F.** A/B/C can interleave freely (different files, mostly). D4 must wait for A2. Samples wait for C so they can use `<me-data-table>` etc.

## Review focus

Inputs and conditions the spec implies but no single task's tests fully pin — check these first in review:

1. **CLI outside an EdgeLit project:** `edgelit init` in an empty dir vs a dir with `edgelit.css` but no `dist/` vs a non-EdgeLit project — surface fallback and warnings must be right (A2 tests cover empty-dir; add the middle case).
2. **Hand-edited `edgelit.config.json`:** invalid enum value, accent seed that's a named colour (`"rebeccapurple"`), missing file — validation must fail loudly before any write (A2's atomic-write rule; add a test).
3. **Accent vs signal collision:** a seed like `#f59e0b` (amber-ish) passes contrast but reads as `warn` — the OKLab < 0.08 warning must fire in the CLI exactly as in `derive-accent.js` (shared code path makes this free — verify the CLI uses `edgelit-color.js`, not a reimplementation).
4. **Extended sprite edge cases:** loaded without core, loaded twice (two script tags), `ME.icon('cart')` before extended loads — define and test behaviour (B1: recommend idempotent injector + `ME.icon` returns '' or fallback for missing glyph — pick one, test it).
5. **Preset + stored theme drift:** user picks `midnight`, later upgrades/downgrades framework where the preset was renamed — `ME.theme.apply()` must not silently force dark (D1 allowlist + fallback test).
6. **`<me-data-table>` mixed data:** numeric-looking strings in a text column, dates in ISO vs locale, RTL — sort correctness is the kind of thing that's subtly wrong (C3 tests must include these fixtures).

---

*All open questions resolved 2026-11-30 — see the decisions block at the top. The plan is ready to execute.*
