// Generates the horizontal-rail CSS rules in edgelit.css from a single source of truth.
// Horizontal rails appear in three places because CSS cannot put a @container condition inside :is():
//   1. explicit :is(.me-tabs, .me-rail[data-axis="x"])
//   2. @container me-side (min-width: 280px) { .me-side .me-rail:not([data-h]) ... }
//   3. @container me-foot (min-width: 140px) { .me-side .me-rail[data-h] ... }
// Usage:
//   npm run build:rails          update the delimited block in edgelit.css
//   node scripts/build-rails.js --check   fail if the generated block in edgelit.css is out of date
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const CSS_PATH = path.join(root, 'edgelit.css');
const BEGIN = '  /* BEGIN GENERATED: horizontal-rails (scripts/build-rails.js) — do not edit by hand */';
const END = '  /* END GENERATED: horizontal-rails */';

function horizontalRules(sel, indent, { railLayout = true, buttonBox = true } = {}) {
  const p = indent;
  const lines = [];
  if (railLayout) {
    lines.push(`${p}${sel} { flex-direction: row; max-width: 100%; overflow-x: auto; scrollbar-width: none; }`);
  }
  const box = buttonBox ? '\n' + `${p}  padding: var(--space-4) var(--space-6); font-size: var(--text-md); width: auto; min-height: 0;` : '';
  lines.push(
    `${p}${sel} > button { --gi-l: linear-gradient(180deg, transparent, var(--sig) 28%, var(--sig) 72%, transparent) calc(50% - 50% * var(--dir)) 50% / 2px 58% no-repeat;\n` +
    `${p}  --gi-r: linear-gradient(180deg, transparent, var(--sig) 28%, var(--sig) 72%, transparent) calc(50% + 50% * var(--dir)) 50% / 2px 58% no-repeat;\n` +
    `${p}  --gi-src: linear-gradient(calc(90deg * var(--dir)), transparent, var(--sig) 16%, var(--sig) 84%, transparent) 0 0 / 100% 2px no-repeat; --gi-t: none; --gi-b: none;${box} }`
  );
  lines.push(`${p}${sel} > button:first-child { --gi-l: linear-gradient(180deg, var(--sig), transparent 88%) calc(50% - 50% * var(--dir)) 0 / 2px 100% no-repeat; }`);
  lines.push(`${p}${sel} > button:last-child  { --gi-r: linear-gradient(180deg, var(--sig), transparent 88%) calc(50% + 50% * var(--dir)) 0 / 2px 100% no-repeat; }`);
  lines.push(`${p}${sel} > button::after { top: 24%; bottom: 24%; inset-inline-end: 0; inset-inline-start: auto; width: 1px; height: auto; background: linear-gradient(180deg, transparent, var(--gi-frame) 30%, var(--gi-frame) 70%, transparent); }`);
  lines.push(`${p}${sel} > button:is([aria-selected="true"], [aria-current="page"]) { background: linear-gradient(180deg, color-mix(in srgb, var(--sig) calc(var(--wash) * 1.6%), transparent), transparent 80%); }`);
  lines.push(`${p}${sel}[data-more~="end"] { -webkit-mask-image: linear-gradient(calc(90deg * var(--dir)), #000 calc(100% - 36px), transparent); mask-image: linear-gradient(calc(90deg * var(--dir)), #000 calc(100% - 36px), transparent); }`);
  lines.push(`${p}${sel}[data-more~="start"] { -webkit-mask-image: linear-gradient(calc(90deg * var(--dir)), transparent, #000 36px); mask-image: linear-gradient(calc(90deg * var(--dir)), transparent, #000 36px); }`);
  lines.push(`${p}${sel}[data-more~="start"][data-more~="end"] { -webkit-mask-image: linear-gradient(calc(90deg * var(--dir)), transparent, #000 36px, #000 calc(100% - 36px), transparent); mask-image: linear-gradient(calc(90deg * var(--dir)), transparent, #000 36px, #000 calc(100% - 36px), transparent); }`);
  return lines.join('\n');
}

function render() {
  const explicit = [
    '  .me-rail[data-axis="x"] { flex-direction: row; max-width: 100%; overflow-x: auto; scrollbar-width: none; }',
    horizontalRules(':is(.me-tabs, .me-rail[data-axis="x"])', '  ', { railLayout: false, buttonBox: false }),
    '  .me-tab, .me-rail[data-axis="x"] > button { padding: var(--space-4) var(--space-6); font-size: var(--text-md); }',
    '  .me-rail[data-axis="x"] > button { width: auto; min-height: 0; }',
  ].join('\n');

  const containers = [
    { query: 'me-side (min-width: 280px)', sel: '.me-side .me-rail:not([data-h])' },
    { query: 'me-foot (min-width: 140px)', sel: '.me-side .me-rail[data-h]' },
  ].map(({ query, sel }) => `  @container ${query} {\n${horizontalRules(sel, '    ')}\n  }`).join('\n');

  return `${BEGIN}\n${explicit}\n${containers}\n${END}`;
}

function update(src) {
  const eol = src.includes('\r\n') ? '\r\n' : '\n';
  const norm = src.replace(/\r\n/g, '\n');
  const start = norm.indexOf(BEGIN);
  const end = norm.indexOf(END);
  if (start < 0 || end < 0 || end < start) {
    throw new Error('Could not find horizontal-rails markers in edgelit.css');
  }
  const next = norm.slice(0, start) + render() + norm.slice(end + END.length);
  return eol === '\r\n' ? next.replace(/\n/g, '\r\n') : next;
}

module.exports = { render, update, BEGIN, END };

if (require.main === module) {
  const src = fs.readFileSync(CSS_PATH, 'utf8');
  const next = update(src);
  if (process.argv.includes('--check')) {
    if (next !== src) {
      console.error('horizontal-rails block in edgelit.css is out of date (run npm run build:rails)');
      process.exit(1);
    }
    console.log('rails: horizontal-rails block in edgelit.css is current (3 targets from 1 source)');
    process.exit(0);
  }
  fs.writeFileSync(CSS_PATH, next);
  console.log('rails built: 3 targets updated in edgelit.css');
}
