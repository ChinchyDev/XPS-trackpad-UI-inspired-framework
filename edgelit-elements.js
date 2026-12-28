/* ==========================================================================
   edgelit-elements.js : custom elements over edgelit.js. Load AFTER edgelit.js (and edgelit-icons.js for <me-icon> and the date picker).
   Light DOM on purpose: the framework's CSS and tokens apply as-is, forms see the real inputs, and assistive tech sees ordinary markup.
     <me-icon name="plus" size="lg" flip label="Add">
     <me-chart values="[1,2,3]" labels='["a","b","c"]' unit=" L" axis step spark table label="Water use" caption="...">   (.series = [{name,data,alt}] for several lines)
     <me-bars values="[4,-2,6]" labels='["M","T","W"]' unit="%" axis stacked table caption="...">                         (.series = [{name,data,signal}])
     <me-pie slices='[{"name":"Media","value":48,"signal":"ok"}]' donut unit="%" table caption="...">                    (.slices = [{name,value,signal,alt}])
     <me-scroll edges="auto|on|off" style="height:240px">...</me-scroll>
     <me-date label="Due" name="due" value="2026-11-10" min="2026-11-01" time hint="...">
     <me-combobox label="Crop" name="crop" options='["Tomato","Kale"]' multi custom value='["Kale"]'>
     <me-switch label="Auto mode" name="auto" checked>
     <me-toast signal="warn" sticky>Saved for later.</me-toast>
     <me-dialog label="Add bed" signal="err" lit="t r l">…fields…<span slot="footer"><button data-c="l">Save</button><button data-c="r">Cancel</button></span></me-dialog>
     <me-drawer label="Filters" side="end" open>…filters…</me-drawer>
     <me-data-table label="Orders" sortable filterable><table class="me-table">…</table></me-data-table>
   Attributes and properties both work (change an attribute and the element re-renders). Events bubble: input / change (date, combobox), change (switch).
   React: no wrapper is needed. React 19 passes props to custom elements as properties and listens with onChange; for older React set properties through a ref.
   ========================================================================== */
(() => {
'use strict';
if (!window.ME) { console.error('edgelit-elements.js needs edgelit.js first'); return; }
const define = (name, cls) => { if (!customElements.get(name)) customElements.define(name, cls); };
let uid = 0; const nid = p => `${p}-${++uid}`;
const json = (v, fb) => { if (v == null || v === '') return fb; try { return JSON.parse(v); } catch (_) { return fb; } };
const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const soon = (el, fn) => { if (el._q) return; el._q = Promise.resolve().then(() => { el._q = 0; if (el.isConnected) fn(); }); };   // coalesce several attribute changes into one render

/** Base: re-render when an observed attribute changes. */
class MeBase extends HTMLElement {
  connectedCallback() { this.render(); }
  attributeChangedCallback(n, o, v) { if (o !== v && this.isConnected && this._ready) soon(this, () => this.render()); }
}

/* ---- <me-icon> ---- */
class MeIcon extends MeBase {
  static observedAttributes = ['name', 'size', 'flip', 'label'];
  render() {
    this._ready = true;
    const label = this.getAttribute('label');
    this.innerHTML = ME.icon(this.getAttribute('name') || 'help', this.getAttribute('size') || '', this.hasAttribute('flip'));
    const svg = this.firstElementChild;
    if (label) { svg.removeAttribute('aria-hidden'); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', label); }
  }
}

/* ---- <me-chart> ---- */
class MeChart extends MeBase {
  static observedAttributes = ['values', 'labels', 'unit', 'min', 'max', 'axis', 'step', 'spark', 'table', 'no-area', 'legend', 'caption', 'label', 'empty'];
  get series() { return this._series ?? json(this.getAttribute('values'), []); }
  set series(v) { this._series = v; if (this.isConnected) this.render(); }
  render() {
    this._ready = true;
    const n = k => (this.hasAttribute(k) ? +this.getAttribute(k) : undefined), b = k => this.hasAttribute(k);
    const spark = b('spark');
    this.classList.toggle('me-spark', spark);
    ME.chart(this, this.series, { labels: json(this.getAttribute('labels'), undefined), unit: this.getAttribute('unit') || '', min: n('min'), max: n('max'), axis: b('axis'), step: b('step'), spark, table: b('table'), area: b('no-area') ? false : undefined, legend: this.getAttribute('legend') === 'false' ? false : undefined, caption: this.getAttribute('caption') || undefined, empty: this.getAttribute('empty') || undefined });
    if (!b('table')) { const l = this.getAttribute('label'); if (l) { this.setAttribute('role', 'img'); this.setAttribute('aria-label', l); } }
  }
}

/* ---- <me-bars> ---- */
class MeBars extends MeBase {
  static observedAttributes = ['values', 'labels', 'unit', 'stacked', 'min', 'max', 'axis', 'legend', 'table', 'caption', 'empty'];
  get series() { return this._series ?? json(this.getAttribute('values'), []); }
  set series(v) { this._series = v; if (this.isConnected) this.render(); }
  render() {
    this._ready = true;
    const n = k => (this.hasAttribute(k) ? +this.getAttribute(k) : undefined), b = k => this.hasAttribute(k);
    ME.bars(this, this.series, { labels: json(this.getAttribute('labels'), undefined), unit: this.getAttribute('unit') || '', stacked: b('stacked'), min: n('min'), max: n('max'), axis: b('axis'), legend: this.getAttribute('legend') === 'false' ? false : undefined, table: b('table'), caption: this.getAttribute('caption') || undefined, empty: this.getAttribute('empty') || undefined });
  }
}

/* ---- <me-pie> ---- */
class MePie extends MeBase {
  static observedAttributes = ['slices', 'donut', 'unit', 'legend', 'table', 'caption', 'empty'];
  get slices() { return this._slices ?? json(this.getAttribute('slices'), []); }
  set slices(v) { this._slices = v; if (this.isConnected) this.render(); }
  render() {
    this._ready = true;
    const b = k => this.hasAttribute(k);
    ME.pie(this, this.slices, { donut: b('donut'), unit: this.getAttribute('unit') || '', legend: this.getAttribute('legend') === 'false' ? false : undefined, table: b('table'), caption: this.getAttribute('caption') || undefined, empty: this.getAttribute('empty') || undefined });
  }
}

/* ---- <me-scroll> ---- */
class MeScroll extends HTMLElement {
  connectedCallback() { if (this._init) return; this._init = true; ME.scroll(this, { edges: this.getAttribute('edges') || 'auto' }); }
}

/* ---- field helpers ---- */
function field(host, { label, hint, inputAttrs = '' }) {
  const id = nid('me-f');
  host.innerHTML = `<div class="me-field"><label class="me-label" for="${id}">${esc(label || '')}</label><div class="me-anchor"><input id="${id}" ${inputAttrs}></div>${hint ? `<span class="me-hint" id="${id}-h">${esc(hint)}</span>` : ''}</div>`;
  const input = host.querySelector('input'); if (hint) input.setAttribute('aria-describedby', `${id}-h`);
  return input;
}

/* ---- <me-date> ---- */
class MeDate extends MeBase {
  static observedAttributes = ['label', 'name', 'value', 'min', 'max', 'time', 'placeholder', 'hint', 'disabled', 'required'];
  get value() { return this._input ? this._input.value : this.getAttribute('value') || ''; }
  set value(v) { if (this._input) { this._input.value = v; this._input.dispatchEvent(new Event('change', { bubbles: true })); } else this.setAttribute('value', v); }
  get date() { return this._input?.me?.date ?? null; }
  render() {
    this._ready = true; const keep = this._input ? this._input.value : this.getAttribute('value') || '', time = this.hasAttribute('time');
    const a = n => this.hasAttribute(n) ? `${n}="${esc(this.getAttribute(n))}"` : '';
    const input = field(this, { label: this.getAttribute('label'), hint: this.getAttribute('hint'), inputAttrs: `${a('name')} ${a('required')} ${a('disabled')} inputmode="numeric" placeholder="${esc(this.getAttribute('placeholder') || (time ? 'YYYY-MM-DD HH:MM' : 'YYYY-MM-DD'))}" value="${esc(keep)}" autocomplete="off"` });
    this._input = input; ME.datepicker(input, { time, min: this.getAttribute('min') || undefined, max: this.getAttribute('max') || undefined });
  }
}

/* ---- <me-combobox> ---- */
class MeCombobox extends MeBase {
  static observedAttributes = ['label', 'name', 'options', 'multi', 'custom', 'placeholder', 'hint'];
  get options() { return this._options ?? json(this.getAttribute('options'), []); }
  set options(v) { this._options = v; if (this.isConnected) this.render(); }
  get value() { return this._api ? this._api.value : (this.hasAttribute('multi') ? json(this.getAttribute('value'), []) : this.getAttribute('value') || ''); }
  set value(v) { this._pending = v; if (this._api) this._api.set(v); }
  render() {
    this._ready = true; const multi = this.hasAttribute('multi'), name = this.getAttribute('name');
    const initial = this._pending ?? (this._api ? this._api.value : (multi ? json(this.getAttribute('value'), []) : this.getAttribute('value') || ''));
    const input = field(this, { label: this.getAttribute('label'), hint: this.getAttribute('hint'), inputAttrs: `placeholder="${esc(this.getAttribute('placeholder') || '')}" ${!multi && name ? `name="${esc(name)}"` : ''}` });
    if (!multi && initial) input.value = initial;
    const hidden = () => { this.querySelectorAll('input[type=hidden]').forEach(h => h.remove()); if (multi && name) for (const v of this._api.value) { const h = document.createElement('input'); h.type = 'hidden'; h.name = name; h.value = v; this.append(h); } };
    this._api = ME.combobox(input, { options: this.options, multi, custom: this.hasAttribute('custom'), value: multi ? (Array.isArray(initial) ? initial : []) : undefined, onChange: () => { hidden(); this.dispatchEvent(new Event('change', { bubbles: true })); } });
    if (multi) hidden();
    this._input = input;
  }
}

/* ---- <me-toast> ---- */
/* Declarative notch toast: on connect the element itself becomes the .me-alert and moves into the
   .me-toasts stack (created if missing). signal="ok|warn|err|info", sticky keeps it until removed,
   ms sets the dwell (default 4700). Changing signal re-colours the live toast. */
class MeToast extends MeBase {
  static observedAttributes = ['signal'];
  render() { this._ready = true; this._sync(); }
  connectedCallback() {
    super.connectedCallback();
    if (this._toast) return; this._toast = true;
    let c = document.querySelector('.me-toasts');
    if (!c) { c = document.createElement('div'); c.className = 'me-toasts'; c.setAttribute('aria-live', 'polite'); document.body.append(c); }
    this._sync();
    c.append(this);
    if (!this.hasAttribute('sticky')) {
      const ms = +(this.getAttribute('ms') || 4700);
      if (isFinite(ms) && ms > 0) setTimeout(() => { this.classList.add('is-out'); setTimeout(() => { this.hidden = true; }, 850); }, ms);
    }
  }
  _sync() {
    const sig = this.getAttribute('signal') || 'info';
    this.classList.add('me-alert'); this.setAttribute('role', 'status'); this.dataset.signal = sig;
    const glyph = this.querySelector(':scope > .me-glyph') || document.createElement('span');
    glyph.className = 'me-glyph'; glyph.textContent = { ok: '✓', warn: '!', err: '✕' }[sig] || 'i';
    if (!glyph.isConnected) {
      const body = document.createElement('div'); body.append(...this.childNodes);
      this.replaceChildren(glyph, body);
    }
  }
}

/* ---- overlay shell shared by <me-dialog> and <me-drawer> ----
   Light DOM: the host's children become the scrollable body; a child marked slot="footer"
   (or data-footer) donates its buttons to the .me-split action footer. The inner <dialog>
   does the modal/top-layer work; 'close' is re-fired on the host so it bubbles. */
function overlayBuild(host, cls) {
  const dlg = document.createElement('dialog');
  const labelId = nid('me-ov');
  dlg.className = cls; dlg.setAttribute('aria-labelledby', labelId);
  dlg.innerHTML = `<div class="me-modal-head"><span class="me-title" id="${labelId}"></span><button type="button" class="me-btn me-btn--ghost me-btn--icon" aria-label="Close">${ME.icon('close')}</button></div><div class="me-modal-body me-stack" data-me-scroll></div>`;
  const body = dlg.querySelector('.me-modal-body'), foot = host.querySelector('[slot="footer"], [data-footer]');
  [...host.childNodes].forEach(n => { if (n !== foot) body.append(n); });
  if (foot) {
    const split = document.createElement('div'); split.className = 'me-split';
    [...foot.childNodes].forEach(n => split.append(n));
    [...split.querySelectorAll('button')].forEach((b, i) => { if (!b.dataset.c) b.dataset.c = i === 0 ? 'l' : 'r'; });
    dlg.append(split); foot.remove(); ME.split(split);
  }
  dlg.querySelector('[aria-label="Close"]').addEventListener('click', () => host.close());
  host.append(dlg);
  ME.scroll(body, { edges: 'off' });
  return dlg;
}
const refire = (host, dlg, ev) => dlg.addEventListener(ev, () => host.dispatchEvent(new CustomEvent(ev, { bubbles: true })));

/* WebKit does not focus <button> on mouse click — mousedown blurs to <body>. Track the last pointerdown on a
   focusable element so overlays can still find their invoker and return focus to it on close. */
let pointerInvoker = null;
document.addEventListener('pointerdown', e => {
  const t = e.target && e.target.closest ? e.target.closest('a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"])') : null;
  pointerInvoker = t && t.isConnected ? t : null;
}, true);

/* ---- <me-dialog> ---- */
/* <me-dialog label="Add bed" signal="err" lit="t r l">…fields…<span slot="footer"><button data-c="l">Save</button><button data-c="r">Cancel</button></span></me-dialog>
   showModal()/close()/open proxy the inner dialog; the split footer is wired to ME.split automatically. */
class MeDialog extends HTMLElement {
  static observedAttributes = ['label', 'signal', 'lit'];
  connectedCallback() { if (this._init) return; this._init = true; this._dlg = overlayBuild(this, 'me-modal'); this._sync(); refire(this, this._dlg, 'close'); refire(this, this._dlg, 'cancel'); }
  attributeChangedCallback(n, o, v) { if (o !== v && this._dlg) this._sync(); }
  _sync() {
    const d = this._dlg, label = this.getAttribute('label');
    d.querySelector('.me-title').textContent = label || '';
    label ? d.setAttribute('aria-label', label) : d.removeAttribute('aria-label');
    for (const k of ['signal', 'lit']) { const v = this.getAttribute(k); v == null ? delete d.dataset[k] : d.dataset[k] = v; }
    const lit = this.getAttribute('lit'); lit ? d.classList.add('me-lit') : d.classList.remove('me-lit');
  }
  _ensure() { if (!this._dlg) { this._init = true; this._dlg = overlayBuild(this, 'me-modal'); this._sync(); refire(this, this._dlg, 'close'); refire(this, this._dlg, 'cancel'); } }
  get open() { return !!this._dlg?.open; }
  showModal() { this._ensure(); this._dlg.showModal(); }
  show() { this._ensure(); this._dlg.show(); }
  close() { this._dlg?.close(); }
}

/* ---- <me-drawer> ---- */
/* <me-drawer label="Filters" side="end|start" open signal="…">…</me-drawer> — non-modal dialog docked
   to the inline end (default) or start. Focus moves inside on open and returns to the invoker on close. */
class MeDrawer extends HTMLElement {
  static observedAttributes = ['label', 'signal', 'side', 'open'];
  connectedCallback() {
    if (this._init) return; this._init = true;
    this._dlg = overlayBuild(this, 'me-drawer'); this._sync();
    refire(this, this._dlg, 'close'); refire(this, this._dlg, 'cancel');
    this._dlg.addEventListener('close', () => { this._invoker?.focus({ preventScroll: true }); this._invoker = null; });
    this._dlg.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); this.close(); } });   // non-modal dialogs get no native Esc
    this._dlg.addEventListener('click', e => { if (this.hasAttribute('modal') && e.target === this._dlg) this.close(); });
    if (this.hasAttribute('open')) this.show();
  }
  attributeChangedCallback(n, o, v) {
    if (o === v || !this.isConnected) return;
    if (n === 'open') { v === null ? this.close() : this.show(); return; }
    if (this._dlg) this._sync();
  }
  _sync() {
    const d = this._dlg, label = this.getAttribute('label');
    d.querySelector('.me-title').textContent = label || '';
    label ? d.setAttribute('aria-label', label) : d.removeAttribute('aria-label');
    if (this.getAttribute('signal')) d.dataset.signal = this.getAttribute('signal'); else delete d.dataset.signal;
    const side = this.getAttribute('side') === 'start' ? 'start' : 'end';
    d.dataset.side = side; d.tabIndex = -1;
    const rtl = getComputedStyle(this).direction === 'rtl';
    d.classList.add('me-lit'); d.dataset.lit = (side === 'end') !== rtl ? 'l' : 'r';   // edge facing the content
  }
  show() {
    if (!this._dlg || this._dlg.open) return;
    this._invoker = document.activeElement === document.body ? (pointerInvoker && pointerInvoker.isConnected ? pointerInvoker : null) : document.activeElement;
    this.hasAttribute('modal') ? this._dlg.showModal() : this._dlg.show();
    const f = this._dlg.querySelector('a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"])');
    (f || this._dlg).focus({ preventScroll: true });
  }
  close() { this._dlg?.close(); }
  get open() { return !!this._dlg?.open; }
  set open(v) { v ? this.show() : this.close(); }
}

/* ---- <me-data-table> ---- */
/* <me-data-table label="Orders" sortable filterable>…<table class="me-table">…</table></me-data-table>
   Sugar over ME.table: the authored table stays a real table (AT, print, forms all work).
   filterable prepends a search input; label names the group. */
class MeDataTable extends HTMLElement {
  connectedCallback() {
    if (this._init) return; this._init = true;
    const table = this.querySelector('table');
    if (!table) return;
    const label = this.getAttribute('label');
    if (label) { this.setAttribute('role', 'group'); this.setAttribute('aria-label', label); table.setAttribute('aria-label', label); }
    let filter = null;
    if (this.hasAttribute('filterable')) {
      const anchor = document.createElement('div'); anchor.className = 'me-anchor';
      filter = document.createElement('input'); filter.type = 'search';
      filter.placeholder = this.getAttribute('filter-placeholder') || 'Filter…';
      filter.setAttribute('aria-label', label ? `Filter ${label}` : 'Filter table');
      anchor.append(filter);
      (table.closest('.me-table-wrap') || table).insertAdjacentElement('beforebegin', anchor);
    }
    const pageSize = parseInt(this.getAttribute('page-size') || '0', 10) || 0;
    ME.table(table, { filter, pageSize });
  }
}

/* ---- <me-switch> ---- */
class MeSwitch extends MeBase {
  static observedAttributes = ['label', 'name', 'checked', 'disabled'];
  get checked() { return this._on ?? this.hasAttribute('checked'); }
  set checked(v) { this._on = !!v; if (this.isConnected) this._sync(); }
  render() {
    this._ready = true; if (this._on === undefined) this._on = this.hasAttribute('checked');
    const id = nid('me-sw');
    this.innerHTML = `<span class="me-row" style="gap:8px"><span class="me-label" id="${id}">${esc(this.getAttribute('label') || '')}</span><button type="button" class="me-switch" role="switch" aria-labelledby="${id}"${this.hasAttribute('disabled') ? ' disabled' : ''}></button></span>${this.getAttribute('name') ? `<input type="hidden" name="${esc(this.getAttribute('name'))}">` : ''}`;
    this._btn = this.querySelector('button'); this._hid = this.querySelector('input');
    this._btn.addEventListener('click', () => { this._on = !this._on; this._sync(); this.dispatchEvent(new Event('change', { bubbles: true })); });
    this._sync();
  }
  _sync() { this._btn.setAttribute('aria-checked', String(this._on)); if (this._hid) { this._hid.value = 'on'; this._hid.disabled = !this._on; } }
}

define('me-icon', MeIcon); define('me-chart', MeChart); define('me-bars', MeBars); define('me-pie', MePie); define('me-scroll', MeScroll);
define('me-date', MeDate); define('me-combobox', MeCombobox); define('me-switch', MeSwitch); define('me-toast', MeToast);
define('me-dialog', MeDialog); define('me-drawer', MeDrawer); define('me-data-table', MeDataTable);
window.ME.elements = ['me-icon', 'me-chart', 'me-bars', 'me-pie', 'me-scroll', 'me-date', 'me-combobox', 'me-switch', 'me-toast', 'me-dialog', 'me-drawer', 'me-data-table'];
})();
