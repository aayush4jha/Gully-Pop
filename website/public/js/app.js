/* GULLY POP storefront: boot, router, header/footer, cart drawer. */
import { $, $$, esc, inr, S, cart, lineKey, describeLine, ensureSprite, loadStore, toast, nav, runLeave, stepper, closeModal } from './lib.js';
import * as P from './pages.js';
import * as CO from './checkout.js';

const routes = [
  [/^\/$/, P.home],
  [/^\/shop(?:\/(flavours|raw|combos))?\/?$/, P.shop],
  [/^\/product\/([\w-]+)\/?$/, P.product],
  [/^\/build-your-box\/?$/, P.buildBox],
  [/^\/quiz\/?$/, P.quiz],
  [/^\/our-story\/?$/, P.story],
  [/^\/faq\/?$/, P.faq],
  [/^\/contact\/?$/, P.contact],
  [/^\/policies\/(shipping|returns|privacy|terms)\/?$/, P.policy],
  [/^\/cart\/?$/, CO.cartPage],
  [/^\/checkout\/?$/, CO.checkout],
  [/^\/order\/([\w-]+)\/?$/, CO.order],
  [/^\/track\/?$/, CO.track],
];

async function render(push) {
  runLeave();
  closeMenu();
  closeDrawer(true);
  const main = $('#main');
  const path = location.pathname;
  let view = P.notFound, m = [];
  for (const [re, fn] of routes) { const hit = path.match(re); if (hit) { view = fn; m = hit; break; } }
  main.innerHTML = '';
  try {
    await view(main, m, new URLSearchParams(location.search));
  } catch (e) {
    console.error(e);
    main.innerHTML = `<section class="wrap sec"><h1 class="h2">Something broke.</h1><p class="lede">${esc(e.message)}</p><p><a class="btn" href="/">Back home</a></p></section>`;
  }
  $$('.nav a').forEach((a) => { if (path.startsWith(a.getAttribute('href'))) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  if (push !== 'pop') {
    if (location.hash) { const t = document.getElementById(location.hash.slice(1)); if (t) t.scrollIntoView(); }
    else window.scrollTo(0, 0);
    main.focus({ preventScroll: true });
  }
}
nav.go = (path, replace) => {
  if (replace) history.replaceState({}, '', path); else history.pushState({}, '', path);
  render();
};
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href]');
  if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const href = a.getAttribute('href');
  if (!href.startsWith('/') || href.startsWith('//') || a.target || a.hasAttribute('download') || href.startsWith('/api/') || href === '/admin') return;
  const url = new URL(href, location.origin);
  e.preventDefault();
  if (url.pathname === location.pathname && url.search === location.search && url.hash) { const t = document.getElementById(url.hash.slice(1)); if (t) t.scrollIntoView({ behavior: 'smooth' }); history.replaceState({}, '', href); return; }
  nav.go(url.pathname + url.search + url.hash);
});
window.addEventListener('popstate', () => render('pop'));

/* ---------- chrome ---------- */
function chrome() {
  const C = S.config, G = window.GP;
  $('#brandLogo').innerHTML = G.logoSVG('compact', { label: 'GULLY POP' });
  const bits = [`FREE SHIPPING OVER ${inr(C.freeShippingThreshold)}`, 'POP KARO!', 'MAKHANA FROM DARBHANGA, BIHAR', C.cod && C.cod.enabled ? 'CASH ON DELIVERY AVAILABLE' : 'UPI · CARDS · NETBANKING', '5 FLAVOURS · 5 CHARACTERS', 'PHOOL ATTITUDE'];
  const run = bits.map((b) => `<span>${esc(b)}</span><span aria-hidden="true">✦</span>`).join('');
  $('#announce').innerHTML = `${C.demo ? '<div class="demo-flag">PREVIEW STORE · SAMPLE PRICES · NO REAL ORDERS OR PAYMENTS</div>' : ''}<div class="marq" aria-label="${esc(bits.join(' · '))}"><span class="sr">${esc(bits.join(' · '))}</span>${run}${run.replace(/<span>/g, '<span aria-hidden="true">')}</div>`;
  const ct = C.contact || {}, lg = C.legal || {};
  $('#footer').innerHTML = `<div class="wrap">
    <div class="ftr-top">
      <div class="ftr-brand"><div class="logo">${G.logoSVG('primary', { label: 'GULLY POP' })}</div><p>Roasted makhana from Darbhanga, Bihar, with <b>phool attitude</b>.</p><p class="pix" style="color:var(--green)">${esc(ct.instagram || '@gullypop')}</p></div>
      <div><h3>SHOP</h3><ul><li><a href="/shop">All products</a></li><li><a href="/shop/flavours">Flavours</a></li><li><a href="/product/raw-makhana">Raw makhana</a></li><li><a href="/product/gully-gang-box">Gully Gang Box</a></li><li><a href="/build-your-box">Build a box</a></li><li><a href="/quiz">Flavour quiz</a></li></ul></div>
      <div><h3>HELP</h3><ul><li><a href="/track">Track your order</a></li><li><a href="/policies/shipping">Shipping</a></li><li><a href="/policies/returns">Returns &amp; refunds</a></li><li><a href="/faq">FAQ</a></li><li><a href="/contact">Contact us</a></li></ul></div>
      <div><h3>GULLY POP</h3><ul><li><a href="/our-story">Our story</a></li><li><a href="/contact?topic=wholesale">Wholesale &amp; gifting</a></li><li><a href="/policies/privacy">Privacy policy</a></li><li><a href="/policies/terms">Terms of use</a></li></ul>
        <p style="margin-top:14px;font-size:14px">${esc(ct.email || '')}<br>${esc(ct.phone || '')}</p></div>
    </div>
    <div class="ftr-big" aria-hidden="true">POP KARO!</div>
    <div class="ftr-legal"><span>© ${new Date().getFullYear()} ${esc(lg.companyName || 'GULLY POP')} · ${esc(ct.address || '')}</span><span>FSSAI: ${esc(lg.fssai || '')} · GSTIN: ${esc(lg.gstin || '')}</span><span>UPI · Cards · Netbanking${C.cod && C.cod.enabled ? ' · COD' : ''}</span></div>
  </div>`;
}

/* ---------- mobile menu ---------- */
const menuBtn = () => $('#menuBtn');
function closeMenu() { $('#mnav').hidden = true; menuBtn().setAttribute('aria-expanded', 'false'); document.body.classList.remove('lock'); }
menuBtn().addEventListener('click', () => {
  const open = $('#mnav').hidden;
  $('#mnav').hidden = !open;
  menuBtn().setAttribute('aria-expanded', String(open));
  document.body.classList.toggle('lock', open);
});

/* ---------- cart drawer ---------- */
function drawerHTML() {
  const C = S.config;
  if (!cart.lines.length) {
    return `<div class="dr-head"><h2>YOUR STASH</h2><button class="xbtn" data-close aria-label="Close cart">×</button></div>
      <div class="dr-body"><div class="empty"><div class="art">${window.GP.svg(240, 300, `<use href="#mc-chillu"/>`, { label: 'Chillu waiting' })}</div><p class="h3">Nothing here yet.</p><p class="muted">Chillu is waiting. Go pick a flavour.</p><a class="btn btn-y" href="/shop">Shop the drop</a></div></div>`;
  }
  const est = cart.estimate(), left = Math.max(0, C.freeShippingThreshold - est), pct = Math.min(100, (est / C.freeShippingThreshold) * 100);
  const lines = cart.lines.map((l) => {
    const d = describeLine(l), k = lineKey(l);
    const unit = l.productId === 'build-box' ? (() => { const sz = S.buildBox.sizes.find((s) => s.size === l.size); return sz ? sz.size * sz.pricePerPack : 0; })() : (S.byId[l.productId] && (S.byId[l.productId].variants.find((v) => v.id === l.variantId) || {}).price) || 0;
    return `<div class="line" data-k="${esc(k)}"><div class="line-thumb" style="--c:${d.colour}">${d.art}</div><div><div class="line-name">${esc(d.name)}</div><div class="line-meta">${esc(d.meta)}</div><div style="margin-top:8px">${stepper(l.qty, 0, 20, `Quantity of ${d.name}`, 'sm')}</div></div><div class="line-r"><b>${inr(unit * l.qty)}</b><button class="btn-txt" data-rm>Remove</button></div></div>`;
  }).join('');
  const upsell = !cart.lines.some((l) => l.productId === 'raw') && S.byId.raw ? `<div class="line" style="border:0"><div class="line-thumb" style="--c:#F5EDDC">${window.GP.svg(320, 456, '<use href="#pk-raw"/>')}</div><div><div class="line-name">Add Raw Makhana?</div><div class="line-meta">For your own recipes. From ${inr(S.byId.raw.variants[0].price)}</div></div><button class="btn btn-sm" data-upsell>Add</button></div>` : '';
  return `<div class="dr-head"><h2>YOUR STASH (${cart.count()})</h2><button class="xbtn" data-close aria-label="Close cart">×</button></div>
    <div class="dr-ship">${left > 0 ? `<span>You're <b>${inr(left)}</b> away from free shipping.</span>` : '<span><b>Free shipping unlocked.</b> Pop karo!</span>'}<div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(pct)}" aria-label="Free shipping progress"><i style="width:${pct}%"></i></div></div>
    <div class="dr-body">${lines}${upsell}</div>
    <div class="dr-foot"><div class="sumrow"><span>Subtotal</span><b id="drSub">${inr(est)}</b></div><p class="muted" style="font-size:13px">Shipping, coupons and COD fee are worked out at checkout. Prices include taxes.</p><a class="btn btn-ink btn-block" href="/checkout">Checkout · ${inr(est)}</a><button class="btn-txt" data-close>Keep shopping</button></div>`;
}
function paintDrawer() {
  const d = $('#drawer');
  d.innerHTML = drawerHTML();
  $('#cartCount').textContent = cart.count();
}
function openDrawer() {
  paintDrawer();
  const d = $('#drawer');
  d.classList.add('open');
  d.setAttribute('aria-hidden', 'false');
  $('#scrim').hidden = false;
  document.body.classList.add('lock');
  d.focus();
}
function closeDrawer(silent) {
  const d = $('#drawer');
  if (!d.classList.contains('open')) return;
  d.classList.remove('open');
  d.setAttribute('aria-hidden', 'true');
  $('#scrim').hidden = true;
  document.body.classList.remove('lock');
  if (!silent) $('#cartBtn').focus();
}
$('#cartBtn').addEventListener('click', openDrawer);
$('#scrim').addEventListener('click', () => closeDrawer());
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if (!$('#modal').hidden) closeModal();
  else if ($('#drawer').classList.contains('open')) closeDrawer();
  else if (!$('#mnav').hidden) closeMenu();
});
$('#drawer').addEventListener('click', (e) => {
  if (e.target.closest('[data-close]')) { if (e.target.closest('a')) return; closeDrawer(); return; }
  if (e.target.closest('a[href="/checkout"]')) { closeDrawer(true); return; }
  const line = e.target.closest('.line[data-k]');
  if (e.target.closest('[data-upsell]')) { cart.add({ productId: 'raw', variantId: S.byId.raw.variants[0].id, qty: 1 }); toast('Raw Makhana added'); return; }
  if (!line) return;
  const k = line.dataset.k, l = cart.lines.find((x) => lineKey(x) === k);
  if (e.target.closest('[data-rm]')) { cart.remove(k); return; }
  const st = e.target.closest('[data-step]');
  if (st && l) cart.setQty(k, l.qty + Number(st.dataset.step));
});
cart.subs.add(() => {
  $('#cartCount').textContent = cart.count();
  if ($('#drawer').classList.contains('open')) {
    const y = ($('.dr-body') || {}).scrollTop || 0;
    paintDrawer();
    const b = $('.dr-body'); if (b) b.scrollTop = y;
  }
});
/* used by pages after "add to cart" */
window.addEventListener('gp:added', (e) => {
  const b = $('#cartBtn');
  b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump');
  if (e.detail && e.detail.open) openDrawer(); else toast(`${e.detail && e.detail.name ? e.detail.name + ' added' : 'Added'} · pop karo!`);
});
window.addEventListener('storage', (e) => { if (e.key === 'gp-cart-v1') { try { cart.lines = JSON.parse(e.newValue || '[]'); } catch (x) { cart.lines = []; } cart.subs.forEach((f) => f()); } });

/* ---------- boot ---------- */
(async function boot() {
  try {
    await loadStore();
  } catch (e) {
    $('#main').innerHTML = `<section class="wrap sec"><h1 class="h2">The shop is taking a chai break.</h1><p class="lede">We couldn't load the products (${esc(e.message)}). Refresh in a minute.</p></section>`;
    return;
  }
  ensureSprite();
  chrome();
  $('#cartCount').textContent = cart.count();
  // drop lines whose product disappeared from the catalogue
  const valid = cart.lines.filter((l) => l.productId === 'build-box' || (S.byId[l.productId] && S.byId[l.productId].variants.some((v) => v.id === l.variantId)));
  if (valid.length !== cart.lines.length) { cart.lines = valid; cart.save(); }
  await render();
})();
