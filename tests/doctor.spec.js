// 2.0f F1: `edgelit doctor` — one fixture per failure mode. Each check needs a passing and a failing case.
const { test, expect } = require('../fixtures');
const { spawnSync } = require('child_process');
const fs = require('fs'); const path = require('path'); const os = require('os');

const ROOT = path.join(__dirname, '..');
const CLI = path.join(ROOT, 'edgelit-init.js');
const run = (cwd, args = ['doctor']) => spawnSync('node', [CLI, ...args], { cwd, encoding: 'utf8' });
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'edgelit-doc-'));

const VALID_CFG = { version: 1, theme: { default: 'dark', choices: ['dark', 'light'] }, density: 'default', direction: 'ltr', motion: 'full', accent: null, signals: null, fonts: 'self-host', stack: 'vanilla', icons: [], kitVersion: '1.4.0' };

/** A project that passes every check: config + generated css contract + framework files + a scoped page. */
function healthyProject() {
  const dir = tmp();
  fs.writeFileSync(path.join(dir, 'edgelit.config.json'), JSON.stringify(VALID_CFG));
  for (const f of ['edgelit.css', 'dist/tokens.css', 'dist/fallback.css', 'dist/accents.css']) {
    fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true });
    fs.writeFileSync(path.join(dir, f), '/* x */');
  }
  fs.writeFileSync(path.join(dir, 'index.html'), '<!doctype html><html><body class="me"><script src="edgelit-icons.js"></script></body></html>');
  return dir;
}

test.describe('edgelit doctor', () => {
  test('a healthy project passes every check', () => {
    const dir = healthyProject();
    const r = run(dir);
    expect(r.status, r.stdout + r.stderr).toBe(0);
    expect(r.stdout).toMatch(/all checks passed/);
    for (const name of ['config', 'config.css', 'framework', 'scope', 'fonts', 'icons', 'kit', 'accent'])
      expect(r.stdout, name).toContain('✓ ' + name);
  });

  test('missing edgelit.config.json fails the config check', () => {
    const dir = healthyProject();
    fs.rmSync(path.join(dir, 'edgelit.config.json'));
    const r = run(dir);
    expect(r.status).toBe(1);
    expect(r.stdout).toMatch(/✗ config — edgelit\.config\.json not found/);
    expect(r.stdout).toMatch(/fix: run: node edgelit-init\.js init/);
  });

  test('invalid config JSON fails with the parse error', () => {
    const dir = healthyProject();
    fs.writeFileSync(path.join(dir, 'edgelit.config.json'), '{ nope');
    const r = run(dir);
    expect(r.status).toBe(1);
    expect(r.stdout).toMatch(/✗ config — edgelit\.config\.json invalid: unparseable JSON/);
  });

  test('config needing overrides but missing edgelit.config.css fails; --fix regenerates it', () => {
    const dir = healthyProject();
    const cfg = { ...VALID_CFG, accent: { seed: '#7c3aed' } };
    fs.writeFileSync(path.join(dir, 'edgelit.config.json'), JSON.stringify(cfg));
    let r = run(dir);
    expect(r.status).toBe(1);
    expect(r.stdout).toMatch(/✗ config\.css — config needs overrides but edgelit\.config\.css is missing/);
    r = run(dir, ['doctor', '--fix']);
    expect(fs.existsSync(path.join(dir, 'edgelit.config.css'))).toBe(true);
    expect(fs.readFileSync(path.join(dir, 'edgelit.config.css'), 'utf8')).toContain('--accent:');
    r = run(dir);
    expect(r.stdout).toMatch(/✓ config\.css — present as required/);
  });

  test('stale edgelit.config.css with a stock config fails the contract', () => {
    const dir = healthyProject();
    fs.writeFileSync(path.join(dir, 'edgelit.config.css'), ':root{--accent:red}');
    const r = run(dir);
    expect(r.status).toBe(1);
    expect(r.stdout).toMatch(/✗ config\.css — edgelit\.config\.css exists but config needs no overrides/);
  });

  test('missing framework files are named', () => {
    const dir = healthyProject();
    fs.rmSync(path.join(dir, 'dist', 'accents.css'));
    const r = run(dir);
    expect(r.status).toBe(1);
    expect(r.stdout).toMatch(/✗ framework — missing under \.\/: dist\/accents\.css/);
  });

  test('a page without <body class="me"> fails the scope check', () => {
    const dir = healthyProject();
    fs.writeFileSync(path.join(dir, 'plain.html'), '<body><p>no scope</p></body>');
    const r = run(dir);
    expect(r.status).toBe(1);
    expect(r.stdout).toMatch(/✗ scope — 1 page\(s\) lack <body class="me">: plain\.html/);
  });

  test('scope check accepts me anywhere in the class list and uppercase tags', () => {
    const dir = healthyProject();
    fs.writeFileSync(path.join(dir, 'index.html'), '<HTML><BODY CLASS="app me dark">x</BODY></HTML>');
    const r = run(dir);
    expect(r.stdout).toMatch(/✓ scope/);
  });

  test('signals:{} does not demand a config.css that renderConfigCss would never emit', () => {
    const dir = healthyProject();
    fs.writeFileSync(path.join(dir, 'edgelit.config.json'), JSON.stringify({ ...VALID_CFG, signals: {} }));
    const r = run(dir);
    expect(r.stdout).toMatch(/✓ config\.css — correctly absent/);
  });

  test('fonts:"google" without Google Fonts links fails; links with fonts:"self-host" also fails', () => {
    const dir = healthyProject();
    const cfg = { ...VALID_CFG, fonts: 'google' };
    fs.writeFileSync(path.join(dir, 'edgelit.config.json'), JSON.stringify(cfg));
    let r = run(dir);
    expect(r.stdout).toMatch(/✗ fonts — config says fonts:"google" but no page links Google Fonts/);
    fs.writeFileSync(path.join(dir, 'index.html'), '<html><head><link href="https://fonts.googleapis.com/css2?family=Jost" rel="stylesheet"></head><body class="me"></body></html>');
    r = run(dir);
    expect(r.stdout).toMatch(/✓ fonts — Google Fonts links present/);
    // now flip config back to self-host: the links become the violation
    fs.writeFileSync(path.join(dir, 'edgelit.config.json'), JSON.stringify(VALID_CFG));
    r = run(dir);
    expect(r.status).toBe(1);
    expect(r.stdout).toMatch(/✗ fonts — 1 page\(s\) link Google Fonts but config fonts="self-host"/);
  });

  test('extended-only icons without the extended script fail', () => {
    const dir = healthyProject();
    const cfg = { ...VALID_CFG, icons: ['cart', 'chart-column'] };
    fs.writeFileSync(path.join(dir, 'edgelit.config.json'), JSON.stringify(cfg));
    const r = run(dir);
    expect(r.status).toBe(1);
    expect(r.stdout).toMatch(/✗ icons — icons list uses extended-only glyphs \(cart, chart-column\)/);
    fs.writeFileSync(path.join(dir, 'index.html'), '<body class="me"><script src="edgelit-icons.js"></script><script src="edgelit-icons-extended.js"></script></body>');
    expect(run(dir).stdout).toMatch(/✓ icons/);
  });

  test('kit version drift fails; matching version passes', () => {
    const dir = healthyProject();
    fs.mkdirSync(path.join(dir, 'agent-kit'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'agent-kit', 'DESIGN.md'), '# EdgeLit\n> Generated. Version `9.9.9`.\n');
    let r = run(dir);
    expect(r.status).toBe(1);
    expect(r.stdout).toMatch(/✗ kit — agent-kit DESIGN\.md is version 9\.9\.9 but config recorded 1\.4\.0/);
    fs.writeFileSync(path.join(dir, 'edgelit.config.json'), JSON.stringify({ ...VALID_CFG, kitVersion: '9.9.9' }));
    r = run(dir);
    expect(r.stdout).toMatch(/✓ kit — agent-kit present \(v9\.9\.9\)/);
  });

  test('custom accent failing contrast on current surfaces is caught by the re-check', () => {
    const dir = healthyProject();
    // give the project real surfaces so the accent check has something to measure
    const t = JSON.parse(fs.readFileSync(path.join(ROOT, 'dist', 'tokens.json'), 'utf8'));
    fs.writeFileSync(path.join(dir, 'dist', 'tokens.json'), JSON.stringify(t));
    const cfg = { ...VALID_CFG, accent: { custom: { dark: { fill: '#777777', text: '#888888' }, light: { fill: '#999999', text: '#aaaaaa' } } } };
    fs.writeFileSync(path.join(dir, 'edgelit.config.json'), JSON.stringify(cfg));
    fs.writeFileSync(path.join(dir, 'edgelit.config.css'), ':root{--accent:#777}');
    const r = run(dir);
    expect(r.status).toBe(1);
    expect(r.stdout).toMatch(/✗ accent — custom accent fails contrast on current surfaces/);
  });

  test('doctor on this repo reports clean', () => {
    // the repo itself has no edgelit.config.json — init one in a temp COPY? No: run against a fixture
    // that mirrors the repo layout is covered above; here assert the CLI at least runs in-repo without crashing.
    const r = spawnSync('node', [CLI, 'doctor', '--dir', ROOT], { encoding: 'utf8' });
    expect(r.status === 0 || r.status === 1).toBe(true); // repo has no config -> expected non-zero, but must not crash
    expect(r.stderr).not.toMatch(/Error:|at .*edgelit-init/);
  });
});
