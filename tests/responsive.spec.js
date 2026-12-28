// EdgeLit v3.2 responsive verification across phone (360/390), tablet (768x1024), split desktop (800x720), and short desktop (960x540).
const { test, expect } = require('../fixtures');
const { url } = require('./helpers');

async function loadLab(page, bodyHtml) {
  await page.goto(url('agent-kit/examples/starter.html'));
  await page.evaluate((html) => {
    document.body.innerHTML = html;
    if (window.ME?.init) ME.init();
  }, bodyHtml);
}

const SHELL_HTML = `
  <div class="me-shell" id="sh">
    <nav class="me-side" id="side" aria-label="Main">
      <div class="me-side-set">
        <span class="me-label">Workspace</span>
        <div class="me-rail">
          <button type="button" aria-current="page"><svg class="me-ico" aria-hidden="true"><use href="#i-overview"/></svg><span class="me-side-txt">Overview</span></button>
          <button type="button"><svg class="me-ico" aria-hidden="true"><use href="#i-table"/></svg><span class="me-side-txt">Ledger</span><span class="me-badge">4</span></button>
        </div>
      </div>
    </nav>
    <div class="me-shell-main">
      <header class="me-nav">
        <button type="button" class="me-btn me-btn--ghost me-btn--icon" id="tog" data-side-toggle aria-label="Toggle navigation" aria-expanded="false"><svg class="me-ico" aria-hidden="true"><use href="#i-menu"/></svg></button>
        <span class="me-title">Dashboard</span>
      </header>
      <main style="padding:16px">Content</main>
    </div>
  </div>`;

test.describe('adaptive .me-shell @responsive', () => {
  test('adapts sidebar across wide, split/tablet, and phone viewports with [data-side-toggle]', async ({ page }, info) => {
    await loadLab(page, SHELL_HTML);
    const w = page.viewportSize().width;
    const side = page.locator('#side');
    const tog = page.locator('#tog');

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);

    if (w >= 1080) {
      const box = await side.boundingBox();
      expect(box.width).toBeGreaterThanOrEqual(200);
    } else if (w >= 680) {
      // Split desktop (800px) & tablet (768px): auto-collapsed 64px icon rail
      const collapsedBox = await side.boundingBox();
      expect(collapsedBox.width).toBeLessThanOrEqual(72);
      // Clicking toggle expands rail manually
      await tog.click();
      await expect(tog).toHaveAttribute('aria-expanded', 'true');
      const expandedBox = await side.boundingBox();
      expect(expandedBox.width).toBeGreaterThanOrEqual(200);
      // Clicking again collapses back
      await tog.click();
      await expect(tog).toHaveAttribute('aria-expanded', 'false');
      expect((await side.boundingBox()).width).toBeLessThanOrEqual(72);
    } else {
      // Phone (< 680px): off-canvas drawer hidden at rest
      const hiddenBox = await side.boundingBox();
      expect(hiddenBox.x + hiddenBox.width).toBeLessThanOrEqual(2);
      // Clicking toggle opens drawer
      await tog.click();
      await expect(page.locator('#sh')).toHaveAttribute('data-side-open', '');
      await expect(tog).toHaveAttribute('aria-expanded', 'true');
      await expect.poll(async () => (await side.boundingBox()).x).toBeGreaterThanOrEqual(0);
      const openBox = await side.boundingBox();
      expect(openBox.width).toBeGreaterThanOrEqual(200);
      // Escape closes drawer and returns focus to toggle
      await page.keyboard.press('Escape');
      await expect(page.locator('#sh')).not.toHaveAttribute('data-side-open');
      await expect(tog).toBeFocused();
    }
  });
});

test.describe('component container reflow & sticky-col @responsive', () => {
  test('pie stacks legend below donut inside narrow (<340px) container', async ({ page }) => {
    await loadLab(page, '<div style="width:300px;padding:12px" class="me-panel"><div id="p"></div></div>');
    await page.evaluate(() => {
      ME.pie(document.getElementById('p'), [
        { name: 'Tuition', value: 4200 },
        { name: 'Lab Fees', value: 800, signal: 'ok' },
        { name: 'Overdue', value: 300, signal: 'err' }
      ], { donut: true, unit: '$' });
    });
    const body = await page.locator('.me-pie-body').boundingBox();
    const side = await page.locator('.me-pie-side').boundingBox();
    expect(side.y).toBeGreaterThanOrEqual(body.y + body.height - 2);
  });

  test('segmented control scrolls internally instead of overflowing narrow 360px viewport', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 640 });
    await loadLab(page, '<div style="padding:12px"><div class="me-segmented" role="group" aria-label="View">' +
      '<button aria-pressed="true">Overview</button><button aria-pressed="false">Statements</button>' +
      '<button aria-pressed="false">Transactions</button><button aria-pressed="false">Scholarships</button>' +
      '<button aria-pressed="false">Receipts</button></div></div>');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  });

  test('table[data-sticky-col] pins first column in LTR and RTL with opaque surface', async ({ page }) => {
    const tblHtml = '<div class="me-table-wrap" id="tw" style="width:320px"><table class="me-table" data-sticky-col>' +
      '<thead><tr><th scope="col">ID</th><th scope="col">Student</th><th scope="col">Faculty</th><th scope="col">Billed</th><th scope="col">Paid</th><th scope="col">Balance</th></tr></thead>' +
      '<tbody><tr><td>TEA-0142</td><td>Nadia Chen</td><td>Computing &amp; AI</td><td>$6,920.00</td><td>$4,910.00</td><td>$2,010.00</td></tr></tbody></table></div>';
    await loadLab(page, tblHtml);
    const before = await page.locator('tbody td').first().boundingBox();
    await page.evaluate(() => { document.getElementById('tw').scrollLeft = 220; });
    const after = await page.locator('tbody td').first().boundingBox();
    expect(Math.abs(after.x - before.x)).toBeLessThanOrEqual(2);
    const bg = await page.locator('tbody td').first().evaluate(el => getComputedStyle(el).backgroundColor);
    expect(bg).not.toBe('rgba(0, 0, 0, 0)');

    // RTL: first column pins to right edge
    await page.evaluate(() => { document.documentElement.dir = 'rtl'; document.getElementById('tw').scrollLeft = -220; });
    const rtlSticky = await page.locator('tbody td').first().evaluate(el => getComputedStyle(el).position);
    expect(rtlSticky).toBe('sticky');
  });
});

test.describe('short-window & mobile overlay hardening @responsive', () => {
  test('short window (640x320) modal clamps to 100dvh so split footer stays visible', async ({ page }) => {
    await page.setViewportSize({ width: 640, height: 320 });
    const rows = Array.from({ length: 30 }, (_, i) => `<p>Policy clause ${i + 1}: standard academic terms.</p>`).join('');
    await loadLab(page, `<dialog class="me-modal me-lit" data-lit="t" id="m-short">` +
      `<div class="me-modal-head" style="min-height:80px"><span class="me-title">Terms &amp; Fee Policy</span></div>` +
      `<div class="me-modal-body">${rows}</div>` +
      `<div class="me-split" id="m-foot"><button data-c="l">Accept</button><button data-c="r">Cancel</button></div>` +
      `</dialog>`);
    await page.evaluate(() => document.getElementById('m-short').showModal());
    const dlg = await page.locator('#m-short').boundingBox();
    const foot = await page.locator('#m-foot').boundingBox();
    const bodyScrolls = await page.locator('.me-modal-body').evaluate(el => el.scrollHeight > el.clientHeight);
    expect(dlg.height).toBeLessThanOrEqual(320 - 16);
    expect(foot.y + foot.height).toBeLessThanOrEqual(320);
    expect(bodyScrolls).toBe(true);
  });

  test('toast notch clamps cleanly inside 360px viewport', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 640 });
    await loadLab(page, '<main style="padding:16px">Page</main>');
    await page.evaluate(() => ME.toast('Payment receipt RCP-2026-5041 recorded and emailed to your student address.', { signal: 'ok', action: { label: 'View', run() {} }, ms: Infinity }));
    const box = await page.locator('.me-toasts > .me-alert').boundingBox();
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(360);
  });

  test('datepicker popover clamps inside short 960x540 window', async ({ page }) => {
    await page.setViewportSize({ width: 960, height: 540 });
    await loadLab(page, '<div style="padding-top:340px;padding-inline:16px"><div class="me-anchor"><input id="dp"></div></div>');
    await page.evaluate(() => ME.datepicker(document.getElementById('dp')));
    await page.click('.me-affix');
    const pop = await page.locator('.me-cal').boundingBox();
    expect(pop.y).toBeGreaterThanOrEqual(0);
    expect(pop.y + pop.height).toBeLessThanOrEqual(540);
  });
});
