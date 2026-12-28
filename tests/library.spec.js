// edgelit.js components exercised in garden.html: chart variants, date picker, combobox / multi-select / tag input,
// command palette, file upload, tabs overflow, tree, toolbar, wizard. (axe for these states lives in a11y.spec.js)
const { test, expect } = require('../fixtures');
const { url } = require('./helpers');

const app = (page, hash = '#app') => page.goto(url('garden.html', hash));
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');

test.describe('chart variants', () => {
  test.beforeEach(async ({ page }) => { await app(page, '#app-telemetry'); });
  test('no chart renders NaN', async ({ page }) => {
    const bad = await page.evaluate(() => [...document.querySelectorAll('#views svg.me-chart-svg')].filter(s => /NaN|undefined/.test(s.outerHTML)).length);
    expect(bad).toBe(0);
  });
  test('comparison: two series, a dashed alt series, legend, y axis and a text table', async ({ page }) => {
    const c = page.locator('#ch-cmp');
    await expect(c.locator('path.line')).toHaveCount(2);
    await expect(c.locator('g[data-alt] path.line')).toHaveCount(1);
    await expect(c.locator('.me-legend li')).toHaveCount(2);
    expect(await c.locator('.me-chart-y span').count()).toBeGreaterThanOrEqual(3);
    await expect(c.locator('table.me-sr tbody tr')).toHaveCount(7);
    const dash = await c.locator('g[data-alt] path.line').evaluate(e => getComputedStyle(e).strokeDasharray);
    expect(dash).not.toBe('none');
  });
  test('only the first series gets an area wash', async ({ page }) => {
    await expect(page.locator('#ch-cmp path.area')).toHaveCount(1);
  });
  test('stepped line uses horizontal and vertical segments only', async ({ page }) => {
    const d = await page.locator('#ch-step path.line').first().getAttribute('d');
    expect(d).toMatch(/H[\d.]+V/); expect(d).not.toMatch(/L/);
  });
  test('below-zero data draws a zero line and negative axis labels', async ({ page }) => {
    const c = page.locator('#ch-temp');
    await expect(c.locator('line.zero')).toHaveCount(1);
    expect((await c.locator('.me-chart-y').innerText())).toContain('-');
  });
  test('null readings break the line into separate segments', async ({ page }) => {
    await expect(page.locator('#ch-gap path.line')).toHaveCount(2);
  });
  test('large numbers use compact axis labels, tooltips keep the full value', async ({ page }) => {
    const c = page.locator('#ch-big');
    expect(await c.locator('.me-chart-y').innerText()).toMatch(/\dM|\dk/);
    expect(await c.locator('rect.hit').last().locator('title').textContent()).toContain('1,840,000');
  });
  test('dense series: one hit target per point, only a handful of x labels', async ({ page }) => {
    const c = page.locator('#ch-dense');
    await expect(c.locator('rect.hit')).toHaveCount(90);
    await expect(c.locator('.me-chart-x span')).toHaveCount(6);
  });
  test('edge cases: single reading, flat line, empty state', async ({ page }) => {
    await expect(page.locator('#ch-one rect.solo')).toHaveCount(1);
    await expect(page.locator('#ch-flat path.line')).toHaveCount(1);
    await expect(page.locator('#ch-empty .me-empty')).toContainText('No readings yet');
  });
  test('axis ticks sit on round numbers even when min and max are given', async ({ page }) => {
    const txt = await page.locator('#ch-moist .me-chart-y').innerText();
    expect(txt).not.toMatch(/\.\d/);
    expect(txt.split(/\s+/).filter(Boolean).map(Number).every(n => n % 5 === 0)).toBe(true);
  });
  test('hovering a column reveals a square marker', async ({ page }) => {
    const c = page.locator('#ch-water');
    await c.locator('rect.hit').nth(3).hover();
    await expect(c.locator('g.col').nth(3).locator('rect.pt')).toHaveCSS('opacity', '1');
  });
  test('overview stat cards carry sparklines', async ({ page }) => {
    await app(page, '#app');
    await expect(page.locator('#sp-moist path.line')).toHaveCount(1);
    await expect(page.locator('#sp-water path.line')).toHaveCount(1);
  });
  test('dashboard.html telemetry shows the chart (placeholder replaced)', async ({ page }) => {
    await page.goto(url('dashboard.html'));
    await page.click('#t-tele');
    await expect(page.locator('#tps path.line')).toHaveCount(2);
    await expect(page.locator('#tps .me-legend li')).toHaveCount(2);
    await expect(page.locator('#p-tele .me-empty')).toHaveCount(0);
  });
});

test.describe('date and time picker', () => {
  const trig = '#dlg-bed button[aria-label="Choose date"]';
  test('opens from the trigger, picks a day with the mouse, writes ISO text', async ({ page }) => {
    await app(page, '#app-beds-modal');
    await page.click(trig);
    await expect(page.locator('.me-cal:popover-open')).toBeVisible();
    await expect(page.locator(trig)).toHaveAttribute('aria-expanded', 'true');
    const target = new Date(); target.setDate(target.getDate() + 3);
    await page.locator('.me-cal:popover-open .me-cal-day:not([disabled])').last().click();
    await expect(page.locator('.me-cal:popover-open')).toBeHidden();
    await expect(page.locator('#nb-harv')).toHaveValue(/^\d{4}-\d{2}-\d{2}$/);
    await expect(page.locator('#dlg-bed')).toHaveJSProperty('open', true);   // the dialog stayed open
  });
  test('keyboard: arrows move, PageDown changes month, Escape closes only the picker', async ({ page }) => {
    await app(page, '#app-beds-modal');
    await page.click(trig);
    const start = await page.evaluate(() => document.activeElement.dataset.date);
    await page.keyboard.press('ArrowRight');
    const next = await page.evaluate(() => document.activeElement.dataset.date);
    expect(next).not.toBe(start);
    const title = await page.locator('.me-cal:popover-open .me-cal-title').textContent();
    await page.keyboard.press('PageDown');
    expect(await page.locator('.me-cal:popover-open .me-cal-title').textContent()).not.toBe(title);
    await page.keyboard.press('Escape');
    await expect(page.locator('.me-cal:popover-open')).toBeHidden();
    await expect(page.locator('#dlg-bed')).toHaveJSProperty('open', true);
    await expect(page.locator('#nb-harv')).toBeFocused();
  });
  test('past days are disabled when a minimum is set', async ({ page }) => {
    await app(page, '#app-beds-modal');
    await page.click(trig);
    const y = new Date(); y.setDate(y.getDate() - 1);
    await expect(page.locator(`.me-cal:popover-open .me-cal-day[data-date="${iso(y)}"]`)).toBeDisabled();
    await expect(page.locator('.me-cal:popover-open .me-cal-day[aria-current="date"]')).toBeEnabled();
  });
  test('typed text is validated', async ({ page }) => {
    await app(page, '#app-beds-modal');
    await page.fill('#nb-harv', 'soon'); await page.locator('#nb-harv').blur();
    await expect(page.locator('#nb-harv')).toHaveAttribute('aria-invalid', 'true');
    await page.fill('#nb-harv', '2099-01-31'); await page.locator('#nb-harv').blur();
    await expect(page.locator('#nb-harv')).toHaveAttribute('aria-invalid', 'false');
  });
  test('harvest date feeds the new bed', async ({ page }) => {
    await app(page, '#app-beds');
    await page.click('#add-bed');
    await page.fill('#nb-name', 'Date bed');
    const d = new Date(); d.setDate(d.getDate() + 5);
    await page.fill('#nb-harv', iso(d)); await page.locator('#nb-harv').blur();
    await page.click('#sp-bed [data-c=l]');
    await expect(page.locator('#toasts .me-alert')).toContainText('Date bed');
    await expect(page.locator('#dlg-bed')).not.toHaveJSProperty('open', true);
    await page.fill('#search', 'Date bed');
    await expect(page.locator('#bed-t tbody tr')).toContainText('Harvest soon');
  });
  test('time mode adds hour and minute selects and writes HH:MM', async ({ page }) => {
    await app(page, '#app-components');
    await page.click('#c-dt + button');
    await page.locator('.me-cal:popover-open .me-cal-day:not([disabled])').nth(10).click();
    await page.selectOption('.me-cal:popover-open select[aria-label=Hour]', '14');
    await page.selectOption('.me-cal:popover-open select[aria-label=Minute]', '30');
    await expect(page.locator('#c-dt')).toHaveValue(/ 14:30$/);
    await page.click('.me-cal:popover-open [data-done]');
    await expect(page.locator('.me-cal:popover-open')).toBeHidden();
  });
  test('task due date shows on the new task', async ({ page }) => {
    await app(page, '#app-tasks');
    const t = new Date(); t.setDate(t.getDate() + 2);
    await page.fill('#new-due', iso(t));
    await page.fill('#new-task', 'Pick beans'); await page.keyboard.press('Enter');
    const row = page.locator('#task-list .task').first();
    await expect(row).toContainText('Pick beans');
    await expect(row.locator('.me-badge')).not.toHaveText('Today');
  });
});

test.describe('combobox, multi-select, tag input', () => {
  test('crop combobox filters, highlights, and picks with the keyboard', async ({ page }) => {
    await app(page, '#app-beds-modal');
    const i = page.locator('#nb-crop');
    await i.fill('to');
    await expect(i).toHaveAttribute('role', 'combobox');
    await expect(i).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator('.me-option').first()).toContainText('Tomato');
    await expect(page.locator('.me-option mark').first()).toHaveText('To');
    await i.press('ArrowDown'); await i.press('Enter');
    await expect(i).toHaveValue('Tomato');
    await expect(i).toHaveAttribute('aria-expanded', 'false');
  });
  test('active option is exposed through aria-activedescendant', async ({ page }) => {
    await app(page, '#app-beds-modal');
    const i = page.locator('#nb-crop'); await i.fill('a'); await i.press('ArrowDown');
    const id = await i.getAttribute('aria-activedescendant'); expect(id).toBeTruthy();
    await expect(page.locator('#' + id)).toHaveAttribute('data-active', '');
  });
  test('Escape closes the list but not the dialog; a free-text crop is allowed', async ({ page }) => {
    await app(page, '#app-beds-modal');
    const i = page.locator('#nb-crop'); await i.fill('Dragon fruit');
    await expect(page.locator('.me-option-empty')).toBeVisible();
    await i.press('Escape');
    await expect(page.locator('#dlg-bed')).toHaveJSProperty('open', true);
    await expect(i).toHaveValue('Dragon fruit');
  });
  test('global search suggests beds, crops and people, and filters the table', async ({ page }) => {
    await app(page, '#app');
    await page.fill('#search', 'sam');
    await expect(page.locator('.me-option-group', { hasText: 'People' })).toBeVisible();
    await page.fill('#search', 'tomato');
    await expect(page.locator('.me-option', { hasText: 'Tomato row 1' })).toBeVisible();
    await page.locator('.me-option', { hasText: 'Tomato row 1' }).click();
    await expect(page.locator('#views > [data-v=beds]')).toBeVisible();
    await expect(page.locator('#bed-t tbody tr')).toHaveCount(1);
  });
  test('multi-select: pre-filled tags, toggle an option, remove a tag, Backspace removes the last', async ({ page }) => {
    await app(page, '#app-components');
    const i = page.locator('#c-crops'), tags = page.locator('#c-crops').locator('xpath=..').locator('.me-tag');
    await expect(tags).toHaveCount(2);
    await i.click(); await i.fill('kale'); await i.press('ArrowDown'); await i.press('Enter');
    await expect(tags).toHaveCount(3);
    await expect(i).toHaveValue('');
    await expect(page.locator('.me-listbox[aria-label="Crops in rotation"]')).toBeVisible();
    await tags.first().locator('button').click();
    await expect(tags).toHaveCount(2);
    await i.focus(); await i.press('Backspace');
    await expect(tags).toHaveCount(1);
  });
  test('tag input adds on Enter and on comma, and ignores duplicates', async ({ page }) => {
    await app(page, '#app-components');
    const i = page.locator('#c-tags'), tags = i.locator('xpath=..').locator('.me-tag');
    await expect(tags).toHaveCount(1);
    await i.fill('organic'); await i.press('Enter');
    await i.fill('shaded'); await i.press(',');
    await expect(tags).toHaveCount(3);
    await i.fill('organic'); await i.press('Enter');
    await expect(tags).toHaveCount(3);
  });
});

test.describe('command palette', () => {
  test('Ctrl+K opens, filters, Enter jumps to the view, Escape closes', async ({ page }) => {
    await app(page, '#app');
    await page.keyboard.press('Control+k');
    await expect(page.locator('#dlg-pal')).toBeVisible();
    await expect(page.locator('#pal-q')).toBeFocused();
    await page.keyboard.type('tele');
    await expect(page.locator('#pal-list .me-option').first()).toContainText('Telemetry');
    await page.keyboard.press('Enter');
    await expect(page.locator('#dlg-pal')).toBeHidden();
    await expect(page.locator('#views > [data-v=telemetry]')).toBeVisible();
    await page.keyboard.press('Control+k'); await page.keyboard.press('Escape');
    await expect(page.locator('#dlg-pal')).toBeHidden();
  });
  test('jump to a bed by name and run an action', async ({ page }) => {
    await app(page, '#app');
    await page.click('#pal-btn'); await page.keyboard.type('carrot'); await page.keyboard.press('Enter');
    await expect(page.locator('#bed-t tbody tr')).toHaveCount(1);
    await page.keyboard.press('Control+k'); await page.keyboard.type('light theme'); await page.keyboard.press('Enter');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  });
  test('arrow keys move the active option; grouped results; empty state', async ({ page }) => {
    await app(page, '#app-pal');
    await expect(page.locator('#dlg-pal')).toBeVisible();
    await expect(page.locator('#pal-list .me-option-group').first()).toBeVisible();
    const first = await page.locator('#pal-q').getAttribute('aria-activedescendant');
    await page.keyboard.press('ArrowDown');
    expect(await page.locator('#pal-q').getAttribute('aria-activedescendant')).not.toBe(first);
    await page.keyboard.type('zzzz');
    await expect(page.locator('.me-option-empty')).toBeVisible();
  });
  test('palette does not open on the login screen', async ({ page }) => {
    await page.goto(url('garden.html'));
    await page.keyboard.press('Control+k');
    await expect(page.locator('#dlg-pal')).toBeHidden();
  });
});

test.describe('file upload', () => {
  test('accepts an image, shows a thumbnail, lets you remove it', async ({ page }) => {
    await app(page, '#app-beds-modal');
    await page.setInputFiles('#nb-photo input[type=file]', { name: 'bed.png', mimeType: 'image/png', buffer: PNG });
    await expect(page.locator('#nb-photo .me-file')).toHaveCount(1);
    await expect(page.locator('#nb-photo .me-thumb')).toHaveCount(1);
    await page.click('#nb-photo .me-file button');
    await expect(page.locator('#nb-photo .me-file')).toHaveCount(0);
  });
  test('rejects the wrong type and oversize files with an alert', async ({ page }) => {
    await app(page, '#app-beds-modal');
    await page.setInputFiles('#nb-photo input[type=file]', { name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('hi') });
    await expect(page.locator('#nb-photo')).toHaveAttribute('data-signal', 'err');
    await expect(page.locator('#nb-photo .me-error-msg')).toContainText('not an accepted file type');
    await expect(page.locator('#nb-photo .me-file')).toHaveCount(0);
    await page.setInputFiles('#nb-photo input[type=file]', { name: 'big.png', mimeType: 'image/png', buffer: Buffer.alloc(5.5 * 1048576) });
    await expect(page.locator('#nb-photo .me-error-msg')).toContainText('larger than 5.0 MB');
    await page.setInputFiles('#nb-photo input[type=file]', { name: 'ok.png', mimeType: 'image/png', buffer: PNG });
    await expect(page.locator('#nb-photo')).not.toHaveAttribute('data-signal', 'err');
  });
  test('multiple mode keeps every valid file; single mode replaces', async ({ page }) => {
    await app(page, '#app-components');
    await page.setInputFiles('#c-up input[type=file]', [{ name: 'a.png', mimeType: 'image/png', buffer: PNG }, { name: 'b.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF') }]);
    await expect(page.locator('#c-up .me-file')).toHaveCount(2);
    await app(page, '#app-beds-modal');
    await page.setInputFiles('#nb-photo input[type=file]', { name: 'a.png', mimeType: 'image/png', buffer: PNG });
    await page.setInputFiles('#nb-photo input[type=file]', { name: 'b.png', mimeType: 'image/png', buffer: PNG });
    await expect(page.locator('#nb-photo .me-file')).toHaveCount(1);
    await expect(page.locator('#nb-photo .me-file-name')).toHaveText('b.png');
  });
  test('the drop zone shows a frame at rest (locatable) and lights while dragging', async ({ page }) => {
    await app(page, '#app-components');
    const d = page.locator('#c-up .me-drop');
    expect(await d.evaluate(e => getComputedStyle(e).borderTopStyle)).toBe('dashed');
    await d.dispatchEvent('dragenter');
    await expect(d).toHaveAttribute('data-over', '');
    expect(await d.evaluate(e => getComputedStyle(e).borderTopStyle)).toBe('solid');
  });
  test('keyboard focus lights the drop zone', async ({ page }) => {
    await app(page, '#app-components');
    await page.locator('#c-up input').focus(); await page.keyboard.press('Shift+Tab'); await page.keyboard.press('Tab');
    expect(await page.locator('#c-up .me-drop').evaluate(e => getComputedStyle(e).borderTopStyle)).toBe('solid');
  });
});

test.describe('tabs overflow hint', () => {
  test('a clipped tab strip reports hidden tabs on the right, then on the left', async ({ page }) => {
    await app(page, '#app-components');
    const t = page.locator('#c-tabs');
    await expect(t).toHaveAttribute('data-more', 'end');
    expect(await t.evaluate(e => getComputedStyle(e).maskImage)).toContain('gradient');
    await t.evaluate(e => { e.scrollLeft = e.scrollWidth; });
    await expect(t).toHaveAttribute('data-more', 'start');
  });
  test('focusing a clipped tab scrolls it into view', async ({ page }) => {
    await app(page, '#app-components');
    await page.locator('#ct-0').focus();
    for (let i = 0; i < 6; i++) await page.keyboard.press('ArrowRight');
    await expect(page.locator('#ct-6')).toHaveAttribute('aria-selected', 'true');
    const vis = await page.evaluate(() => { const t = document.querySelector('#c-tabs').getBoundingClientRect(), b = document.querySelector('#ct-6').getBoundingClientRect(); return b.right <= t.right + 1; });
    expect(vis).toBe(true);
  });
  test('a strip that fits has no hint', async ({ page }) => {
    await app(page, '#app-users');
    await expect(page.locator('#user-tabs')).not.toHaveAttribute('data-more', /.*/);
  });
});

test.describe('tree view', () => {
  test('click expands and selects; arrow keys walk the tree', async ({ page }) => {
    await app(page, '#app-components');
    const south = page.locator('#c-tree > [role=treeitem]').nth(1);
    await expect(south).toHaveAttribute('aria-expanded', 'false');
    await south.locator('> .me-tree-row').click();
    await expect(south).toHaveAttribute('aria-expanded', 'true');
    await expect(south).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('#c-tree-out')).toContainText('South');
    await page.keyboard.press('ArrowDown');
    await expect(south.locator('[role=treeitem]').first()).toBeFocused();
    await page.keyboard.press('ArrowLeft');
    await expect(south).toBeFocused();
    await page.keyboard.press('ArrowLeft');
    await expect(south).toHaveAttribute('aria-expanded', 'false');
  });
  test('only one treeitem is in the tab order (roving tabindex)', async ({ page }) => {
    await app(page, '#app-components');
    expect(await page.locator('#c-tree [role=treeitem][tabindex="0"]').count()).toBe(1);
  });
  test('selected and hover rows look different (rule 9)', async ({ page }) => {
    await app(page, '#app-components');
    const first = page.locator('#c-tree > [role=treeitem]').first();
    await first.locator('> .me-tree-row').click();
    const sel = await first.locator('> .me-tree-row').evaluate(e => getComputedStyle(e).boxShadow);
    const other = page.locator('#c-tree > [role=treeitem]').nth(2).locator('> .me-tree-row');
    await other.hover();
    const hov = await other.evaluate(e => getComputedStyle(e).boxShadow);
    expect(sel).not.toBe(hov);
  });
});

test.describe('toolbar', () => {
  test('roving focus with arrows; toggles change the note', async ({ page }) => {
    await app(page, '#app-components');
    const tb = page.locator('#c-tb');
    expect(await tb.locator('button[tabindex="0"]').count()).toBe(1);
    await tb.locator('button').first().focus();
    await page.keyboard.press('ArrowRight');
    await expect(tb.locator('button').nth(1)).toBeFocused();
    await page.keyboard.press('End');
    await expect(tb.locator('button').last()).toBeFocused();
    await page.keyboard.press('ArrowRight');
    await expect(tb.locator('button').first()).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(tb.locator('[data-fmt=bold]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#c-note')).toHaveCSS('font-weight', '700');
    await tb.locator('[data-al=center]').click();
    await expect(tb.locator('[data-al=left]')).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('#c-note')).toHaveCSS('text-align', 'center');
  });
});

test.describe('stepper / wizard', () => {
  test('moves through steps, blocks an empty crop, marks completed steps, finishes with a toast', async ({ page }) => {
    await app(page, '#app-components');
    const steps = page.locator('#wiz .me-steps > li');
    await expect(steps.nth(0)).toHaveAttribute('aria-current', 'step');
    await expect(page.locator('#wiz [data-back]')).toBeDisabled();
    await page.click('#wiz [data-next]');
    await expect(steps.nth(1)).toHaveAttribute('aria-current', 'step');
    await expect(steps.nth(0)).toHaveAttribute('data-done', '');
    await page.click('#wiz [data-next]');
    await expect(page.locator('#w-crop-f')).toHaveAttribute('data-signal', 'err');
    await expect(steps.nth(1)).toHaveAttribute('aria-current', 'step');
    await page.fill('#w-crop', 'Kale');
    await page.click('#wiz [data-next]');
    await expect(steps.nth(2)).toHaveAttribute('aria-current', 'step');
    await expect(page.locator('#w-sum')).toContainText('Kale in the North zone');
    await expect(page.locator('#wiz [data-next]')).toHaveText('Create bed');
    await page.click('#wiz [data-next]');
    await expect(page.locator('#toasts .me-alert')).toContainText('Bed created');
    await expect(steps.nth(0)).toHaveAttribute('aria-current', 'step');
  });
  test('Back returns to the previous step and clears its done mark', async ({ page }) => {
    await app(page, '#app-components');
    await page.click('#wiz [data-next]'); await page.click('#wiz [data-back]');
    await expect(page.locator('#wiz .me-steps > li').nth(0)).toHaveAttribute('aria-current', 'step');
    await expect(page.locator('#wiz .me-steps > li[data-done]')).toHaveCount(0);
  });
});

test.describe('ME.validate', () => {
  const field = (page, attrs = '') => page.evaluate(a => {
    document.body.insertAdjacentHTML('beforeend', `<div class="me-field" id="vf"><label class="me-label" for="vf-i">Name</label><div class="me-anchor"><input id="vf-i" ${a}></div><span class="me-hint" id="vf-h">Shown on the list.</span><span class="me-error-msg" id="vf-e"></span></div>`);
  }, attrs);
  test('required + pattern: err state wires field, input, message and describedby; clears when fixed', async ({ page }) => {
    await app(page, '#app-components'); await field(page);
    await page.evaluate(() => { window.__v = ME.validate(document.querySelector('#vf-i'), { required: true, pattern: '^[a-z]+$', message: 'Lowercase letters only' }); });
    const f = page.locator('#vf'), i = page.locator('#vf-i');
    await i.evaluate(e => e.dispatchEvent(new Event('blur')));
    await expect(f).toHaveAttribute('data-signal', 'err');
    await expect(page.locator('#vf-e')).toHaveText('Lowercase letters only');
    await expect(i).toHaveAttribute('aria-invalid', 'true');
    await expect(i).toHaveAttribute('aria-describedby', /vf-e/);
    await i.fill('ABC');
    await expect(page.locator('#vf-e')).toHaveText('Lowercase letters only');   // still invalid, message stays
    await i.fill('abc');
    await expect(f).not.toHaveAttribute('data-signal', 'err');
    await expect(i).not.toHaveAttribute('aria-invalid', /.*/);
    await expect(page.locator('#vf-e')).toHaveText('');
  });
  test('min and max bound a number input; onChange reports each result', async ({ page }) => {
    await app(page, '#app-components'); await field(page, 'type="number"');
    await page.evaluate(() => { window.__log = []; ME.validate(document.querySelector('#vf-i'), { min: 2, max: 5, onChange: ok => window.__log.push(ok) }); });
    const i = page.locator('#vf-i');
    await i.fill('9'); await i.evaluate(e => e.dispatchEvent(new Event('blur')));
    await expect(page.locator('#vf')).toHaveAttribute('data-signal', 'err');
    await i.fill('3');
    await expect(page.locator('#vf')).not.toHaveAttribute('data-signal', 'err');
    expect(await page.evaluate(() => window.__log)).toContain(false);
    expect(await page.evaluate(() => window.__log)).toContain(true);
  });
  test('ME.validate.form checks every field and focuses the first invalid', async ({ page }) => {
    await app(page, '#app-components');
    await page.evaluate(() => {
      document.body.insertAdjacentHTML('beforeend', `<form id="vf-form"><div class="me-field"><label class="me-label" for="vf-a">Qty</label><div class="me-anchor"><input id="vf-a" name="qty" type="number"></div><span class="me-error-msg"></span></div><div class="me-field"><label class="me-label" for="vf-b">Email</label><div class="me-anchor"><input id="vf-b" name="email"></div><span class="me-error-msg"></span></div></form>`);
      window.__vf = ME.validate.form(document.querySelector('#vf-form'), { qty: { required: true, min: 1, max: 10 }, email: { required: true, pattern: '^[^@]+@[^@]+$' } });
    });
    expect(await page.evaluate(() => window.__vf.check())).toBe(false);
    expect(await page.evaluate(() => document.activeElement.id)).toBe('vf-a');
    await expect(page.locator('#vf-a').locator('xpath=ancestor::div[contains(@class,"me-field")]')).toHaveAttribute('data-signal', 'err');
    await page.fill('#vf-a', '5'); await page.fill('#vf-b', 'a@b.co');
    expect(await page.evaluate(() => window.__vf.check())).toBe(true);
    await page.evaluate(() => window.__vf.destroy());
    expect(await page.evaluate(() => document.querySelector('#vf-a').getAttribute('aria-invalid'))).toBeNull();
  });
});

test.describe('library design rules', () => {
  test('nothing in the new components exceeds the 4px radius cap', async ({ page }) => {
    await app(page, '#app-components');
    await page.click('#c-date + button');
    const worst = await page.evaluate(() => Math.max(0, ...[...document.querySelectorAll('#views *, .me-pop, .me-pop *')].map(e => parseFloat(getComputedStyle(e).borderTopLeftRadius) || 0)));
    expect(worst).toBeLessThanOrEqual(4);
  });
  test('popover inherits the theme (light)', async ({ page }) => {
    await app(page, '#app-light-components');
    await page.click('#c-date + button');
    const bg = await page.locator('.me-cal:popover-open').evaluate(e => getComputedStyle(e).backgroundColor);
    expect(bg).toBe('rgb(244, 246, 247)');   // light overlay #f4f6f7
  });
});

test.describe('component follow-ups (legend toggle, chart keyboard, Intl locale, mobile popovers, tree multi/typeahead)', () => {
  test('chart legend buttons toggle series visibility and keep at least one visible', async ({ page }) => {
    await app(page, '#app-telemetry');
    const c = page.locator('#ch-cmp');
    const btns = c.locator('.me-legend button');
    await expect(btns).toHaveCount(2);
    await expect(c.locator('path.line')).toHaveCount(2);
    await btns.nth(1).click();
    await expect(btns.nth(1)).toHaveAttribute('aria-pressed', 'false');
    await expect(c.locator('path.line')).toHaveCount(1);
    // cannot hide the last remaining series
    await btns.nth(0).click();
    await expect(btns.nth(0)).toHaveAttribute('aria-pressed', 'true');
    await expect(c.locator('path.line')).toHaveCount(1);
    // restore second series
    await btns.nth(1).click();
    await expect(btns.nth(1)).toHaveAttribute('aria-pressed', 'true');
    await expect(c.locator('path.line')).toHaveCount(2);
  });
  test('chart data points are keyboard-reachable with roving ArrowLeft/ArrowRight', async ({ page }) => {
    await app(page, '#app-telemetry');
    const c = page.locator('#ch-water');
    const hits = c.locator('rect.hit');
    await hits.first().focus();
    await expect(hits.first()).toBeFocused();
    await expect(c.locator('g.col').first().locator('rect.pt')).toHaveCSS('opacity', '1');
    await page.keyboard.press('ArrowRight');
    await expect(hits.nth(1)).toBeFocused();
    await page.keyboard.press('End');
    await expect(hits.last()).toBeFocused();
  });
  test('datepicker formats month, weekday and aria-labels using Intl locale', async ({ page }) => {
    await app(page, '#app-components');
    await page.evaluate(() => {
      document.body.insertAdjacentHTML('beforeend', '<div class="me-anchor" id="loc-w"><input id="loc-d" value="2026-01-15" data-locale="fr-FR"></div>');
      ME.datepicker(document.querySelector('#loc-d'));
    });
    await page.click('#loc-w button');
    await expect(page.locator('.me-cal:popover-open .me-cal-title')).toContainText(/janvier/i);
    const aria = await page.locator('.me-cal:popover-open .me-cal-day[data-date="2026-01-15"]').getAttribute('aria-label');
    expect(aria.toLowerCase()).toContain('janvier');
  });
  test('popovers clamp within narrow mobile viewports (datepicker and combobox)', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 420 });
    await app(page, '#app-components');
    await page.click('#c-date + button');
    const cal = await page.locator('.me-cal:popover-open').boundingBox();
    expect(cal.x).toBeGreaterThanOrEqual(0);
    expect(cal.x + cal.width).toBeLessThanOrEqual(320.5);
    expect(cal.y).toBeGreaterThanOrEqual(0);
    expect(cal.y + cal.height).toBeLessThanOrEqual(420.5);
    await page.keyboard.press('Escape');
    await page.locator('#c-crops').click();
    const lb = await page.locator('.me-pop:popover-open').boundingBox();
    expect(lb.x).toBeGreaterThanOrEqual(0);
    expect(lb.x + lb.width).toBeLessThanOrEqual(320.5);
    expect(lb.y + lb.height).toBeLessThanOrEqual(420.5);
  });
  test('tree supports typeahead and multi-select mode', async ({ page }) => {
    await app(page, '#app-components');
    await page.evaluate(() => {
      document.body.insertAdjacentHTML('beforeend', '<ul id="t-multi"></ul>');
      window.__tm = ME.tree(document.querySelector('#t-multi'), [
        { id: 'a', label: 'Alpha' },
        { id: 'b', label: 'Beta' },
        { id: 'g', label: 'Gamma' },
      ], { multi: true });
    });
    const root = page.locator('#t-multi');
    await expect(root).toHaveAttribute('aria-multiselectable', 'true');
    const items = root.locator('[role=treeitem]');
    await items.first().focus();
    await page.keyboard.press('g');
    await expect(items.nth(2)).toBeFocused();
    await page.keyboard.press('Enter');
    await page.keyboard.press('b');
    await expect(items.nth(1)).toBeFocused();
    await page.keyboard.press(' ');
    expect(await page.evaluate(() => window.__tm.selected().map(n => n.id))).toEqual(['b', 'g']);
  });
});

test.describe('bar chart variants (ME.bars: stacked & negative)', () => {
  test('garden telemetry renders stacked and negative bar charts cleanly with zero NaN', async ({ page }) => {
    await app(page, '#app-telemetry');
    const stack = page.locator('#ch-bar-stack');
    const neg = page.locator('#ch-bar-neg');
    await expect(stack.locator('rect.bar-cap')).toHaveCount(14);   // 7 days x 2 series
    await expect(stack.locator('.me-legend button')).toHaveCount(2);
    await expect(stack.locator('table.me-sr tbody tr')).toHaveCount(7);
    await expect(neg.locator('line.zero')).toHaveCount(1);
    await expect(neg.locator('g[data-neg] rect.bar-cap')).toHaveCount(3);
    const bad = await page.evaluate(() => ['#ch-bar-stack', '#ch-bar-neg'].filter(id => /NaN|undefined/.test(document.querySelector(id).innerHTML)).length);
    expect(bad).toBe(0);
  });
  test('stacked bar legend toggles series visibility and recalculates stack', async ({ page }) => {
    await app(page, '#app-telemetry');
    const stack = page.locator('#ch-bar-stack');
    await stack.locator('.me-legend button').nth(1).click();
    await expect(stack.locator('rect.bar-cap')).toHaveCount(7);
    await stack.locator('.me-legend button').nth(1).click();
    await expect(stack.locator('rect.bar-cap')).toHaveCount(14);
  });
  test('edge cases: all-negative, mixed positive/negative stack, nulls, empty, and keyboard navigation', async ({ page }) => {
    await app(page, '#app-telemetry');
    await page.evaluate(() => {
      document.body.insertAdjacentHTML('beforeend', '<div id="b-allneg"></div><div id="b-mix"></div><div id="b-empty"></div>');
      ME.bars(document.querySelector('#b-allneg'), [-12, -4, null, -9], { labels: ['Q1', 'Q2', 'Q3', 'Q4'], axis: true, unit: '%' });
      ME.bars(document.querySelector('#b-mix'), [{ name: 'Gain', data: [10, 5, 8], signal: 'ok' }, { name: 'Loss', data: [-4, -9, -2], signal: 'err' }], { labels: ['A', 'B', 'C'], stacked: true, axis: true });
      ME.bars(document.querySelector('#b-empty'), [], { empty: 'No bar data' });
    });
    await expect(page.locator('#b-allneg line.zero')).toHaveCount(1);
    await expect(page.locator('#b-allneg g[data-neg]')).toHaveCount(3);
    await expect(page.locator('#b-mix line.zero')).toHaveCount(1);
    await expect(page.locator('#b-mix rect.bar-cap')).toHaveCount(6);
    await expect(page.locator('#b-empty .me-empty')).toContainText('No bar data');
    const bad = await page.evaluate(() => ['#b-allneg', '#b-mix'].filter(id => /NaN|undefined/.test(document.querySelector(id).innerHTML)).length);
    expect(bad).toBe(0);
    // keyboard roving focus on bars
    const hits = page.locator('#b-mix rect.hit');
    await hits.first().focus();
    await expect(hits.first()).toBeFocused();
    await page.keyboard.press('ArrowRight');
    await expect(hits.nth(1)).toBeFocused();
  });
});

test.describe('pie & donut chart (ME.pie)', () => {
  test('garden telemetry renders donut chart with slices, detached spokes, legend, and table', async ({ page }) => {
    await app(page, '#app-telemetry');
    const p = page.locator('#ch-pie');
    await expect(p.locator('.pie-slice')).toHaveCount(4);
    await expect(p.locator('.pie-spoke')).toHaveCount(4);
    await expect(p.locator('.me-legend button')).toHaveCount(4);
    await expect(p.locator('table.me-sr tbody tr')).toHaveCount(4);
    const bad = await page.evaluate(() => /NaN|undefined/.test(document.querySelector('#ch-pie').innerHTML));
    expect(bad).toBe(false);
  });
  test('pie legend toggles slices, keyboard arrows rove across slices, and single/empty edge cases work', async ({ page }) => {
    await app(page, '#app-telemetry');
    const p = page.locator('#ch-pie');
    await p.locator('.me-legend button').nth(3).click();
    await expect(p.locator('.pie-slice')).toHaveCount(3);
    const slices = p.locator('.pie-slice');
    await slices.first().focus();
    await expect(slices.first()).toBeFocused();
    await page.keyboard.press('ArrowRight');
    await expect(slices.nth(1)).toBeFocused();
    await page.evaluate(() => {
      document.body.insertAdjacentHTML('beforeend', '<div id="p-one"></div><div id="p-empty"></div>');
      ME.pie(document.querySelector('#p-one'), [{ name: 'Only', value: 100, signal: 'ok' }]);
      ME.pie(document.querySelector('#p-empty'), [], { empty: 'No slices' });
    });
    await expect(page.locator('#p-one .pie-slice')).toHaveCount(1);
    await expect(page.locator('#p-one .pie-spoke')).toHaveCount(0);
    await expect(page.locator('#p-empty .me-empty')).toContainText('No slices');
  });
});

test.describe('upload progress & async onUpload (3.1)', () => {
  test('renders inline .me-meter progress, transitions to Uploaded, and supports error retry', async ({ page }) => {
    await app(page, '#app-components');
    await page.evaluate(() => {
      document.body.insertAdjacentHTML('beforeend', '<div class="me-field me-upload" id="up-async"><label class="me-drop"><input type="file">Drop</label><ul class="me-files"></ul><span class="me-error-msg"></span></div>');
      window.__attempt = 0;
      ME.upload(document.querySelector('#up-async'), {
        async onUpload(file, { setProgress }) {
          window.__attempt++;
          setProgress(50);
          await new Promise(r => setTimeout(r, 40));
          if (window.__attempt === 1) throw new Error('Network error');
          setProgress(100);
        }
      });
    });
    await page.setInputFiles('#up-async input[type=file]', { name: 'report.txt', mimeType: 'text/plain', buffer: Buffer.from('hello') });
    await expect(page.locator('#up-async .me-badge')).toHaveText('Failed');
    await page.click('#up-async button:has-text("Retry")');
    await expect(page.locator('#up-async .me-badge')).toHaveText('Uploaded');
  });
});

test.describe('table data-sort-value & refresh (3.1.1)', () => {
  test('sorts formatted cells via data-sort-value and re-applies after refresh()', async ({ page }) => {
    await app(page, '#app-components');
    await page.evaluate(() => {
      document.body.insertAdjacentHTML('beforeend',
        '<table class="me-table" id="t-311"><thead><tr><th data-sort="num">Fee</th></tr></thead><tbody>' +
        '<tr><td data-sort-value="1200">$1,200.00</td></tr>' +
        '<tr><td data-sort-value="450">$450.00</td></tr>' +
        '</tbody></table>');
      window.__t311 = ME.table(document.querySelector('#t-311'));
    });
    await page.click('#t-311 th[data-sort] button');
    await expect(page.locator('#t-311 tbody tr').first()).toContainText('$450.00');
    await page.evaluate(() => {
      document.querySelector('#t-311 tbody').innerHTML =
        '<tr><td data-sort-value="900">$900.00</td></tr>' +
        '<tr><td data-sort-value="150">$150.00</td></tr>';
      window.__t311.refresh();
    });
    await expect(page.locator('#t-311 tbody tr').first()).toContainText('$150.00');
  });
});
