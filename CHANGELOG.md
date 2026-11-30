# Changelog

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
