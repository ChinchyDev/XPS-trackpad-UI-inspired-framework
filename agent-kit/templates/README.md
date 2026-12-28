# EdgeLit Opt-In Page Templates

These templates are **opt-in starting points**, never mandatory layouts. EdgeLit does not prescribe how you structure your app — use your own layout, another layout skill, or copy a single template from this folder when you want a fast, WCAG 2.2 AA starting point.

## Rules

- Copy only the template(s) you need into your project.
- Every template links `../edgelit.css`, `../edgelit-icons.js`, and `../edgelit.js` (or you can swap `../edgelit.css` for the single-file bundle `../dist/edgelit.css`).
- Templates ship with **Studio** (`Inter` + `Saira` + `JetBrains Mono`) and `data-theme="dark"` by default, with **no unsolicited theme, font, accent, or density switchers**. Change `data-theme`, `data-font`, `data-accent`, `data-density`, or `dir="rtl"` on `<html>` to match your `edgelit.config.json`.
- Every template obeys EdgeLit's 16 hard rules (4px radius cap, zero drop shadows on panels/dialogs, single primary action per view, logical CSS, container queries, and axe WCAG 2.2 AA in dark, light, RTL, and mobile).
