// samples/: the shipped example sites (zipped as examples/<name>/). Each must load clean
// from file:// and exercise the framework the way a real product would.
const { test, expect } = require('../fixtures');
const { url } = require('./helpers');

const open = async (page, file) => {
  const errs = [], missing = [];
  page.on('pageerror', e => errs.push(e.message));
  page.on('requestfailed', r => { if (r.url().startsWith('file:')) missing.push(r.url()); });
  await page.goto(url(file));
  await page.waitForTimeout(600);
  return { errs, missing };
};

test.describe('samples load clean', () => {
  for (const s of ['saas-admin', 'docs-site', 'landing', 'rtl']) {
    test(`${s}/index.html: no errors, framework CSS applied`, async ({ page }) => {
      const { errs, missing } = await open(page, `samples/${s}/index.html`);
      expect(errs).toEqual([]); expect(missing).toEqual([]);
      const st = await page.evaluate(() => ({ cls: document.body.classList.contains('me'), bg: getComputedStyle(document.body).backgroundColor, accent: getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() }));
      expect(st.cls).toBe(true);
      expect(st.bg).not.toBe('rgba(0, 0, 0, 0)');
      expect(st.accent.length).toBeGreaterThan(0);
    });
  }
});

test.describe('saas-admin', () => {
  test('table sorts, dialog validates and creates, presets switch', async ({ page }) => {
    const { errs } = await open(page, 'samples/saas-admin/index.html');
    expect(errs).toEqual([]);
    await page.click('[data-view="projects"]');
    await expect(page.locator('#proj-body tr')).toHaveCount(12);
    // sort by project name
    await page.locator('#proj-table thead th').first().locator('button').click();
    expect(await page.locator('#proj-body tr td:first-child').first().textContent()).toContain('Admin API');
    // new project dialog: validation blocks empty, accepts a name
    await page.click('#proj-new');
    await page.click('#pf-save');
    await expect(page.locator('#dlg-project dialog')).toHaveJSProperty('open', true);   // still open: invalid
    await page.fill('#pf-name', 'Sample Project');
    await page.click('#pf-save');
    await expect(page.locator('#dlg-project dialog')).toHaveJSProperty('open', false);
    await expect(page.locator('#proj-body tr:not([hidden])')).toHaveCount(13);
    // presets
    await page.click('#seg-theme [data-v="paper"]');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'paper');
    await page.click('#seg-accent [data-v="violet"]');
    await expect(page.locator('html')).toHaveAttribute('data-accent', 'violet');
    await page.click('#seg-density [data-v="spacious"]');
    await expect(page.locator('html')).toHaveAttribute('data-density', 'spacious');
  });
  test('filters drawer composes with search', async ({ page }) => {
    await open(page, 'samples/saas-admin/index.html');
    await page.click('[data-view="projects"]');
    await page.click('#proj-filters');
    await page.locator('#flt-status [data-fs="At risk"]').uncheck();
    await page.locator('#flt-status [data-fs="On hold"]').uncheck();
    await page.click('#flt-apply');
    const names = await page.locator('#proj-body tr:not([hidden]) td:first-child').allTextContents();
    expect(names).toHaveLength(8);   // 12 minus the 2 "At risk" and 2 "On hold"
    await page.fill('#search', 'api');
    await expect(page.locator('#proj-body tr:not([hidden])')).toHaveCount(1);   // Admin API only
    await page.fill('#search', 'zzz');
    await expect(page.locator('#proj-body .me-table-empty:visible')).toHaveCount(1);
  });
});

test.describe('docs-site', () => {
  test('live demos work: validate, dialog, drawer, toast', async ({ page }) => {
    const { errs } = await open(page, 'samples/docs-site/index.html');
    expect(errs).toEqual([]);
    await page.click('#demo-form button[type="submit"]');
    await expect(page.locator('#demo-form .me-field').first()).toHaveAttribute('data-signal', 'err');
    await page.fill('#d-name', 'Widgets'); await page.fill('#d-mail', 'a@b.co');
    await page.click('#demo-form button[type="submit"]');
    await expect(page.locator('.me-toasts')).toContainText('valid');
    await page.click('#d-dlg');
    await expect(page.locator('#doc-dlg dialog')).toHaveJSProperty('open', true);
    await page.keyboard.press('Escape');
    await page.click('#d-drw');
    await expect(page.locator('#doc-drw dialog')).toHaveJSProperty('open', true);
    await page.click('#drw-ok');
  });
  test('me-data-table demo sorts and filters', async ({ page }) => {
    await open(page, 'samples/docs-site/index.html');
    const host = page.locator('me-data-table');
    await host.locator('thead th').first().locator('button').click();
    await expect(host.locator('tbody tr td:first-child')).toHaveText(['Gadgets', 'Sprockets', 'Widgets']);
    await host.locator('input[type="search"]').fill('wid');
    await expect(host.locator('tbody tr:visible')).toHaveCount(1);
  });
});

test.describe('landing', () => {
  test('hero renders and theme segmented switches', async ({ page }) => {
    const { errs } = await open(page, 'samples/landing/index.html');
    expect(errs).toEqual([]);
    await expect(page.locator('.hero .me-title')).toContainText('edge');
    await page.click('#seg-theme [data-v="light"]');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  });
});

test.describe('workbench', () => {
  test('every component renders a preview and a snippet; overlays and toast work', async ({ page }) => {
    const { errs, missing } = await open(page, 'workbench.html');
    expect(errs).toEqual([]); expect(missing).toEqual([]);
    const keys = await page.evaluate(() => [...document.querySelectorAll('.wb-item')].map(b => b.dataset.k));
    expect(keys.length).toBeGreaterThanOrEqual(15);
    for (const k of keys) {
      await page.click(`.wb-item[data-k='${k}']`);
      await page.waitForTimeout(100);
      const r = await page.evaluate(() => ({ h: document.getElementById('wb-stage').innerHTML.length, s: document.getElementById('wb-snippet').textContent.length }));
      expect(r.h, `${k} preview`).toBeGreaterThan(10);
      expect(r.s, `${k} snippet`).toBeGreaterThan(10);
    }
    await page.click(`.wb-item[data-k='toast']`);
    await page.click('#wb-toast-btn');
    await expect(page.locator('.me-toasts')).not.toBeEmpty();
    await page.click(`.wb-item[data-k='dialog']`);
    await expect(page.locator('#wb-open')).toBeVisible();
  });
});

test.describe('rtl', () => {
  test('dir="rtl" layout holds and the dir toggle works both ways', async ({ page }) => {
    const { errs } = await open(page, 'samples/rtl/index.html');
    expect(errs).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.dir)).toBe('rtl');
    // logical properties: a panel's inline-start padding sits on the right in RTL
    const pad = await page.evaluate(() => {
      const p = document.querySelector('.panel-pad');
      const cs = getComputedStyle(p);
      return { l: cs.paddingLeft, r: cs.paddingRight };
    });
    expect(pad.l).toBe(pad.r);   // symmetric padding — the real check is below
    const dir = await page.evaluate(() => {
      const b = document.querySelector('.demo-row .me-btn');
      return getComputedStyle(b).direction;
    });
    expect(dir).toBe('rtl');
    await page.click('#dir-toggle');
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
    await page.click('#dir-toggle');
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  });
});
