// Opt-in page layout templates (kit-src/templates/* -> agent-kit/templates/*).
// Every shipped template must obey EdgeLit's 16 hard rules, carry no unsolicited switchers,
// load cleanly via file:// with zero errors, have no mobile horizontal overflow, and pass axe WCAG 2.2 AA.
const { test, expect } = require('../fixtures');
const AxeBuilder = require('@axe-core/playwright').default;
const fs = require('fs');
const path = require('path');
const { url, read, root } = require('./helpers');

const tplSrcDir = path.join(root, 'kit-src', 'templates');
const tplKitDir = path.join(root, 'agent-kit', 'templates');
const htmlTemplates = fs.existsSync(tplSrcDir)
  ? fs.readdirSync(tplSrcDir).filter(f => f.endsWith('.html')).sort()
  : [];

async function auditTemplate(page, file) {
  const errors = [];
  const failed = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('requestfailed', r => failed.push(r.url()));

  await page.goto(url(`agent-kit/templates/${file}`));
  await page.waitForTimeout(350);
  expect(errors, `${file} console/page errors`).toEqual([]);
  expect(failed, `${file} failed requests`).toEqual([]);

  const src = read(`agent-kit/templates/${file}`);
  // No inline hex colours inside <style> blocks
  const styleBlocks = [...src.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)].map(m => m[1]).join('\n');
  expect(styleBlocks.match(/#[0-9a-fA-F]{3,8}\b/g) ?? [], `${file} hex colours in <style>`).toEqual([]);

  const rules = await page.evaluate(() => {
    const hasMe = document.body.classList.contains('me');
    const badRadius = [];
    const badShadow = [];
    for (const el of document.querySelectorAll('body, body *')) {
      const s = getComputedStyle(el);
      if (s.display === 'none' || s.visibility === 'hidden') continue;
      for (const prop of ['borderTopLeftRadius', 'borderTopRightRadius', 'borderBottomLeftRadius', 'borderBottomRightRadius']) {
        const v = parseFloat(s[prop]) || 0;
        if (v > 4.1) badRadius.push(`${el.tagName}.${el.className}:${v}`);
      }
      if (el.matches('.me-panel, dialog') && s.boxShadow !== 'none') {
        badShadow.push(`${el.tagName}.${el.className}`);
      }
    }
    const primaryCount = document.querySelectorAll('.me-btn--primary').length;
    const unsolicitedSwitchers = document.querySelectorAll('[data-theme-toggle], [data-theme-group], [data-theme-value]').length;
    return { hasMe, badRadius, badShadow, primaryCount, unsolicitedSwitchers };
  });

  expect(rules.hasMe, `${file} requires <body class="me">`).toBe(true);
  expect(rules.badRadius, `${file} exceeds 4px radius cap`).toEqual([]);
  expect(rules.badShadow, `${file} has box-shadow on panel/dialog`).toEqual([]);
  expect(rules.primaryCount, `${file} has more than one primary button`).toBeLessThanOrEqual(1);
  expect(rules.unsolicitedSwitchers, `${file} includes unsolicited theme switcher`).toBe(0);

  // Axe WCAG 2.2 AA in dark, light, and RTL
  for (const mode of [
    { name: 'dark', theme: 'dark', dir: 'ltr' },
    { name: 'light', theme: 'light', dir: 'ltr' },
    { name: 'rtl', theme: 'dark', dir: 'rtl' },
  ]) {
    await page.evaluate(({ theme, dir }) => {
      document.documentElement.dataset.theme = theme;
      document.documentElement.dir = dir;
    }, mode);
    await page.waitForTimeout(300);
    const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag22aa']).analyze();
    const msgs = r.violations.map(v => `${v.id}: ${v.nodes.slice(0, 3).map(n => n.target.join(' ')).join(' | ')}`);
    expect(msgs, `${file} axe (${mode.name})`).toEqual([]);
  }

  // Phone viewport (375px): no horizontal page overflow
  await page.setViewportSize({ width: 375, height: 700 });
  await page.evaluate(() => { document.documentElement.dir = 'ltr'; document.documentElement.dataset.theme = 'dark'; });
  await page.waitForTimeout(200);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow, `${file} phone horizontal overflow`).toBeLessThanOrEqual(1);
}

test.describe('templates infrastructure', () => {
  test('agent-kit/templates/README.md exists and matches kit-src/templates/README.md', () => {
    expect(fs.existsSync(path.join(tplKitDir, 'README.md'))).toBe(true);
    expect(read('agent-kit/templates/README.md')).toBe(read('kit-src/templates/README.md'));
  });

  test('every template in kit-src/templates/ is shipped in agent-kit/templates/ and listed in DESIGN.md Section 0', () => {
    const sec0 = read('agent-kit/DESIGN.md').split('## 0.')[1].split('\n## 1.')[0];
    for (const f of htmlTemplates) {
      expect(fs.existsSync(path.join(tplKitDir, f)), `missing ${f} in agent-kit/templates/`).toBe(true);
      expect(sec0, `${f} not listed in DESIGN.md Section 0`).toContain(f);
    }
  });
});

for (const file of htmlTemplates) {
  test(`template audit: ${file} obeys rules, axe (dark/light/rtl), and phone viewport`, async ({ page }) => {
    await auditTemplate(page, file);
  });
}

test.describe('template interactions: sign-in & form', () => {
  test('sign-in.html validates empty fields, toggles password visibility, and accepts valid credentials', async ({ page }) => {
    await page.goto(url('agent-kit/templates/sign-in.html'));
    await page.click('button[type="submit"]');
    await expect(page.locator('#auth-email')).toHaveAttribute('aria-invalid', 'true');
    await page.click('#toggle-pass');
    await expect(page.locator('#auth-pass')).toHaveAttribute('type', 'text');
    await page.fill('#auth-email', 'alex@northstar.io');
    await page.fill('#auth-pass', 'correcthorse');
    await page.click('button[type="submit"]');
    await expect(page.locator('#toasts .me-alert')).toContainText('alex@northstar.io');
  });

  test('form.html validates inline with fix guidance and submits cleanly', async ({ page }) => {
    await page.goto(url('agent-kit/templates/form.html'));
    await page.click('button[type="submit"]');
    await expect(page.locator('#f-name')).toHaveAttribute('aria-invalid', 'true');
    await page.fill('#f-name', 'eu-west-prod');
    await page.fill('#f-owner', 'ops@northstar.io');
    await page.fill('#f-date', '2027-01-15');
    await page.click('button[type="submit"]');
    await expect(page.locator('#toasts .me-alert')).toContainText('eu-west-prod');
  });
});

test.describe('template interactions: dashboard, crud & settings', () => {
  test('dashboard.html renders sparklines, main chart, and export action', async ({ page }) => {
    await page.goto(url('agent-kit/templates/dashboard.html'));
    await expect(page.locator('.me-spark svg')).toHaveCount(4);
    await expect(page.locator('#dash-chart path.line')).toHaveCount(2);
    await page.click('#btn-export');
    await expect(page.locator('#toasts .me-alert')).toContainText('Snapshot exported');
  });

  test('crud.html filters rows, creates a key via split dialog, and revokes via critical dialog', async ({ page }) => {
    await page.goto(url('agent-kit/templates/crud.html'));
    await expect(page.locator('#crud-body tr')).toHaveCount(4);
    await page.click('#filter-seg [data-status="paused"]');
    await expect(page.locator('#crud-body tr')).toHaveCount(1);
    await page.click('#filter-seg [data-status="all"]');
    await page.click('#btn-new');
    await page.fill('#k-name', 'ci-deploy');
    await page.click('#edit-split [data-c="l"]');
    await expect(page.locator('#crud-body tr')).toHaveCount(5);
    await page.locator('#crud-body [data-del]').first().click();
    await page.click('#btn-confirm-del');
    await expect(page.locator('#crud-body tr')).toHaveCount(4);
  });

  test('settings.html switches tabs, toggles immediate switches, and saves committed form', async ({ page }) => {
    await page.goto(url('agent-kit/templates/settings.html'));
    await page.click('#tab-notif');
    await expect(page.locator('#panel-notif')).toBeVisible();
    const sw = page.locator('#panel-notif .me-switch').nth(1);
    await sw.click();
    await expect(sw).toHaveAttribute('aria-checked', 'true');
    await page.click('#tab-gen');
    await page.click('button[type="submit"]');
    await expect(page.locator('#toasts .me-alert')).toContainText('saved');
  });
});

test.describe('template interactions: marketing & states', () => {
  test('marketing.html has no gradients on section bands, no stock images, and one primary CTA', async ({ page }) => {
    await page.goto(url('agent-kit/templates/marketing.html'));
    const check = await page.evaluate(() => {
      const bands = [...document.querySelectorAll('.mkt-band')];
      const gradBands = bands.filter(b => /gradient/i.test(getComputedStyle(b).backgroundImage)).length;
      const imgs = document.querySelectorAll('img').length;
      const primary = document.querySelectorAll('.me-btn--primary').length;
      return { gradBands, imgs, primary };
    });
    expect(check).toEqual({ gradBands: 0, imgs: 0, primary: 1 });
  });

  test('states.html renders empty, skeleton, and error retry patterns', async ({ page }) => {
    await page.goto(url('agent-kit/templates/states.html'));
    await expect(page.locator('.me-empty')).toBeVisible();
    await expect(page.locator('.me-skeleton')).toHaveCount(4);
    await expect(page.locator('#err-box.me-alert[data-signal="err"]')).toBeVisible();
    await page.click('#btn-retry');
    await expect(page.locator('#toasts .me-alert')).toContainText('Retrying');
  });
});

test.describe('template multi-viewport audit @responsive', () => {
  for (const name of ['sign-in.html', 'form.html', 'dashboard.html', 'crud.html', 'settings.html', 'marketing.html', 'states.html']) {
    test(`${name} has zero horizontal overflow and healthy controls`, async ({ page }, info) => {
      const errs = [];
      page.on('pageerror', e => errs.push(e.message));
      page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
      await page.goto(url(`agent-kit/templates/${name}`));
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow, `${name} overflow on ${info.project.name}`).toBeLessThanOrEqual(1);
      expect(errs, `${name} errors on ${info.project.name}`).toEqual([]);
      if (info.project.name === 'phone') {
        await page.setViewportSize({ width: 360, height: 640 });
        const smallOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        expect(smallOverflow, `${name} overflow on 360x640`).toBeLessThanOrEqual(1);
      }
      if (info.project.name === 'split') {
        await page.setViewportSize({ width: 960, height: 540 });
        const shortOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        expect(shortOverflow, `${name} overflow on 960x540`).toBeLessThanOrEqual(1);
      }
    });
  }
});
