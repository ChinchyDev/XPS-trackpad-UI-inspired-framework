# Changelog

## 1.2.0 — 2026-11-30

### Added
- Extended icon set: `icons/sprite-extended.svg` is the new source of truth and `npm run build:icons` emits `edgelit-icons-extended.js`, an optional second sprite with 57 glyphs covering commerce (`cart`, `bag`, `tag`, `receipt`, `box`, `truck`, payment and wallet marks), analytics (`chart-column`, `chart-line`, `chart-bars`, `trend-up`, `trend-down`, `pulse`, `signal-bars`, `battery`), navigation (`home`, `grid`, `list`, `external`, `send`, `inbox`, `layers`, `panel-left`, `compass`, `map-pin`) and status/dev marks. Same spec as the core set: 16px grid, 1.25 stroke, straight segments only, one lit segment.
- The extended sprite is opt-in: load `edgelit-icons-extended.js` after `edgelit-icons.js` (or standalone) only when you need the extra glyphs. The injector is idempotent.
- The icon lab (`icons.html`) renders the full 103-icon set and tags extended icons.

### Changed
- `agent-kit/` and the release zip now ship `edgelit-icons-extended.js` and `icons/sprite-extended.svg`; `DESIGN.md` lists the extended names; SRI hashes cover the new file.
