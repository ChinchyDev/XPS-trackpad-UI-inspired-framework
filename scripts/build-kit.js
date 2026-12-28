// Builds agent-kit/: a self-contained folder you can drop into any project (or point an AI agent at) to use or reproduce the edgelit design.
//   npm run build:kit              write agent-kit/
//   node scripts/build-kit.js --check   fail if agent-kit/ is out of date
// DESIGN.md is generated from kit-src/DESIGN.template.md + the live tokens + the icon sprite, so values are never typed twice.
const fs = require('fs'); const path = require('path');
const root = path.resolve(__dirname, '..'), out = path.join(root, 'agent-kit');
const rd = f => fs.readFileSync(path.join(root, f), 'utf8');

const FILES = ['edgelit.css', 'edgelit.js', 'edgelit-elements.js', 'edgelit-icons.js', 'edgelit-icons-extended.js', 'icons/sprite.svg', 'icons/sprite-extended.svg',
  'dist/edgelit.css', 'dist/tokens.css', 'dist/tokens.json', 'dist/tokens.js', 'dist/fallback.css', 'dist/accents.css', 'dist/tailwind.preset.js',
  'fonts/fonts.css', 'fonts/jost-latin.woff2', 'fonts/jost-latin-ext.woff2', 'fonts/cormorant-garamond-latin.woff2', 'fonts/cormorant-garamond-latin-ext.woff2',
  'fonts/saira-latin.woff2', 'fonts/saira-latin-ext.woff2', 'fonts/inter-latin.woff2', 'fonts/inter-latin-ext.woff2', 'fonts/jetbrains-mono-latin.woff2', 'fonts/jetbrains-mono-latin-ext.woff2',
  'fonts/OFL-Jost.txt', 'fonts/OFL-Cormorant.txt', 'fonts/OFL-Saira.txt', 'fonts/OFL-Inter.txt', 'fonts/OFL-JetBrainsMono.txt',
  // 2.0a config CLI: ships at the kit root so `node edgelit-init.js` works inside a project that copied the kit.
  // kit-src/starter.template.html is the starter's source — edgelit-init.js finds it at this same relative path.
  'edgelit-init.js', 'edgelit-color.js', 'edgelit.config.schema.json', 'kit-src/starter.template.html'];
// kit file name -> source (flattened where the framework expects it at the top level)
const RENAME = { 'dist/tokens.json': 'tokens.json', 'dist/tailwind.preset.js': 'tailwind.preset.js' };

function flat(obj, prefix = []) {
  const rows = [];
  for (const [k, v] of Object.entries(obj)) {
    if (v && typeof v === 'object') rows.push(...flat(v, [...prefix, k])); else rows.push([[...prefix, k], v]);
  }
  return rows;
}
const cssName = p => '--' + p.filter(x => x !== 'base').join('-');
function table(title, rows, note) {
  return `**${title}**${note ? ` ${note}` : ''}\n\n| Token | Value |\n|---|---|\n` + rows.map(([n, v]) => `| \`${n}\` | \`${String(v).replace(/\|/g, '\\|')}\` |`).join('\n') + '\n';
}
function tokensSection() {
  const t = JSON.parse(rd('dist/tokens.json'));
  const core = flat(t.core).map(([p, v]) => [cssName(p.map((x, i) => (i === 0 && x === 'font' ? 'font' : x))), v]);
  const theme = th => flat(t[th]).filter(([p]) => !/rgb$/.test(p[p.length - 1])).map(([p, v]) => [cssName(p), v]);
  const presets = Object.keys(t).filter(k => !['core', 'dark', 'light'].includes(k));
  const presetNote = presets.length ? `\n**Theme presets** ship as extra \`[data-theme="…"]\` blocks — complete themes, no JS needed: ${presets.map(p => `\`${p}\``).join(', ')}. \`ME.theme.set()\` accepts them when the page declares \`data-edgelit-themes\`. Accent presets live in \`dist/accents.css\`: \`data-accent="…"\` on the same element as \`data-theme\`.\n` : '';
  return [table('Core (both themes)', core), table('Dark theme', theme('dark'), '(`data-theme="dark"`, the default)'), table('Light theme', theme('light'), '(`data-theme="light"`)'), presetNote].join('\n');
}
function iconsList() {
  const names = f => [...rd(f).matchAll(/id="i-([a-z0-9-]+)"/g)].map(m => '`' + m[1] + '`').join(', ');
  return names('icons/sprite.svg') + '. Extended set (requires `edgelit-icons-extended.js`): ' + names('icons/sprite-extended.svg');
}
function templatesList() {
  const dir = path.join(root, 'kit-src', 'templates');
  if (!fs.existsSync(dir)) return 'see `templates/README.md`';
  const htmls = fs.readdirSync(dir).filter(f => f.endsWith('.html')).sort();
  return htmls.length ? htmls.map(f => '`' + f + '`').join(', ') : 'see `templates/README.md`';
}

const fontFiles = f => f.startsWith('fonts/');
/** variant 'kit' (agent-kit/: offline fonts bundled) or 'release' (the zip: no fonts, Google Fonts opt-in only). */
function build(variant = 'kit') {
  const online = variant === 'release';
  const pkg = JSON.parse(rd('package.json'));
  const strip = (t, keep, drop) => t.replace(new RegExp(`<!--${drop}-->[\\s\\S]*?<!--/${drop}-->\\n?`, 'g'), '').replace(new RegExp(`<!--/?${keep}-->`, 'g'), '');
  let design = strip(rd('kit-src/DESIGN.template.md'), online ? 'online' : 'local', online ? 'local' : 'online').replace('{{version}}', pkg.version || '0.0.0').replace('{{tokens}}', tokensSection()).replace('{{icons}}', iconsList()).replace('{{templates}}', templatesList());
  // 2.0a A4: if this repo has an edgelit.config.json, merge it into DESIGN.md through the SAME
  // delimited-block mechanism the CLI uses — generated content is never hand-edited, and a
  // user project's overlay survives kit regeneration because it lives outside the template.
  const cfgPath = path.join(root, 'edgelit.config.json');
  if (fs.existsSync(cfgPath)) {
    const cli = require('../edgelit-init.js');
    const cfg = JSON.parse(rd('edgelit.config.json'));
    const resolved = cli.resolveAccent(cfg, cli.loadSurfaces(root));
    design = cli.upsertOverlay(design, cli.overlayBlock(cfg, resolved)).content;
  }
  const files = new Map();
  for (const f of FILES) { if (online && fontFiles(f)) continue; files.set(RENAME[f] || f, fs.readFileSync(path.join(root, f))); }
  if (online) {
    // Remove both local font import and Google Fonts comment for release (Google Fonts is opt-in via HTML)
    let css = rd('edgelit.css');
    // Remove the local fonts.css import line
    css = css.replace(/@import url\("fonts\/fonts\.css"\);[^\n]*\n/, '');
    // Remove the Google Fonts comment block (from "/* Google Fonts" to "*/")
    css = css.replace(/\/\* Google Fonts[\s\S]*?\*\//g, '');
    files.set('edgelit.css', Buffer.from(css));
    // Release bundle omits self-hosted @font-face rules since release zip ships without fonts/
    const { build: buildBundle } = require('./build-bundle');
    files.set('dist/edgelit.css', Buffer.from(buildBundle({ includeFonts: false }).css));
  }
  files.set('DESIGN.md', design);
  if (!online) { files.set('README.md', rd('kit-src/README.md')); files.set('LICENSE-FONTS.md', rd('kit-src/LICENSE-FONTS.md')); }
  // starter.html is rendered from starter.template.html with the kit's default answers (dark, ltr, stock accent, self-host fonts).
  files.set('examples/starter.html', require('../edgelit-init.js').renderStarter(require('../edgelit-init.js').DEFAULTS, { prefix: '../' }));
  // Opt-in page layout templates (kit-src/templates/* -> templates/* in both agent-kit and release zip).
  const tplDir = path.join(root, 'kit-src', 'templates');
  if (fs.existsSync(tplDir)) {
    for (const f of fs.readdirSync(tplDir).sort()) {
      const full = path.join(tplDir, f);
      if (fs.statSync(full).isFile()) files.set(`templates/${f}`, fs.readFileSync(full));
    }
  }
  return files;
}

if (require.main === module) {
const files = build();
if (process.argv.includes('--check')) {
  const bad = [];
  for (const [f, buf] of files) { const p = path.join(out, f); if (!fs.existsSync(p) || !Buffer.from(buf).equals(fs.readFileSync(p))) bad.push(f); }
  if (bad.length) { console.error('agent-kit is out of date (run npm run build:kit): ' + bad.join(', ')); process.exit(1); }
  console.log('agent-kit is current.');
} else {
  fs.rmSync(out, { recursive: true, force: true });
  for (const [f, buf] of files) { const p = path.join(out, f); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, buf); }
  console.log(`agent-kit: ${files.size} files written.`);
}
}
module.exports = { build };
