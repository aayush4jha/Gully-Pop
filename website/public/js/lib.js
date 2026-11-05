/* Shared storefront helpers: data, API, cart, artwork sprite, UI bits. */
export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const inr = (n) => '₹' + Math.round(Number(n) || 0).toLocaleString('en-IN');
const GP = () => window.GP;

/* ---------- store data ---------- */
export const S = { config: null, products: [], byId: {}, bySlug: {}, buildBox: null };
export async function api(path, opts = {}) {
  const res = await fetch(path, { method: opts.method || (opts.body ? 'POST' : 'GET'), headers: { 'Content-Type': 'application/json' }, body: opts.body ? JSON.stringify(opts.body) : undefined });
  let data = null;
  try { data = await res.json(); } catch (e) { /* empty body */ }
  if (!res.ok) {
    const err = new Error((data && (data.message || data.error)) || `Something went wrong (${res.status}).`);
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}
export async function loadStore() {
  const [config, cat] = await Promise.all([api('/api/config'), api('/api/products')]);
  S.config = config;
  S.products = cat.products;
  S.buildBox = cat.buildBox;
  S.products.forEach((p) => { S.byId[p.id] = p; S.bySlug[p.slug] = p; });
}
export const flavourOf = (p) => (p && p.flavourId && GP().flavour(p.flavourId)) || null;
export const colourOf = (p) => {
  if (!p) return '#FFE81A';
  if (p.type === 'raw') return '#F5EDDC';
  if (p.type === 'combo') return '#FF3E8F';
  return flavourOf(p).bg;
};
export const fromPrice = (p) => Math.min(...p.variants.map((v) => v.price));
export const perPack = (v) => Math.round(v.price / (v.packs || 1));

/* ---------- cart (localStorage) ---------- */
const KEY = 'gp-cart-v1';
const read = () => { try { const v = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(v) ? v : []; } catch (e) { return []; } };
export const lineKey = (l) => l.productId === 'build-box'
  ? `bb|${l.size}|${Object.keys(l.picks).sort().map((k) => k + l.picks[k]).join(',')}`
  : `${l.productId}|${l.variantId}`;
export const cart = {
  lines: read(),
  subs: new Set(),
  save() {
    try { localStorage.setItem(KEY, JSON.stringify(this.lines)); } catch (e) { /* private mode */ }
    this.subs.forEach((f) => f());
  },
  add(line) {
    const k = lineKey(line), max = (S.config && S.config.maxQtyPerLine) || 20;
    const hit = this.lines.find((l) => lineKey(l) === k);
    if (hit) hit.qty = Math.min(max, hit.qty + (line.qty || 1));
    else this.lines.push({ ...line, qty: Math.min(max, line.qty || 1) });
    this.save();
  },
  setQty(k, q) {
    const l = this.lines.find((x) => lineKey(x) === k);
    if (!l) return;
    if (q <= 0) this.lines = this.lines.filter((x) => x !== l);
    else l.qty = Math.min((S.config && S.config.maxQtyPerLine) || 20, q);
    this.save();
  },
  remove(k) { this.lines = this.lines.filter((x) => lineKey(x) !== k); this.save(); },
  clear() { this.lines = []; this.save(); },
  count() { return this.lines.reduce((n, l) => n + l.qty, 0); },
  /* instant client estimate; the server quote is the source of truth at checkout */
  estimate() {
    return this.lines.reduce((sum, l) => {
      if (l.productId === 'build-box') {
        const sz = S.buildBox && S.buildBox.sizes.find((s) => s.size === l.size);
        return sum + (sz ? sz.size * sz.pricePerPack * l.qty : 0);
      }
      const p = S.byId[l.productId], v = p && p.variants.find((x) => x.id === l.variantId);
      return sum + (v ? v.price * l.qty : 0);
    }, 0);
  },
  items() { return this.lines.map((l) => (l.productId === 'build-box' ? { productId: 'build-box', size: l.size, picks: l.picks, qty: l.qty } : { productId: l.productId, variantId: l.variantId, qty: l.qty })); },
};
export const describeLine = (l) => {
  if (l.productId === 'build-box') {
    const names = Object.entries(l.picks).map(([k, n]) => `${n}× ${S.byId[k] ? S.byId[k].name : k}`).join(', ');
    return { name: `Build Your Box · ${l.size}`, meta: names, colour: '#FFE81A', art: boxIcon(l) };
  }
  const p = S.byId[l.productId], v = p && p.variants.find((x) => x.id === l.variantId);
  if (!p || !v) return { name: 'Unavailable item', meta: '', colour: '#ddd', art: '' };
  return { name: p.name, meta: `${v.label} · ${v.weight}`, colour: colourOf(p), art: packArt(p, { thumb: true }) };
};

/* ---------- artwork: one hidden sprite, cheap <use> clones everywhere ---------- */
let sprited = false;
export function ensureSprite() {
  if (sprited) return;
  sprited = true;
  const g = GP();
  let defs = '';
  g.F.forEach((f) => (defs += `<g id="pk-${f.id}">${g.pouchFlavour(f, {})}</g>`));
  defs += `<g id="pk-raw">${g.pouch(g.rawFront())}</g>`;
  g.MASCOT_IDS.forEach((m) => (defs += `<g id="mc-${m}">${g.mascot(m)}</g>`));
  defs += `<g id="ic-puff">${g.puffO(100, 100, 80)}</g>`;
  // gang box: five pouches fanned
  // outer packs at the back, centre pack in front, so every flavour shows
  const fan = [['classic', -16, 40, 120], ['mint', 16, 496, 120], ['peri', -8, 154, 80], ['cream', 8, 382, 80], ['cheese', 0, 268, 50]];
  defs += `<g id="pk-gang">${fan.map(([k, r, x, y]) => `<g transform="translate(${x} ${y}) rotate(${r} 112 160) scale(.7)"><use href="#pk-${k}"/></g>`).join('')}</g>`;
  document.body.insertAdjacentHTML('afterbegin', g.defs() + `<svg width="0" height="0" style="position:absolute;width:0;height:0;overflow:hidden" aria-hidden="true" focusable="false"><defs>${defs}</defs></svg>`);
}
export const use = (id, w, h, label, cls = '') =>
  `<svg viewBox="0 0 ${w} ${h}" class="${cls}"${label ? ` role="img" aria-label="${esc(label)}"` : ' aria-hidden="true"'}><use href="#${id}"/></svg>`;
export function packArt(p, o = {}) {
  if (p.type === 'combo') return use('pk-gang', 760, 560, o.thumb ? '' : `${p.name}: all five flavour packs`, o.cls || 'pk');
  if (p.type === 'raw') return use('pk-raw', 320, 456, o.thumb ? '' : `${p.name} pack`, o.cls || 'pk');
  return use(`pk-${p.flavourId}`, 320, 456, o.thumb ? '' : `${p.name} pack`, o.cls || 'pk');
}
export const mascotArt = (id, label, cls = '') => use(`mc-${id}`, 240, 300, label, cls);
export function boxIcon(l) {
  const ids = [];
  Object.entries(l.picks).forEach(([k, n]) => { for (let i = 0; i < n; i++) ids.push(k); });
  const cols = Math.ceil(Math.sqrt(ids.length)), s = 100 / cols;
  return `<svg viewBox="0 0 100 100" aria-hidden="true">${ids.map((k, i) => `<rect x="${(i % cols) * s + 2}" y="${Math.floor(i / cols) * s + 2}" width="${s - 4}" height="${s - 4}" rx="4" fill="${colourOf(S.byId[k])}" stroke="#15111A" stroke-width="2.5"/>`).join('')}</svg>`;
}
export const svg = (w, h, inner, label) => window.GP.svg(w, h, inner, label ? { label } : {});

/* ---------- small UI ---------- */
let toastT;
export function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastT);
  toastT = setTimeout(() => t.classList.remove('show'), 2600);
}
let modalClose = null;
export function openModal(html, onClose) {
  const w = $('#modal');
  w.innerHTML = `<div class="modal" role="dialog" aria-modal="true">${html}</div>`;
  w.hidden = false;
  document.body.classList.add('lock');
  modalClose = onClose || null;
  const first = w.querySelector('button, input, a');
  if (first) first.focus();
  return w.firstElementChild;
}
export function closeModal() {
  const w = $('#modal');
  w.hidden = true;
  w.innerHTML = '';
  document.body.classList.remove('lock');
  const f = modalClose;
  modalClose = null;
  if (f) f();
}
export function stepper(value, min, max, label, cls = '') {
  return `<div class="stepper ${cls}" role="group" aria-label="${esc(label)}"><button type="button" data-step="-1" aria-label="Decrease"${value <= min ? ' disabled' : ''}>−</button><output aria-live="polite">${value}</output><button type="button" data-step="1" aria-label="Increase"${value >= max ? ' disabled' : ''}>+</button></div>`;
}

/* ---------- routing hooks ---------- */
export const nav = { go: (path) => { location.href = path; } };
const leaving = [];
export const onLeave = (fn) => leaving.push(fn);
export const runLeave = () => { while (leaving.length) { try { leaving.pop()(); } catch (e) { /* ignore */ } } };
export function setMeta(title, desc) {
  document.title = title ? `${title} · GULLY POP` : 'GULLY POP · Makhana with Phool Attitude';
  if (desc) { const m = $('meta[name="description"]'); if (m) m.setAttribute('content', desc); }
}
export const INDIAN_STATES = ['Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka', 'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal', 'Andaman and Nicobar Islands', 'Chandigarh', 'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Jammu and Kashmir', 'Ladakh', 'Lakshadweep', 'Puducherry'];
export const igHandle = () => (S.config && S.config.contact && S.config.contact.instagram) || '@gullypop.in';
export const igLink = () => { const h = igHandle(); return `<a href="https://www.instagram.com/${encodeURIComponent(h.replace(/^@/, ''))}/" target="_blank" rel="noopener">${esc(h)}</a>`; };
export const validPin = (p) => /^[1-9][0-9]{5}$/.test(p) && !((S.config && S.config.blockedPincodePrefixes) || []).some((x) => p.startsWith(x));
