'use strict';
/* Public storefront API: the contract public/js depends on. */
const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawn } = require('node:child_process');
const pricing = require('../lib/pricing');
const { ROOT, PUBLIC_DIR, ORDER_ID_RE, newKey, tempDir, fixtureCatalog, fixtureConfig, startApp, call, orderBody, rawGet } = require('./helpers');

const CATALOG = fixtureCatalog();
const CONFIG = fixtureConfig();

describe('storefront API (demo store)', () => {
  let app;
  let repo;
  before(async () => {
    app = await startApp();
    repo = app.server.store.repo;
  });
  after(() => app.close());

  it('GET /api/config returns the public subset only', async () => {
    const r = await call(app.base, 'GET', '/api/config');
    assert.equal(r.status, 200);
    const c = r.json;
    assert.equal(c.storeName, 'GULLY POP');
    assert.equal(c.demo, true);
    assert.equal(c.freeShippingThreshold, 499);
    assert.deepEqual(c.cod, { enabled: true, fee: 30, maxOrderTotal: 2000 });
    assert.deepEqual(c.payments, { online: false, provider: null, keyId: null, demo: true });
    assert.deepEqual(c.blockedPincodePrefixes, ['744']);
    assert.equal(c.contact.instagram, '@gullypop.in');
    assert.equal(c.states.length, 36);
    assert.ok(!('coupons' in c));
    assert.ok(!r.text.includes('POPKARO10'));
    assert.ok(!r.text.includes('_note'));
  });

  it('GET /api/products returns products and buildBox without _note', async () => {
    const r = await call(app.base, 'GET', '/api/products');
    assert.equal(r.status, 200);
    assert.deepEqual(r.json.products.map((p) => p.id), CATALOG.products.map((p) => p.id));
    assert.deepEqual(r.json.products[0].variants, CATALOG.products[0].variants);
    assert.equal(r.json.buildBox.id, 'build-box');
    assert.ok(!r.text.includes('_note'));
    assert.ok(!('active' in r.json.products[0]));
  });

  it('POST /api/quote matches lib/pricing', async () => {
    const body = {
      items: [{ productId: 'classic', variantId: 'three', qty: 2 }, { productId: 'build-box', size: 5, picks: { classic: 2, peri: 3 } }],
      coupon: 'popkaro10',
      pincode: '846004',
      paymentMethod: 'cod',
    };
    const r = await call(app.base, 'POST', '/api/quote', body);
    assert.equal(r.status, 200);
    assert.equal(r.json.total, 937);
    const expected = JSON.parse(JSON.stringify(pricing.quote(body, CATALOG, CONFIG)));
    assert.deepEqual(r.json, expected);
  });

  it('rejects bad JSON, non-JSON bodies, unknown routes and wrong methods', async () => {
    let r = await call(app.base, 'POST', '/api/quote', '{"items": [');
    assert.equal(r.status, 400);
    assert.equal(r.json.error, 'bad_json');
    r = await call(app.base, 'POST', '/api/quote', '[1,2]');
    assert.equal(r.status, 400);
    r = await call(app.base, 'POST', '/api/quote', 'items=1', { 'content-type': 'application/x-www-form-urlencoded' });
    assert.equal(r.status, 415);
    assert.equal(r.json.error, 'unsupported_media_type');
    r = await call(app.base, 'POST', '/api/subscribe', JSON.stringify({ email: 'a@b.in' }), { 'content-type': 'text/plain' });
    assert.equal(r.status, 415);
    r = await call(app.base, 'GET', '/api/nope');
    assert.equal(r.status, 404);
    assert.equal(r.json.error, 'not_found');
    r = await call(app.base, 'GET', '/api/quote');
    assert.equal(r.status, 405);
  });

  it('enforces the 32 KB body limit', async () => {
    const r = await call(app.base, 'POST', '/api/quote', JSON.stringify({ items: [], pad: 'x'.repeat(33 * 1024) }));
    assert.equal(r.status, 413);
    assert.equal((await call(app.base, 'POST', '/api/quote', { items: [], pad: 'x'.repeat(30 * 1024) })).status, 200);
  });

  it('validates orders with field-level messages', async () => {
    let r = await call(app.base, 'POST', '/api/orders', {});
    assert.equal(r.status, 400);
    assert.equal(r.json.error, 'validation');
    for (const key of ['customer.name', 'customer.phone', 'customer.email', 'address.line1', 'address.city', 'address.state', 'address.pincode', 'items', 'paymentMethod']) {
      assert.equal(typeof r.json.fields[key], 'string', key);
    }
    r = await call(
      app.base,
      'POST',
      '/api/orders',
      orderBody({
        customer: { name: 'A', phone: '12345', email: 'nope' },
        address: { line1: 'ab', city: 'X', state: 'Narnia', pincode: '000000' },
        items: [{ productId: 'classic', variantId: 'single', qty: 21 }],
        coupon: 'NOPE',
        paymentMethod: 'bitcoin',
      }),
    );
    assert.deepEqual(Object.keys(r.json.fields).sort(), ['address.city', 'address.line1', 'address.pincode', 'address.state', 'coupon', 'customer.email', 'customer.name', 'customer.phone', 'items', 'paymentMethod']);
    r = await call(app.base, 'POST', '/api/orders', orderBody({ items: [{ productId: 'seasonal', variantId: 'single', qty: 1 }] }));
    assert.match(r.json.fields.items, /out of stock/);
    r = await call(app.base, 'POST', '/api/orders', orderBody({ address: { ...orderBody().address, pincode: '744101' } }));
    assert.match(r.json.fields['address.pincode'], /don't deliver/);
  });

  it('creates a COD order in the database (not as a file)', async () => {
    const r = await call(app.base, 'POST', '/api/orders', orderBody({ notes: 'Ring the bell' }));
    assert.equal(r.status, 201);
    assert.match(r.json.orderId, ORDER_ID_RE);
    assert.match(r.json.accessKey, /^[A-Za-z0-9_-]{24}$/);
    assert.equal(r.json.status, 'confirmed');
    assert.equal(r.json.total, 588);
    assert.deepEqual(r.json.payment, { provider: 'cod' });
    const saved = repo.getOrder(r.json.orderId);
    assert.equal(saved.customer.phone, '9876543210');
    assert.equal(saved.customer.email, 'asha@example.com');
    assert.equal(saved.address.state, 'Bihar');
    assert.equal(saved.notes, 'Ring the bell');
    assert.deepEqual(saved.totals, { subtotal: 558, mrpTotal: 594, discount: 0, shipping: 0, codFee: 30, total: 588 });
    assert.ok(!fs.existsSync(path.join(app.dataDir, 'orders', `${r.json.orderId}.json`)));
    const row = app.server.store.db.get('SELECT access_key_hash FROM orders WHERE id = ?', r.json.orderId);
    assert.equal(row.access_key_hash, crypto.createHash('sha256').update(r.json.accessKey).digest('hex'), 'only a hash of the access key is stored');
  });

  it('refuses COD above the maximum, ignores tampered prices, rejects price drift', async () => {
    let r = await call(app.base, 'POST', '/api/orders', orderBody({ items: [{ productId: 'classic', variantId: 'six', qty: 4 }] }));
    assert.match(r.json.fields.paymentMethod, /up to/);
    r = await call(app.base, 'POST', '/api/orders', orderBody({ items: [{ productId: 'cheese', variantId: 'six', qty: 1, price: 1 }], total: 1 }));
    assert.equal(r.json.total, 559);
    r = await call(app.base, 'POST', '/api/orders', orderBody({ coupon: 'popkaro10' }));
    assert.equal(r.json.total, 558 - 56 + 30);
    r = await call(app.base, 'POST', '/api/orders', orderBody({ expectedTotal: 1 }));
    assert.equal(r.status, 409);
    assert.equal(r.json.error, 'price_changed');
  });

  it('GET /api/orders/:id needs the access key and does not reveal which part was wrong', async () => {
    const created = (await call(app.base, 'POST', '/api/orders', orderBody())).json;
    const ok = await call(app.base, 'GET', `/api/orders/${created.orderId}?k=${created.accessKey}`);
    assert.equal(ok.status, 200);
    assert.equal(ok.json.address.city, 'Darbhanga');
    assert.equal(ok.headers.get('cache-control'), 'no-store');
    assert.ok(!('accessKey' in ok.json));
    const wrongKey = await call(app.base, 'GET', `/api/orders/${created.orderId}?k=wrongwrongwrongwrongwron`);
    const unknown = await call(app.base, 'GET', `/api/orders/GP-200101-ZZZZ?k=${created.accessKey}`);
    assert.equal(wrongKey.status, 404);
    assert.equal(wrongKey.text, unknown.text);
  });

  it('runs the demo payment flow', async () => {
    const created = await call(app.base, 'POST', '/api/orders', orderBody({ paymentMethod: 'online' }));
    assert.equal(created.json.status, 'pending_payment');
    assert.deepEqual(created.json.payment, { provider: 'demo' });
    const { orderId, accessKey } = created.json;
    assert.deepEqual((await call(app.base, 'GET', `/api/orders/${orderId}?k=${accessKey}`)).json.checkout, { provider: 'demo' });
    assert.equal((await call(app.base, 'POST', `/api/orders/${orderId}/demo-pay`, { accessKey: 'nope' })).status, 404);
    let r = await call(app.base, 'POST', `/api/orders/${orderId}/demo-pay`, { accessKey });
    assert.deepEqual(r.json, { ok: true, status: 'paid' });
    r = await call(app.base, 'POST', `/api/orders/${orderId}/demo-pay`, { accessKey });
    assert.deepEqual(r.json, { ok: true, status: 'paid' });
    const after = (await call(app.base, 'GET', `/api/orders/${orderId}?k=${accessKey}`)).json;
    assert.equal(after.status, 'paid');
    assert.equal(after.timeline.filter((e) => e.status === 'paid').length, 1);
    const cod = (await call(app.base, 'POST', '/api/orders', orderBody())).json;
    assert.equal((await call(app.base, 'POST', `/api/orders/${cod.orderId}/demo-pay`, { accessKey: cod.accessKey })).status, 409);
  });

  it('refuses Razorpay verify and webhook when they are not configured', async () => {
    const created = (await call(app.base, 'POST', '/api/orders', orderBody({ paymentMethod: 'online' }))).json;
    const r = await call(app.base, 'POST', `/api/orders/${created.orderId}/verify`, { accessKey: created.accessKey, razorpay_order_id: 'o', razorpay_payment_id: 'p', razorpay_signature: 's' });
    assert.equal(r.status, 409);
    assert.equal((await call(app.base, 'POST', '/api/razorpay/webhook', { event: 'payment.captured' })).status, 503);
  });

  it('tracks an order only when the phone matches (blind-index lookup)', async () => {
    const created = (await call(app.base, 'POST', '/api/orders', orderBody())).json;
    const r = await call(app.base, 'POST', '/api/track', { orderId: created.orderId.toLowerCase(), phone: '098765 43210' });
    assert.equal(r.status, 200);
    assert.equal(r.json.orderId, created.orderId);
    assert.deepEqual(r.json.lines, [{ name: 'Classic Salted', label: '3 packs', qty: 2 }]);
    for (const hidden of ['address', 'customer', 'email', 'accessKey']) assert.ok(!(hidden in r.json), hidden);
    assert.ok(!r.text.includes('asha@example.com'));
    const wrong = await call(app.base, 'POST', '/api/track', { orderId: created.orderId, phone: '9123456789' });
    const missing = await call(app.base, 'POST', '/api/track', { orderId: 'GP-200101-ZZZZ', phone: '9876543210' });
    assert.equal(wrong.status, 404);
    assert.equal(wrong.text, missing.text);
    const bad = await call(app.base, 'POST', '/api/track', { orderId: 'hello', phone: '1' });
    assert.equal(bad.status, 400);
  });

  it('subscribes emails with de-duplication', async () => {
    assert.deepEqual((await call(app.base, 'POST', '/api/subscribe', { email: 'fan@example.com' })).json, { ok: true });
    assert.deepEqual((await call(app.base, 'POST', '/api/subscribe', { email: 'FAN@example.com ' })).json, { ok: true });
    assert.equal((await call(app.base, 'POST', '/api/subscribe', { email: 'nope' })).status, 400);
    assert.deepEqual(repo.listSubscribers().map((s) => s.email), ['fan@example.com']);
  });

  it('accepts and validates contact messages', async () => {
    let r = await call(app.base, 'POST', '/api/contact', { name: 'Ravi', email: 'ravi@shop.in', phone: '+91 91234 56789', topic: 'wholesale', message: 'We would like to stock GULLY POP.' });
    assert.deepEqual(r.json, { ok: true });
    r = await call(app.base, 'POST', '/api/contact', { name: 'R', email: 'x', topic: 'spam', message: 'short', phone: 'call me' });
    assert.deepEqual(Object.keys(r.json.fields).sort(), ['email', 'message', 'name', 'phone', 'topic']);
    assert.equal(repo.listMessages()[0].name, 'Ravi');
  });

  it('serves static files, SPA routes and security headers', async () => {
    for (const p of ['/', '/shop', '/product/peri-peri', '/checkout', '/order/GP-261105-ABCD', '/track', '/policies/returns']) {
      const r = await call(app.base, 'GET', p);
      assert.equal(r.status, 200, p);
      assert.ok(r.text.includes('SPA-INDEX'), p);
      assert.equal(r.headers.get('cache-control'), 'no-cache');
    }
    const js = await call(app.base, 'GET', '/js/app.js');
    assert.match(js.headers.get('content-type'), /^text\/javascript/);
    assert.equal((await call(app.base, 'GET', '/js/app.js', undefined, { 'if-none-match': js.headers.get('etag') })).status, 304);
    assert.equal((await call(app.base, 'GET', '/js/missing.js')).status, 404);
    const h = js.headers;
    const csp = h.get('content-security-policy');
    assert.match(csp, /script-src 'self' https:\/\/checkout\.razorpay\.com/);
    assert.match(csp, /style-src 'self' 'unsafe-inline' https:\/\/fonts\.googleapis\.com/);
    assert.match(csp, /frame-src https:\/\/api\.razorpay\.com https:\/\/checkout\.razorpay\.com/);
    assert.equal(h.get('x-content-type-options'), 'nosniff');
    assert.equal(h.get('referrer-policy'), 'strict-origin-when-cross-origin');
    assert.equal(h.get('x-frame-options'), 'SAMEORIGIN');
    assert.equal(h.get('cross-origin-resource-policy'), 'same-origin');
    assert.equal(h.get('cross-origin-opener-policy'), 'same-origin-allow-popups');
    assert.ok(h.get('permissions-policy'));
    assert.equal(h.get('strict-transport-security'), null, 'no HSTS without FORCE_HTTPS');
    const admin = await call(app.base, 'GET', '/admin');
    assert.ok(admin.text.includes('ADMIN-PAGE'));
    assert.equal(admin.headers.get('x-frame-options'), 'DENY');
    assert.match(admin.headers.get('content-security-policy'), /frame-ancestors 'none'/);
    assert.equal(admin.headers.get('cross-origin-opener-policy'), 'same-origin');
    assert.equal(admin.headers.get('cache-control'), 'no-store');
  });

  it('blocks path traversal and dotfiles', async () => {
    for (const p of ['/../secret.txt', '/..%2fsecret.txt', '/%2e%2e/secret.txt', '/js/..%2f..%2fsecret.txt', '/..%5csecret.txt', '/%252e%252e/secret.txt', '/.hidden', '/js/../../../secret.txt']) {
      const r = await rawGet(app.base, p);
      assert.ok(!r.body.includes('TOP-SECRET'), p);
      assert.ok(!r.body.includes('HIDDEN-DOTFILE'), p);
    }
  });

  it('GET /api/health reports the database without leaking versions', async () => {
    const r = await call(app.base, 'GET', '/api/health');
    assert.deepEqual(r.json, { ok: true, db: true });
  });
});

/* ---------------- Razorpay ---------------- */

function startMockRazorpay() {
  const state = { fail: false, calls: [], n: 0 };
  const server = http.createServer((req, res) => {
    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', () => {
      const parsed = body ? JSON.parse(body) : {};
      state.calls.push({ url: req.url, auth: req.headers.authorization, body: parsed });
      res.setHeader('content-type', 'application/json');
      if (state.fail) {
        res.writeHead(500);
        return res.end(JSON.stringify({ error: { description: 'mock failure' } }));
      }
      state.n++;
      res.writeHead(200);
      res.end(JSON.stringify({ id: `order_MOCK${state.n}`, amount: parsed.amount, currency: parsed.currency, receipt: parsed.receipt }));
    });
  });
  return new Promise((resolve) =>
    server.listen(0, '127.0.0.1', () => {
      state.base = `http://127.0.0.1:${server.address().port}`;
      state.close = () => new Promise((r) => (server.closeAllConnections(), server.close(r)));
      resolve(state);
    }),
  );
}

const RZP_KEY_ID = 'rzp_test_KEY123';
const RZP_SECRET = 'test_secret_abc123';
const WEBHOOK_SECRET = 'whsec_test_456';
const sign = (secret, data) => crypto.createHmac('sha256', secret).update(data).digest('hex');

describe('storefront API (Razorpay configured)', () => {
  let app;
  let mock;
  before(async () => {
    mock = await startMockRazorpay();
    app = await startApp({ env: { RAZORPAY_KEY_ID: RZP_KEY_ID, RAZORPAY_KEY_SECRET: RZP_SECRET, RAZORPAY_WEBHOOK_SECRET: WEBHOOK_SECRET, RAZORPAY_API_BASE: mock.base } });
  });
  after(async () => {
    await app.close();
    await mock.close();
  });
  const onlineOrder = async (over = {}) => (await call(app.base, 'POST', '/api/orders', orderBody({ paymentMethod: 'online', ...over }))).json;

  it('advertises Razorpay without leaking secrets', async () => {
    const r = await call(app.base, 'GET', '/api/config');
    assert.deepEqual(r.json.payments, { online: true, provider: 'razorpay', keyId: RZP_KEY_ID, demo: false });
    assert.ok(!r.text.includes(RZP_SECRET));
  });

  it('creates a Razorpay order and returns checkout options', async () => {
    const before = mock.calls.length;
    const o = await onlineOrder();
    assert.equal(o.payment.provider, 'razorpay');
    assert.equal(o.payment.amount, 55800);
    assert.deepEqual(o.payment.prefill, { name: 'Asha Kumari', email: 'asha@example.com', contact: '+919876543210' });
    const sent = mock.calls[before];
    assert.equal(sent.auth, 'Basic ' + Buffer.from(`${RZP_KEY_ID}:${RZP_SECRET}`).toString('base64'));
    assert.deepEqual(sent.body, { amount: 55800, currency: 'INR', receipt: o.orderId, notes: { orderId: o.orderId } });
    const view = (await call(app.base, 'GET', `/api/orders/${o.orderId}?k=${o.accessKey}`)).json;
    assert.equal(view.payment.razorpayOrderId, o.payment.razorpayOrderId);
    assert.equal(view.checkout.razorpayOrderId, o.payment.razorpayOrderId);
  });

  it('verifies the checkout signature', async () => {
    const o = await onlineOrder();
    const rid = o.payment.razorpayOrderId;
    const url = `/api/orders/${o.orderId}/verify`;
    let r = await call(app.base, 'POST', url, { accessKey: o.accessKey, razorpay_order_id: rid, razorpay_payment_id: 'pay_1', razorpay_signature: sign('wrong', `${rid}|pay_1`) });
    assert.equal(r.status, 400);
    assert.equal(r.json.error, 'bad_signature');
    r = await call(app.base, 'POST', url, { accessKey: o.accessKey, razorpay_order_id: 'order_X', razorpay_payment_id: 'pay_1', razorpay_signature: sign(RZP_SECRET, 'order_X|pay_1') });
    assert.equal(r.status, 400);
    const good = { accessKey: o.accessKey, razorpay_order_id: rid, razorpay_payment_id: 'pay_1', razorpay_signature: sign(RZP_SECRET, `${rid}|pay_1`) };
    assert.deepEqual((await call(app.base, 'POST', url, good)).json, { ok: true, status: 'paid' });
    assert.deepEqual((await call(app.base, 'POST', url, good)).json, { ok: true, status: 'paid' });
    const stored = app.server.store.repo.getOrder(o.orderId);
    assert.equal(stored.payment.razorpayPaymentId, 'pay_1');
    assert.equal(stored.timeline.filter((e) => e.status === 'paid').length, 1);
  });

  it('does not allow demo payments when Razorpay is configured', async () => {
    const o = await onlineOrder();
    assert.equal((await call(app.base, 'POST', `/api/orders/${o.orderId}/demo-pay`, { accessKey: o.accessKey })).status, 403);
  });

  it('marks orders paid from a signed webhook, idempotently, matching by Razorpay order id', async () => {
    const o = await onlineOrder();
    const payload = JSON.stringify({ event: 'payment.captured', payload: { payment: { entity: { id: 'pay_W1', order_id: o.payment.razorpayOrderId, amount: 55800, notes: { orderId: o.orderId } } } } });
    assert.equal((await call(app.base, 'POST', '/api/razorpay/webhook', payload, { 'x-razorpay-signature': sign('nope', payload) })).status, 400);
    const headers = { 'x-razorpay-signature': sign(WEBHOOK_SECRET, payload) };
    assert.equal((await call(app.base, 'POST', '/api/razorpay/webhook', payload, headers)).json.status, 'paid');
    assert.equal((await call(app.base, 'POST', '/api/razorpay/webhook', payload, headers)).status, 200);
    const stored = app.server.store.repo.getOrder(o.orderId);
    assert.equal(stored.payment.via, 'webhook');
    assert.equal(stored.timeline.filter((e) => e.status === 'paid').length, 1);

    const o2 = await onlineOrder();
    const p2 = JSON.stringify({ event: 'order.paid', payload: { order: { entity: { id: o2.payment.razorpayOrderId, amount_paid: 55800, notes: [] } }, payment: { entity: { id: 'pay_W2', order_id: o2.payment.razorpayOrderId } } } });
    assert.equal((await call(app.base, 'POST', '/api/razorpay/webhook', p2, { 'x-razorpay-signature': sign(WEBHOOK_SECRET, p2) })).json.status, 'paid');
    const other = JSON.stringify({ event: 'refund.created', payload: {} });
    assert.deepEqual((await call(app.base, 'POST', '/api/razorpay/webhook', other, { 'x-razorpay-signature': sign(WEBHOOK_SECRET, other), 'content-type': 'text/plain' })).json, { ok: true, ignored: true });
    const big = JSON.stringify({ event: 'x', pad: 'x'.repeat(40 * 1024) });
    assert.equal((await call(app.base, 'POST', '/api/razorpay/webhook', big, { 'x-razorpay-signature': sign(WEBHOOK_SECRET, big) })).status, 413);
  });

  it('returns 502, marks payment_failed and releases a coupon use when Razorpay is down', async () => {
    const repo = app.server.store.repo;
    repo.insertCoupon({ code: 'ONEUSE', type: 'flat', value: 10, minSubtotal: 0, maxUses: 1 });
    mock.fail = true;
    try {
      const r = await call(app.base, 'POST', '/api/orders', orderBody({ paymentMethod: 'online', coupon: 'oneuse' }));
      assert.equal(r.status, 502);
      assert.equal(r.json.error, 'payment_gateway');
      assert.equal(repo.getOrder(r.json.orderId).status, 'payment_failed');
      assert.equal(repo.getCoupon('ONEUSE').usedCount, 0);
    } finally {
      mock.fail = false;
    }
    assert.equal((await call(app.base, 'POST', '/api/orders', orderBody())).status, 201);
  });
});

describe('storefront API (other configurations)', () => {
  it('rejects online payment when demo=false and Razorpay is not configured', async () => {
    const app = await startApp({ config: { demo: false } });
    try {
      assert.deepEqual((await call(app.base, 'GET', '/api/config')).json.payments, { online: false, provider: null, keyId: null, demo: false });
      assert.ok((await call(app.base, 'POST', '/api/orders', orderBody({ paymentMethod: 'online' }))).json.fields.paymentMethod);
    } finally {
      await app.close();
    }
  });

  it('rate-limits order creation per IP', async () => {
    const app = await startApp({ env: { RATE_LIMIT_ORDERS: '2' } });
    try {
      assert.equal((await call(app.base, 'POST', '/api/orders', orderBody())).status, 201);
      assert.equal((await call(app.base, 'POST', '/api/orders', orderBody())).status, 201);
      const r = await call(app.base, 'POST', '/api/orders', orderBody());
      assert.equal(r.status, 429);
      assert.ok(Number(r.headers.get('retry-after')) > 0);
    } finally {
      await app.close();
    }
  });

  it('starts from the command line (npm start) and serves /api/health', async () => {
    const env = { ...process.env, PORT: '0', DATA_DIR: tempDir('cli'), DATA_KEY: newKey(), PUBLIC_DIR, BACKUP_AUTO: '0' };
    delete env.RAZORPAY_KEY_ID;
    delete env.RAZORPAY_KEY_SECRET;
    delete env.NODE_ENV;
    const child = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', path.join(ROOT, 'server.js')], { env, stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    try {
      const port = await new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error(`server did not start: ${out}`)), 8000);
        const onData = (c) => {
          out += c;
          const m = /running on http:\/\/localhost:(\d+)/.exec(out);
          if (m) {
            clearTimeout(timer);
            resolve(Number(m[1]));
          }
        };
        child.stdout.on('data', onData);
        child.stderr.on('data', (c) => (out += c));
        child.on('exit', (code) => reject(new Error(`server exited (${code}): ${out}`)));
      });
      assert.match(out, /FIRST-RUN SETUP/);
      assert.match(out, /setup code:\s+[A-Z2-9]{5}-[A-Z2-9]{5}/);
      assert.ok(!/ExperimentalWarning/.test(out));
      assert.deepEqual((await call(`http://127.0.0.1:${port}`, 'GET', '/api/health')).json, { ok: true, db: true });
    } finally {
      child.kill('SIGTERM');
      await new Promise((resolve) => (child.exitCode !== null ? resolve() : child.on('exit', resolve)));
    }
    assert.equal(child.exitCode, 0, 'graceful shutdown exits 0');
  });
});
