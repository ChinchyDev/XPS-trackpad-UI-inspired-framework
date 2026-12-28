# EdgeLit WCAG 2.2 AA Manual Audit Checklist

Automated checks (`tests/a11y.spec.js`, `tests/polish.spec.js`, `tests/quality.spec.js`, `tests/templates.spec.js`, and the OKLCH token build gate in `scripts/build-tokens.js`) catch contrast, ARIA, and target-size regressions automatically. This checklist covers the manual human & screen-reader verifications recommended before cutting a major release.

## Visual & Contrast Criteria

| Criterion | Automated Coverage | Manual Verification Step |
|---|---|---|
| **1.4.3 Contrast (Minimum)** | Build-time OKLCH gate (`>= 4.5:1` text) + axe across dark, light, midnight, paper, contrast | Inspect custom brand accents derived via `derive-accent.js` over real content on both 1x and HiDPI screens. |
| **1.4.11 Non-text Contrast** | Build gate (`>= 3:1` strokes, idle ticks, signals, pie fills) + `polish.spec.js` | Visually inspect idle field ticks, switch tracks, disabled controls, and pie/bar slices in dark, midnight, light, paper, and Windows High Contrast (`forced-colors: active`). |
| **1.4.1 Use of Color** | Alerts pair colour + glyph; badges use text labels; charts include `.me-sr` tables | View `garden.html` and all 7 templates under grayscale/deuteranopia simulation; verify status, errors, and chart series remain distinguishable. |

## Keyboard, Focus & Pointer Criteria

| Criterion | Automated Coverage | Manual Verification Step |
|---|---|---|
| **2.4.7 Focus Visible** | Global `2px` `--accent` outline + 2px top/bottom focus bars on `.me-anchor` | Tab through every template (`sign-in`, `form`, `dashboard`, `crud`, `settings`, `marketing`, `states`) and confirm every interactive control has an unmistakable focus indicator. |
| **2.4.11 Focus Not Obscured (Minimum)** | `scroll-padding-block-start` / `scroll-margin-block-start` (`--scroll-offset`) | Tab backward and forward in pages with sticky headers/navbars and verify focused controls are never hidden behind fixed chrome. |
| **2.5.8 Target Size (Minimum)** | `>= 24px` desktop, `>= 44px` on `pointer: coarse` (`icons.spec.js`, `garden.spec.js`, `a11y.spec.js`) | Test on a physical phone: tap icon buttons, legend toggles, pager buttons, calendar days, and combobox options without mis-taps. |
| **3.3.1 Error Identification** | `ME.validate.form` inline `.me-error-msg` + optional `.me-error-summary` | Submit invalid data in `sign-in.html`, `form.html`, and `crud.html`; confirm errors name the field and state how to fix it. |

## Screen Reader Pass (NVDA + VoiceOver)

- [ ] **Landmarks & headings:** Single `<h1>`, logical heading outline, `<main>` / `<nav>` / `<header>` / `<footer>` announced cleanly.
- [ ] **Dialogs & drawers:** Focus moves into `<dialog>` on open, Escape closes only the topmost popover/dialog, focus returns to the invoker on close.
- [ ] **Charts (`ME.chart`, `ME.bars`, `ME.pie`):** Roving `ArrowLeft`/`ArrowRight` announces each data point/bar/slice via the polite live region; toggleable legend buttons announce pressed state; `.me-sr` table is navigable.
- [ ] **Live notifications (`ME.toast`):** Notch alerts announce via `aria-live="polite"` without stealing keyboard focus.
- [ ] **RTL (`dir="rtl"`):** Arrow key direction flips naturally in tabs, toolbars, trees, and datepickers while charts preserve left-to-right time order.
