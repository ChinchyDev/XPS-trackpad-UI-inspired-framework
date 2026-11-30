// 2.0d presets in the browser: theme presets (midnight/paper/contrast) through data-theme + ME.theme,
// accent presets through data-accent, density presets, and motion presets.
const { test, expect } = require('../fixtures');
const AxeBuilder = require('@axe-core/playwright').default;
const { url, read, settled } = require('./helpers');

const PRESETS = ['midnight', 'paper', 'contrast'];
const ALL_THEMES = ['dark', 'light', ...PRESETS];
const axe = async page => {
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag22aa']).analyze();
  return r.violations.map(v => `${v.id}: ${v.nodes.slice(0, 3).map(n => n.target.join(' ')).join(' | ')}`);
};

test.describe('theme presets', () => {
  for (const t of ALL_THEMES) {
    test(`axe: garden2 showcase (${t})`, async ({ page }) => {
      await page.goto(url('garden2.html'));
      await page.waitForTimeout(800);
      await page.evaluate(t => { document.documentElement.dataset.theme = t; }, t);
      await settled(page);
      expect(await axe(page)).toEqual([]);
    });
  }

  test('a preset needs no JS: data-theme alone re-skins the page', async ({ page }) => {
    await page.goto(url('garden.html', '#app'));
    await page.waitForTimeout(1200);
    const before = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--color-canvas').trim());
    await page.evaluate(() => { document.documentElement.dataset.theme = 'midnight'; });
    const after = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--color-canvas').trim());
    expect(after).not.toBe(before);
    expect(after).toBe('#0b0e14');
  });

  test('ME.theme round-trips a preset: set persists, apply restores, bogus falls back', async ({ page }) => {
    await page.goto(url('garden2.html'));
    await page.evaluate(() => { try { localStorage.clear(); } catch (_) {} ME.theme.set('midnight'); });
    expect(await page.evaluate(() => document.documentElement.dataset.theme)).toBe('midnight');
    expect(await page.evaluate(() => localStorage.getItem('edgelit-theme'))).toBe('midnight');
    await page.reload(); await page.waitForTimeout(600);   // garden2's restore() calls ME.theme.apply()
    expect(await page.evaluate(() => document.documentElement.dataset.theme)).toBe('midnight');
    await page.evaluate(() => { localStorage.setItem('edgelit-theme', 'bogus-theme'); localStorage.setItem('g2-theme', 'bogus-theme'); ME.theme.apply(); });
    const fell = await page.evaluate(() => document.documentElement.dataset.theme);
    expect(['dark', 'light']).toContain(fell);   // unknown stored value -> prefers-color-scheme, never a broken theme
    await page.evaluate(() => { try { localStorage.clear(); } catch (_) {} document.documentElement.dataset.theme = 'dark'; });
  });

  test('a page without data-edgelit-themes rejects preset ids', async ({ page }) => {
    await page.goto(url('agent-kit/examples/starter.html'));
    await page.evaluate(() => { try { localStorage.removeItem('edgelit-theme'); } catch (_) {} ME.theme.set('midnight'); });
    const t = await page.evaluate(() => document.documentElement.dataset.theme);
    expect(['dark', 'light']).toContain(t);
    expect(t).not.toBe('midnight');
    await page.evaluate(() => { try { localStorage.removeItem('edgelit-theme'); } catch (_) {} });
  });
});

test.describe('accent presets', () => {
  test('data-accent re-colours --accent and composes with theme presets', async ({ page }) => {
    await page.goto(url('garden2.html'));
    await page.waitForTimeout(800);
    const accent = () => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--accent').trim());
    const set = s => page.evaluate(s => { const d = document.documentElement; d.removeAttribute('data-theme'); d.removeAttribute('data-accent'); for (const p of s.split(' ')) { const i = p.indexOf('='); d.setAttribute('data-' + p.slice(0, i), p.slice(i + 1)); } }, s);
    // dark-scheme themes (dark + midnight) share the dark derivation; light-scheme (light + paper + contrast) share the light one
    await set('theme=dark accent=violet'); const violetDark = await accent();
    const def = await page.evaluate(() => { document.documentElement.removeAttribute('data-accent'); return getComputedStyle(document.documentElement).getPropertyValue('--accent').trim(); });
    expect(violetDark).not.toBe(def);
    await set('theme=midnight accent=violet'); expect(await accent()).toBe(violetDark);
    await set('theme=paper accent=violet'); const violetPaper = await accent();
    await set('theme=light accent=violet'); expect(await accent()).toBe(violetPaper);
    await set('theme=contrast accent=violet'); expect(await accent()).toBe(violetPaper);
    expect(violetPaper).not.toBe(violetDark);
    // an unknown accent id is ignored
    await set('theme=dark accent=bogus'); expect(await accent()).toBe(def);
    await set('theme=dark');
  });

  test('every shipped accent passes axe spot-checks in dark and light', async ({ page }) => {
    const names = [...new Set([...read('dist/accents.css').matchAll(/\[data-accent="([\w-]+)"\]/g)].map(m => m[1]))];
    expect(names.length).toBeGreaterThanOrEqual(3);
    await page.goto(url('garden.html', '#app'));
    await page.waitForTimeout(1200);
    for (const a of names) for (const t of ['dark', 'light']) {
      await page.evaluate(([a, t]) => { document.documentElement.dataset.theme = t; document.documentElement.dataset.accent = a; }, [a, t]);
      await settled(page);
      expect(await axe(page), `${a} on ${t}`).toEqual([]);
    }
    await page.evaluate(() => { document.documentElement.removeAttribute('data-accent'); document.documentElement.dataset.theme = 'dark'; });
  });
});

test.describe('density + motion presets', () => {
  test('data-density changes --control-h: compact 28, roomy 44, spacious 52, default 36', async ({ page }) => {
    await page.goto(url('garden2.html'));
    await page.waitForTimeout(600);
    const h = () => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--control-h').trim());
    const seen = {};
    for (const d of ['default', 'compact', 'roomy', 'spacious']) {
      await page.evaluate(d => { if (d === 'default') document.documentElement.removeAttribute('data-density'); else document.documentElement.dataset.density = d; }, d);
      seen[d] = await h();
    }
    expect(seen).toEqual({ default: '36px', compact: '28px', roomy: '44px', spacious: '52px' });
  });

  test('data-motion=calm shortens --dur and removes the orbit; full is the default', async ({ page }) => {
    await page.goto(url('garden2.html'));
    await page.waitForTimeout(600);
    const dur = () => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--dur').trim());
    const orbit = () => page.evaluate(() => {
      const b = document.getElementById('btn-busy'); b.setAttribute('aria-busy', 'true');
      const n = getComputedStyle(b, '::before').animationName; b.removeAttribute('aria-busy'); return n;
    });
    const fullDur = await dur(); const fullOrbit = await orbit();
    expect(fullOrbit).not.toBe('none');
    await page.evaluate(() => { document.documentElement.dataset.motion = 'calm'; });
    expect(await dur()).toBe('.12s');
    expect(await orbit()).toBe('none');
    await page.evaluate(() => { document.documentElement.dataset.motion = 'full'; });
    expect(await dur()).toBe(fullDur);
    expect(await orbit()).not.toBe('none');
    await page.evaluate(() => document.documentElement.removeAttribute('data-motion'));
  });

  test('prefers-reduced-motion still wins over data-motion=full', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(url('garden2.html'));
    await page.waitForTimeout(600);
    await page.evaluate(() => { document.documentElement.dataset.motion = 'full'; });
    const dur = await page.evaluate(() => {
      const b = document.getElementById('btn-busy'); b.setAttribute('aria-busy', 'true');
      const d = getComputedStyle(b, '::before').animationDuration; b.removeAttribute('aria-busy'); return d;
    });
    expect(parseFloat(dur) || 0).toBeLessThan(0.02);   // reduced-motion collapses durations, it does not rename the animation
    await page.evaluate(() => document.documentElement.removeAttribute('data-motion'));
  });
});
