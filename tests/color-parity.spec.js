// A1: edgelit-color.js must be a drop-in, dependency-free replacement for the culori-backed scripts/colors.js.
// culori stays installed as the ORACLE only — every assertion below compares the vendored module against it directly.
const { test, expect } = require('../fixtures');
const fs = require('fs'); const path = require('path');
const culori = require('culori');
const ec = require('../edgelit-color');

// The previous implementation, rebuilt on culori — the oracle the parity test compares against.
const toOklch = culori.converter('oklch');
const oracle = {
  hexOf: c => culori.formatHex(culori.parse(c)),
  oklchStr: c => { const o = toOklch(culori.parse(c)); return `oklch(${o.l.toFixed(5)} ${(o.c || 0).toFixed(5)} ${(o.h ?? 0).toFixed(2)})`; },
  over: (fg, bg) => {
    const f = culori.parse(fg), b = culori.parse(bg), a = f.alpha ?? 1;
    const mix = k => f[k] * a + b[k] * (1 - a);
    return culori.formatHex({ mode: 'rgb', r: mix('r'), g: mix('g'), b: mix('b') });
  },
  contrast: (a, b) => culori.wcagContrast(a, b),
};
const okDistance = culori.differenceEuclidean('oklab');
const ecDistance = ec.differenceEuclidean('oklab');

const FIXTURES = [
  '#fff', '#000000', '#7c3aed', '#22d3ee', '#abc', '#abcd', '#aabbccdd',
  'rgb(255, 0, 128)', 'rgb(100% 0% 50%)', 'rgba(10, 20, 30, 0.5)',
  'hsl(200, 80%, 40%)', 'hsla(120, 50%, 50%, 0.3)', 'hwb(200 20% 30%)',
  'oklch(0.7 0.15 150)', 'oklch(62% 0.19 250 / 50%)', 'oklab(0.6 0.1 -0.05)',
  'lch(50% 60 30)', 'lab(50% 40 59)', 'rebeccapurple', 'transparent',
  'color(display-p3 1 0 0)', 'notacolor', '',
];

test.describe('edgelit-color: dependency-free colour module', () => {
  test('the module file itself never requires culori (zero runtime deps)', () => {
    const src = fs.readFileSync(path.join(__dirname, '..', 'edgelit-color.js'), 'utf8');
    expect(src).not.toMatch(/require\(\s*['"]culori['"]/);
    expect(src).not.toMatch(/from\s+['"]culori['"]/);
  });

  test('parse agrees with culori on every fixture (validity + mode)', () => {
    for (const s of FIXTURES) {
      const a = culori.parse(s), b = ec.parse(s);
      expect(Boolean(b), `parse(${JSON.stringify(s)})`).toBe(Boolean(a));
      if (a) expect(b.mode, `mode of ${JSON.stringify(s)}`).toBe(a.mode);
    }
  });

  test('hexOf / oklchStr / contrast / over are identical to the culori path', () => {
    for (const s of FIXTURES) {
      if (!culori.parse(s)) continue;
      expect(ec.hexOf(s), `hexOf(${s})`).toBe(oracle.hexOf(s));
      expect(ec.oklchStr(s), `oklchStr(${s})`).toBe(oracle.oklchStr(s));
    }
    const pairs = [['#7c3aed', '#ffffff'], ['oklch(0.7 0.15 150)', '#12151a'], ['rebeccapurple', 'rgb(10,20,30)']];
    for (const [a, b] of pairs) expect(ec.contrast(a, b), `contrast(${a},${b})`).toBeCloseTo(oracle.contrast(a, b), 10);
    for (const [fg, bg] of [['rgba(10, 20, 30, 0.5)', '#ffffff'], ['#22d3ee', '#0b0d10'], ['rebeccapurple', 'oklch(0.7 0.1 250)']])
      expect(ec.over(fg, bg), `over(${fg},${bg})`).toBe(oracle.over(fg, bg));
  });

  test('OKLab signal distance matches culori differenceEuclidean', () => {
    for (const a of ['#22d3ee', '#7c3aed', '#f59e0b', 'oklch(0.7 0.15 150)'])
      for (const b of ['#34d399', '#ef4444', '#60a5fa', '#ffffff'])
        expect(ecDistance(a, b), `${a} vs ${b}`).toBeCloseTo(okDistance(a, b), 12);
  });

  test('deriveSignal output deep-equals the culori implementation', () => {
    const themes = {
      dark: { mode: 'dark', surfaces: { canvas: '#0b0d10', panel: '#12151a', surface: '#171b21', overlay: '#1d222b' } },
      light: { mode: 'light', surfaces: { canvas: '#f7f8fa', panel: '#ffffff', surface: '#f1f3f6', overlay: '#e8ebef' } },
    };
    // oracle deriveSignal rebuilt on culori (same algorithm as scripts/colors.js)
    const deriveOracle = (seed, th) => {
      const o = toOklch(culori.parse(seed)), out = {};
      const hexOfC = c => culori.formatHex(culori.parse(c));
      const adjust = (color, backgrounds, need, direction) => {
        const oc = toOklch(culori.parse(color));
        const passes = c => backgrounds.every(bg => culori.wcagContrast(c, bg) >= need);
        let cur = hexOfC(color); if (passes(cur)) return cur;
        for (let i = 1; i <= 400; i++) {
          const l = oc.l + direction * i * 0.0025; if (l < 0 || l > 1) break;
          const c = culori.formatHex(culori.clampChroma({ mode: 'oklch', l, c: oc.c, h: oc.h }, 'oklch'));
          if (passes(c)) return c;
        }
        return null;
      };
      for (const [name, t] of Object.entries(th)) {
        const bgs = Object.values(t.surfaces), dark = t.mode === 'dark';
        const start = dark ? Math.max(o.l, 0.62) : Math.min(o.l, 0.58);
        const base = culori.formatHex(culori.clampChroma({ mode: 'oklch', l: start, c: o.c, h: o.h }, 'oklch'));
        const fill = adjust(base, bgs, 3.05, dark ? +1 : -1);
        const text = adjust(fill, bgs, 4.55, dark ? +1 : -1);
        out[name] = { fill, text };
      }
      return out;
    };
    for (const seed of ['#22d3ee', '#7c3aed', '#fb7185', 'oklch(0.7 0.15 150)'])
      expect(ec.deriveSignal(seed, themes)).toEqual(deriveOracle(seed, themes));
  });
});
