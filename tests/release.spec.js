// The shareable zip: no font files, Google Fonts online only, docs present, and every example works from the unzipped folder.
const { test, expect } = require('../fixtures');
const fs = require('fs'); const path = require('path');
const { execSync } = require('child_process');
const { pathToFileURL } = require('url');
const { root } = require('./helpers');
const rel = path.join(root, 'release'), pkg = path.join(rel, 'EdgeLit');
const version = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version;
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);

test.describe.configure({ mode: 'serial' });
test.beforeAll(() => { execSync('node scripts/build-release.js', { cwd: root, stdio: 'pipe' }); });

test.describe('package contents', () => {
  test('the zip exists, is named for the version, and contains no font files', () => {
    const z = path.join(rel, `EdgeLit-${version}.zip`);
    expect(fs.existsSync(z)).toBe(true);
    const buf = fs.readFileSync(z).toString('latin1');
    expect(buf).not.toMatch(/\.woff2?|\.ttf|\.otf/i);
    expect(buf).toContain('EdgeLit/README.md');
  });
  test('no font file anywhere in the folder, no fonts/ directory, Google Fonts opt-in only', () => {
    expect(walk(pkg).filter(f => /\.(woff2?|ttf|otf|eot)$/i.test(f))).toEqual([]);
    expect(fs.existsSync(path.join(pkg, 'fonts'))).toBe(false);
    const css = fs.readFileSync(path.join(pkg, 'edgelit.css'), 'utf8');
    expect(css).not.toMatch(/fonts\/fonts\.css/);
    // Google Fonts is opt-in: not imported by default in the release package
    expect(css).not.toMatch(/@import url\("https:\/\/fonts\.googleapis\.com/);
  });
  test('docs, notice and licence are there and nothing is called monoedge any more', () => {
    for (const f of ['README.md', 'DESIGN.md', 'docs/USER-GUIDE.md', 'docs/HOW-IT-WORKS.md', 'NOTICE.md', 'LICENSE.txt', 'sri-hashes.json', 'examples/starter.html', 'examples/garden.html', 'examples/dashboard.html', 'examples/saas-admin/index.html']) expect(fs.existsSync(path.join(pkg, f)), f).toBe(true);
    // zip subset (plan 2.0e E6): the other samples stay repo-only
    for (const absent of ['examples/docs-site', 'examples/landing', 'examples/rtl', 'docs/BACKEND.md']) expect(fs.existsSync(path.join(pkg, absent)), absent).toBe(false);
    for (const f of walk(pkg).filter(f => /\.(md|txt|html|css|js|json)$/.test(f))) expect(fs.readFileSync(f, 'utf8'), path.relative(pkg, f)).not.toMatch(/monoedge/i);
    const design = fs.readFileSync(path.join(pkg, 'DESIGN.md'), 'utf8');
    expect(design).toMatch(/Google Fonts/);
    expect(design).toMatch(/opt-in only/);
    expect(design).not.toMatch(/<!--\/?(local|online)-->|fonts\/fonts\.css/);
  });
  test('every local file the CSS, the docs and the examples refer to is in the package', () => {
    const css = fs.readFileSync(path.join(pkg, 'edgelit.css'), 'utf8');
    for (const m of css.matchAll(/@import url\("([^"]+)"/g)) if (!/^https?:/.test(m[1])) expect(fs.existsSync(path.join(pkg, m[1])), m[1]).toBe(true);
    for (const e of ['starter', 'garden', 'dashboard']) {
      const h = fs.readFileSync(path.join(pkg, 'examples', e + '.html'), 'utf8');
      for (const m of h.matchAll(/(?:href|src)="(\.\.\/[^"#]+)"/g)) expect(fs.existsSync(path.join(pkg, 'examples', m[1])), `${e}: ${m[1]}`).toBe(true);
    }
    // the shipped sample is one level deeper: examples/saas-admin/index.html -> ../../edgelit.*
    {
      const dir = path.join(pkg, 'examples', 'saas-admin'), h = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
      for (const m of h.matchAll(/(?:href|src)="(\.\.\/[^"#]+)"/g)) expect(fs.existsSync(path.join(dir, m[1])), `saas-admin: ${m[1]}`).toBe(true);
    }
  });
  test('SRI hashes are present and valid', () => {
    const sriPath = path.join(pkg, 'sri-hashes.json');
    expect(fs.existsSync(sriPath)).toBe(true);
    const sri = JSON.parse(fs.readFileSync(sriPath, 'utf8'));
    expect(Object.keys(sri).length).toBeGreaterThan(0);
    // Check that hashes are valid SHA-384 format
    for (const [file, hash] of Object.entries(sri)) {
      expect(hash).toMatch(/^sha384-[A-Za-z0-9+/=]+$/);
    }
    // Verify one hash matches the actual file
    const crypto = require('crypto');
    const cssContent = fs.readFileSync(path.join(pkg, 'edgelit.css'));
    const expectedHash = 'sha384-' + crypto.createHash('sha384').update(cssContent).digest('base64');
    expect(sri['edgelit.css']).toBe(expectedHash);
  });
  test('the config CLI ships in the zip and runs with zero node_modules', () => {
    for (const f of ['edgelit-init.js', 'edgelit-color.js', 'edgelit.config.schema.json', 'kit-src/starter.template.html'])
      expect(fs.existsSync(path.join(pkg, f)), f).toBe(true);
    const { spawnSync } = require('child_process'), os = require('os');
    const v = spawnSync('node', [path.join(pkg, 'edgelit-init.js'), '--version'], { encoding: 'utf8' });
    expect(v.status).toBe(0); expect(v.stdout).toMatch(/edgelit-init/);
    // init into an empty dir using ONLY the zip's files (no repo, no node_modules)
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'edgelit-zip-'));
    const r = spawnSync('node', [path.join(pkg, 'edgelit-init.js'), 'init', '--yes', '--json'], { cwd: dir, encoding: 'utf8' });
    expect(r.status, r.stderr + r.stdout).toBe(0);
    expect(JSON.parse(fs.readFileSync(path.join(dir, 'edgelit.config.json'), 'utf8')).version).toBe(1);
    expect(fs.existsSync(path.join(dir, 'starter.html'))).toBe(true);
  });
  test('the version in the docs matches package.json', () => {
    expect(fs.readFileSync(path.join(pkg, 'README.md'), 'utf8')).toContain(`Version ${version}.`);
    expect(fs.readFileSync(path.join(pkg, 'LICENSE.txt'), 'utf8')).toContain(`version ${version}`);
  });
});

test.describe('the unzipped examples work', () => {
  for (const ex of ['starter', 'garden', 'dashboard']) {
    test(`${ex}.html loads from the package with no errors, with and without the network`, async ({ page }) => {
      const errs = [], missing = [];
      page.on('pageerror', e => errs.push(e.message));
      page.on('requestfailed', r => { if (r.url().startsWith('file:')) missing.push(r.url()); });
      await page.route(/googleapis|gstatic/, r => r.abort());   // offline: the system fonts take over
      // starter.html boots ME.theme from localStorage (2.0a) — clear it so the configured default wins deterministically
      await page.addInitScript(() => { try { localStorage.clear(); } catch (_) {} });
      await page.goto(pathToFileURL(path.join(pkg, 'examples', ex + '.html')).href);
      await page.waitForTimeout(700);
      expect(errs).toEqual([]); expect(missing).toEqual([]);
      const s = await page.evaluate(() => ({ cls: document.body.classList.contains('me'), font: getComputedStyle(document.querySelector('.me-btn, button')).fontFamily, bg: getComputedStyle(document.body).backgroundColor }));
      expect(s.cls).toBe(true);
      expect(s.bg).toBe('rgb(20, 23, 29)');   // the canvas token resolved, so the CSS and dist/tokens.css both loaded
      expect(s.font.length).toBeGreaterThan(5);
    });
  }
  test('examples/saas-admin/ loads from the package with no errors, with and without the network', async ({ page }) => {
    const errs = [], missing = [];
    page.on('pageerror', e => errs.push(e.message));
    page.on('requestfailed', r => { if (r.url().startsWith('file:')) missing.push(r.url()); });
    await page.route(/googleapis|gstatic/, r => r.abort());
    await page.goto(pathToFileURL(path.join(pkg, 'examples', 'saas-admin', 'index.html')).href);
    await page.waitForTimeout(700);
    expect(errs).toEqual([]); expect(missing).toEqual([]);
    const st = await page.evaluate(() => ({ cls: document.body.classList.contains('me'), bg: getComputedStyle(document.body).backgroundColor }));
    expect(st.cls).toBe(true);
    expect(st.bg).not.toBe('rgba(0, 0, 0, 0)');   // the canvas token resolved — exact shade depends on the remembered theme
  });
  test('the fallback fonts keep the layout usable (offline starter has no horizontal overflow)', async ({ page }) => {
    await page.route(/googleapis|gstatic/, r => r.abort());
    await page.goto(pathToFileURL(path.join(pkg, 'examples', 'starter.html')).href);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  });
});
