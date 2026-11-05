/* GULLY POP storefront: cart page, checkout, payment hand-off, order confirmation, tracking. */
import { $, $$, esc, inr, S, api, cart, lineKey, describeLine, toast, nav, onLeave, setMeta, stepper, openModal, INDIAN_STATES, validPin } from './lib.js';

const G = () => window.GP;
const LAST = 'gp-last-order';
const remember = (id, k) => { try { localStorage.setItem(LAST, JSON.stringify({ id, k })); } catch (e) { /* ignore */ } };
const lastOrder = () => { try { return JSON.parse(localStorage.getItem(LAST) || 'null'); } catch (e) { return null; } };
const emptyState = (title, sub) => `<section class="sec wrap"><div class="empty"><div class="art">${G().svg(240, 300, '<use href="#mc-chillu"/>', { label: 'Chillu' })}</div><h1 class="h2">${title}</h1><p class="lede">${sub}</p><a class="btn btn-y" href="/shop">Shop the drop</a></div></section>`;
const unitPrice = (l) => {
  if (l.productId === 'build-box') { const sz = S.buildBox.sizes.find((s) => s.size === l.size); return sz ? sz.size * sz.pricePerPack : 0; }
  const p = S.byId[l.productId], v = p && p.variants.find((x) => x.id === l.variantId);
  return v ? v.price : 0;
};

/* ---------- CART PAGE ---------- */
export async function cartPage(el) {
  setMeta('Your cart');
  const paint = () => {
    if (!cart.lines.length) { el.innerHTML = emptyState('Your stash is empty.', 'Chillu is waiting. Go pick a flavour.'); return; }
    const est = cart.estimate(), left = Math.max(0, S.config.freeShippingThreshold - est);
    el.innerHTML = `<div class="wrap"><nav class="crumbs" aria-label="Breadcrumb"><a href="/">Home</a><span>/</span><span aria-current="page">Cart</span></nav></div>
    <div class="wrap co"><div class="co-step"><h1 class="h3">Your stash (${cart.count()})</h1>${cart.lines.map((l) => {
      const d = describeLine(l);
      return `<div class="line" data-k="${esc(lineKey(l))}"><div class="line-thumb" style="--c:${d.colour}">${d.art}</div><div><div class="line-name">${esc(d.name)}</div><div class="line-meta">${esc(d.meta)}</div><div style="margin-top:8px">${stepper(l.qty, 0, 20, `Quantity of ${d.name}`, 'sm')}</div></div><div class="line-r"><b>${inr(unitPrice(l) * l.qty)}</b><button class="btn-txt" data-rm>Remove</button></div></div>`;
    }).join('')}</div>
    <aside class="co-sum"><div class="sumrow"><span>Subtotal</span><b>${inr(est)}</b></div><p class="muted" style="font-size:14px">${left > 0 ? `Add ${inr(left)} more for free shipping.` : 'Free shipping unlocked.'} Coupons and COD fee are applied at checkout.</p><a class="btn btn-ink btn-block" href="/checkout">Checkout</a><a class="btn btn-block" href="/shop">Keep shopping</a></aside></div>`;
  };
  paint();
  el.addEventListener('click', (e) => {
    const line = e.target.closest('.line[data-k]');
    if (!line) return;
    const k = line.dataset.k, l = cart.lines.find((x) => lineKey(x) === k);
    if (e.target.closest('[data-rm]')) cart.remove(k);
    const st = e.target.closest('[data-step]');
    if (st && l) cart.setQty(k, l.qty + Number(st.dataset.step));
  });
  cart.subs.add(paint);
  onLeave(() => cart.subs.delete(paint));
}

/* ---------- payment helpers ---------- */
function loadRazorpay() {
  return new Promise((res, rej) => {
    if (window.Razorpay) return res();
    const s = document.createElement('script');
    s.src = 'https://checkout.razorpay.com/v1/checkout.js';
    s.onload = () => res();
    s.onerror = () => rej(new Error("We couldn't open the payment window. Check your connection and try again."));
    document.head.appendChild(s);
  });
}
async function payRazorpay(id, k, pay) {
  await loadRazorpay();
  return new Promise((resolve) => {
    const rzp = new window.Razorpay({
      key: pay.keyId,
      amount: pay.amount,
      currency: pay.currency || 'INR',
      name: pay.name || 'GULLY POP',
      description: pay.description || `Order ${id}`,
      order_id: pay.razorpayOrderId,
      prefill: pay.prefill || {},
      notes: { orderId: id },
      theme: { color: '#15111A' },
      handler: async (resp) => {
        try {
          await api(`/api/orders/${encodeURIComponent(id)}/verify`, { body: { accessKey: k, ...resp } });
          cart.clear();
          resolve('paid');
        } catch (e) { toast(e.message); resolve('error'); }
      },
      modal: { ondismiss: () => resolve('dismissed') },
    });
    rzp.on('payment.failed', (r) => toast((r && r.error && r.error.description) || 'Payment failed. You can try again.'));
    rzp.open();
  });
}
function payDemo(id, k, total) {
  return new Promise((resolve) => {
    const m = openModal(`<span class="pix" style="color:var(--pink)">PREVIEW STORE · TEST PAYMENT</span><h2 class="h3">Pay ${inr(total)}</h2><p>This store is in preview mode, so no money moves. Choose what happens next to test the full flow.</p><div style="display:grid;gap:10px"><button class="btn btn-ink" data-r="ok">Simulate successful payment</button><button class="btn" data-r="fail">Simulate failed payment</button><button class="btn-txt" data-r="cancel">Cancel</button></div>`, () => resolve('dismissed'));
    m.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-r]');
      if (!b) return;
      if (b.dataset.r === 'ok') {
        b.disabled = true;
        try { await api(`/api/orders/${encodeURIComponent(id)}/demo-pay`, { body: { accessKey: k } }); cart.clear(); closeModalSilently(); resolve('paid'); }
        catch (x) { toast(x.message); b.disabled = false; }
      } else { closeModalSilently(); resolve(b.dataset.r === 'fail' ? 'failed' : 'dismissed'); }
    });
  });
}
function closeModalSilently() { const w = $('#modal'); w.hidden = true; w.innerHTML = ''; document.body.classList.remove('lock'); }
async function startPayment(id, k, pay, total) {
  if (pay.provider === 'razorpay') return payRazorpay(id, k, pay);
  if (pay.provider === 'demo') return payDemo(id, k, total);
  return 'cod';
}

/* ---------- CHECKOUT ---------- */
const PHONE = (v) => v.replace(/[\s-]/g, '').replace(/^(\+91|91|0)(?=\d{10}$)/, '');
export async function checkout(el) {
  setMeta('Checkout');
  if (!cart.lines.length) { el.innerHTML = emptyState('Nothing to check out.', 'Your cart is empty. Let\'s fix that.'); return; }
  const C = S.config, P = C.payments || {};
  const pays = [];
  if (P.online) pays.push(['online', 'UPI, cards & netbanking', 'Pay securely with Razorpay. UPI, debit/credit cards, netbanking and wallets.']);
  else if (P.demo) pays.push(['online', 'Pay online (test mode)', 'Preview store: you can simulate a successful or failed payment.']);
  if (C.cod && C.cod.enabled) pays.push(['cod', 'Cash on delivery', `Pay when it arrives. +${inr(C.cod.fee)} COD fee, orders up to ${inr(C.cod.maxOrderTotal)}.`]);
  let pay = pays[0] ? pays[0][0] : null, coupon = '', quote = null, seq = 0, busy = false;
  const f = (id, label, attrs = '', hint = '') => `<div class="field"><label for="${id}">${label}</label><input id="${id}" name="${id}" ${attrs}>${hint ? `<span class="hint">${hint}</span>` : ''}<span class="err" id="err-${id}"></span></div>`;
  el.innerHTML = `<div class="wrap"><nav class="crumbs" aria-label="Breadcrumb"><a href="/">Home</a><span>/</span><a href="/cart">Cart</a><span>/</span><span aria-current="page">Checkout</span></nav><h1 class="h2" style="margin-top:12px">Checkout.</h1></div>
  <div class="wrap co">
    <form id="coForm" novalidate style="display:grid;gap:18px">
      <div class="co-step"><h2><i>1</i>Contact</h2>
        ${f('customer-name', 'Full name', 'autocomplete="name" required maxlength="80"')}
        <div class="row2">${f('customer-phone', 'Mobile number', 'type="tel" inputmode="tel" autocomplete="tel-national" required placeholder="10-digit mobile"', 'For delivery updates.')}${f('customer-email', 'Email', 'type="email" autocomplete="email" required', 'Order confirmation goes here.')}</div>
      </div>
      <div class="co-step"><h2><i>2</i>Delivery address</h2>
        <div class="row2">${f('address-pincode', 'Pincode', 'inputmode="numeric" autocomplete="postal-code" maxlength="6" required')}${f('address-city', 'City / town', 'autocomplete="address-level2" required maxlength="60"')}</div>
        <div class="field"><label for="address-state">State / UT</label><select id="address-state" name="address-state" autocomplete="address-level1" required><option value="">Select</option>${INDIAN_STATES.map((s) => `<option>${esc(s)}</option>`).join('')}</select><span class="err" id="err-address-state"></span></div>
        ${f('address-line1', 'House / flat, building, street', 'autocomplete="address-line1" required maxlength="200"')}
        <div class="row2">${f('address-line2', 'Area / locality (optional)', 'autocomplete="address-line2" maxlength="200"')}${f('address-landmark', 'Landmark (optional)', 'maxlength="120"')}</div>
      </div>
      <div class="co-step"><h2><i>3</i>Payment</h2>
        ${pays.length ? `<fieldset class="pay"><legend class="sr">Payment method</legend>${pays.map(([v, t, d], i) => `<label class="payopt"><input type="radio" name="pay" value="${v}"${i === 0 ? ' checked' : ''}><span><span><b>${t}</b><small>${esc(d)}</small></span><span></span></span></label>`).join('')}</fieldset>` : '<p class="formerr">Payments aren\'t set up yet. Please contact us to order.</p>'}
        <div class="field"><label for="notes">Order notes (optional)</label><textarea id="notes" maxlength="500" style="min-height:80px" placeholder="Gate code, delivery time, a message for the gang..."></textarea></div>
      </div>
      <div id="formErr" role="alert"></div>
      <button class="btn btn-ink btn-block" id="placeBtn" type="submit"${pays.length ? '' : ' disabled'}>Place order</button>
      <p class="muted" style="font-size:13px">By placing your order you agree to our <a href="/policies/terms">terms</a>, <a href="/policies/shipping">shipping</a> and <a href="/policies/returns">returns</a> policies.</p>
    </form>
    <aside class="co-sum" aria-label="Order summary"><h2 class="h3">Your order</h2><div id="sumLines"></div>
      <div class="coupon"><label class="sr" for="couponIn">Coupon code</label><input id="couponIn" placeholder="Coupon code" autocomplete="off"><button class="btn btn-sm" id="couponBtn" type="button">Apply</button></div><p id="couponMsg" class="pinres" aria-live="polite"></p>
      <div id="sumTotals" aria-live="polite"></div>
      <p class="muted" style="font-size:13px">Prices include all taxes. Payments are processed securely by Razorpay; we never store card details.</p>
    </aside>
  </div>`;
  const form = $('#coForm', el);
  const val = (id) => ($('#' + id, el).value || '').trim();
  const paintLines = () => {
    $('#sumLines', el).innerHTML = cart.lines.map((l) => { const d = describeLine(l); return `<div class="line" style="grid-template-columns:52px minmax(0,1fr) auto"><div class="line-thumb" style="--c:${d.colour};width:52px;height:52px">${d.art}</div><div><div class="line-name" style="font-size:16px">${esc(d.name)} × ${l.qty}</div><div class="line-meta">${esc(d.meta)}</div></div><b>${inr(unitPrice(l) * l.qty)}</b></div>`; }).join('');
  };
  const paintTotals = () => {
    const q = quote;
    if (!q) { $('#sumTotals', el).innerHTML = `<div class="sumrow total"><span>Estimated total</span><b>${inr(cart.estimate())}</b></div>`; return; }
    $('#sumTotals', el).innerHTML = `<div class="sumrow"><span>Subtotal</span><span>${inr(q.subtotal)}</span></div>${q.discount ? `<div class="sumrow"><span>Discount${q.coupon && q.coupon.valid ? ` (${esc(q.coupon.code)})` : ''}</span><span class="disc">−${inr(q.discount)}</span></div>` : ''}<div class="sumrow"><span>Shipping</span><span>${q.shipping ? inr(q.shipping) : '<b class="disc">FREE</b>'}</span></div>${q.codFee ? `<div class="sumrow"><span>COD fee</span><span>${inr(q.codFee)}</span></div>` : ''}<div class="sumrow total"><span>Total</span><span>${inr(q.total)}</span></div>${q.freeShippingRemaining > 0 ? `<p class="muted" style="font-size:13px">Add ${inr(q.freeShippingRemaining)} more for free shipping.</p>` : ''}${(q.errors || []).length ? `<p class="formerr">${q.errors.map((x) => esc(x.message || x)).join('<br>')}</p>` : ''}`;
    const codIn = $('input[name="pay"][value="cod"]', el);
    if (codIn && q.cod) {
      codIn.disabled = !q.cod.available;
      codIn.closest('.payopt').style.opacity = q.cod.available ? '' : '.5';
      const small = codIn.closest('.payopt').querySelector('small');
      if (!q.cod.available && q.cod.message) small.textContent = q.cod.message;
      if (!q.cod.available && pay === 'cod') { const on = $('input[name="pay"][value="online"]', el); if (on) { on.checked = true; pay = 'online'; refresh(); } }
    }
    $('#placeBtn', el).textContent = `${pay === 'cod' ? 'Place order' : 'Pay'} · ${inr(q.total)}`;
    $('#placeBtn', el).disabled = !pays.length || (q.errors || []).length > 0;
  };
  const refresh = async () => {
    const my = ++seq, pin = val('address-pincode');
    try {
      const q = await api('/api/quote', { body: { items: cart.items(), coupon: coupon || undefined, pincode: validPin(pin) ? pin : undefined, paymentMethod: pay } });
      if (my !== seq) return;
      quote = q;
      const cm = $('#couponMsg', el);
      if (coupon && q.coupon) { cm.className = 'pinres ' + (q.coupon.valid ? 'ok' : 'bad'); cm.textContent = q.coupon.valid ? `${q.coupon.code} applied: ${q.coupon.label || ''}` : (q.coupon.message || 'That code didn\'t work.'); }
      if (q.pincode && validPin(pin)) setErr('address-pincode', q.pincode.serviceable === false ? (q.pincode.message || 'We don\'t deliver to this pincode yet.') : '');
      paintTotals();
    } catch (e) { if (my === seq) { quote = null; paintTotals(); } }
  };
  const setErr = (id, msg) => {
    const inp = $('#' + id, el), out = $('#err-' + id, el);
    if (inp) { if (msg) inp.setAttribute('aria-invalid', 'true'); else inp.removeAttribute('aria-invalid'); }
    if (out) out.textContent = msg || '';
  };
  paintLines(); paintTotals(); refresh();
  $('#couponBtn', el).addEventListener('click', () => { coupon = val('couponIn').toUpperCase(); if (!coupon) { $('#couponMsg', el).textContent = ''; } refresh(); });
  $('#couponIn', el).addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); $('#couponBtn', el).click(); } });
  $('#address-pincode', el).addEventListener('input', (e) => { e.target.value = e.target.value.replace(/\D/g, '').slice(0, 6); if (e.target.value.length === 6) refresh(); });
  form.addEventListener('change', (e) => { if (e.target.name === 'pay') { pay = e.target.value; refresh(); } });
  const check = () => {
    const errs = {};
    const name = val('customer-name'), phone = PHONE(val('customer-phone')), email = val('customer-email');
    if (name.length < 2) errs['customer-name'] = 'Tell us your name.';
    if (!/^[6-9]\d{9}$/.test(phone)) errs['customer-phone'] = 'Enter a 10-digit Indian mobile number.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) errs['customer-email'] = 'Enter a valid email address.';
    if (!validPin(val('address-pincode'))) errs['address-pincode'] = 'Enter a valid 6-digit pincode.';
    if (val('address-city').length < 2) errs['address-city'] = 'Enter your city or town.';
    if (!val('address-state')) errs['address-state'] = 'Pick your state.';
    if (val('address-line1').length < 3) errs['address-line1'] = 'Enter your house/flat and street.';
    return errs;
  };
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (busy) return;
    const fe = $('#formErr', el);
    fe.innerHTML = '';
    $$('[aria-invalid]', form).forEach((x) => x.removeAttribute('aria-invalid'));
    $$('.err', form).forEach((x) => (x.textContent = ''));
    const errs = check();
    if (Object.keys(errs).length) { Object.entries(errs).forEach(([k, v]) => setErr(k, v)); $('#' + Object.keys(errs)[0], el).focus(); return; }
    busy = true;
    const btn = $('#placeBtn', el), label = btn.textContent;
    btn.disabled = true; btn.textContent = 'Popping your order…';
    const body = {
      items: cart.items(), coupon: coupon || undefined, paymentMethod: pay,
      customer: { name: val('customer-name'), phone: PHONE(val('customer-phone')), email: val('customer-email') },
      address: { line1: val('address-line1'), line2: val('address-line2'), landmark: val('address-landmark'), city: val('address-city'), state: val('address-state'), pincode: val('address-pincode') },
      notes: val('notes'),
      expectedTotal: quote ? quote.total : undefined,
    };
    try {
      const r = await api('/api/orders', { body });
      remember(r.orderId, r.accessKey);
      const out = r.payment && r.payment.provider !== 'cod' ? await startPayment(r.orderId, r.accessKey, r.payment, r.total) : 'cod';
      if (out === 'cod') cart.clear();
      if (out === 'failed') toast('Payment failed (simulated). Your order is saved; you can retry.');
      nav.go(`/order/${encodeURIComponent(r.orderId)}?k=${encodeURIComponent(r.accessKey)}`);
    } catch (x) {
      const fields = x.data && x.data.fields;
      if (x.status === 409 && x.data && x.data.error === 'price_changed') {
        if (x.data.quote) { quote = x.data.quote; paintTotals(); } else refresh();
        fe.innerHTML = '<p class="formerr">Prices or offers changed while you were checking out. Please look at the new total and place the order again.</p>';
        fe.scrollIntoView({ block: 'center' });
      } else if (fields) {
        const unknown = [];
        Object.entries(fields).forEach(([k, v]) => { const id = k.replace('.', '-'); if ($('#' + id, el)) setErr(id, v); else unknown.push(v); });
        if (unknown.length) fe.innerHTML = `<p class="formerr">${unknown.map(esc).join('<br>')}</p>`;
        const first = $('[aria-invalid="true"]', form); if (first) first.focus();
      } else fe.innerHTML = `<p class="formerr">${esc(x.message)}</p>`;
      btn.disabled = false; btn.textContent = label;
    } finally { busy = false; }
  });
}

/* ---------- ORDER ---------- */
const STEPS = ['Placed', 'Confirmed', 'Packed', 'Shipped', 'Delivered'];
const stepOf = (s) => ({ pending_payment: 0, payment_failed: 0, confirmed: 1, paid: 1, packed: 2, shipped: 3, delivered: 4 })[s] ?? -1;
const stepsHTML = (status) => {
  const at = stepOf(status);
  if (at < 0) return '';
  return `<ol class="steps" aria-label="Order progress">${STEPS.map((t, i) => `<li class="${i < at ? 'done' : i === at ? 'done now' : ''}"><i></i>${t}</li>`).join('')}</ol>`;
};
const statusCopy = (o) => ({
  confirmed: ['Order popped!', `We've got it. Pay ${inr(o.totals.total)} in cash when it arrives.`, 'dhamaka', 'hype'],
  paid: ['Order popped!', 'Payment received. Your makhana is getting ready.', 'dhamaka', 'hype'],
  pending_payment: ['Almost there.', 'Your order is saved but the payment isn\'t done yet.', 'chillu', 'chill'],
  payment_failed: ["Payment didn't go through.", 'No money was taken for this attempt. You can try again.', 'tadka', 'rage'],
  packed: ['Packed and ready.', 'Your order is packed and waiting for the courier.', 'makku', 'cool'],
  shipped: ['On its way!', 'Your order has left the gully.', 'jugaad', 'smooth'],
  delivered: ['Delivered. Pop karo!', 'Hope it crunched. Tag us when you open it.', 'makku', 'hype'],
  cancelled: ['Order cancelled.', 'This order was cancelled. Questions? Contact us.', 'chillu', 'afk'],
  refunded: ['Refunded.', 'This order was refunded to your original payment method.', 'chillu', 'chill'],
})[o.status] || ['Your order', '', 'makku', 'cool'];
export async function order(el, m, q) {
  const id = decodeURIComponent(m[1]), k = q.get('k') || ((lastOrder() || {}).id === id ? lastOrder().k : '');
  setMeta(`Order ${id}`);
  let o;
  try { o = await api(`/api/orders/${encodeURIComponent(id)}?k=${encodeURIComponent(k)}`); }
  catch (e) { el.innerHTML = `<section class="sec wrap"><div class="prose"><h1 class="h2">Order not found.</h1><p class="lede">We couldn't open that order from this link. You can look it up with your phone number instead.</p><p><a class="btn btn-ink" href="/track?id=${encodeURIComponent(id)}">Track with phone number</a></p></div></section>`; return; }
  const g = G(), [title, sub, who, ex] = statusCopy(o), a = o.address || {}, T = o.totals || {};
  const canPay = o.status === 'pending_payment' || o.status === 'payment_failed';
  el.innerHTML = `<section class="sec wrap" style="padding-top:28px"><div class="okcard">
    <div class="okcard-top"><div style="display:grid;gap:10px"><span class="pix">ORDER ${esc(o.id)}</span><h1 class="h2">${esc(title)}</h1><p class="lede">${esc(sub)}</p>${canPay ? `<div class="hero-cta"><button class="btn btn-ink" id="payNow">Pay ${inr(T.total)} now</button></div>` : ''}</div><div>${g.svg(240, 300, g.mascot(who, { expr: ex }), { label: g.M[who].name })}</div></div>
    <div class="okcard-b">
      ${stepsHTML(o.status)}
      <div class="split" style="align-items:start">
        <div style="display:grid;gap:8px"><h2 class="h3">What you got</h2>${(o.lines || []).map((l) => `<div class="sumrow"><span>${esc(l.name)}${l.label ? ` · ${esc(l.label)}` : ''} × ${l.qty}</span><span>${inr(l.lineTotal)}</span></div>`).join('')}
          <div class="sumrow" style="margin-top:8px"><span>Subtotal</span><span>${inr(T.subtotal)}</span></div>${T.discount ? `<div class="sumrow"><span>Discount</span><span class="disc">−${inr(T.discount)}</span></div>` : ''}<div class="sumrow"><span>Shipping</span><span>${T.shipping ? inr(T.shipping) : 'FREE'}</span></div>${T.codFee ? `<div class="sumrow"><span>COD fee</span><span>${inr(T.codFee)}</span></div>` : ''}<div class="sumrow total"><span>Total</span><span>${inr(T.total)}</span></div></div>
        <div style="display:grid;gap:8px"><h2 class="h3">Delivering to</h2><p>${esc(o.customer && o.customer.name)}<br>${esc(a.line1)}${a.line2 ? ', ' + esc(a.line2) : ''}${a.landmark ? '<br>Near ' + esc(a.landmark) : ''}<br>${esc(a.city)}, ${esc(a.state)} ${esc(a.pincode)}<br>${esc(o.customer && o.customer.phone)}</p>
          <p><b>Payment:</b> ${o.paymentMethod === 'cod' ? 'Cash on delivery' : 'Online'}${o.payment && o.payment.provider === 'demo' ? ' (test mode)' : ''}</p>
          <h2 class="h3" style="margin-top:8px">What happens next</h2><ul style="margin:0;padding-left:18px"><li>We pack your order in ${esc(S.config.dispatchDays)}.</li><li>You'll get tracking details when it ships.</li><li>Delivery usually takes ${esc(S.config.deliveryDays)} after dispatch.</li></ul></div>
      </div>
      <div class="hero-cta"><a class="btn" href="/track?id=${encodeURIComponent(o.id)}">Track this order</a><a class="btn btn-y" href="/shop">Keep shopping</a><button class="btn-txt" id="copyId" type="button">Copy order ID</button></div>
    </div></div></section>`;
  $('#copyId', el).addEventListener('click', async () => { try { await navigator.clipboard.writeText(o.id); toast('Order ID copied'); } catch (x) { toast(o.id); } });
  const payBtn = $('#payNow', el);
  if (payBtn) payBtn.addEventListener('click', async () => {
    const P = S.config.payments || {};
    const rzpId = (o.payment && o.payment.razorpayOrderId) || o.razorpayOrderId;
    let out;
    if (o.checkout && o.checkout.provider) out = await startPayment(o.id, k, o.checkout, T.total);
    else if (P.online && rzpId) out = await startPayment(o.id, k, { provider: 'razorpay', keyId: P.keyId, razorpayOrderId: rzpId, amount: Math.round(T.total * 100), currency: 'INR', name: S.config.storeName, prefill: { name: o.customer.name, email: o.customer.email, contact: o.customer.phone } }, T.total);
    else if (P.demo) out = await startPayment(o.id, k, { provider: 'demo' }, T.total);
    else { toast('Online payment isn\'t available right now. Please contact us.'); return; }
    if (out === 'paid') nav.go(`/order/${encodeURIComponent(o.id)}?k=${encodeURIComponent(k)}`, true);
  });
}

/* ---------- TRACK ---------- */
export async function track(el, m, q) {
  setMeta('Track your order');
  const last = lastOrder();
  el.innerHTML = `<section class="pagehead" style="--c:var(--orange)"><div class="wrap"><span class="pix">TRACK</span><h1 class="mega">Where's my makhana?</h1><p class="lede">Enter your order ID and the mobile number you ordered with.</p></div></section>
  <section class="sec wrap"><div class="split" style="align-items:start">
    <form id="tForm" class="co-step" novalidate><div class="field"><label for="tId">Order ID</label><input id="tId" autocomplete="off" placeholder="GP-YYMMDD-XXXX" value="${esc(q.get('id') || (last && last.id) || '')}"></div><div class="field"><label for="tPhone">Mobile number</label><input id="tPhone" type="tel" inputmode="tel" autocomplete="tel-national" placeholder="10-digit mobile"></div><p class="err" id="tErr" role="alert" style="color:var(--bad)"></p><button class="btn btn-ink" type="submit">Track order</button></form>
    <div id="tOut" aria-live="polite"><div class="prose"><p class="muted">Your order ID is in your confirmation email and on the confirmation page. Lost it? <a href="/contact?topic=order">Contact us</a>.</p></div></div>
  </div></section>`;
  $('#tForm', el).addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = $('#tId', el).value.trim().toUpperCase(), phone = PHONE($('#tPhone', el).value.trim()), err = $('#tErr', el);
    if (!id || !/^[6-9]\d{9}$/.test(phone)) { err.textContent = 'Enter your order ID and a 10-digit mobile number.'; return; }
    err.textContent = '';
    try {
      const t = await api('/api/track', { body: { orderId: id, phone } });
      const [title] = statusCopy({ status: t.status, totals: { total: t.total } });
      $('#tOut', el).innerHTML = `<div class="okcard"><div class="okcard-b"><span class="pix">ORDER ${esc(t.orderId)}</span><h2 class="h2" style="font-size:clamp(32px,4vw,48px)">${esc(title)}</h2>${stepsHTML(t.status)}<div style="display:grid;gap:6px">${(t.lines || []).map((l) => `<div class="sumrow"><span>${esc(l.name)}${l.label ? ' · ' + esc(l.label) : ''}</span><span>× ${l.qty}</span></div>`).join('')}<div class="sumrow total"><span>Total</span><span>${inr(t.total)}</span></div></div>${t.trackingId ? `<p><b>Courier:</b> ${esc(t.courier || '')} · <b>Tracking ID:</b> ${esc(t.trackingId)}</p>` : ''}<div style="display:grid;gap:4px">${(t.timeline || []).slice().reverse().map((x) => `<div class="sumrow" style="font-size:14px"><span>${esc(String(x.status).replace(/_/g, ' '))}${x.note ? ' · ' + esc(x.note) : ''}</span><span class="muted">${new Date(x.at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}</span></div>`).join('')}</div></div></div>`;
    } catch (x) { err.textContent = x.status === 404 ? "We couldn't find an order with that ID and mobile number." : x.message; }
  });
}
