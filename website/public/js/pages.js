/* GULLY POP storefront pages (everything except cart/checkout/order/track). */
import { $, $$, esc, inr, S, api, cart, toast, nav, onLeave, setMeta, stepper, packArt, mascotArt, use, flavourOf, colourOf, fromPrice, perPack, validPin } from './lib.js';

const G = () => window.GP;
const INK = '#15111A';
const added = (name, open) => window.dispatchEvent(new CustomEvent('gp:added', { detail: { name, open } }));
const shipLine = () => `Free shipping over ${inr(S.config.freeShippingThreshold)}${S.config.cod && S.config.cod.enabled ? ' · Cash on delivery available' : ''} · Ships in ${esc(S.config.dispatchDays)}`;

/* ---------- shared pieces ---------- */
export function card(p) {
  const c = colourOf(p);
  const art = p.type === 'combo' ? use('pk-gang', 760, 560, `${p.name}: all five packs`, 'pk wide') : packArt(p);
  const peek = p.mascot ? `<div class="peek">${mascotArt(p.mascot, '')}</div>` : '';
  return `<article class="pcard" style="--c:${c}">
    ${p.badge ? `<span class="chip badge">${esc(p.badge)}</span>` : ''}
    <div class="pcard-art">${art}${peek}</div>
    <div class="pcard-body">
      <a class="pcard-name" href="/product/${p.slug}">${esc(p.name)}</a>
      <div class="pcard-tag">${esc(p.tagline)}</div>
      <div class="pcard-foot"><div class="price">${p.variants.length > 1 ? '<small>from </small>' : ''}${inr(fromPrice(p))}</div>
        <button class="btn btn-sm btn-y add" data-add="${p.id}"${p.inStock ? '' : ' disabled'} aria-label="Add ${esc(p.name)} to cart">${p.inStock ? 'Add +' : 'Sold out'}</button></div>
    </div></article>`;
}
function boxCard() {
  const bb = S.buildBox, best = Math.min(...bb.sizes.map((s) => s.pricePerPack));
  const art = G().svg(320, 320, `${G().checker(0, 0, 320, 320, 40, INK, '#FFE81A')}<rect x="50" y="70" width="220" height="190" rx="18" fill="#C9A06A" stroke="${INK}" stroke-width="6"/><path d="M50,120 H270" stroke="${INK}" stroke-width="5"/>${[['classic', 70], ['peri', 112], ['cream', 154], ['cheese', 196], ['mint', 238]].map(([k, x], i) => `<g transform="translate(${x - 26} ${i % 2 ? 46 : 30}) scale(.17) rotate(${(i - 2) * 6} 160 228)"><use href="#pk-${k}"/></g>`).join('')}${G().t('BUILD', 160, 200, { f: 'sign', s: 44, c: '#fff', a: 'middle', sc: INK, sw: 6, ex: 4 })}${G().t('YOUR BOX', 160, 244, { f: 'head', s: 40, c: '#FFE81A', a: 'middle', sc: INK, sw: 5 })}`, { label: 'Build your own box' });
  return `<article class="pcard" style="--c:#FFE81A"><span class="chip badge">MIX & MATCH</span><div class="pcard-art" style="aspect-ratio:1/1.02">${art}</div><div class="pcard-body"><a class="pcard-name" href="/build-your-box">Build Your Box</a><div class="pcard-tag">ANY ${bb.sizes.map((s) => s.size).join(' OR ')} PACKS</div><div class="pcard-foot"><div class="price"><small>from </small>${inr(best)}<small>/pack</small></div><a class="btn btn-sm btn-y add" href="/build-your-box">Build</a></div></div></article>`;
}
function bindAdd(el) {
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-add]');
    if (!b) return;
    const p = S.byId[b.dataset.add];
    if (!p || !p.inStock) return;
    cart.add({ productId: p.id, variantId: p.variants[0].id, qty: 1 });
    added(p.name);
  });
}
const ticker = (words) => {
  const run = words.map((w) => `<span>${esc(w)}</span>`).join('');
  return `<div class="ticker" aria-hidden="true"><div class="marq">${run}${run}</div></div>`;
};
function faqItems() {
  const C = S.config;
  return [
    ['What is makhana?', 'Makhana (also called fox nut or phool makhana) is the popped seed of the prickly water lily, <i>Euryale ferox</i>, which grows in ponds. When the seeds are roasted they puff up into light, crunchy pops.'],
    ['Where does your makhana come from?', 'Darbhanga, in the Mithila region of north Bihar. It is where GULLY POP started and where the ponds are.'],
    ['How long does delivery take?', `We dispatch in ${esc(C.dispatchDays)} and most orders arrive in ${esc(C.deliveryDays)} after dispatch, depending on your pincode. You can follow your order on the <a href="/track">tracking page</a>.`],
    ['Is shipping free?', `Yes, on orders over ${inr(C.freeShippingThreshold)} (after discounts). Below that, shipping is ${inr(C.shippingFee)}.`],
    ['Do you offer cash on delivery?', C.cod && C.cod.enabled ? `Yes, on orders up to ${inr(C.cod.maxOrderTotal)}, with a COD fee of ${inr(C.cod.fee)}. Paying online by UPI or card skips the fee.` : 'Not right now. You can pay by UPI, card or netbanking.'],
    ['Which payment methods do you accept?', 'UPI, debit and credit cards, netbanking and popular wallets through Razorpay. We never see or store your card details.'],
    ['What are the ingredients and nutrition values?', 'Every product page and every pack lists ingredients, allergens and nutrition information. If you have an allergy, please read the pack before you eat.'],
    ['Is makhana healthy?', "We're a snack brand, not a doctor, so we don't make health claims. The full nutrition panel is on every pack so you can decide for yourself."],
    ['How should I store it?', 'Keep the pouch in a cool, dry place and zip it shut after opening so your makhana stays crunchy.'],
    ['Can I return my order?', 'Because it is food, we can\'t take back opened packs. If something arrives damaged, wrong or missing, tell us within the window in our <a href="/policies/returns">returns policy</a> and we\'ll sort it out.'],
    ['Do you do bulk, wholesale or corporate gifting?', 'Yes. Tell us what you need on the <a href="/contact?topic=wholesale">contact page</a> and we\'ll get back to you.'],
  ];
}
const faqHTML = (items) => `<div class="acc faq-list">${items.map(([q, a]) => `<details><summary>${esc(q)}</summary><div class="acc-b"><p>${a}</p></div></details>`).join('')}</div>`;

/* ---------- HOME ---------- */
function heroArt() {
  const g = G();
  let s = g.burst(380, 300, 270, 18, '#fff', { sc: INK, sw: 5, inner: 0.82, seed: 3 });
  s += `<circle cx="380" cy="300" r="170" fill="url(#gp-ht-yellow)" opacity=".9"/>`;
  [['classic', -20, 30, 120], ['peri', -10, 150, 70], ['cream', 10, 380, 70], ['mint', 20, 500, 120], ['cheese', 0, 265, 34]].forEach(([k, r, x, y]) => (s += `<g transform="translate(${x} ${y}) rotate(${r} 125 178) scale(.78)"><use href="#pk-${k}"/></g>`));
  s += g.put(g.mascot('makku', { expr: 'hype' }), 286, 318, 0.9);
  s += g.puff(70, 70, 26, { outline: 3, roast: true, seed: 3 }) + g.puff(700, 90, 30, { outline: 3, roast: true, dust: '#C7231A', seed: 5 }) + g.puff(720, 470, 22, { outline: 3, roast: true, dust: '#FF9A12', seed: 7 }) + g.puff(40, 470, 20, { outline: 3, roast: true, seed: 9 });
  s += g.sparkle(640, 30, 18, '#FF3E8F', { sc: INK, sw: 3 }) + g.sparkle(120, 210, 12, '#FF5A1F', { sc: INK, sw: 3 }) + g.icon('star', 660, 240, 4, { '#': '#4A1FB8' });
  s += g.bubble(500, 330, 170, 52, ['POP KARO!'], { tail: 'bl', s: 30, shadow: true, r: 5 });
  return g.svg(760, 600, s, { label: 'All five GULLY POP flavour packs fanned out behind Makku, with makhana flying' });
}
function gangCards() {
  return G().MASCOT_IDS.map((id) => {
    const m = G().M[id], fl = G().flavour(m.flavour), p = S.products.find((x) => x.flavourId === fl.id);
    return `<a class="gcard" href="/product/${p ? p.slug : ''}" style="--c:${fl.bg}"><div class="gcard-art">${G().svg(240, 280, G().halftone(0, 0, 240, 280, 12, id === 'dhamaka' || id === 'jugaad' ? '#fff' : INK, { dir: 'radial', max: 3, op: 0.2 }) + '<use href="#mc-' + id + '"/>', { label: `${m.name}, ${m.role}` })}</div>
      <div class="gcard-body"><span class="pix">${esc(fl.no)} · ${esc(fl.name)}</span><span class="gcard-name">${esc(m.name)}</span><span class="muted">${esc(m.role)}</span><span class="gcard-line">“${esc(m.line)}”</span></div></a>`;
  }).join('');
}
function originArt() {
  const g = G(), F = '#21503A';
  let s = `<rect width="560" height="420" fill="#F5EDDC"/>`;
  s += `<path d="M0,250 Q140,230 280,250 T560,250 V420 H0Z" fill="#CFE3D6"/>`;
  s += g.makhanaLeaf(150, 300, 110, F) + g.makhanaLeaf(420, 340, 80, F);
  s += g.mithilaLotus(330, 230, 1.3) + g.mithilaLotus(470, 250, 0.8);
  s += g.mithilaFish(70, 380, 0.9, -8) + g.mithilaFish(330, 395, 0.7, 190);
  s += g.puff(140, 280, 18, { outline: 2.4, patch: '#7A5230', seed: 41 }) + g.puff(176, 296, 14, { outline: 2.4, patch: '#7A5230', seed: 43 });
  s += `<circle cx="460" cy="90" r="42" fill="#FFB619" stroke="${F}" stroke-width="3"/><circle cx="460" cy="90" r="54" fill="none" stroke="${F}" stroke-width="1.5" stroke-dasharray="4 5"/>`;
  s += g.t('दरभंगा · बिहार', 40, 70, { f: 'desi', s: 34, c: F });
  return g.svg(560, 420, s, { label: 'Mithila-style illustration of makhana ponds with lily pads, lotus and fish' });
}
export async function home(el) {
  setMeta(null, 'GULLY POP: roasted makhana from Darbhanga, Bihar, in five loud flavours. Shop online.');
  const flav = S.products.filter((p) => p.type === 'flavoured');
  const raw = S.byId.raw, box = S.byId['gang-box'], bb = S.buildBox, g = G();
  const quizScreen = g.svg(520, 300, `<rect width="520" height="300" fill="#0f0b16"/>${g.pix('PLAYER SELECT', 260, 24, 3, '#37F483', { a: 'middle' })}${g.MASCOT_IDS.map((id, i) => g.mascotBadge(id, 70 + i * 95, 140, 42, { bg: g.flavour(g.M[id].flavour).bg, dy: 128, sw: 4 })).join('')}${g.pix('PRESS START', 260, 230, 3.4, '#FFE81A', { a: 'middle' })}<rect x="160" y="270" width="200" height="8" fill="#37F483"/>`, { label: 'Pixel player-select screen with the five characters' });
  el.innerHTML = `
  <section class="hero"><div class="hero-in">
    <div class="hero-copy">
      <span class="chip">NEW DROP · ${flav.length} FLAVOURS · FROM DARBHANGA</span>
      <h1 class="mega">Phool <span>attitude.</span></h1>
      <p class="lede">Bihar's legendary makhana, roasted, seasoned and turned up loud. Five flavours, five characters, zero boring bites.</p>
      <div class="hero-cta"><a class="btn btn-ink" href="/shop">Shop the drop</a><a class="btn" href="/quiz">Which flavour are you?</a></div>
      <div class="trust"><span class="chip">Makhana from Darbhanga</span><span class="chip">Free shipping over ${inr(S.config.freeShippingThreshold)}</span><span class="chip">UPI · Cards${S.config.cod.enabled ? ' · COD' : ''}</span></div>
    </div>
    <div class="hero-art">${heroArt()}</div>
  </div></section>
  ${ticker(['Classic Salted', '✦', 'Peri Peri', '✦', 'Cream & Onion', '✦', 'Cheese Blast', '✦', 'Mint Masala', '✦', 'Raw Makhana', '✦', 'Pop karo', '✦'])}
  <section class="sec wrap" id="flavours">
    <div class="sec-head"><div><span class="pix">THE LINE-UP</span><h2 class="h2">Pick your flavour.</h2></div><a class="btn btn-sm" href="/shop">Shop all</a></div>
    <div class="pgrid">${flav.map(card).join('')}${box ? card(box) : ''}${raw ? card(raw) : ''}${boxCard()}</div>
  </section>
  <section class="boxband band sec"><div class="wrap split">
    <div style="display:grid;gap:18px;justify-items:start"><span class="pix" style="color:var(--green)">MIX · MATCH · SAVE</span><h2 class="h2">Build your own box.</h2><p class="lede">Pick any ${bb.sizes.map((s) => s.size).join(' or ')} packs across all five flavours. Bigger box, better price: ${bb.sizes.map((s) => `${inr(s.pricePerPack)}/pack for ${s.size}`).join(', ')}.</p><a class="btn btn-y" href="/build-your-box">Start building</a></div>
    <div class="slots" aria-hidden="true">${['classic', 'peri', 'cream', 'cheese', 'mint'].map((k) => `<div class="slot on" style="--c:${g.flavour(k).bg}">${g.svg(320, 456, `<use href="#pk-${k}"/>`)}</div>`).join('')}${Array.from({ length: 5 }, () => '<div class="slot">+</div>').join('')}</div>
  </div></section>
  <section class="sec wrap">
    <div class="sec-head"><div><span class="pix">THE GULLY GANG</span><h2 class="h2">Five snacks. Five attitudes.</h2></div><p class="lede" style="max-width:40ch">Every flavour has a character. Find the one that gets you.</p></div>
    <div class="gang">${gangCards()}</div>
  </section>
  <section class="quizband band sec"><div class="wrap split">
    <div style="display:grid;gap:18px;justify-items:start"><span class="pix" style="color:var(--green)">20-SECOND QUIZ</span><h2 class="h2">Which flavour are you?</h2><p class="lede">Four questions about your Friday plans, your group-chat role and your chai order. One soulmate snack at the end.</p><a class="btn btn-y" href="/quiz">Press start</a></div>
    <div class="screen">${quizScreen}</div>
  </div></section>
  <section class="origin band sec"><div class="wrap split">
    <div class="mithila">${originArt()}</div>
    <div style="display:grid;gap:18px;justify-items:start"><span class="pix">OUR ORIGIN</span><h2 class="h2">Born in Darbhanga. Made to pop.</h2><p class="lede">Makhana grows in the shallow ponds of Mithila, north Bihar. For generations it has lived in puja thalis and nani's steel dabba. We took the same seed and gave it a mic.</p><a class="btn" href="/our-story">Read our story</a></div>
  </div></section>
  <section class="sec wrap"><div class="perks">
    ${[['lotus', 'From Darbhanga', 'Our makhana comes from the ponds of Mithila, north Bihar.'], ['star', 'Five loud flavours', 'Classic to cheese, peri peri to pudina. Something for every mood.'], ['bag', 'Zip-lock pouch', 'Resealable, so the last handful crunches like the first.'], ['coin', 'Pay your way', `UPI, cards and netbanking${S.config.cod.enabled ? ', or cash on delivery' : ''}.`]].map(([ic, t, d], i) => `<div class="perk"><div class="ico">${g.svg(90, 90, g.icon(ic, 4, 4, 9, { '#': ['#FF3E8F', '#FFE81A', '#4A1FB8', '#FFB619'][i], o: INK, w: '#fff', a: '#FF5A1F', sh: INK }))}</div><h3 class="h3">${t}</h3><p class="muted">${d}</p></div>`).join('')}
  </div></section>
  ${raw ? `<section class="rawband band sec"><div class="wrap split">
    <div style="display:grid;gap:18px;justify-items:start"><span class="pix" style="color:var(--lime)">No.00 · THE SOURCE</span><h2 class="h2">Raw Makhana. Straight from the source.</h2><p class="lede">Plain, unseasoned makhana from Darbhanga for your own recipes: ghee-roasted with masala, in kheer, in curries, or straight from the bag.</p><div class="hero-cta"><a class="btn btn-y" href="/product/${raw.slug}">Shop raw · from ${inr(fromPrice(raw))}</a></div></div>
    <div style="max-width:340px;justify-self:center;width:100%">${packArt(raw)}</div>
  </div></section>` : ''}
  <section class="social band sec"><div class="wrap">
    <div class="sec-head"><div><span class="pix">SHOW US YOUR STASH</span><h2 class="h2">#PopKaro</h2></div><p class="lede" style="max-width:44ch">Tag <b>${esc(S.config.contact.instagram || '@gullypop')}</b> with your GULLY POP moment and we might repost it here. Yes, the messy desk counts.</p></div>
    <div class="stickerwall">${g.MASCOT_IDS.concat(['raw']).map((id, i) => `<div class="sw-tile" style="--r:${[-4, 3, -2, 5, -3, 2][i]}deg">${id === 'raw' ? `<div style="display:grid;gap:6px;justify-items:center">${g.svg(100, 100, g.icon('play', 22, 18, 9, { '#': '#FF3E8F' }))}<span>YOUR POST HERE</span></div>` : `<div style="display:grid;gap:6px;justify-items:center;width:100%">${g.svg(200, 200, g.mascotBadge(id, 100, 100, 92, { bg: g.flavour(g.M[id].flavour).bg, dy: 126, expr: Object.keys(g.M[id].exprs)[1] }))}<span>@YOU</span></div>`}</div>`).join('')}</div>
  </div></section>
  <section class="sec wrap"><div class="split" style="align-items:start">
    <div style="display:grid;gap:14px;justify-items:start"><span class="pix">GOOD QUESTIONS</span><h2 class="h2">Before you pop.</h2><a class="btn btn-sm" href="/faq">All FAQs</a></div>
    ${faqHTML(faqItems().slice(0, 5))}
  </div></section>
  <section class="news band sec"><div class="wrap split">
    <div style="display:grid;gap:14px"><span class="pix">THE POP CLUB</span><h2 class="h2">Get the drops first.</h2><p class="lede">New flavours, restocks and the occasional meme. No spam, pinky promise.</p></div>
    <form id="newsForm" novalidate><div class="field"><label for="newsEmail">Email address</label><input id="newsEmail" type="email" autocomplete="email" placeholder="you@example.com" required><span class="err" id="newsErr" aria-live="polite"></span></div><button class="btn btn-ink" type="submit" style="align-self:end;margin-bottom:22px">Join the club</button></form>
  </div></section>`;
  bindAdd(el);
  $('#newsForm', el).addEventListener('submit', async (e) => {
    e.preventDefault();
    const inp = $('#newsEmail', el), err = $('#newsErr', el);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(inp.value.trim())) { inp.setAttribute('aria-invalid', 'true'); err.textContent = 'Enter a valid email address.'; inp.focus(); return; }
    inp.removeAttribute('aria-invalid');
    try { await api('/api/subscribe', { body: { email: inp.value.trim() } }); e.target.innerHTML = '<p class="h3">You\'re in. Welcome to the Pop Club.</p>'; }
    catch (x) { err.textContent = x.message; }
  });
}

/* ---------- SHOP ---------- */
export async function shop(el, m) {
  const types = { flavours: 'flavoured', raw: 'raw', combos: 'combo' };
  let filter = m[1] || 'all', sort = 'featured';
  setMeta('Shop', 'Shop GULLY POP makhana: five flavours, raw makhana, combos and build-your-own boxes.');
  el.innerHTML = `<section class="pagehead" style="--c:var(--yellow)"><div class="wrap"><span class="pix">THE SHOP</span><h1 class="mega">Shop the drop.</h1><p class="lede">${esc(shipLine())}.</p></div></section>
  <section class="wrap sec" style="padding-top:28px">
    <div class="toolbar"><div class="filters" role="group" aria-label="Filter products">${[['all', 'All'], ['flavours', 'Flavours'], ['raw', 'Raw'], ['combos', 'Combos & boxes']].map(([k, l]) => `<button type="button" data-f="${k}" aria-pressed="${k === filter}">${l}</button>`).join('')}</div>
    <label class="sort">SORT <select id="sort"><option value="featured">Featured</option><option value="low">Price: low to high</option><option value="high">Price: high to low</option></select></label></div>
    <div class="pgrid" id="grid"></div>
  </section>`;
  const paint = () => {
    let list = S.products.filter((p) => filter === 'all' || p.type === types[filter]);
    if (sort === 'low') list = [...list].sort((a, b) => fromPrice(a) - fromPrice(b));
    if (sort === 'high') list = [...list].sort((a, b) => fromPrice(b) - fromPrice(a));
    const showBox = filter === 'all' || filter === 'combos';
    $('#grid', el).innerHTML = list.map(card).join('') + (showBox ? boxCard() : '') || '<p>Nothing here yet.</p>';
  };
  paint();
  bindAdd(el);
  $('.filters', el).addEventListener('click', (e) => {
    const b = e.target.closest('[data-f]');
    if (!b) return;
    filter = b.dataset.f;
    $$('.filters button', el).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    history.replaceState({}, '', filter === 'all' ? '/shop' : `/shop/${filter}`);
    paint();
  });
  $('#sort', el).addEventListener('change', (e) => { sort = e.target.value; paint(); });
}

/* ---------- PRODUCT ---------- */
function galleryViews(p) {
  const g = G(), fl = flavourOf(p);
  if (p.type === 'flavoured') return [
    ['Front', 'view', packArt(p)],
    ['Back', 'view', g.svg(320, 456, g.packBack(fl), { label: `${p.name} back of pack` })],
    ['Side', 'view side', g.svg(100, 456, g.packSide(fl), { label: `${p.name} side of pack` })],
    [g.M[p.mascot].name, 'view', g.svg(240, 300, `<use href="#mc-${p.mascot}"/>`, { label: g.M[p.mascot].name })],
  ];
  if (p.type === 'raw') return [
    ['Front', 'view', packArt(p)],
    ['Back', 'view', g.svg(320, 456, g.rawBack(), { label: 'Raw makhana back of pack' })],
    ['Side', 'view side', g.svg(100, 456, g.rawSide(), { label: 'Raw makhana side of pack' })],
    ['Origin', 'view wide', originArt()],
  ];
  return [
    ['The box', 'view wide', use('pk-gang', 760, 560, 'All five flavour packs')],
    ['The gang', 'view wide', g.svg(1200, 300, g.MASCOT_IDS.map((id, i) => `<g transform="translate(${i * 240} 0)"><use href="#mc-${id}"/></g>`).join(''), { label: 'The five characters' })],
    ...p.contents.slice(0, 2).map((k) => [S.byId[k].name, 'view', packArt(S.byId[k])]),
  ];
}
export async function product(el, m) {
  const p = S.bySlug[m[1]];
  if (!p) return notFound(el);
  const g = G(), fl = flavourOf(p), c = colourOf(p), C = S.config;
  setMeta(p.name, `${p.name}: ${p.short}`);
  let vi = 0, qty = 1;
  const views = galleryViews(p);
  const mascot = p.mascot && g.M[p.mascot];
  const others = S.products.filter((x) => x.id !== p.id && x.type !== 'raw').slice(0, 4);
  const nutri = p.nutrition ? '' : `<table class="ntable"><thead><tr><th>Per 100 g</th><th>Value</th></tr></thead><tbody>${['Energy (kcal)', 'Protein (g)', 'Carbohydrate (g)', 'Total sugars (g)', 'Added sugars (g)', 'Total fat (g)', 'Saturated fat (g)', 'Trans fat (g)', 'Sodium (mg)'].map((r) => `<tr><td>${r}</td><td>[To be supplied]</td></tr>`).join('')}</tbody></table><p class="muted">Values will be published from lab-tested data. Always check the pack.</p>`;
  el.innerHTML = `<div class="wrap">
    <nav class="crumbs" aria-label="Breadcrumb"><a href="/">Home</a><span>/</span><a href="/shop">Shop</a><span>/</span><span aria-current="page">${esc(p.name)}</span></nav>
    <div class="pdp" style="--c:${c}">
      <div class="gallery"><div class="stage" id="stage"></div><div class="thumbs" role="group" aria-label="Product views">${views.map((v, i) => `<button type="button" data-v="${i}" aria-pressed="${i === 0}" aria-label="Show ${esc(v[0])}">${v[2]}</button>`).join('')}</div></div>
      <div class="buy">
        <div class="chips">${p.badge ? `<span class="chip">${esc(p.badge)}</span>` : ''}${fl ? `<span class="chip">No.${esc(fl.no)}</span>` : ''}${p.inStock ? '<span class="chip" style="background:var(--green)">IN STOCK</span>' : '<span class="chip">SOLD OUT</span>'}</div>
        <h1>${esc(p.name)}</h1>
        <p class="tagline">${esc(p.tagline)}</p>
        <p class="lede">${esc(p.short)}</p>
        <div class="pricebox" id="pbox" aria-live="polite"></div>
        <fieldset class="variants"><legend>PICK A SIZE</legend>${p.variants.map((v, i) => `<label class="vopt"><input type="radio" name="variant" value="${i}"${i === 0 ? ' checked' : ''}><span><b>${esc(v.label)}</b><small>${esc(v.weight)}</small><small>${inr(v.price)}${v.packs > 1 ? ` · ${inr(perPack(v))}/pack` : ''}</small></span></label>`).join('')}</fieldset>
        <div class="buyrow"><div id="qtyBox">${stepper(qty, 1, 20, 'Quantity')}</div><button class="btn btn-ink" id="addBtn"${p.inStock ? '' : ' disabled'}>Add to cart</button><button class="btn btn-y" id="buyBtn"${p.inStock ? '' : ' disabled'}>Buy now</button></div>
        <div class="field"><label for="pin">Check delivery</label><div class="pin"><input id="pin" inputmode="numeric" autocomplete="postal-code" maxlength="6" placeholder="Enter your pincode"><button class="btn btn-sm" id="pinBtn" type="button">Check</button></div><p class="pinres" id="pinres" aria-live="polite"></p></div>
        <p class="muted" style="font-size:14px">${esc(shipLine())}</p>
        <div class="chips">${(p.notes || []).map((n) => `<span class="chip">${esc(n)}</span>`).join('')}</div>
        <div class="acc">
          <details open><summary>About this ${p.type === 'combo' ? 'box' : 'flavour'}</summary><div class="acc-b"><p>${esc(p.description)}</p>${p.contents ? `<p><b>Inside:</b> ${p.contents.map((k) => `<a href="/product/${S.byId[k].slug}">${esc(S.byId[k].name)}</a>`).join(', ')}.</p>` : ''}</div></details>
          <details><summary>Ingredients &amp; allergens</summary><div class="acc-b"><p><b>Ingredients:</b> ${esc(p.ingredients)}</p><p><b>Allergens:</b> ${esc(p.allergens)}</p><p><b>Best before:</b> ${esc(p.shelfLife)}</p></div></details>
          <details><summary>Nutrition</summary><div class="acc-b">${nutri}</div></details>
          <details><summary>Shipping &amp; returns</summary><div class="acc-b"><p>Dispatched in ${esc(C.dispatchDays)}; delivered in ${esc(C.deliveryDays)} after dispatch. Free shipping over ${inr(C.freeShippingThreshold)}, otherwise ${inr(C.shippingFee)}.</p><p>Damaged, wrong or missing items? See our <a href="/policies/returns">returns policy</a>.</p></div></details>
          <details><summary>Storage</summary><div class="acc-b"><p>Store in a cool, dry place. Zip the pouch shut after opening to keep the crunch.</p></div></details>
        </div>
        ${mascot ? `<div class="charbox"><div style="background:${c};border:2px solid ${INK};border-radius:12px">${g.svg(240, 300, `<use href="#mc-${p.mascot}"/>`, { label: mascot.name })}</div><div style="display:grid;gap:6px"><span class="pix">MEET ${esc(mascot.name)} · ${esc(mascot.role)}</span><p>${esc(mascot.bio)}</p><p class="h3" style="font-size:22px">“${esc(mascot.line)}”</p></div></div>` : ''}
      </div>
    </div>
  </div>
  <section class="sec wrap" style="padding-top:0"><div class="sec-head"><div><span class="pix">COMPLETE THE GANG</span><h2 class="h2">You might also pop.</h2></div></div><div class="pgrid">${others.map(card).join('')}</div></section>
  <div class="stickybuy" id="sticky"><div><div class="pix">${esc(p.name)}</div><b id="stickyPrice"></b></div><button class="btn btn-ink" id="stickyAdd"${p.inStock ? '' : ' disabled'}>Add to cart</button></div>`;
  const stage = $('#stage', el);
  const showView = (i) => {
    const v = views[i];
    stage.innerHTML = `<div class="${v[1]}">${v[2]}</div>`;
    $$('.thumbs button', el).forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.v) === i)));
  };
  showView(0);
  $('.thumbs', el).addEventListener('click', (e) => { const b = e.target.closest('[data-v]'); if (b) showView(Number(b.dataset.v)); });
  const paintPrice = () => {
    const v = p.variants[vi];
    $('#pbox', el).innerHTML = `<span class="now">${inr(v.price * qty)}</span>${v.mrp > v.price ? `<s>${inr(v.mrp * qty)}</s><span class="save">SAVE ${inr((v.mrp - v.price) * qty)}</span>` : ''}<span class="muted" style="width:100%;font-size:14px">${esc(v.label)} · ${esc(v.weight)}${qty > 1 ? ` · ×${qty}` : ''} · Inclusive of all taxes</span>`;
    $('#stickyPrice', el).textContent = inr(v.price * qty);
  };
  paintPrice();
  $('.variants', el).addEventListener('change', (e) => { vi = Number(e.target.value); paintPrice(); });
  $('#qtyBox', el).addEventListener('click', (e) => {
    const b = e.target.closest('[data-step]');
    if (!b) return;
    qty = Math.max(1, Math.min(20, qty + Number(b.dataset.step)));
    $('#qtyBox', el).innerHTML = stepper(qty, 1, 20, 'Quantity');
    $('#qtyBox [data-step="' + b.dataset.step + '"]', el)?.focus();
    paintPrice();
  });
  const addNow = (open) => { cart.add({ productId: p.id, variantId: p.variants[vi].id, qty }); added(p.name, open); };
  $('#addBtn', el).addEventListener('click', () => addNow(true));
  $('#stickyAdd', el).addEventListener('click', () => addNow(true));
  $('#buyBtn', el).addEventListener('click', () => { cart.add({ productId: p.id, variantId: p.variants[vi].id, qty }); nav.go('/checkout'); });
  const pinCheck = async () => {
    const v = $('#pin', el).value.trim(), out = $('#pinres', el);
    out.className = 'pinres';
    if (!validPin(v)) { out.classList.add('bad'); out.textContent = 'Enter a valid 6-digit pincode.'; return; }
    try {
      const q = await api('/api/quote', { body: { items: [], pincode: v } });
      const r = q.pincode || {};
      if (r.valid && r.serviceable) { out.classList.add('ok'); out.textContent = `We deliver to ${v}. Usually ${C.deliveryDays} after dispatch.`; }
      else { out.classList.add('bad'); out.textContent = r.message || `Sorry, we don't deliver to ${v} yet.`; }
    } catch (x) { out.classList.add('bad'); out.textContent = x.message; }
  };
  $('#pinBtn', el).addEventListener('click', pinCheck);
  $('#pin', el).addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); pinCheck(); } });
  bindAdd(el.querySelector('.sec'));
  // mobile sticky buy bar once the main button scrolls away
  const sticky = $('#sticky', el);
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(([en]) => sticky.classList.toggle('show', !en.isIntersecting && en.boundingClientRect.top < 0), { threshold: 0 });
    io.observe($('#addBtn', el));
    onLeave(() => io.disconnect());
  }
  // structured data for search engines
  const ld = document.createElement('script');
  ld.type = 'application/ld+json';
  ld.id = 'ld-product';
  ld.textContent = JSON.stringify({ '@context': 'https://schema.org', '@type': 'Product', name: `GULLY POP ${p.name}`, description: p.description, brand: { '@type': 'Brand', name: 'GULLY POP' }, offers: p.variants.map((v) => ({ '@type': 'Offer', priceCurrency: 'INR', price: v.price, availability: p.inStock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock', name: v.label })) });
  document.head.appendChild(ld);
  onLeave(() => ld.remove());
}

/* ---------- BUILD YOUR BOX ---------- */
export async function buildBox(el) {
  const bb = S.buildBox, g = G();
  setMeta('Build Your Box', 'Mix any GULLY POP flavours into your own box and save per pack.');
  let size = bb.sizes[0].size;
  const picks = {};
  const elig = bb.eligible.map((k) => S.byId[k]).filter(Boolean);
  const count = () => Object.values(picks).reduce((a, b) => a + b, 0);
  const sz = () => bb.sizes.find((s) => s.size === size);
  el.innerHTML = `<section class="pagehead" style="--c:var(--green)"><div class="wrap"><span class="pix">MIX · MATCH · SAVE</span><h1 class="mega">Build your box.</h1><p class="lede">Pick any flavours. The bigger the box, the better the price per pack.</p></div></section>
  <div class="wrap bbx">
    <div style="display:grid;gap:22px">
      <div><p class="pix" style="margin-bottom:10px">1 · CHOOSE A BOX SIZE</p><div class="sizes" id="sizes" role="radiogroup" aria-label="Box size">${bb.sizes.map((s) => `<button type="button" class="btn" role="radio" data-size="${s.size}" aria-checked="${s.size === size}">${s.size} packs · ${inr(s.pricePerPack)}/pack</button>`).join('')}</div></div>
      <div><p class="pix" style="margin-bottom:10px">2 · PICK YOUR FLAVOURS</p><div class="picks" id="picks"></div></div>
    </div>
    <aside class="boxsum" aria-label="Your box"><span class="pix" style="color:var(--green)">YOUR BOX</span><div class="slots" id="slots" style="grid-template-columns:repeat(5,minmax(0,1fr))"></div><div class="bar" role="progressbar" aria-label="Packs picked" aria-valuemin="0" id="bar"><i></i></div><p id="bstat" aria-live="polite"></p><div class="sumrow total" style="border-color:var(--cream)"><span>Box total</span><b id="btotal"></b></div><p id="bsave" class="pix" style="color:var(--yellow)"></p><div style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn btn-sm" id="fill" type="button">Fill the rest (Jugaad mode)</button><button class="btn btn-sm" id="clear" type="button">Clear</button></div><button class="btn btn-y btn-block" id="addBox" type="button">Add box to cart</button></aside>
  </div>`;
  const paint = () => {
    const n = count(), s = sz();
    $$('#sizes [data-size]', el).forEach((b) => { const on = Number(b.dataset.size) === size; b.setAttribute('aria-checked', String(on)); b.classList.toggle('btn-ink', on); });
    $('#picks', el).innerHTML = elig.map((p) => `<div class="pick" style="--c:${colourOf(p)}"><div class="pick-art">${packArt(p)}</div><div class="pick-b"><b class="line-name">${esc(p.name)}</b><span class="pix muted">${esc(p.tagline)}</span><div data-pid="${p.id}">${stepper(picks[p.id] || 0, 0, size, `${p.name} packs`)}</div></div></div>`).join('');
    $$('#picks [data-pid] [data-step="1"]', el).forEach((b) => { if (n >= size) b.disabled = true; });
    const ids = [];
    Object.entries(picks).forEach(([k, v]) => { for (let i = 0; i < v; i++) ids.push(k); });
    $('#slots', el).innerHTML = Array.from({ length: size }, (_, i) => ids[i] ? `<div class="slot on" style="--c:${colourOf(S.byId[ids[i]])}">${g.svg(320, 456, `<use href="#pk-${ids[i]}"/>`)}</div>` : `<div class="slot">${i + 1}</div>`).join('');
    const bar = $('#bar', el);
    bar.setAttribute('aria-valuemax', size); bar.setAttribute('aria-valuenow', n);
    $('#bar i', el).style.width = `${(n / size) * 100}%`;
    $('#bstat', el).textContent = n === size ? 'Box full. Ready to pop.' : `${n} of ${size} packs picked. ${size - n} to go.`;
    const total = s.size * s.pricePerPack;
    const single = elig[0] && elig[0].variants.find((v) => v.packs === 1);
    $('#btotal', el).textContent = inr(total);
    $('#bsave', el).textContent = single && single.price * size > total ? `SAVE ${inr(single.price * size - total)} VS SINGLE PACKS` : '';
    $('#addBox', el).disabled = n !== size;
  };
  paint();
  $('#sizes', el).addEventListener('click', (e) => {
    const b = e.target.closest('[data-size]');
    if (!b) return;
    size = Number(b.dataset.size);
    let over = count() - size;
    for (const k of Object.keys(picks).reverse()) { while (over > 0 && picks[k] > 0) { picks[k]--; over--; } if (!picks[k]) delete picks[k]; }
    paint();
  });
  $('#picks', el).addEventListener('click', (e) => {
    const b = e.target.closest('[data-step]'), box = e.target.closest('[data-pid]');
    if (!b || !box) return;
    const k = box.dataset.pid, d = Number(b.dataset.step);
    if (d > 0 && count() >= size) return;
    picks[k] = Math.max(0, (picks[k] || 0) + d);
    if (!picks[k]) delete picks[k];
    paint();
    const again = $(`#picks [data-pid="${k}"] [data-step="${d}"]`, el);
    if (again && !again.disabled) again.focus();
  });
  $('#fill', el).addEventListener('click', () => { let i = 0; while (count() < size) { const k = elig[(Math.random() * elig.length) | 0].id; picks[k] = (picks[k] || 0) + 1; if (++i > 100) break; } paint(); });
  $('#clear', el).addEventListener('click', () => { Object.keys(picks).forEach((k) => delete picks[k]); paint(); });
  $('#addBox', el).addEventListener('click', () => {
    if (count() !== size) return;
    cart.add({ productId: 'build-box', size, picks: { ...picks }, qty: 1 });
    added('Your box', true);
    Object.keys(picks).forEach((k) => delete picks[k]);
    paint();
  });
}

/* ---------- QUIZ ---------- */
const QUIZ = [
  ['Pick your Friday night.', [['classic', 'Same plan as always, and it\'s perfect'], ['peri', 'Something reckless. Details later.'], ['cream', 'Gaming till 3 a.m.'], ['cheese', 'House party, aux cord in hand'], ['mint', 'Street-food crawl with the gang']]],
  ['Your role in the group chat?', [['classic', 'The admin since 2016'], ['peri', 'Starts the drama'], ['cream', 'Leaves everyone on read'], ['cheese', 'Sends 40 memes a day'], ['mint', 'Has a guy for everything']]],
  ['Pick a sound.', [['classic', 'Crunch. Just crunch.'], ['peri', 'Fire alarm'], ['cream', 'Lo-fi beats'], ['cheese', 'Bass drop'], ['mint', 'Pressure-cooker whistle']]],
  ['Chai order?', [['classic', 'Regular. Why complicate?'], ['peri', 'Masala, extra adrak'], ['cream', 'Cold coffee, actually'], ['cheese', 'Extra sugar, extra loud'], ['mint', 'Cutting, with a samosa']]],
];
export async function quiz(el) {
  setMeta('Which flavour are you?', 'Take the 20-second GULLY POP flavour quiz.');
  const score = {}, g = G();
  let i = 0, last = null;
  el.innerHTML = `<section class="pagehead" style="--c:var(--purple);color:var(--cream)"><div class="wrap"><span class="pix" style="color:var(--green)">FLAVOUR QUIZ</span><h1 class="mega" style="color:var(--yellow)">Which flavour are you?</h1></div></section><div class="wrap quiz"><div class="qscreen screen" id="qs"></div></div>`;
  const qs = $('#qs', el);
  const ask = () => {
    const [q, opts] = QUIZ[i];
    const shuffled = opts.map((o) => [Math.random(), o]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
    qs.innerHTML = `<div class="qhud"><span>Q${i + 1}/${QUIZ.length}</span><span>${'■'.repeat(i + 1)}${'□'.repeat(QUIZ.length - i - 1)}</span></div><h2 class="qtext" tabindex="-1">${esc(q)}</h2><div class="qopts">${shuffled.map(([k, t], n) => `<button type="button" data-k="${k}"><b>${'ABCDE'[n]}</b>${esc(t)}</button>`).join('')}</div>`;
    $('.qtext', qs).focus();
  };
  const result = () => {
    const best = Object.entries(score).sort((a, b) => b[1] - a[1] || (a[0] === last ? -1 : b[0] === last ? 1 : 0))[0][0];
    const p = S.products.find((x) => x.flavourId === best), m = g.M[p.mascot];
    qs.innerHTML = `<div class="qhud"><span>RESULT</span><span>100%</span></div><div class="result"><div class="rart" style="background:${colourOf(p)};border:3px solid var(--cream);border-radius:18px">${g.svg(240, 300, `<use href="#mc-${p.mascot}"/>`, { label: m.name })}</div>
      <div style="display:grid;gap:14px;justify-items:start"><span class="pix" style="color:var(--green)">YOU ARE</span><h2 class="qtext" style="margin:0" tabindex="-1">${esc(m.name)} · ${esc(p.name)}</h2><p>${esc(m.bio)}</p><p class="pix" style="color:var(--yellow)">“${esc(m.line)}”</p>
      <div class="hero-cta"><button class="btn btn-y" id="qAdd" type="button">Add ${esc(p.name)} · ${inr(p.variants[0].price)}</button><a class="btn" href="/product/${p.slug}">See the flavour</a></div>
      <div style="display:flex;gap:16px;flex-wrap:wrap"><button class="btn-txt" id="qShare" type="button" style="color:var(--cream)">Copy my result</button><button class="btn-txt" id="qAgain" type="button" style="color:var(--cream)">Retake the quiz</button></div></div></div>`;
    $('.qtext', qs).focus();
    $('#qAdd', qs).addEventListener('click', () => { cart.add({ productId: p.id, variantId: p.variants[0].id, qty: 1 }); added(p.name, true); });
    $('#qAgain', qs).addEventListener('click', () => { Object.keys(score).forEach((k) => delete score[k]); i = 0; ask(); });
    $('#qShare', qs).addEventListener('click', async () => {
      const text = `I'm ${m.name} (${p.name}) on the GULLY POP flavour quiz. Which flavour are you? ${location.origin}/quiz`;
      try { await navigator.clipboard.writeText(text); toast('Copied. Go flex it.'); } catch (x) { toast(text); }
    });
  };
  qs.addEventListener('click', (e) => {
    const b = e.target.closest('[data-k]');
    if (!b) return;
    last = b.dataset.k;
    score[last] = (score[last] || 0) + 1;
    i++;
    if (i < QUIZ.length) ask(); else result();
  });
  ask();
}

/* ---------- STORY ---------- */
export async function story(el) {
  const g = G();
  setMeta('Our story', 'GULLY POP was born in Darbhanga, Bihar: legendary makhana with a new street-culture attitude.');
  el.innerHTML = `<section class="pagehead origin" style="--c:#F5EDDC"><div class="wrap"><span class="pix">OUR STORY</span><h1 class="mega">Born in Darbhanga. Made to pop.</h1></div></section>
  <section class="sec wrap"><div class="split">
    <div class="prose"><h2>The pond</h2><p>Makhana grows in the shallow ponds of Mithila, north Bihar. The seeds are gathered from the pond bed, dried, and popped into the light, crunchy puffs you know. Darbhanga sits right in the middle of it.</p><p>For generations makhana has been the quiet one: puja thalis, fasting plates, nani's steel dabba. Loved, but never loud.</p></div>
    <div class="mithila origin" style="background:#F5EDDC;color:#21503A">${originArt()}</div>
  </div></section>
  <section class="boxband band sec"><div class="wrap split">
    <div class="prose" style="color:var(--cream)"><h2 style="color:var(--yellow)">The glow-up</h2><p>Meanwhile the snack aisle got loud. So we took the same humble seed and gave it a mic: street-culture swagger, internet humour, a gang of characters and five flavours with attitude.</p><p class="h3" style="color:var(--yellow)">Same seed. Completely new energy.</p></div>
    <div>${g.svg(1200, 300, g.MASCOT_IDS.map((id, i) => `<g transform="translate(${i * 240} 0)"><use href="#mc-${id}"/></g>`).join(''), { label: 'The Gully Gang' })}</div>
  </div></section>
  <section class="sec wrap"><div class="split" style="align-items:start">
    <div class="prose"><h2>What “gully” means to us</h2><p><b style="font-family:var(--f-sign);font-size:26px">gul·ly</b> <i>noun, Hinglish</i></p><ul><li>The lane outside your house, where everyone knows everyone.</li><li>Where cricket, chai and every new trend get started.</li><li>Us: a makhana brand that talks like the street it grew up on.</li></ul></div>
    <div class="prose"><h2>Loud on purpose</h2><ul><li>We don't do beige snacks.</li><li>We don't whisper.</li><li>We don't do "just one".</li><li>We do flavour that talks back.</li><li>We do gully energy, worldwide.</li></ul><p class="h3">Pop different.</p></div>
  </div></section>
  <section class="news band sec"><div class="wrap" style="display:flex;flex-wrap:wrap;gap:16px;justify-content:space-between;align-items:center"><h2 class="h2">Taste the story.</h2><div class="hero-cta"><a class="btn btn-ink" href="/shop">Shop the drop</a><a class="btn" href="/quiz">Take the quiz</a></div></div></section>`;
}

/* ---------- FAQ ---------- */
export async function faq(el) {
  setMeta('FAQ', 'Answers about GULLY POP makhana, delivery, payments and returns.');
  el.innerHTML = `<section class="pagehead" style="--c:var(--yellow)"><div class="wrap"><span class="pix">HELP</span><h1 class="mega">Good questions.</h1><p class="lede">Can't find yours? <a href="/contact">Ask us</a>.</p></div></section><section class="sec wrap">${faqHTML(faqItems())}</section>`;
}

/* ---------- CONTACT ---------- */
export async function contact(el, m, q) {
  const C = S.config, ct = C.contact || {};
  setMeta('Contact', 'Get in touch with GULLY POP about orders, wholesale, gifting or collabs.');
  const topic = ['order', 'wholesale', 'collab', 'other'].includes(q.get('topic')) ? q.get('topic') : 'order';
  el.innerHTML = `<section class="pagehead" style="--c:var(--pink)"><div class="wrap"><span class="pix">CONTACT</span><h1 class="mega">Say hello.</h1><p class="lede">Order question, wholesale enquiry, collab idea or just a meme. We read everything.</p></div></section>
  <section class="sec wrap"><div class="split" style="align-items:start">
    <form id="cForm" class="co-step" novalidate>
      <div class="row2"><div class="field"><label for="cName">Name</label><input id="cName" name="name" autocomplete="name" required></div><div class="field"><label for="cEmail">Email</label><input id="cEmail" name="email" type="email" autocomplete="email" required></div></div>
      <div class="row2"><div class="field"><label for="cPhone">Phone (optional)</label><input id="cPhone" name="phone" type="tel" autocomplete="tel" inputmode="tel"></div><div class="field"><label for="cTopic">Topic</label><select id="cTopic" name="topic">${[['order', 'An order'], ['wholesale', 'Wholesale or corporate gifting'], ['collab', 'Collab or press'], ['other', 'Something else']].map(([v, l]) => `<option value="${v}"${v === topic ? ' selected' : ''}>${l}</option>`).join('')}</select></div></div>
      <div class="field"><label for="cMsg">Message</label><textarea id="cMsg" name="message" required></textarea></div>
      <p class="err" id="cErr" role="alert" style="color:var(--bad)"></p>
      <button class="btn btn-ink" type="submit">Send message</button>
    </form>
    <div class="prose"><h2>Reach us</h2><p><b>Email:</b> ${esc(ct.email)}<br><b>Phone:</b> ${esc(ct.phone)}<br><b>Instagram:</b> ${esc(ct.instagram)}</p><p>${esc(ct.address)}</p><h2>Wholesale &amp; gifting</h2><p>Stocking GULLY POP in your store, café or campus, or sending boxes to your team? Pick “Wholesale” in the form and tell us quantities, city and dates.</p></div>
  </div></section>`;
  $('#cForm', el).addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target, err = $('#cErr', el);
    const body = { name: f.name.value.trim(), email: f.email.value.trim(), phone: f.phone.value.trim(), topic: f.topic.value, message: f.message.value.trim() };
    const bad = [];
    $$('[aria-invalid]', f).forEach((x) => x.removeAttribute('aria-invalid'));
    if (body.name.length < 2) bad.push([f.name, 'Tell us your name.']);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(body.email)) bad.push([f.email, 'Enter a valid email address.']);
    if (body.message.length < 10) bad.push([f.message, 'Write at least a line (10+ characters).']);
    if (bad.length) { bad.forEach(([x]) => x.setAttribute('aria-invalid', 'true')); err.textContent = bad.map((b) => b[1]).join(' '); bad[0][0].focus(); return; }
    err.textContent = '';
    try { await api('/api/contact', { body }); f.innerHTML = '<p class="h3">Message sent.</p><p>We\'ll get back to you soon. Pop karo!</p>'; }
    catch (x) { err.textContent = x.message; }
  });
}

/* ---------- POLICIES (templates) ---------- */
export async function policy(el, m) {
  const C = S.config, ct = C.contact || {}, lg = C.legal || {};
  const T = {
    shipping: ['Shipping policy', `<p>We ship across India to serviceable pincodes. You can check yours on any product page.</p><h2>Dispatch &amp; delivery</h2><ul><li>Orders are dispatched within ${esc(C.dispatchDays)}.</li><li>Delivery usually takes ${esc(C.deliveryDays)} after dispatch, depending on location.</li><li>You'll get tracking details once your order ships, and you can follow it on the <a href="/track">tracking page</a>.</li></ul><h2>Charges</h2><ul><li>Free shipping on orders of ${inr(C.freeShippingThreshold)} or more (after discounts).</li><li>Orders below that: ${inr(C.shippingFee)}.</li>${C.cod.enabled ? `<li>Cash on delivery: available up to ${inr(C.cod.maxOrderTotal)}, with a ${inr(C.cod.fee)} COD fee.</li>` : ''}</ul><h2>Delays</h2><p>Weather, festivals and courier issues can occasionally slow things down. If your order is late, <a href="/contact">contact us</a> with your order ID.</p>`],
    returns: ['Returns & refunds', `<p>Because our products are food, we can't accept returns of opened packs. But if something goes wrong, we'll make it right.</p><h2>Damaged, wrong or missing items</h2><ul><li>Tell us within [48 hours] of delivery at ${esc(ct.email)} with your order ID and photos (an unboxing video helps).</li><li>We'll send a replacement or issue a refund once we've reviewed it.</li></ul><h2>Cancellations</h2><p>You can cancel any time before your order is dispatched. Contact us with your order ID.</p><h2>Refunds</h2><ul><li>Online payments are refunded to the original payment method within [5–7 business days] of approval.</li><li>COD orders are refunded by [UPI / bank transfer].</li></ul>`],
    privacy: ['Privacy policy', `<p>This policy explains what ${esc(lg.companyName)} ("GULLY POP", "we") collects when you use this site and why.</p><h2>What we collect</h2><ul><li>Order details: name, phone, email, delivery address and what you bought.</li><li>Messages you send us and your email if you join the Pop Club.</li><li>Your cart is stored in your own browser (local storage) so it survives a refresh.</li></ul><h2>Payments</h2><p>Online payments are processed by Razorpay. We never see or store your full card details.</p><h2>How we use it</h2><ul><li>To fulfil and deliver your order (shared with our courier partners only as needed).</li><li>To answer your messages and send updates you asked for.</li><li>We don't sell your personal data.</li></ul><h2>Your choices</h2><p>You can ask us to access, correct or delete your data, or unsubscribe, by writing to ${esc(ct.email)}. We handle personal data in line with applicable Indian law.</p>`],
    terms: ['Terms of use', `<p>By using this site and placing an order, you agree to these terms.</p><h2>Products &amp; pricing</h2><ul><li>Prices are in Indian Rupees and include applicable taxes.</li><li>Product images and illustrations are for representation; the pack you receive may differ slightly.</li><li>We may correct pricing errors and may cancel orders affected by them, with a full refund.</li></ul><h2>Orders</h2><p>An order is accepted when we confirm it. We may refuse or cancel an order, for example if an item is out of stock or the pincode isn't serviceable.</p><h2>Intellectual property</h2><p>The GULLY POP name, logo, characters and artwork belong to ${esc(lg.companyName)}. Please don't use them without permission.</p><h2>Liability &amp; law</h2><p>To the extent allowed by law, our liability is limited to the value of your order. These terms are governed by the laws of India; courts at [jurisdiction] have jurisdiction.</p><h2>Contact</h2><p>${esc(lg.companyName)}, ${esc(ct.address)}. FSSAI: ${esc(lg.fssai)}. GSTIN: ${esc(lg.gstin)}. Email: ${esc(ct.email)}.</p>`],
  }[m[1]];
  setMeta(T[0]);
  el.innerHTML = `<section class="pagehead" style="--c:var(--cream)"><div class="wrap"><span class="pix">POLICIES</span><h1 class="mega">${esc(T[0])}</h1></div></section><section class="sec wrap"><div class="prose"><p class="note"><b>Template.</b> Fill in the bracketed details and have this page reviewed by a legal advisor before launch.</p>${T[1]}</div></section>`;
}

/* ---------- 404 ---------- */
export async function notFound(el) {
  setMeta('Page not found');
  el.innerHTML = `<section class="sec wrap"><div class="split"><div style="max-width:320px;justify-self:center;width:100%">${G().svg(240, 300, G().mascot('chillu', { expr: 'afk' }), { label: 'Chillu, asleep' })}</div><div style="display:grid;gap:16px;justify-items:start"><span class="pix">ERROR 404</span><h1 class="h2">This page went AFK.</h1><p class="lede">It's not here. Chillu checked, then fell asleep.</p><div class="hero-cta"><a class="btn btn-ink" href="/shop">Shop the drop</a><a class="btn" href="/">Home</a></div></div></div></section>`;
}
