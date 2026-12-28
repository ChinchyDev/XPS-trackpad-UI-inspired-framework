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
