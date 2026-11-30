# Wiring EdgeLit samples to a backend

The samples in this kit (`samples/saas-admin`, `samples/docs-site`, `samples/landing`,
`samples/rtl`) are deliberately front-end only — every list is inline sample data. This
guide shows the smallest honest way to put a real backend behind them.

## The pattern the samples already use

Each sample keeps its data in a plain array of objects and renders rows with a small
`esc()` helper plus template literals. That is the whole data layer. To go live:

1. **Fetch once, render once.** Replace the inline array with a `fetch()` call, keep the
   render function unchanged:

   ```js
   const res = await fetch('/api/projects');
   const PROJECTS = await res.json();          // [{ id, name, owner, status, tasks, pct, updated }]
   renderProjects();                            // same function the sample uses
   ```

   Keep the field names identical to the sample rows — the table, badges and filters all
   read `p.name`, `p.status`, etc.

2. **Mutations go through `ME.toast`.** The samples already call `ME.toast()` on create,
   save and filter. POST/PUT/DELETE inside the same handler, toast on success, toast with
   `signal: 'err'` on failure:

   ```js
   const res = await fetch('/api/projects', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(p) });
   if (res.ok) { PROJECTS.unshift(await res.json()); renderProjects(); ME.toast('Project created.', { signal: 'ok' }); }
   else ME.toast('Could not create project.', { signal: 'err' });
   ```

3. **`<me-data-table>` stays a real `<table>`.** Assistive tech and any server-side
   rendering story keep working because the element never replaces the table — it only
   adds sorting and filtering. If you render rows on the server, `ME.table(table)` will
   upgrade the static markup without any client data layer.

## Serving the samples

- The samples use relative paths (`../../edgelit.css`). Serve the unzipped kit root as
  your site root, or copy `edgelit.*` files next to your app and adjust the depth.
- They work from `file://` because they fetch nothing. Once you add `fetch()`, serve over
  HTTP(S) — `file://` blocks it.
- If your API lives on another origin, the samples' `fetch` calls need CORS headers; the
  framework itself makes no assumptions about your backend.

## A note on forms

`<me-dialog>` forms pair with `ME.validate.form()` client-side only. Treat that as UX,
not security — re-validate everything server-side. The combobox writes its value to a
hidden `<input name="…">`, so a plain `FormData` submission picks it up unchanged.
