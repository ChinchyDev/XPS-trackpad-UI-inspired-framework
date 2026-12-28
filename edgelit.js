/* ==========================================================================
   edgelit.js : optional behaviour for the components CSS cannot do alone.
   No dependencies, no build step. Everything hangs off window.ME.
     ME.chart(host, series, opts)     line / area / step / multi-series / sparkline
     ME.combobox(input, opts)         autocomplete, multi-select, tag input
     ME.datepicker(input, opts)       date (and optional time) picker
     ME.palette(dialog, opts)         command palette (Ctrl/Cmd+K)
     ME.upload(root, opts)            file upload (drop zone + list)
     ME.tabsOverflow(el)              fades the clipped side of a scrolled tab strip
     ME.tree(root, nodes, opts)       tree view
     ME.toolbar(el)                   roving-tabindex toolbar
     ME.wizard(root, opts)            stepper / wizard
     ME.icon(name, size)              <svg> markup for a sprite icon
     ME.scroll(el, opts)              lit thumb + edge lights on a scroller (or data-me-scroll)
     ME.split(el, opts)               split footer with a neutral state (click the chosen side again, or Esc, to undo)
     ME.toast(msg, opts)              notch notification, one at a time; opts {signal, action, ms}
     ME.table(table, opts)            sortable th[data-sort] + data-filter input on a .me-table
     ME.validate(input, rules)        .me-field err state; ME.validate.form(form, schema) checks all + focuses first invalid
     ME.theme                        data-theme="dark"|"light"|preset: get/set/toggle/apply + [data-theme-toggle] / [data-theme-group]
   ========================================================================== */
(() => {
'use strict';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const NS = 'http://www.w3.org/2000/svg';
let uid = 0; const nid = p => `${p}-${++uid}`;
function el(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) { if (v === false || v == null) continue; if (k === 'class') e.className = v; else if (k === 'text') e.textContent = v; else e.setAttribute(k, v === true ? '' : v); }
  e.append(...kids); return e;
}
/* icon markup from the sprite (load edgelit-icons.js first). size: 'sm' | 'lg' | 'xl'; flip: mirror in RTL (for direction-bearing glyphs such as chevrons) */
const icon = (name, size, flip) => `<svg class="me-ico${size ? ' me-ico--' + size : ''}" aria-hidden="true" focusable="false"${flip ? ' data-flip' : ''}><use href="#i-${name}"/></svg>`;
/* Horizontal arrow keys follow the reading direction: in RTL, ArrowLeft means "next". */
const isRtl = t => getComputedStyle(t).direction === 'rtl';
const nextKey = e => isRtl(e.currentTarget || e.target) ? 'ArrowLeft' : 'ArrowRight';
const prevKey = e => isRtl(e.currentTarget || e.target) ? 'ArrowRight' : 'ArrowLeft';
const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fire = (t, name, detail) => t.dispatchEvent(new CustomEvent(name, { bubbles: true, detail }));
const fireNative = (t, name) => t.dispatchEvent(new Event(name, { bubbles: true }));

/* compact number: 12400 -> 12.4k, 1200000 -> 1.2M */
function fmt(n) {
  const a = Math.abs(n);
  if (a >= 1e9) return +(n / 1e9).toFixed(1) + 'B';
  if (a >= 1e6) return +(n / 1e6).toFixed(1) + 'M';
  if (a >= 1e4) return +(n / 1e3).toFixed(1) + 'k';
  return Number.isInteger(n) ? String(n) : String(+n.toFixed(2));
}
const full = n => Number(n).toLocaleString('en-US', { maximumFractionDigits: 2 });
function niceScale(mn, mx, ticks = 4) {
  if (mn === mx) { mn -= 1; mx += 1; }
  const raw = (mx - mn) / ticks, mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map(m => m * mag).find(s => s >= raw);
  return { min: Math.floor(mn / step + 1e-9) * step, max: Math.ceil(mx / step - 1e-9) * step, step };
}

/* ------------------------------------------------------------------ chart */
/* series: [numbers] or [{name, data, signal, alt, area, step}] ; null values leave a gap.
   opts: labels, unit, min, max, axis, step, area, spark, legend, table, caption, empty */
function chart(host, input, o = {}) {
  const series = Array.isArray(input) && input.length && input[0] !== null && typeof input[0] === 'object' && !Array.isArray(input[0]) ? input : [{ data: input }];
  const all = series.flatMap(s => s.data).filter(Number.isFinite);
  host.replaceChildren();
  if (!all.length) { host.append(el('div', { class: 'me-empty' }, el('span', { class: 'me-title', text: o.empty || 'No data yet' }))); return; }
  const hidden = new Set();
  const body = el('div', { class: 'me-chart-body' });
  const live = !o.spark ? el('span', { class: 'me-sr', 'aria-live': 'polite' }) : null;
  let yAxis = null;

  function draw() {
    const active = series.map((s, i) => ({ s, i })).filter(({ i }) => !hidden.has(i));
    const vis = active.length ? active : [{ s: series[0], i: 0 }];
    const allVis = vis.flatMap(({ s }) => s.data).filter(Number.isFinite);
    const n = Math.max(...series.map(s => s.data.length));
    const W = 600, H = 160, pad = o.spark ? 2 : 8;
    let mn = o.min ?? Math.min(...allVis), mx = o.max ?? Math.max(...allVis), step = null;
    if (o.axis && o.min == null && o.max == null && o.nice !== false) ({ min: mn, max: mx, step } = niceScale(mn, mx));
    if (mn === mx) { mn -= 1; mx += 1; }
    if (o.axis && step === null) step = niceScale(mn, mx).step;   /* explicit min/max: keep the range, but put ticks on round numbers */
    const sx = i => n === 1 ? W / 2 : pad + i * (W - 2 * pad) / (n - 1);
    const sy = v => H - pad - (v - mn) / (mx - mn) * (H - 2 * pad);
    const base = sy(Math.min(Math.max(0, mn), mx));
    const f = x => +x.toFixed(1);
    const ticks = []; if (step) for (let v = Math.ceil(mn / step - 1e-9) * step; v <= mx + 1e-9; v += step) ticks.push(+v.toFixed(6)); else for (let k = 0; k <= 4; k++) ticks.push(mn + (mx - mn) * k / 4);

    const svgAttrs = o.spark ? 'focusable="false" aria-hidden="true"' : `role="group" aria-label="${esc(o.caption || 'Chart')}"`;
    let svg = `<svg class="me-chart-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" ${svgAttrs}>`;
    svg += ticks.map(v => `<line class="grid" x1="0" x2="${W}" y1="${f(sy(v))}" y2="${f(sy(v))}"/>`).join('');
    svg += `<line class="axis" x1="0" x2="${W}" y1="${H - pad}" y2="${H - pad}"/>`;
    if (mn < 0 && mx > 0) svg += `<line class="zero" x1="0" x2="${W}" y1="${f(sy(0))}" y2="${f(sy(0))}"/>`;
    vis.forEach(({ s, i: si }) => {
      const gid = nid('me-g'), stepped = s.step ?? o.step, attrs = (s.signal ? ` data-signal="${s.signal}"` : '') + (s.alt ? ' data-alt' : '');
      const showArea = s.area ?? ((o.area ?? true) && si === 0 && !s.alt);
      const segs = []; let cur = [];
      s.data.forEach((v, i) => { if (Number.isFinite(v)) cur.push([i, v]); else if (cur.length) { segs.push(cur); cur = []; } });
      if (cur.length) segs.push(cur);
      let g = `<g${attrs}><defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--sig);stop-opacity:.35"/><stop offset="1" style="stop-color:var(--sig);stop-opacity:0"/></linearGradient></defs>`;
      for (const seg of segs) {
        if (seg.length === 1) { g += `<rect class="solo" x="${f(sx(seg[0][0]) - 3)}" y="${f(sy(seg[0][1]) - 3)}" width="6" height="6"/>`; continue; }
        const d = seg.map(([i, v], k) => k === 0 ? `M${f(sx(i))},${f(sy(v))}` : stepped ? `H${f(sx(i))}V${f(sy(v))}` : `L${f(sx(i))},${f(sy(v))}`).join('');
        if (showArea) g += `<path class="area" fill="url(#${gid})" d="${d}L${f(sx(seg[seg.length - 1][0]))},${f(base)}L${f(sx(seg[0][0]))},${f(base)}Z"/>`;
        g += `<path class="line" d="${d}"/>`;
      }
      svg += g + '</g>';
    });
    if (!o.spark) {
      for (let i = 0; i < n; i++) {
        const tip = (o.labels ? o.labels[i] + ': ' : '') + vis.map(({ s }) => (vis.length > 1 && s.name ? s.name + ' ' : '') + (Number.isFinite(s.data[i]) ? full(s.data[i]) + (o.unit || '') : 'no data')).join(' · ');
        svg += `<g class="col"><rect class="hit" tabindex="${i === 0 ? '0' : '-1'}" role="button" aria-label="${esc(tip)}" data-i="${i}" x="${f(sx(i) - W / n / 2)}" y="0" width="${f(W / n)}" height="${H}"><title>${esc(tip)}</title></rect>`;
        vis.forEach(({ s }) => { if (Number.isFinite(s.data[i])) svg += `<rect class="pt"${s.signal ? ` data-signal="${s.signal}"` : ''}${s.alt ? ' data-alt' : ''} x="${f(sx(i) - 3)}" y="${f(sy(s.data[i]) - 3)}" width="6" height="6"/>`; });
        svg += '</g>';
      }
    }
    svg += '</svg>';

    body.innerHTML = svg;
    if (o.axis && !o.spark) {
      yAxis = el('div', { class: 'me-chart-y', 'aria-hidden': 'true' });
      ticks.forEach(v => { const sp = el('span', { text: fmt(v) }); sp.style.top = f(sy(v)) + 'px'; yAxis.append(sp); });
      body.prepend(yAxis);
    }
    if (!o.spark) {
      const hits = $$('rect.hit', body);
      hits.forEach((hit, i) => {
        hit.addEventListener('focus', () => { hits.forEach(h => h.setAttribute('tabindex', h === hit ? '0' : '-1')); if (live) live.textContent = hit.getAttribute('aria-label') || ''; });
        hit.addEventListener('keydown', e => {
          const idx = { ArrowRight: Math.min(hits.length - 1, i + 1), ArrowLeft: Math.max(0, i - 1), Home: 0, End: hits.length - 1 }[e.key];
          if (idx !== undefined && idx !== i) { e.preventDefault(); hits[idx].focus(); }
        });
      });
    }
  }

  const n = Math.max(...series.map(s => s.data.length));
  if (!o.spark) host.setAttribute('role', 'group');
  draw();
  host.append(body);
  if (live) host.append(live);
  host.toggleAttribute('data-y', !!(o.axis && !o.spark));
  if (o.labels && !o.spark) {
    const idx = n <= 12 ? [...Array(n).keys()] : [...Array(6).keys()].map(k => Math.round(k * (n - 1) / 5));
    host.append(el('div', { class: 'me-chart-x', 'aria-hidden': 'true' }, ...idx.map(i => el('span', { text: o.labels[i] }))));
  }
  if (!o.spark && o.legend !== false && series.length > 1) {
    const ul = el('ul', { class: 'me-legend' });
    series.forEach((s, si) => {
      const li = el('li', { 'data-signal': s.signal, 'data-alt': s.alt ? '' : null });
      if (o.legendToggle === false) { li.textContent = s.name || ''; }
      else {
        const b = el('button', { type: 'button', 'aria-pressed': 'true', text: s.name || `Series ${si + 1}` });
        b.addEventListener('click', () => {
          if (!hidden.has(si) && series.length - hidden.size <= 1) return;   // keep at least one series visible
          hidden.has(si) ? hidden.delete(si) : hidden.add(si);
          b.setAttribute('aria-pressed', String(!hidden.has(si)));
          li.toggleAttribute('data-off', hidden.has(si));
          draw();
          fire(host, 'me-legend', { index: si, name: s.name, visible: !hidden.has(si) });
        });
        li.append(b);
      }
      ul.append(li);
    });
    host.append(ul);
  }
  if (o.table && !o.spark) {   /* text alternative for assistive tech */
    host.setAttribute('role', 'group');
    const t = el('table', { class: 'me-sr' }, el('caption', { text: o.caption || 'Chart data' }));
    t.append(el('thead', {}, el('tr', {}, el('th', { scope: 'col', text: 'Point' }), ...series.map((s, i) => el('th', { scope: 'col', text: s.name || 'Value ' + (i + 1) })))));
    const tb = el('tbody'); for (let i = 0; i < n; i++) tb.append(el('tr', {}, el('th', { scope: 'row', text: o.labels ? o.labels[i] : String(i + 1) }), ...series.map(s => el('td', { text: Number.isFinite(s.data[i]) ? full(s.data[i]) + (o.unit || '') : 'no data' }))));
    t.append(tb); host.append(t);
  }
}

/* --------------------------------------------------------------- bar chart */
/* series: [numbers] or [{name, data, signal, alt}] ; null values skipped.
   opts: labels, unit, stacked, min, max, axis, nice, legend, legendToggle, table, caption, empty */
function bars(host, input, o = {}) {
  const series = Array.isArray(input) && input.length && input[0] !== null && typeof input[0] === 'object' && !Array.isArray(input[0]) ? input : [{ data: input }];
  const all = series.flatMap(s => s.data).filter(Number.isFinite);
  host.replaceChildren();
  if (!all.length) { host.append(el('div', { class: 'me-empty' }, el('span', { class: 'me-title', text: o.empty || 'No data yet' }))); return; }

  const hidden = new Set();
  const body = el('div', { class: 'me-chart-body' });
  const live = el('span', { class: 'me-sr', 'aria-live': 'polite' });
  const n = Math.max(...series.map(s => s.data.length));

  function draw() {
    const active = series.map((s, i) => ({ s, i })).filter(({ i }) => !hidden.has(i));
    const vis = active.length ? active : [{ s: series[0], i: 0 }];
    const W = 600, H = 160, pad = 8;
    let mn = 0, mx = 0;
    if (o.stacked) {
      for (let i = 0; i < n; i++) {
        let pos = 0, neg = 0;
        for (const { s } of vis) { const v = s.data[i]; if (Number.isFinite(v)) { if (v >= 0) pos += v; else neg += v; } }
        if (pos > mx) mx = pos; if (neg < mn) mn = neg;
      }
    } else {
      for (const { s } of vis) for (const v of s.data) if (Number.isFinite(v)) { if (v > mx) mx = v; if (v < mn) mn = v; }
    }
    if (o.min != null) mn = o.min;
    if (o.max != null) mx = o.max;
    let step = null;
    if (o.axis && o.min == null && o.max == null && o.nice !== false) ({ min: mn, max: mx, step } = niceScale(mn, mx));
    if (mn === mx) { mn -= 1; mx += 1; }
    if (o.axis && step === null) step = niceScale(mn, mx).step;
    const sy = v => H - pad - (v - mn) / (mx - mn) * (H - 2 * pad);
    const y0 = sy(Math.min(Math.max(0, mn), mx));
    const f = x => +x.toFixed(1);
    const ticks = []; if (step) for (let v = Math.ceil(mn / step - 1e-9) * step; v <= mx + 1e-9; v += step) ticks.push(+v.toFixed(6)); else for (let k = 0; k <= 4; k++) ticks.push(mn + (mx - mn) * k / 4);

    let svg = `<svg class="me-chart-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="group" aria-label="${esc(o.caption || 'Bar chart')}">`;
    svg += ticks.map(v => `<line class="grid" x1="0" x2="${W}" y1="${f(sy(v))}" y2="${f(sy(v))}"/>`).join('');
    svg += `<line class="axis" x1="0" x2="${W}" y1="${H - pad}" y2="${H - pad}"/>`;
    if (mn < 0) svg += `<line class="zero" x1="0" x2="${W}" y1="${f(y0)}" y2="${f(y0)}"/>`;

    const slot = (W - 2 * pad) / n;
    const gap = Math.min(10, slot * 0.22);
    const defs = vis.map(({ s, i: si }) => {
      const gp = nid('me-bp'), gn = nid('me-bn');
      const attrs = (s.signal ? ` data-signal="${s.signal}"` : '') + (s.alt ? ' data-alt' : '');
      return { gp, gn, attrs, s, si };
    });
    svg += '<defs>' + defs.map(d =>
      `<linearGradient id="${d.gp}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--sig);stop-opacity:.38"/><stop offset="1" style="stop-color:var(--sig);stop-opacity:.04"/></linearGradient>` +
      `<linearGradient id="${d.gn}" x1="0" y1="1" x2="0" y2="0"><stop offset="0" style="stop-color:var(--sig);stop-opacity:.38"/><stop offset="1" style="stop-color:var(--sig);stop-opacity:.04"/></linearGradient>`
    ).join('') + '</defs>';

    for (let i = 0; i < n; i++) {
      const xStart = pad + i * slot + gap / 2, bw = Math.max(4, slot - gap);
      const tip = (o.labels ? o.labels[i] + ': ' : '') + vis.map(({ s }) => (vis.length > 1 && s.name ? s.name + ' ' : '') + (Number.isFinite(s.data[i]) ? full(s.data[i]) + (o.unit || '') : 'no data')).join(' · ');
      svg += `<g class="col" data-i="${i}">`;
      if (o.stacked) {
        let posAcc = 0, negAcc = 0;
        for (const d of defs) {
          const v = d.s.data[i]; if (!Number.isFinite(v) || v === 0) continue;
          const neg = v < 0;
          const from = neg ? negAcc : posAcc, to = from + v;
          if (neg) negAcc = to; else posAcc = to;
          const yTop = Math.min(sy(from), sy(to)), h = Math.max(1, Math.abs(sy(to) - sy(from)));
          const capY = neg ? yTop + h - 2 : yTop;
          svg += `<g${d.attrs}${neg ? ' data-neg' : ''}><rect class="bar-fill" fill="url(#${neg ? d.gn : d.gp})" x="${f(xStart)}" y="${f(yTop)}" width="${f(bw)}" height="${f(h)}"/><rect class="bar-cap" x="${f(xStart)}" y="${f(capY)}" width="${f(bw)}" height="2"/></g>`;
        }
      } else {
        const subGap = defs.length > 1 ? 3 : 0;
        const sw = Math.max(3, (bw - subGap * (defs.length - 1)) / defs.length);
        defs.forEach((d, k) => {
          const v = d.s.data[i]; if (!Number.isFinite(v) || v === 0) return;
          const neg = v < 0, x = xStart + k * (sw + subGap);
          const yTop = Math.min(y0, sy(v)), h = Math.max(1, Math.abs(sy(v) - y0));
          const capY = neg ? yTop + h - 2 : yTop;
          svg += `<g${d.attrs}${neg ? ' data-neg' : ''}><rect class="bar-fill" fill="url(#${neg ? d.gn : d.gp})" x="${f(x)}" y="${f(yTop)}" width="${f(sw)}" height="${f(h)}"/><rect class="bar-cap" x="${f(x)}" y="${f(capY)}" width="${f(sw)}" height="2"/></g>`;
        });
      }
      svg += `<rect class="hit" tabindex="${i === 0 ? '0' : '-1'}" role="button" aria-label="${esc(tip)}" data-i="${i}" x="${f(pad + i * slot)}" y="0" width="${f(slot)}" height="${H}"><title>${esc(tip)}</title></rect></g>`;
    }
    svg += '</svg>';

    body.innerHTML = svg;
    if (o.axis) {
      const yAxis = el('div', { class: 'me-chart-y', 'aria-hidden': 'true' });
      ticks.forEach(v => { const sp = el('span', { text: fmt(v) }); sp.style.top = f(sy(v)) + 'px'; yAxis.append(sp); });
      body.prepend(yAxis);
    }
    const hits = $$('rect.hit', body);
    hits.forEach((hit, i) => {
      hit.addEventListener('focus', () => { hits.forEach(h => h.setAttribute('tabindex', h === hit ? '0' : '-1')); live.textContent = hit.getAttribute('aria-label') || ''; });
      hit.addEventListener('keydown', e => {
        const idx = { ArrowRight: Math.min(hits.length - 1, i + 1), ArrowLeft: Math.max(0, i - 1), Home: 0, End: hits.length - 1 }[e.key];
        if (idx !== undefined && idx !== i) { e.preventDefault(); hits[idx].focus(); }
      });
    });
  }

  host.setAttribute('role', 'group');
  draw();
  host.append(body, live);
  host.toggleAttribute('data-y', !!o.axis);
  if (o.labels) {
    const idx = n <= 12 ? [...Array(n).keys()] : [...Array(6).keys()].map(k => Math.round(k * (n - 1) / 5));
    host.append(el('div', { class: 'me-chart-x', 'aria-hidden': 'true' }, ...idx.map(i => el('span', { text: o.labels[i] }))));
  }
  if (o.legend !== false && series.length > 1) {
    const ul = el('ul', { class: 'me-legend' });
    series.forEach((s, si) => {
      const li = el('li', { 'data-signal': s.signal, 'data-alt': s.alt ? '' : null });
      if (o.legendToggle === false) { li.textContent = s.name || ''; }
      else {
        const b = el('button', { type: 'button', 'aria-pressed': 'true', text: s.name || `Series ${si + 1}` });
        b.addEventListener('click', () => {
          if (!hidden.has(si) && series.length - hidden.size <= 1) return;
          hidden.has(si) ? hidden.delete(si) : hidden.add(si);
          b.setAttribute('aria-pressed', String(!hidden.has(si)));
          li.toggleAttribute('data-off', hidden.has(si));
          draw();
          fire(host, 'me-legend', { index: si, name: s.name, visible: !hidden.has(si) });
        });
        li.append(b);
      }
      ul.append(li);
    });
    host.append(ul);
  }
  if (o.table) {
    const t = el('table', { class: 'me-sr' }, el('caption', { text: o.caption || 'Bar chart data' }));
    t.append(el('thead', {}, el('tr', {}, el('th', { scope: 'col', text: 'Category' }), ...series.map((s, i) => el('th', { scope: 'col', text: s.name || 'Value ' + (i + 1) })))));
    const tb = el('tbody'); for (let i = 0; i < n; i++) tb.append(el('tr', {}, el('th', { scope: 'row', text: o.labels ? o.labels[i] : String(i + 1) }), ...series.map(s => el('td', { text: Number.isFinite(s.data[i]) ? full(s.data[i]) + (o.unit || '') : 'no data' }))));
    t.append(tb); host.append(t);
  }
}

/* --------------------------------------------------------------- pie chart */
/* slices: [{name, value, signal, alt}] ; opts: { donut, unit, legend, legendToggle, table, caption, empty }
   Data-viz exception to Rule Zero: statistical pie/donut charts use EdgeLit's edge-lit vocabulary —
   a framed outer hairline, detached radial spokes between slices, a 2px lit outer arc, and an inward-fading wash. */
function pie(host, input, o = {}) {
  const slices = (Array.isArray(input) ? input : []).filter(s => s && Number.isFinite(s.value) && s.value > 0);
  host.replaceChildren();
  if (!slices.length) { host.append(el('div', { class: 'me-empty' }, el('span', { class: 'me-title', text: o.empty || 'No data yet' }))); return; }

  const hidden = new Set();
  const body = el('div', { class: 'me-pie-body' });
  const live = el('span', { class: 'me-sr', 'aria-live': 'polite' });
  const readout = el('div', { class: 'me-pie-readout' });

  function draw() {
    const active = slices.map((s, i) => ({ s, i })).filter(({ i }) => !hidden.has(i));
    const vis = active.length ? active : [{ s: slices[0], i: 0 }];
    const total = vis.reduce((sum, { s }) => sum + s.value, 0);
    const cx = 100, cy = 100, R = 88, r = o.donut ? 52 : 0;
    const f = x => +x.toFixed(2);
    const pt = (rad, a) => [cx + rad * Math.cos(a), cy + rad * Math.sin(a)];

    let svg = `<svg class="me-pie-svg" viewBox="0 0 200 200" role="group" aria-label="${esc(o.caption || 'Pie chart')}">`;
    svg += `<circle class="pie-frame" cx="${cx}" cy="${cy}" r="${R}"/>`;
    if (r) svg += `<circle class="pie-frame" cx="${cx}" cy="${cy}" r="${r}"/>`;

    let angle = -Math.PI / 2;
    const spokes = [];
    vis.forEach(({ s }, k) => {
      const share = s.value / total, pct = +(share * 100).toFixed(1), sweep = share * Math.PI * 2;
      const a0 = angle, a1 = angle + sweep, mid = (a0 + a1) / 2; angle = a1;
      const tip = `${s.name || `Slice ${k + 1}`}: ${full(s.value)}${o.unit || ''} (${pct}%)`;
      const attrs = (s.signal ? ` data-signal="${s.signal}"` : '') + (s.alt ? ' data-alt' : '');
      const fullCircle = vis.length === 1 || share >= 0.9999;
      const px = fullCircle ? 0 : f(Math.cos(mid) * 6), py = fullCircle ? 0 : f(Math.sin(mid) * 6);
      let fillPath, arcPath;
      if (fullCircle) {
        const [x0, y0] = pt(R, a0), [xm, ym] = pt(R, a0 + Math.PI);
        if (r) {
          const [ix0, iy0] = pt(r, a0), [ixm, iym] = pt(r, a0 + Math.PI);
          fillPath = `M${f(x0)},${f(y0)}A${R},${R} 0 1,1 ${f(xm)},${f(ym)}A${R},${R} 0 1,1 ${f(x0)},${f(y0)}M${f(ix0)},${f(iy0)}A${r},${r} 0 1,0 ${f(ixm)},${f(iym)}A${r},${r} 0 1,0 ${f(ix0)},${f(iy0)}Z`;
        } else {
          fillPath = `M${f(x0)},${f(y0)}A${R},${R} 0 1,1 ${f(xm)},${f(ym)}A${R},${R} 0 1,1 ${f(x0)},${f(y0)}Z`;
        }
        arcPath = `M${f(x0)},${f(y0)}A${R},${R} 0 1,1 ${f(xm)},${f(ym)}A${R},${R} 0 1,1 ${f(x0)},${f(y0)}`;
      } else {
        const large = sweep > Math.PI ? 1 : 0;
        const [x0, y0] = pt(R, a0), [x1, y1] = pt(R, a1);
        if (r) {
          const [ix0, iy0] = pt(r, a0), [ix1, iy1] = pt(r, a1);
          fillPath = `M${f(x0)},${f(y0)}A${R},${R} 0 ${large},1 ${f(x1)},${f(y1)}L${f(ix1)},${f(iy1)}A${r},${r} 0 ${large},0 ${f(ix0)},${f(iy0)}Z`;
        } else {
          fillPath = `M${cx},${cy}L${f(x0)},${f(y0)}A${R},${R} 0 ${large},1 ${f(x1)},${f(y1)}Z`;
        }
        arcPath = `M${f(x0)},${f(y0)}A${R},${R} 0 ${large},1 ${f(x1)},${f(y1)}`;
        spokes.push(a0);
      }
      svg += `<g class="pie-slice"${attrs} style="--px:${px}px;--py:${py}px" tabindex="${k === 0 ? '0' : '-1'}" role="button" aria-label="${esc(tip)}" data-pct="${pct}" data-label="${esc(s.name || '')}" data-val="${esc(full(s.value) + (o.unit || ''))}">` +
        `<title>${esc(tip)}</title>` +
        `<path class="pie-fill" d="${fillPath}"/>` +
        `<path class="pie-arc" d="${arcPath}"/>` +
        `<path class="pie-edge" d="${fillPath}"/>` +
        `</g>`;
    });

    // Detached radial spokes between slices (EdgeLit rule 2: dividers never touch the outer frame)
    for (const a of spokes) {
      const [sx0, sy0] = pt(r ? r + 5 : 10, a), [sx1, sy1] = pt(R - 5, a);
      svg += `<line class="pie-spoke" x1="${f(sx0)}" y1="${f(sy0)}" x2="${f(sx1)}" y2="${f(sy1)}"/>`;
    }
    if (o.donut) {
      svg += `<text class="pie-center-val" x="${cx}" y="${cy - 2}" text-anchor="middle">${esc(fmt(total) + (o.unit || ''))}</text>`;
      svg += `<text class="pie-center-lbl" x="${cx}" y="${cy + 14}" text-anchor="middle">TOTAL</text>`;
    }
    svg += '</svg>';

    body.innerHTML = svg;
    const items = $$('.pie-slice', body);
    const show = sl => {
      const txt = `${sl.dataset.label} · ${sl.dataset.val} (${sl.dataset.pct}%)`;
      readout.textContent = txt;
      live.textContent = txt;
      if (o.donut) {
        const cv = $('.pie-center-val', body), cl = $('.pie-center-lbl', body);
        if (cv && cl) { cv.textContent = sl.dataset.pct + '%'; cl.textContent = sl.dataset.label.toUpperCase().slice(0, 12); }
      }
    };
    const reset = () => {
      readout.textContent = `Total · ${full(total)}${o.unit || ''}`;
      if (o.donut) {
        const cv = $('.pie-center-val', body), cl = $('.pie-center-lbl', body);
        if (cv && cl) { cv.textContent = fmt(total) + (o.unit || ''); cl.textContent = 'TOTAL'; }
      }
    };
    reset();
    items.forEach((sl, i) => {
      sl.addEventListener('mouseenter', () => show(sl));
      sl.addEventListener('mouseleave', reset);
      sl.addEventListener('focus', () => { items.forEach(x => x.setAttribute('tabindex', x === sl ? '0' : '-1')); show(sl); });
      sl.addEventListener('blur', reset);
      sl.addEventListener('keydown', e => {
        const idx = { ArrowRight: (i + 1) % items.length, ArrowLeft: (i - 1 + items.length) % items.length, Home: 0, End: items.length - 1 }[e.key];
        if (idx !== undefined && idx !== i) { e.preventDefault(); items[idx].focus(); }
      });
    });
  }

  host.classList.add('me-pie');
  host.setAttribute('role', 'group');
  draw();
  const side = el('div', { class: 'me-pie-side' }, readout);
  if (o.legend !== false) {
    const totalAll = slices.reduce((sum, s) => sum + s.value, 0);
    const ul = el('ul', { class: 'me-legend' });
    slices.forEach((s, si) => {
      const pct = +(s.value / totalAll * 100).toFixed(1);
      const li = el('li', { 'data-signal': s.signal, 'data-alt': s.alt ? '' : null });
      const label = `${s.name || `Slice ${si + 1}`} (${pct}%)`;
      if (o.legendToggle === false) { li.textContent = label; }
      else {
        const b = el('button', { type: 'button', 'aria-pressed': 'true', text: label });
        b.addEventListener('click', () => {
          if (!hidden.has(si) && slices.length - hidden.size <= 1) return;
          hidden.has(si) ? hidden.delete(si) : hidden.add(si);
          b.setAttribute('aria-pressed', String(!hidden.has(si)));
          li.toggleAttribute('data-off', hidden.has(si));
          draw();
          fire(host, 'me-legend', { index: si, name: s.name, visible: !hidden.has(si) });
        });
        li.append(b);
      }
      ul.append(li);
    });
    side.append(ul);
  }
  host.append(body, side, live);
  if (o.table) {
    const totalAll = slices.reduce((sum, s) => sum + s.value, 0);
    const t = el('table', { class: 'me-sr' }, el('caption', { text: o.caption || 'Pie chart data' }));
    t.append(el('thead', {}, el('tr', {}, el('th', { scope: 'col', text: 'Slice' }), el('th', { scope: 'col', text: 'Value' }), el('th', { scope: 'col', text: 'Share' }))));
    const tb = el('tbody');
    slices.forEach(s => tb.append(el('tr', {}, el('th', { scope: 'row', text: s.name || '' }), el('td', { text: full(s.value) + (o.unit || '') }), el('td', { text: +(s.value / totalAll * 100).toFixed(1) + '%' }))));
    t.append(tb); host.append(t);
  }
}
function popover(pop, anchor, { sameWidth = false } = {}) {
  const vv = window.visualViewport;
  const place = () => {
    const r = anchor.getBoundingClientRect();
    const vw = vv ? vv.width : innerWidth, vh = vv ? vv.height : innerHeight;
    const ox = vv ? vv.offsetLeft : 0, oy = vv ? vv.offsetTop : 0;
    if (sameWidth) pop.style.width = Math.min(r.width, vw - 8) + 'px';
    const below = oy + vh - r.bottom, above = r.top - oy;
    const avail = Math.max(120, Math.max(below, above) - 8);
    pop.style.maxHeight = avail + 'px';
    const h = Math.min(pop.offsetHeight, avail), w = Math.min(pop.offsetWidth, vw - 8);
    const top = below < h + 8 && above > below ? r.top - h - 4 : r.bottom + 4;
    pop.style.top = Math.max(oy + 4, Math.min(top, oy + vh - h - 4)) + 'px';
    pop.style.left = Math.max(ox + 4, Math.min(r.left, ox + vw - w - 4)) + 'px';
  };
  return {
    isOpen: () => pop.matches(':popover-open'),
    open() { if (!pop.matches(':popover-open')) pop.showPopover(); place(); addEventListener('scroll', place, true); addEventListener('resize', place); vv?.addEventListener('resize', place); vv?.addEventListener('scroll', place); },
    close() { if (pop.matches(':popover-open')) pop.hidePopover(); removeEventListener('scroll', place, true); removeEventListener('resize', place); vv?.removeEventListener('resize', place); vv?.removeEventListener('scroll', place); },
    place,
  };
}

/* ---------------------------------------------------------------- listbox */
function mark(parent, text, q) {
  const i = q ? text.toLowerCase().indexOf(q.toLowerCase()) : -1;
  if (i < 0) { parent.append(text); return; }
  parent.append(text.slice(0, i), el('mark', { text: text.slice(i, i + q.length) }), text.slice(i + q.length));
}
/* o: items(q) -> [{value,label,group,hint,picked}], pick(item), autoActive, empty */
function listbox(ul, input, o) {
  let items = [], active = -1;
  if (!ul.id) ul.id = nid('me-lb');
  function setActive(i, scroll = true) {
    active = i;
    $$('.me-option', ul).forEach(li => { const on = +li.dataset.i === i; li.toggleAttribute('data-active', on); });
    const cur = i >= 0 ? $(`.me-option[data-i="${i}"]`, ul) : null;
    if (cur) { input.setAttribute('aria-activedescendant', cur.id); if (scroll) cur.scrollIntoView({ block: 'nearest' }); } else input.removeAttribute('aria-activedescendant');
  }
  function render(q = '') {
    items = o.items(q); ul.replaceChildren(); let g;
    items.forEach((it, i) => {
      if (it.group && it.group !== g) { ul.append(el('li', { role: 'presentation', class: 'me-option-group', text: it.group })); g = it.group; }
      const li = el('li', { role: 'option', class: 'me-option', id: `${ul.id}-o${i}`, 'data-i': i, 'aria-selected': it.picked ? 'true' : 'false' });
      const t = el('span', { class: 'me-option-text' }); mark(t, it.label, it.custom ? '' : q); li.append(t);
      if (it.hint) li.append(el('span', { class: 'me-option-hint', text: it.hint }));
      li.addEventListener('mousedown', e => e.preventDefault());
      li.addEventListener('click', () => o.pick(it));
      li.addEventListener('mousemove', () => { if (active !== i) setActive(i, false); });
      ul.append(li);
    });
    if (!items.length) ul.append(el('li', { role: 'presentation', class: 'me-option-empty', text: o.empty || 'No matches' }));
    setActive(items.length && o.autoActive ? 0 : -1);
    return items.length;
  }
  return {
    render,
    move(d) { if (!items.length) return; setActive(active < 0 ? (d > 0 ? 0 : items.length - 1) : (active + d + items.length) % items.length); },
    first() { if (items.length) setActive(0); }, last() { if (items.length) setActive(items.length - 1); },
    current: () => items[active] || null,
    count: () => items.length,
  };
}

/* --------------------------------------------------------------- combobox */
/* opts: options [string|{value,label,group,hint}], multi, custom, value, onChange(value), label, limit, empty, anchor */
function combobox(input, o = {}) {
  const anchor = o.anchor || input.closest('.me-anchor') || input.parentElement;
  const norm = x => typeof x === 'string' ? { value: x, label: x } : x;
  const getOpts = () => (typeof o.options === 'function' ? o.options() : opts).map(norm); let opts = typeof o.options === 'function' ? [] : (o.options || []); const multi = !!o.multi, custom = !!o.custom;
  const picked = new Map((o.value || []).map(norm).map(x => [x.value, x]));
  const pop = el('div', { class: 'me-pop', popover: 'manual' });
  const ul = el('ul', { class: 'me-listbox', role: 'listbox', id: nid('me-lb'), 'aria-label': o.label || input.getAttribute('aria-label') || (input.labels[0]?.textContent || 'Suggestions') });
  if (multi) ul.setAttribute('aria-multiselectable', 'true');
  pop.append(ul); (anchor.closest('dialog') || document.body).append(pop);
  const live = el('span', { class: 'me-sr', 'aria-live': 'polite' }); document.body.append(live);
  const pp = popover(pop, anchor, { sameWidth: true });
  input.setAttribute('role', 'combobox'); input.setAttribute('aria-autocomplete', 'list'); input.setAttribute('aria-expanded', 'false');
  input.setAttribute('aria-controls', ul.id); input.setAttribute('aria-haspopup', 'listbox'); input.setAttribute('autocomplete', 'off');
  if (multi) anchor.classList.add('me-tags');
  let lastPick = null, silent = false;

  const lb = listbox(ul, input, {
    autoActive: !custom, empty: o.empty,
    items(q) {
      if (!multi && lastPick !== null && q === lastPick) q = '';
      const ql = q.toLowerCase();
      let out = getOpts().filter(x => !ql || x.label.toLowerCase().includes(ql)).slice(0, o.limit || 50).map(x => ({ ...x, picked: picked.has(x.value) || (!multi && x.label === input.value) }));
      if (multi && custom && q.trim() && !getOpts().some(x => x.label.toLowerCase() === ql) && !picked.has(q.trim())) out.push({ value: q.trim(), label: q.trim(), custom: true, hint: 'Add' });
      return out;
    },
    pick,
  });
  function open() { const n = lb.render(input.value); pp.open(); input.setAttribute('aria-expanded', 'true'); live.textContent = n ? `${n} result${n === 1 ? '' : 's'} available` : 'No results'; }
  function close() { pp.close(); input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); }
  function emit() { const v = value(); o.onChange?.(v); fire(input, 'me-change', v); }
  function value() { return multi ? [...picked.keys()] : input.value; }
  function pick(it) {
    if (multi) {
      if (picked.has(it.value) && !it.custom) picked.delete(it.value); else picked.set(it.value, it);
      input.value = ''; drawTags(); lb.render(''); pp.place(); emit();
    } else {
      silent = true; input.value = it.label; lastPick = it.label; input.dataset.value = it.value;
      fireNative(input, 'input'); fireNative(input, 'change'); silent = false; close(); emit();
    }
  }
  function drawTags() {
    $$('.me-tag', anchor).forEach(t => t.remove());
    for (const it of picked.values()) {
      const b = el('button', { type: 'button', 'aria-label': `Remove ${it.label}`, text: '×' });
      b.addEventListener('click', () => { picked.delete(it.value); drawTags(); if (pp.isOpen()) lb.render(input.value); input.focus(); emit(); });
      anchor.insertBefore(el('span', { class: 'me-tag' }, el('span', { text: it.label }), b), input);
    }
  }
  function addTyped() { const t = input.value.trim().replace(/,$/, '').trim(); if (!t) return false; pick({ value: t, label: t, custom: true }); return true; }
  input.addEventListener('input', () => { if (silent) return; lastPick = null; open(); });
  input.addEventListener('click', () => { if (!pp.isOpen() && getOpts().length) open(); });
  input.addEventListener('blur', () => { setTimeout(() => { if (document.activeElement !== input) close(); }, 0); });
  input.addEventListener('keydown', e => {
    const isOpen = pp.isOpen();
    if (e.key === 'ArrowDown') { e.preventDefault(); if (!isOpen) { open(); lb.first(); } else lb.move(1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); if (!isOpen) { open(); lb.last(); } else lb.move(-1); }
    else if (e.key === 'Enter') {
      const it = isOpen ? lb.current() : null;
      if (it) { e.preventDefault(); pick(it); } else if (multi && custom && input.value.trim()) { e.preventDefault(); addTyped(); }
    }
    else if (e.key === ',' && multi && custom) { e.preventDefault(); addTyped(); }
    else if (e.key === 'Escape' && isOpen) { e.preventDefault(); e.stopPropagation(); close(); }
    else if (e.key === 'Backspace' && multi && !input.value && picked.size) { picked.delete([...picked.keys()].pop()); drawTags(); emit(); }
    else if (e.key === 'Tab') close();
  });
  if (multi) { input.addEventListener('paste', e => { const t = e.clipboardData?.getData('text') || ''; if (custom && t.includes(',')) { e.preventDefault(); t.split(',').map(s => s.trim()).filter(Boolean).forEach(v => picked.set(v, { value: v, label: v })); drawTags(); emit(); } }); drawTags(); }
  const api = { open, close, get value() { return value(); }, set options(a) { opts = a; }, set(v) { if (multi) { picked.clear(); v.map(norm).forEach(x => picked.set(x.value, x)); drawTags(); } else input.value = v; } };
  input.me = api; return api;
}

/* ---------------------------------------------------------- command palette */
/* opts: items() -> [{group,label,hint,keywords,run}], hotkey (default true) */
function palette(dlg, o = {}) {
  const input = $('input', dlg), ul = $('.me-listbox', dlg);
  input.setAttribute('role', 'combobox'); input.setAttribute('aria-autocomplete', 'list'); input.setAttribute('aria-expanded', 'true'); input.setAttribute('aria-controls', ul.id || (ul.id = nid('me-lb')));
  const lb = listbox(ul, input, {
    autoActive: true, empty: 'Nothing matches',
    items(q) { const ql = q.trim().toLowerCase(); return o.items().filter(x => !ql || (x.label + ' ' + (x.keywords || '') + ' ' + (x.group || '')).toLowerCase().includes(ql)).slice(0, 30).map((x, i) => ({ ...x, value: i })); },
    pick(it) { dlg.close(); it.run(); },
  });
  const open = () => { if (dlg.open) return; dlg.showModal(); input.value = ''; lb.render(''); input.focus(); };
  input.addEventListener('input', () => lb.render(input.value));
  input.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown') { e.preventDefault(); lb.move(1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); lb.move(-1); }
    else if (e.key === 'Enter') { const it = lb.current(); if (it) { e.preventDefault(); dlg.close(); it.run(); } }
  });
  dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
  if (o.hotkey !== false) document.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); dlg.open ? dlg.close() : open(); } });
  return { open, close: () => dlg.close() };
}

/* -------------------------------------------------------------- date picker */
const p2 = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const sameDay = (a, b) => a && b && iso(a) === iso(b);
function parseDate(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2}))?$/.exec((s || '').trim()); if (!m) return null;
  const d = new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0));
  return d.getMonth() === +m[2] - 1 && d.getDate() === +m[3] ? d : null;
}

function datepicker(input, o = {}) {
  const anchor = input.closest('.me-anchor'), withTime = o.time ?? input.hasAttribute('data-time'), ws = o.weekStart ?? 1, step = o.minuteStep || 5;
  const locale = o.locale || input.dataset.locale || input.closest('[lang]')?.lang || document.documentElement.lang || navigator.language || 'en-GB';
  const monthFmt = new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' });
  const dayFmt = new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const dowLong = new Intl.DateTimeFormat(locale, { weekday: 'long' }), dowShort = new Intl.DateTimeFormat(locale, { weekday: 'short' });
  // 2023-01-01 was a Sunday, so day 1 + dn maps 0..6 -> Sun..Sat in any locale
  const dowNames = Array.from({ length: 7 }, (_, dn) => { const ref = new Date(2023, 0, 1 + dn); return { long: dowLong.format(ref), short: dowShort.format(ref) }; });
  const min = parseDate(o.min || input.dataset.min), max = parseDate(o.max || input.dataset.max);
  const today = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
  const clamp = d => min && d < min ? new Date(min) : max && d > max ? new Date(max) : d;
  const trigger = el('button', { type: 'button', class: 'me-affix', 'aria-label': o.triggerLabel || 'Choose date', 'aria-haspopup': 'dialog', 'aria-expanded': 'false' });
  trigger.innerHTML = icon('calendar'); anchor.append(trigger);
  const tid = nid('me-cal');
  const pop = el('div', { class: 'me-pop me-cal', popover: 'manual', role: 'dialog', 'aria-label': 'Choose date' });
  const title = el('span', { class: 'me-cal-title', id: tid, 'aria-live': 'polite' });
  const prev = el('button', { type: 'button', class: 'me-cal-nav', 'aria-label': 'Previous month' }); prev.innerHTML = icon('chevron-left', '', true);
  const next = el('button', { type: 'button', class: 'me-cal-nav', 'aria-label': 'Next month' }); next.innerHTML = icon('chevron-right', '', true);
  const grid = el('table', { class: 'me-cal-grid', role: 'grid', 'aria-labelledby': tid });
  const todayB = el('button', { type: 'button', class: 'me-cal-act', text: 'Today' }), clearB = el('button', { type: 'button', class: 'me-cal-act', text: 'Clear' });
  const foot = el('div', { class: 'me-cal-foot' }, todayB, clearB);
  pop.append(el('div', { class: 'me-cal-head' }, prev, title, next), grid);
  let hSel, mSel;
  if (withTime) {
    const mk = (label, n, stp) => { const s = el('select', { 'aria-label': label }); for (let i = 0; i < n; i += stp) s.append(el('option', { value: i, text: p2(i) })); return s; };
    hSel = mk('Hour', 24, 1); mSel = mk('Minute', 60, step);
    pop.append(el('div', { class: 'me-cal-time' }, el('span', { class: 'me-label', text: 'Time' }), hSel, el('span', { text: ':' }), mSel));
    foot.append(el('button', { type: 'button', class: 'me-cal-act', 'data-done': '', text: 'Done' }));
  }
  pop.append(foot); (anchor.closest('dialog') || document.body).append(pop);
  const pp = popover(pop, anchor);
  let sel = parseDate(input.value), view = sel || today(), act = sel || clamp(today());

  const out = d => iso(d) + (withTime ? ` ${p2(+hSel.value)}:${p2(+mSel.value)}` : '');
  function render(focus) {
    title.textContent = monthFmt.format(view);
    const first = new Date(view.getFullYear(), view.getMonth(), 1), off = (first.getDay() - ws + 7) % 7;
    const head = el('tr', {}); for (let i = 0; i < 7; i++) { const dn = (ws + i) % 7; head.append(el('th', { scope: 'col', abbr: dowNames[dn].long, text: dowNames[dn].short })); }
    const tb = el('tbody');
    for (let r = 0; r < 6; r++) {
      const tr = el('tr', { role: 'row' });
      for (let c = 0; c < 7; c++) {
        const d = new Date(view.getFullYear(), view.getMonth(), 1 - off + r * 7 + c), key = iso(d);
        const dis = (min && d < min) || (max && d > max);
        const b = el('button', { type: 'button', class: 'me-cal-day', 'data-date': key, tabindex: key === iso(act) ? '0' : '-1', 'aria-label': dayFmt.format(d), text: d.getDate() });
        if (d.getMonth() !== view.getMonth()) b.setAttribute('data-out', '');
        if (sameDay(d, today())) b.setAttribute('aria-current', 'date');
        if (dis) b.disabled = true;
        tr.append(el('td', { role: 'gridcell', 'aria-selected': sameDay(d, sel) ? 'true' : 'false' }, b));
      }
      tb.append(tr);
    }
    grid.replaceChildren(el('thead', {}, head), tb);
    todayB.disabled = !!((min && today() < min) || (max && today() > max));
    if (focus) $(`[data-date="${iso(act)}"]`, grid)?.focus();
  }
  function goto(d, focus = true) { act = clamp(d); view = new Date(act.getFullYear(), act.getMonth(), 1); render(focus); }
  function setTimeUI() { if (!withTime) return; const d = sel || new Date(); hSel.value = String(sel ? sel.getHours() : 9); const m = sel ? sel.getMinutes() : 0; if (![...mSel.options].some(o => +o.value === m)) mSel.append(el('option', { value: m, text: p2(m) })); mSel.value = String(m); }
  function commit(d, closeAfter = true) {
    sel = d; input.value = d ? out(d) : ''; input.removeAttribute('aria-invalid'); fireNative(input, 'input'); fireNative(input, 'change');
    if (closeAfter) { close(); input.focus(); } else render(false);
  }
  function open() {
    sel = parseDate(input.value); view = sel || today(); act = sel || clamp(today()); setTimeUI(); render(false);
    pp.open(); trigger.setAttribute('aria-expanded', 'true'); render(true);
    setTimeout(() => document.addEventListener('pointerdown', outside), 0);
  }
  function close() { pp.close(); trigger.setAttribute('aria-expanded', 'false'); document.removeEventListener('pointerdown', outside); }
  function outside(e) { if (!pop.contains(e.target) && !anchor.contains(e.target)) close(); }

  trigger.addEventListener('click', () => pp.isOpen() ? close() : open());
  prev.addEventListener('click', () => goto(new Date(view.getFullYear(), view.getMonth() - 1, Math.min(act.getDate(), 28)), false));
  next.addEventListener('click', () => goto(new Date(view.getFullYear(), view.getMonth() + 1, Math.min(act.getDate(), 28)), false));
  todayB.addEventListener('click', () => commit(withDay(today()), !withTime));
  clearB.addEventListener('click', () => commit(null));
  const withDay = d => { if (withTime) d.setHours(+hSel.value, +mSel.value); return d; };
  grid.addEventListener('click', e => { const b = e.target.closest('.me-cal-day'); if (b && !b.disabled) commit(withDay(parseDate(b.dataset.date)), !withTime); });
  if (withTime) {
    $('[data-done]', pop).addEventListener('click', () => { close(); input.focus(); });
    [hSel, mSel].forEach(s => s.addEventListener('change', () => commit(withDay(sel ? new Date(sel) : today()), false)));
  }
  pop.addEventListener('keydown', e => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); input.focus(); return; }
    if (e.key === 'Tab') { const f = $$('button:not([disabled]):not([tabindex="-1"]), select', pop); if (!f.length) return; const i = f.indexOf(document.activeElement); const n = e.shiftKey ? (i <= 0 ? f.length - 1 : i - 1) : (i === f.length - 1 ? 0 : i + 1); e.preventDefault(); f[n].focus(); return; }
    if (!e.target.classList.contains('me-cal-day')) return;
    const y = act.getFullYear(), m = act.getMonth(), d = act.getDate();
    const mv = { [prevKey(e)]: [y, m, d - 1], [nextKey(e)]: [y, m, d + 1], ArrowUp: [y, m, d - 7], ArrowDown: [y, m, d + 7],
      Home: [y, m, d - ((act.getDay() - ws + 7) % 7)], End: [y, m, d + 6 - ((act.getDay() - ws + 7) % 7)],
      PageUp: e.shiftKey ? [y - 1, m, d] : [y, m - 1, d], PageDown: e.shiftKey ? [y + 1, m, d] : [y, m + 1, d] }[e.key];
    if (!mv) return; e.preventDefault();
    let t = new Date(mv[0], mv[1], mv[2]); if ((e.key.startsWith('Page')) && t.getMonth() !== ((mv[1] % 12) + 12) % 12) t = new Date(mv[0], mv[1] + 1, 0);
    goto(t);
  });
  input.addEventListener('keydown', e => { if (e.key === 'ArrowDown' && e.altKey) { e.preventDefault(); open(); } });
  input.addEventListener('change', () => { if (pp.isOpen()) return; const v = input.value.trim(); if (!v) { sel = null; input.removeAttribute('aria-invalid'); return; } const d = parseDate(v); input.setAttribute('aria-invalid', String(!d || !!(min && d < min) || !!(max && d > max))); if (d) sel = d; });
  const api = { open, close, get date() { return parseDate(input.value); } };
  input.me = api; return api;
}

/* ------------------------------------------------------------------ upload */
const bytes = n => n < 1024 ? n + ' B' : n < 1048576 ? (n / 1024).toFixed(0) + ' KB' : (n / 1048576).toFixed(1) + ' MB';
/* root = .me-field.me-upload containing label.me-drop>input[type=file], ul.me-files, span.me-error-msg */
function upload(root, o = {}) {
  const input = $('input[type=file]', root), drop = $('.me-drop', root), list = $('.me-files', root), err = $('.me-error-msg', root);
  const accept = (o.accept || input.accept || '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean), maxSize = o.maxSize || +input.dataset.maxSize || Infinity, multi = input.multiple;
  let files = [];
  const okType = f => !accept.length || accept.some(a => a.endsWith('/*') ? f.type.startsWith(a.slice(0, -1)) : a.startsWith('.') ? f.name.toLowerCase().endsWith(a) : f.type === a);
  function add(fl) {
    const bad = [];
    for (const f of fl) { if (!okType(f)) bad.push(`${f.name} is not an accepted file type.`); else if (f.size > maxSize) bad.push(`${f.name} is larger than ${bytes(maxSize)}.`); else { if (!multi) { files.forEach(x => x.url && URL.revokeObjectURL(x.url)); files = []; } f.url = f.type.startsWith('image/') ? URL.createObjectURL(f) : null; files.push(f); } }
    err.textContent = bad.join(' '); bad.length ? (root.dataset.signal = 'err', input.setAttribute('aria-invalid', 'true')) : (root.removeAttribute('data-signal'), input.removeAttribute('aria-invalid'));
    sync(); draw(); fire(root, 'me-files', files);
  }
  function sync() { try { const dt = new DataTransfer(); files.forEach(f => dt.items.add(f)); input.files = dt.files; } catch (_) { } }
  function draw() {
    list.replaceChildren(...files.map(f => {
      const b = el('button', { type: 'button', 'aria-label': `Remove ${f.name}` }); b.innerHTML = icon('close');
      b.addEventListener('click', () => { if (f.url) URL.revokeObjectURL(f.url); files = files.filter(x => x !== f); sync(); draw(); input.focus(); fire(root, 'me-files', files); });
      return el('li', { class: 'me-file' }, f.url ? el('img', { class: 'me-thumb', src: f.url, alt: '' }) : null, el('span', { class: 'me-file-name', text: f.name }), el('span', { class: 'me-file-size', text: bytes(f.size) }), b);
    }));
  }
  input.addEventListener('change', () => add([...input.files]));
  ['dragenter', 'dragover'].forEach(t => drop.addEventListener(t, e => { e.preventDefault(); drop.setAttribute('data-over', ''); }));
  ['dragleave', 'drop'].forEach(t => drop.addEventListener(t, e => { e.preventDefault(); if (t === 'drop' || !drop.contains(e.relatedTarget)) drop.removeAttribute('data-over'); }));
  drop.addEventListener('drop', e => add([...e.dataTransfer.files]));
  return { get files() { return files; }, add, clear() { files = []; sync(); draw(); } };
}

/* ------------------------------------------------------------ tabs overflow */
function tabsOverflow(t) {
  if (t._me) return t._me; 
  const upd = () => {
    const max = t.scrollWidth - t.clientWidth, x = Math.abs(t.scrollLeft), m = [];
    if (x > 2) m.push('start'); if (max - x > 2) m.push('end');
    m.length ? t.dataset.more = m.join(' ') : t.removeAttribute('data-more');
  };
  t.addEventListener('scroll', upd, { passive: true });
  t.addEventListener('focusin', e => e.target.scrollIntoView?.({ inline: 'nearest', block: 'nearest' }));
  t.addEventListener('click', e => e.target.closest('button')?.scrollIntoView?.({ inline: 'nearest', block: 'nearest' }));
  if (window.ResizeObserver) new ResizeObserver(upd).observe(t);
  upd(); t._me = upd; return upd;
}

/* -------------------------------------------------------------------- tree */
/* nodes: [{label, children, open, id}] ; opts: { multi, onSelect } */
function tree(root, nodes, o = {}) {
  const multi = !!o.multi;
  root.setAttribute('role', 'tree'); root.classList.add('me-tree'); root.replaceChildren();
  if (multi) root.setAttribute('aria-multiselectable', 'true'); else root.removeAttribute('aria-multiselectable');
  const build = (list, ul, level) => list.forEach(n => {
    const li = el('li', { role: 'treeitem', 'aria-level': level, 'aria-selected': 'false', tabindex: '-1' }); li._n = n;
    const row = el('span', { class: 'me-tree-row' }, el('span', { class: 'me-tree-twist', 'aria-hidden': 'true' }), el('span', { text: n.label }));
    li.append(row);
    if (n.children?.length) { li.setAttribute('aria-expanded', n.open ? 'true' : 'false'); const sub = el('ul', { role: 'group' }); build(n.children, sub, level + 1); li.append(sub); }
    ul.append(li);
  });
  build(nodes, root, 1);
  const all = () => $$('[role=treeitem]', root);
  const visible = () => all().filter(li => { let p = li.parentElement.closest('[role=treeitem]'); while (p) { if (p.getAttribute('aria-expanded') !== 'true') return false; p = p.parentElement.closest('[role=treeitem]'); } return true; });
  const focusItem = li => { all().forEach(x => x.tabIndex = -1); li.tabIndex = 0; li.focus(); };
  const selected = () => all().filter(x => x.getAttribute('aria-selected') === 'true').map(x => x._n);
  const select = li => {
    if (multi) {
      li.setAttribute('aria-selected', String(li.getAttribute('aria-selected') !== 'true'));
      const sel = selected(); o.onSelect?.(sel); fire(root, 'me-select', sel);
    } else {
      all().forEach(x => x.setAttribute('aria-selected', String(x === li)));
      o.onSelect?.(li._n); fire(root, 'me-select', li._n);
    }
  };
  const toggle = (li, on) => { if (li.hasAttribute('aria-expanded')) li.setAttribute('aria-expanded', String(on ?? li.getAttribute('aria-expanded') !== 'true')); };
  let buf = '', bufT = 0;
  (all()[0]).tabIndex = 0;
  root.addEventListener('click', e => { const row = e.target.closest('.me-tree-row'); if (!row) return; const li = row.parentElement; focusItem(li); select(li); toggle(li); });
  root.addEventListener('keydown', e => {
    const li = e.target.closest('[role=treeitem]'); if (!li || li !== e.target) return;
    const v = visible(), i = v.indexOf(li), open = li.getAttribute('aria-expanded');
    const k = {
      ArrowDown: () => v[i + 1] && focusItem(v[i + 1]), ArrowUp: () => v[i - 1] && focusItem(v[i - 1]), Home: () => focusItem(v[0]), End: () => focusItem(v[v.length - 1]),
      [nextKey(e)]: () => open === 'false' ? toggle(li, true) : open === 'true' && focusItem($('[role=treeitem]', li)),
      [prevKey(e)]: () => open === 'true' ? toggle(li, false) : (li.parentElement.closest('[role=treeitem]') && focusItem(li.parentElement.closest('[role=treeitem]'))),
      Enter: () => { select(li); toggle(li); }, ' ': () => { select(li); toggle(li); },
    }[e.key];
    if (k) { e.preventDefault(); buf = ''; clearTimeout(bufT); k(); return; }
    if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      clearTimeout(bufT); buf += e.key.toLowerCase(); bufT = setTimeout(() => { buf = ''; }, 600);
      const find = q => { const st = q.length === 1 ? i + 1 : i; return [...v.slice(st), ...v.slice(0, st)].find(x => x._n.label.toLowerCase().startsWith(q)); };
      let match = find(buf);
      if (!match && buf.length > 1) { buf = e.key.toLowerCase(); match = find(buf); }
      if (match) { e.preventDefault(); focusItem(match); }
    }
  });
  return { select: id => { const li = all().find(x => x._n.id === id); if (li) { select(li); focusItem(li); } }, selected };
}

/* ----------------------------------------------------------------- toolbar */
function toolbar(t) {
  if (t._me) return; t._me = true;
  const items = () => $$('button:not([disabled])', t);
  items().forEach((b, i) => b.tabIndex = i ? -1 : 0);
  t.addEventListener('focusin', e => { if (e.target.matches('button')) items().forEach(b => b.tabIndex = b === e.target ? 0 : -1); });
  t.addEventListener('keydown', e => {
    const it = items(), i = it.indexOf(document.activeElement); if (i < 0) return;
    const n = { [nextKey(e)]: (i + 1) % it.length, [prevKey(e)]: (i - 1 + it.length) % it.length, Home: 0, End: it.length - 1 }[e.key];
    if (n !== undefined) { e.preventDefault(); it[n].focus(); }
  });
}

/* ------------------------------------------------------------------ wizard */
/* root contains ol.me-steps>li, [data-step-panel] sections (in order), [data-back], [data-next]. opts.validate(i) -> bool */
function wizard(root, o = {}) {
  const steps = $$('.me-steps > li', root), panels = $$('[data-step-panel]', root), back = $('[data-back]', root), next = $('[data-next]', root);
  let cur = 0;
  function go(i) {
    cur = Math.max(0, Math.min(steps.length - 1, i));
    steps.forEach((li, j) => {
      li.toggleAttribute('data-done', j < cur); j === cur ? li.setAttribute('aria-current', 'step') : li.removeAttribute('aria-current');
      $('.me-sr', li)?.remove(); if (j < cur) li.prepend(el('span', { class: 'me-sr', text: 'Completed: ' }));
    });
    panels.forEach((p, j) => p.hidden = j !== cur);
    back.disabled = cur === 0; next.textContent = cur === steps.length - 1 ? (o.finishLabel || 'Finish') : 'Next';
    fire(root, 'me-step', cur);
  }
  next.addEventListener('click', () => { if (o.validate && !o.validate(cur)) return; if (cur === steps.length - 1) fire(root, 'me-finish', cur); else go(cur + 1); });
  back.addEventListener('click', () => go(cur - 1));
  go(0); return { go, get step() { return cur; } };
}

/* ------------------------------------------------------------------ scroll */
/* Lit thumb (drag target, shows on hover / scroll) + edge lights (lead on small scrollers and on touch). Native scrolling is never replaced.
   view: the element that scrolls (overflow:auto). It is wrapped in .me-scroll. opts: edges 'auto' | 'on' | 'off', compact (px height under which edges turn on), compactX */
const FOCUSABLE = 'a[href], button, input, select, textarea, summary, [tabindex]:not([tabindex="-1"])';
function scroll(view, o = {}) {
  if (view._meScroll) return view._meScroll;
  const wrap = el('div', { class: 'me-scroll' });
  view.replaceWith(wrap); view.classList.add('me-scroll-view'); wrap.append(view);
  const tr = {}, th = {};
  for (const a of ['y', 'x']) { tr[a] = el('div', { class: 'me-scroll-track', 'data-axis': a, 'aria-hidden': 'true' }); th[a] = el('div', { class: 'me-scroll-thumb' }); tr[a].append(th[a]); wrap.append(tr[a]); }
  for (const e of ['top', 'bottom', 'left', 'right']) wrap.append(el('i', { class: 'me-scroll-edge', 'data-edge': e, 'aria-hidden': 'true' }));
  wrap.append(el('div', { class: 'me-scroll-corner', 'aria-hidden': 'true' }));
  const coarse = matchMedia('(pointer: coarse)');
  const K = { y: { st: 'scrollTop', sz: 'scrollHeight', cl: 'clientHeight', pos: 'top', len: 'height', ptr: 'clientY' }, x: { st: 'scrollLeft', sz: 'scrollWidth', cl: 'clientWidth', pos: 'left', len: 'width', ptr: 'clientX' } };
  const edgesOn = a => o.edges === 'on' || (o.edges !== 'off' && (coarse.matches || view[K[a].cl] <= (a === 'y' ? (o.compact ?? 320) : (o.compactX ?? 480))));
  const trackLen = a => (a === 'y' ? tr.y.clientHeight : tr.x.clientWidth) - 12;
  function layout() {
    if (!view.clientHeight && !view.clientWidth) return;   // not rendered
    const over = { y: view.scrollHeight > view.clientHeight + 1, x: view.scrollWidth > view.clientWidth + 1 };
    wrap.toggleAttribute('data-both', over.x && over.y);
    const more = [];
    for (const a of ['y', 'x']) {
      const k = K[a]; tr[a].hidden = !over[a]; if (!over[a]) continue;
      const max = view[k.sz] - view[k.cl], len = trackLen(a), tl = Math.max(28, len * view[k.cl] / view[k.sz]);
      // scrollLeft is 0 at the start and NEGATIVE going toward the end in RTL; `before` is the distance hidden to the top / left
      const rtl = a === 'x' && getComputedStyle(view).direction === 'rtl', before = rtl ? max + view[k.st] : view[k.st];
      th[a].style[k.len] = tl + 'px'; th[a].style[k.pos] = (6 + (len - tl) * (before / max)) + 'px';
      if (edgesOn(a)) { if (before > 2) more.push(a === 'y' ? 'top' : 'left'); if (max - before > 2) more.push(a === 'y' ? 'bottom' : 'right'); }
    }
    more.length ? wrap.dataset.more = more.join(' ') : wrap.removeAttribute('data-more');
    const scrolls = over.x || over.y;   // a scroller with nothing focusable inside must itself be reachable by keyboard
    if (scrolls && !view.hasAttribute('tabindex') && !view.querySelector(FOCUSABLE)) { view.tabIndex = 0; view.dataset.meTab = ''; }
    else if (!scrolls && view.hasAttribute('data-me-tab')) { view.removeAttribute('tabindex'); delete view.dataset.meTab; }
  }
  let q = 0, idle; const sched = () => { if (!q) q = requestAnimationFrame(() => { q = 0; layout(); }); };
  view.addEventListener('scroll', () => { sched(); wrap.setAttribute('data-active', ''); clearTimeout(idle); idle = setTimeout(() => wrap.removeAttribute('data-active'), 1100); }, { passive: true });
  if (window.ResizeObserver) new ResizeObserver(sched).observe(view);
  new MutationObserver(sched).observe(view, { childList: true, subtree: true, characterData: true });
  coarse.addEventListener?.('change', sched);
  for (const a of ['y', 'x']) {
    const k = K[a]; let start = null;
    th[a].addEventListener('pointerdown', e => { e.preventDefault(); th[a].setPointerCapture(e.pointerId); tr[a].setAttribute('data-drag', ''); start = { p: e[k.ptr], s: view[k.st] }; });
    th[a].addEventListener('pointermove', e => { if (!start) return; view[k.st] = start.s + (e[k.ptr] - start.p) * (view[k.sz] - view[k.cl]) / (trackLen(a) - parseFloat(th[a].style[k.len])); });
    const end = () => { start = null; tr[a].removeAttribute('data-drag'); };
    th[a].addEventListener('pointerup', end); th[a].addEventListener('pointercancel', end);
    tr[a].addEventListener('pointerdown', e => { if (e.target !== tr[a]) return; const p = e[k.ptr] - tr[a].getBoundingClientRect()[k.pos]; view[k.st] += (p < parseFloat(th[a].style[k.pos]) ? -1 : 1) * view[k.cl] * .9; });
  }
  layout();
  return (view._meScroll = { wrap, view, layout });
}

/* ------------------------------------------------------------------- split */
function split(el, o = {}) {
  const btns = $$('button', el);
  const set = c => { btns.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.c === c))); c ? el.dataset.chosen = c : el.removeAttribute('data-chosen'); fire(el, 'me-split', c); o.onChange?.(c); };
  el.addEventListener('click', e => { const b = e.target.closest('button'); if (!b || b.getAttribute('aria-busy') === 'true') return; b.focus({ preventScroll: true });   /* Safari does not focus a clicked button, and Esc is heard on the footer */
    set(b.getAttribute('aria-pressed') === 'true' && !o.sticky ? null : b.dataset.c); });
  el.addEventListener('keydown', e => { if (e.key === 'Escape' && el.dataset.chosen) { e.stopPropagation(); set(null); } });
  return { set, get chosen() { return el.dataset.chosen || null; } };
}

/* ------------------------------------------------------------------- toast */
/* Notch notification hung from the top edge (see .me-toasts in edgelit.css). One at a time: a new
   toast replaces the current one. opts: signal 'ok'|'warn'|'err'|'info', action {label, run},
   ms dwell before the notch-out animation (default 4700; <= 0 or Infinity keeps it until dismissed). */
const TOAST_GLYPH = { ok: '✓', warn: '!', err: '✕' };
function toastHost() {
  let c = $('.me-toasts');
  if (!c) { c = el('div', { class: 'me-toasts', 'aria-live': 'polite' }); document.body.append(c); }
  return c;
}
function toast(msg, o = {}) {
  const c = toastHost(); c.replaceChildren();
  const sig = o.signal || 'info', body = el('div');
  typeof msg === 'string' ? body.textContent = msg : body.append(msg);
  if (o.action) {
    const b = el('button', { type: 'button', class: 'me-toast-act', text: o.action.label });
    b.addEventListener('click', () => { dismiss(); o.action.run?.(); });
    body.append(b);
  }
  const t = el('div', { class: 'me-alert', role: 'status', 'data-signal': sig }, el('span', { class: 'me-glyph', text: TOAST_GLYPH[sig] || 'i' }), body);
  c.append(t);
  let out;
  function dismiss() { if (t.classList.contains('is-out')) return; t.classList.add('is-out'); out = setTimeout(() => t.remove(), 850); }
  const ms = o.ms ?? 4700;
  if (isFinite(ms) && ms > 0) setTimeout(dismiss, ms);
  return dismiss;
}

/* ------------------------------------------------------------------ table */
/* Progressive enhancement for .me-table. A th[data-sort] marks a sortable column — the attribute
   value is the type: 'num' (th.num works too), 'date', anything else = text. Clicking the header's
   button cycles ascending → descending → none; aria-sort tracks it, empty/unparseable cells always
   sort last, and the sort is stable. opts.filter: an input element or selector — case-insensitive
   substring across all cells, with a .me-table-empty row when nothing matches. */
function table(tbl, o = {}) {
  if (tbl._meTable) return tbl._meTable;
  const heads = $$('thead th', tbl), tb = tbl.tBodies[0];
  const sors = heads.filter(th => th.hasAttribute('data-sort'));
  const type = th => th.dataset.sort === 'num' || th.classList.contains('num') ? 'num' : th.dataset.sort === 'date' ? 'date' : 'text';
  const col = th => [...th.parentElement.children].indexOf(th);
  const val = (th, tr) => {
    const t = (tr.children[col(th)]?.textContent || '').trim();
    if (!t) return { e: 1 };
    if (type(th) === 'num') { const n = parseFloat(t.replace(/[^\d.\-]/g, '')); return isNaN(n) ? { e: 1 } : { e: 0, n }; }
    if (type(th) === 'date') { const d = Date.parse(t); return isNaN(d) ? { e: 1 } : { e: 0, n: d }; }
    return { e: 0, s: t };
  };
  let sortTh = null, dir = 1, emptyRow = null;
  function applySort() {
    if (!tb) return;
    const rows = [...tb.rows].filter(r => r !== emptyRow).map((r, i) => ({ r, i: r._mi ?? (r._mi = i), v: sortTh ? val(sortTh, r) : null }));
    rows.sort((a, b) => {
      if (a.v && b.v) {
        if (a.v.e !== b.v.e) return a.v.e - b.v.e;
        if (!a.v.e) { const c = a.v.n !== undefined ? a.v.n - b.v.n : String(a.v.s).localeCompare(String(b.v.s), undefined, { numeric: true, sensitivity: 'base' }); if (c) return c * dir; }
      }
      return a.i - b.i;
    });
    const f = document.createDocumentFragment(); rows.forEach(d => f.append(d.r)); tb.append(f); if (emptyRow) tb.append(emptyRow);
    if (pageSize) { page = 1; applyPage(); }
  }
  if (o.sortable !== false && sors.length) {
    [...tb?.rows || []].forEach((r, i) => r._mi = i);
    sors.forEach(th => {
      th.setAttribute('aria-sort', 'none');
      if (!th.querySelector('button')) { const b = el('button', { type: 'button' }); while (th.firstChild) b.append(th.firstChild); th.append(b); }
    });
    tbl.addEventListener('click', e => {
      const th = e.target.closest('th[data-sort]'); if (!th || !tbl.contains(th)) return;
      const cur = th.getAttribute('aria-sort');
      if (cur === 'descending') { sortTh = null; sors.forEach(h => h.setAttribute('aria-sort', 'none')); applySort(); return; }
      sortTh = th; dir = cur === 'ascending' ? -1 : 1;
      sors.forEach(h => h.setAttribute('aria-sort', h === th ? (dir === 1 ? 'ascending' : 'descending') : 'none'));
      applySort();
    });
  }
  let inp = o.filter;
  if (typeof inp === 'string') inp = $(inp);
  if (!inp) inp = $$('input[data-filter]').find(i => { try { return i.dataset.filter && document.querySelector(i.dataset.filter) === tbl; } catch (_) { return false; } });
  const pageSize = Math.max(0, parseInt(o.pageSize || tbl.dataset.pageSize || 0, 10) || 0);
  let page = 1, pagerEl = null;
  const applyPage = () => {
    if (!tb || !pageSize) return;
    const rows = [...tb.rows].filter(r => r !== emptyRow && !r.dataset.meFiltered);
    const pages = Math.max(1, Math.ceil(rows.length / pageSize));
    if (page > pages) page = pages;
    const start = (page - 1) * pageSize, end = start + pageSize;
    rows.forEach((r, i) => { r.hidden = i < start || i >= end; });
    if (pages <= 1) { if (pagerEl) pagerEl.hidden = true; return; }
    if (!pagerEl) {
      pagerEl = el('nav', { class: 'me-pager', 'aria-label': 'Table pagination' });
      (tbl.closest('.me-table-wrap') || tbl).insertAdjacentElement('afterend', pagerEl);
    }
    pagerEl.hidden = false;
    pagerEl.innerHTML = '';
    const prev = el('button', { type: 'button', text: 'Prev', 'aria-label': 'Previous page' });
    prev.disabled = page <= 1;
    prev.addEventListener('click', () => { if (page > 1) { page--; applyPage(); } });
    pagerEl.append(prev);
    for (let p = 1; p <= pages; p++) {
      const b = el('button', { type: 'button', text: String(p) });
      if (p === page) b.setAttribute('aria-current', 'page');
      b.addEventListener('click', () => { page = p; applyPage(); });
      pagerEl.append(b);
    }
    const next = el('button', { type: 'button', text: 'Next', 'aria-label': 'Next page' });
    next.disabled = page >= pages;
    next.addEventListener('click', () => { if (page < pages) { page++; applyPage(); } });
    pagerEl.append(next);
  };
  if (inp && tb) {
    const applyFilter = () => {
      const q = inp.value.trim().toLowerCase(); let shown = 0;
      for (const r of tb.rows) {
        if (r === emptyRow) continue;
        const hide = !!q && !r.textContent.toLowerCase().includes(q);
        if (hide) r.dataset.meFiltered = '1'; else delete r.dataset.meFiltered;
        r.hidden = hide; if (!hide) shown++;
      }
      if (!shown && q) { if (!emptyRow) { emptyRow = el('tr', {}, el('td', { class: 'me-table-empty', colspan: heads.length || 1, text: 'No matches' })); } tb.append(emptyRow); emptyRow.hidden = false; }
      else if (emptyRow) emptyRow.hidden = true;
      page = 1; applyPage();
    };
    inp.addEventListener('input', applyFilter); applyFilter();
  } else if (pageSize) {
    applyPage();
  }
  const api = { setPage(p) { page = Math.max(1, +p || 1); applyPage(); }, destroy() { pagerEl?.remove(); tbl._meTable = null; } };
  tbl._meTable = api; return api;
}

/* ---------------------------------------------------------------- validate */
/* Field-state helper for the .me-field contract (edgelit.css does the visuals): on failure the
   closest .me-field gets data-signal="err" (hint hides, .me-error-msg shows), the input gets
   aria-invalid and aria-describedby pointing at the message. Valid input clears it live.
   rules: { required, pattern (RegExp|string), min, max, message (string or {rule: text}), onChange(ok) }.
   min/max compare numerically for number-ish values, string length otherwise. */
function validate(input, rules = {}) {
  const field = input.closest('.me-field'), msg = field?.querySelector('.me-error-msg');
  let msgId = msg?.id;
  if (msg && !msgId) { msgId = nid('me-err'); msg.id = msgId; }
  const hint = field?.querySelector('.me-hint');
  const describedby = () => { const ids = [hint?.id, msgId].filter(Boolean); ids.length ? input.setAttribute('aria-describedby', ids.join(' ')) : input.removeAttribute('aria-describedby'); };
  describedby();
  const per = typeof rules.message === 'object' && rules.message !== null ? rules.message : {};
  const MSG = { required: 'This field is required.', pattern: 'Check the format and try again.', min: 'Value is too small.', max: 'Value is too large.' };
  const text = k => typeof rules.message === 'string' ? rules.message : (per[k] || MSG[k]);
  const numeric = () => { const n = +input.value; return input.type === 'number' || (input.value.trim() !== '' && !isNaN(n)) ? n : null; };
  function fail(k) {
    if (field) field.dataset.signal = 'err';
    input.setAttribute('aria-invalid', 'true');
    if (msg) msg.textContent = text(k);
    return k;
  }
  function pass() {
    if (field?.dataset.signal === 'err') delete field.dataset.signal;
    input.removeAttribute('aria-invalid');
    if (msg) msg.textContent = '';
  }
  function check() {
    const v = input.value, t = v.trim(), n = numeric(), pat = rules.pattern && (rules.pattern instanceof RegExp ? rules.pattern : new RegExp(rules.pattern));
    const bad = rules.required && !t ? 'required' : pat && !pat.test(v) ? 'pattern' : n !== null && rules.min != null && n < +rules.min ? 'min' : n !== null && rules.max != null && n > +rules.max ? 'max' : n === null && rules.min != null && t.length < +rules.min ? 'min' : n === null && rules.max != null && t.length > +rules.max ? 'max' : null;
    bad ? fail(bad) : pass();
    rules.onChange?.(!bad);
    fire(input, 'me-validate', { valid: !bad });
    return !bad;
  }
  const onInput = () => { if (input.getAttribute('aria-invalid') === 'true') check(); };   // live-clear once invalid; don't yell on first keystroke
  const onBlur = () => check();
  input.addEventListener('input', onInput); input.addEventListener('blur', onBlur);
  return { check, destroy() { input.removeEventListener('input', onInput); input.removeEventListener('blur', onBlur); pass(); describedby(); } };
}
/* validate.form(form, { name: rules }, { summary?: boolean }) — schema keys are input names;
   check() validates all, optionally renders & focuses a linked role="alert" .me-error-summary, or focuses the first invalid. */
validate.form = (form, schema = {}, opts = {}) => {
  const vs = Object.entries(schema).map(([name, rules]) => { const input = form.elements[name]; return input ? { name, input, v: validate(input, rules) } : null; }).filter(Boolean);
  let sumEl = form.querySelector('.me-error-summary');
  const useSummary = !!(opts.summary || sumEl);
  return {
    check() {
      const bads = [];
      for (const item of vs) { if (!item.v.check()) bads.push(item); }
      if (!bads.length) {
        if (sumEl) { sumEl.hidden = true; sumEl.innerHTML = ''; }
        return true;
      }
      if (useSummary) {
        if (!sumEl) {
          sumEl = el('div', { class: 'me-alert me-error-summary', 'data-signal': 'err', role: 'alert', tabindex: '-1' });
          form.prepend(sumEl);
        }
        sumEl.hidden = false;
        const titleId = nid('me-sum');
        sumEl.setAttribute('aria-labelledby', titleId);
        sumEl.innerHTML = '';
        sumEl.append(el('div', { class: 'me-alert-title', id: titleId, text: `Fix ${bads.length} ${bads.length === 1 ? 'issue' : 'issues'} to continue` }));
        const ul = el('ul');
        for (const { name, input } of bads) {
          if (!input.id) input.id = nid('me-f');
          const msg = input.closest('.me-field')?.querySelector('.me-error-msg')?.textContent || `${name} is invalid`;
          const a = el('a', { href: `#${input.id}`, text: msg });
          a.addEventListener('click', e => { e.preventDefault(); input.focus(); });
          ul.append(el('li', {}, a));
        }
        sumEl.append(ul);
        sumEl.focus();
      } else {
        bads[0].input.focus();
      }
      return false;
    },
    destroy() { vs.forEach(x => x.v.destroy()); if (sumEl) { sumEl.hidden = true; sumEl.innerHTML = ''; } },
  };
};

/* ------------------------------------------------------------------- theme */
/* data-theme on <html> selects a theme: "dark"/"light" plus any preset emitted into dist/tokens.css
   (midnight, paper, contrast, ...). A page declares which ids are valid with data-edgelit-themes="dark light midnight ..."
   (default: dark light). set() persists to localStorage; apply() restores the saved choice when it is a known theme,
   else follows prefers-color-scheme, else dark — a renamed/removed preset can never strand a stored value.
   Declarative hooks (bound in init): [data-theme-toggle] flips light<->dark; [data-theme-group] > [data-theme-value] picks any declared theme. */
const THEME_KEY = 'edgelit-theme';
const theme = {
  themes() { return (document.documentElement.dataset.edgelitThemes || 'dark light').split(/\s+/).filter(Boolean); },
  get() { return document.documentElement.dataset.theme || 'dark'; },
  set(t, persist = true) {
    t = String(t || '').toLowerCase();
    if (!theme.themes().includes(t)) t = matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
    document.documentElement.dataset.theme = t;
    if (persist) try { localStorage.setItem(THEME_KEY, t); } catch (_) {}
    fire(document.documentElement, 'me-theme', t);
    $$('[data-theme-group] [data-theme-value]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.themeValue === t)));
  },
  toggle(persist) { theme.set(theme.get() === 'light' ? 'dark' : 'light', persist !== false); },
  apply() {
    let t = null;
    try { t = localStorage.getItem(THEME_KEY); } catch (_) {}
    if (!theme.themes().includes(t)) t = matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
    theme.set(t, false);
  }
};

function init() {
  $$('[data-me-scroll]').forEach(v => scroll(v, { edges: v.dataset.meScroll || 'auto' }));
  $$('.me-tabs, .me-rail').forEach(tabsOverflow);
  $$('.me-toolbar').forEach(toolbar);
  $$('[data-theme-toggle]').forEach(b => b.addEventListener('click', () => theme.toggle()));
  $$('[data-theme-group]').forEach(g => g.addEventListener('click', e => {
    const b = e.target.closest('[data-theme-value]'); if (b) theme.set(b.dataset.themeValue);
  }));
  $$('[data-theme-group] [data-theme-value]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.themeValue === theme.get())));
}
window.ME = { nextKey, prevKey, icon, chart, bars, pie, fmt, combobox, datepicker, palette, upload, tabsOverflow, tree, toolbar, wizard, split, scroll, toast, table, validate, theme, init };
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
