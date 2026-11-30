# EdgeLit 2.0 — plan

> Status: draft for discussion. 1.x is the stable line; nothing here is committed.

## The headline feature: guided onboarding ("EdgeLit Config")

Today an integrator reads `DESIGN.md` / `USER-GUIDE.md` and hand-wires theme,
density, RTL, accent and fonts. In 2.0 the framework asks once and configures
itself.

### How it would work

1. **First-run questionnaire.** A tiny script (`edgelit-config.js`, ~5 KB) or a
   CLI (`npx edgelit init`) asks a short set of questions:

   | Question | Options | Writes |
   |---|---|---|
   | Default theme | dark / light / follow OS | `data-theme` + `ME.theme.apply()` snippet |
   | Density | default / compact / roomy | `data-density` on `<html>` or container |
   | Direction | LTR / RTL | `dir="rtl"` + `--dir` note |
   | Accent colour | cyan (default) / preset hues / custom hex | derived `--accent*` tokens via the existing contrast-safe deriver |
   | Signal colours | default set / accessible-safe set / custom | `--ok/--warn/--err/--info` overrides |
   | Fonts | self-host / Google Fonts opt-in / fallbacks only | the correct `<link>`/`@font-face` snippet for their privacy choice |
   | Stack | vanilla / React / Vue / Svelte / Tailwind | which files to copy + adapter notes |
   | Icons needed | checklist of use-cases (cart, dashboard, charts…) | flags missing glyphs for the icon roadmap |

2. **Output = a generated agent file + starter.** The answers produce/merge:
   - `edgelit.config.json` (machine-readable, committed to the user's repo)
   - a patched `DESIGN.md` section ("This project uses: …") so agents get the
     *resolved* preferences, not the generic defaults
   - `starter.html` pre-wired with their choices (theme init call, density,
     dir, accent overrides, CSP hints matching their font choice)
   - optionally `tailwind.preset.js` regenerated with their tokens

3. **Re-run anytime.** `npx edgelit config` re-asks only changed answers and
   diffs before writing. Agent file stays the single source of truth — the
   questionnaire just removes the "read 300 lines and infer" step.

### Why this fits EdgeLit

- Tokens are already data (`tokens/*.tokens.json` → Style Dictionary). A config
  is just another token overlay.
- The contrast-deriver already exists; the questionnaire feeds it a hue and
  gets safe accents for free.
- `ME.theme` (1.1) already persists preference — the questionnaire formalises
  what users currently hand-roll.

### Open questions to discuss

- CLI vs in-browser wizard vs both? (CLI fits dev workflow; a `/setup` page in
  the docs site fits non-devs.)
- Should the config live in the user's repo or in `localStorage` only? Repo
  file wins for teams; localStorage wins for zero-friction demos.
- Does the agent file get *generated* (regenerable, don't hand-edit) or
  *merged* (user annotations preserved)? Probably generated-with-overrides.

## Other 2.0 candidates (pick what earns its place)

### More icons — yes, this is already hurting

The ecommerce example needed a cart glyph and there isn't one; we hand-drew an
inline SVG. The sprite is smart-home flavoured (beds, irrigation). For 2.0:

- Expand to ~80–120 glyphs covering commerce (cart, bag, tag, receipt),
  analytics (chart bars, donut), nav (home, grid, list), status (truck,
  package, check-circle) — all on the 16px grid, 1.25 stroke, straight-segments
  rule.
- Consider `edgelit-icons-extended.svg` as an optional second sprite so the
  core stays tiny.
- Icon font? No — sprite + `<use>` is already the right call.

### More freedom (within the rules)

- **Theme presets beyond dark/light:** "midnight" (cooler dark), "paper"
  (warmer light), high-contrast variant. Same token pipeline, new JSON files.
- **Accent presets:** the deriver already proves any hue works; ship 6–8
  curated accents (cyan, ember, moss, ultraviolet, amber) as `[data-accent]`.
- **Density third option:** `data-density="spacious"` for marketing pages.
- **Corner radius token override:** the 4px cap is a hard rule — keep it, but
  allow `--radius-none` users to opt fully square (already a token).
- **Motion presets:** `data-motion="calm|full"` for users who want less orbit.

### More styles / components

- **`<me-toast>` element** — toasts are currently copy-paste markup; formalise.
- **`<me-dialog>` / `<me-drawer>`** — confirm dialogs and side panels are the
  most-duplicated pattern across examples.
- **`<me-data-table>`** — sortable/filterable table; every admin example
  rebuilds one.
- **`<me-command-palette>`** already exists as `ME.palette` — promote docs.
- **Form validation helpers** — `ME.validate`-style field states are
  hand-rolled in every example.

### More samples

We now have: smart-home dashboard (`garden.html`), analytics dashboard,
component gallery, icon gallery, and the ecommerce store (storefront + admin,
localStorage-only). Gaps worth filling for 2.0:

- **SaaS/admin template** — the ecommerce admin is close; generalise it.
- **Docs/content site** — long-form reading layout (the serif display face
  finally gets a proper showcase).
- **Marketing/landing page** — hero, pricing tiers, FAQ, all edge-lit.
- **RTL showcase** — a dedicated RTL example to prove the logical-property
  story (Hebrew or Arabic content).
- **Real-ish ecommerce backend note** — document how the localStorage demo
  maps to a real API (the example is deliberately backend-free).

### Tooling / DX

- `npx edgelit init` scaffolder (part of the config feature).
- `edgelit doctor` — checks a project for missing tokens, stale kit copies,
  CSP conflicts.
- VS Code snippet file for `me-` classes + `ME.*` helpers.
- Storybook-style `gallery.html` already exists — extend it into a proper
  component workbench page in the docs.

## Suggested sequencing

1. **2.0a — Config MVP:** `edgelit.config.json` schema + `npx edgelit init`
   questionnaire (theme/density/dir/stack only) + generated starter.
2. **2.0b — Icon expansion:** commerce + analytics glyphs, extended sprite.
3. **2.0c — New elements:** `<me-toast>`, `<me-dialog>`, `<me-data-table>`.
4. **2.0d — Theme presets + accent presets** via the token pipeline.
5. **2.0e — Samples:** SaaS template, docs site, landing page, RTL showcase.
6. **2.0f — DX:** doctor command, snippets, component workbench.

Each phase is independently shippable as a minor release; 2.0.0 lands when
a–c are done.
