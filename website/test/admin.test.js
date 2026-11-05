'use strict';
/* Dashboard features: orders, products, Build Your Box, settings, coupons, audit; production safety. */
const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { createServer } = require('../server.js');
const { ROOT, PUBLIC_DIR, newKey, tempDir, writeCatalog, startApp, call, AdminClient, ownerClient, orderBody } = require('./helpers');

describe('admin: orders', () => {
  let app;
  let owner;
  before(async () => {
    app = await startApp();
    owner = await ownerClient(app);
  });
  after(() => app.close());

  it('lists newest first and searches by order id, exact phone and exact email', async () => {
    const a = (await call(app.base, 'POST', '/api/orders', orderBody())).json;
    const b = (
      await call(app.base, 'POST', '/api/orders', orderBody({ customer: { name: 'Bina Rai', phone: '9811122233', email: 'bina@example.com' } }))
    ).json;
    let r = await owner.get('/api/admin/orders');
    assert.deepEqual(r.json.orders.slice(0, 2).map((o) => o.id), [b.orderId, a.orderId]);
    assert.equal(r.headers.get('cache-control'), 'no-store');
    r = await owner.get('/api/admin/orders?q=' + encodeURIComponent('+91 98111 22233'));
    assert.deepEqual(r.json.orders.map((o) => o.id), [b.orderId]);
    r = await owner.get('/api/admin/orders?q=BINA@EXAMPLE.COM');
    assert.deepEqual(r.json.orders.map((o) => o.id), [b.orderId]);
    r = await owner.get(`/api/admin/orders?q=${a.orderId.slice(-4).toLowerCase()}`);
    assert.ok(r.json.orders.some((o) => o.id === a.orderId), 'partial order id');
    // an all-letter id suffix is still found by id (regression: it used to be treated as a name)
    const repo = app.server.store.repo;
    const copy = repo.getOrder(a.orderId);
    repo.insertOrder({ ...copy, id: 'GP-200101-KVEH', createdAt: '2020-01-01T00:00:00.000Z', timeline: [{ status: 'confirmed', at: '2020-01-01T00:00:00.000Z', note: 'old' }] }, { accessKey: 'k'.repeat(24) });
    assert.deepEqual((await owner.get('/api/admin/orders?q=kveh')).json.orders.map((o) => o.id), ['GP-200101-KVEH']);
    r = await owner.get('/api/admin/orders?q=bina');
    assert.deepEqual(r.json.orders.map((o) => o.id), [b.orderId], 'name search');
    r = await owner.get('/api/admin/orders?q=9811122234');
    assert.equal(r.json.total, 0, 'phone search is exact');
    assert.equal((await owner.get(`/api/admin/orders/${a.orderId}`)).json.customer.name, 'Asha Kumari');
  });

  it('updates status/courier with public and internal notes, reflected on tracking', async () => {
    const o = (await call(app.base, 'POST', '/api/orders', orderBody({ customer: { name: 'Track Me', phone: '9700000001', email: 't@example.com' } }))).json;
    let r = await owner.patch(`/api/admin/orders/${o.orderId}`, { status: 'teleported' });
    assert.equal(r.status, 400);
    r = await owner.patch(`/api/admin/orders/${o.orderId}`, { status: 'shipped', courier: 'Delhivery', trackingId: 'AWB123', note: 'On its way!' });
    assert.equal(r.status, 200);
    assert.equal(r.json.timeline.at(-1).by, 'owner@example.com');
    r = await owner.patch(`/api/admin/orders/${o.orderId}`, { note: 'Customer was rude', internal: true });
    assert.equal(r.json.timeline.at(-1).internal, true);
    const t = await call(app.base, 'POST', '/api/track', { orderId: o.orderId, phone: '9700000001' });
    assert.equal(t.json.courier, 'Delhivery');
    assert.ok(t.json.timeline.some((e) => e.note === 'On its way!'));
    assert.ok(!t.text.includes('rude'));
    assert.ok(!t.text.includes('owner@example.com'));
    r = await owner.patch(`/api/admin/orders/${o.orderId}`, { status: 'delivered' });
    assert.equal(r.json.payment.status, 'paid', 'COD is collected on delivery');
    const audit = (await owner.get('/api/admin/audit')).json.entries;
    assert.ok(audit.some((e) => e.action === 'order.updated' && e.target === o.orderId && e.detail.to === 'delivered'));
  });

  it('exports an Excel-friendly CSV with formula injection escaped', async () => {
    await call(app.base, 'POST', '/api/orders', orderBody({ customer: { name: '@Evil Name', phone: '9811100000', email: 'evil@example.com' }, address: { line1: '=HYPERLINK("http://x")', line2: '+cmd|calc', city: 'Patna', state: 'Bihar', pincode: '800001' } }));
    const csv = await owner.get('/api/admin/orders.csv');
    assert.equal(csv.status, 200);
    assert.match(csv.headers.get('content-type'), /^text\/csv/);
    assert.ok(csv.text.startsWith('﻿Order ID,'));
    assert.ok(csv.text.includes(`"'=HYPERLINK(""http://x"")"`));
    assert.ok(csv.text.includes("'+cmd|calc"));
    assert.ok(csv.text.includes("'@Evil Name"));
    const stats = (await owner.get('/api/admin/stats')).json;
    assert.ok(stats.orders >= 4);
    assert.equal(typeof stats.byStatus.confirmed, 'number');
    assert.ok(stats.revenuePaid > 0);
  });
});

describe('admin: products, Build Your Box and settings', () => {
  let app;
  let owner;
  before(async () => {
    app = await startApp();
    owner = await ownerClient(app);
  });
  after(() => app.close());
  const quote = (items, extra = {}) => call(app.base, 'POST', '/api/quote', { items, ...extra }).then((r) => r.json);

  it('edits a product and its variants; /api/products and /api/quote change immediately', async () => {
    const list = (await owner.get('/api/admin/products')).json;
    assert.equal(list.products.length, 8);
    const classic = list.products.find((p) => p.id === 'classic');
    const variants = classic.variants.map((v) => (v.id === 'single' ? { ...v, price: 109, mrp: 119, weight: '60 g' } : v));
    variants.push({ id: 'twelve', label: '12 packs', weight: '12 x 50 g', packs: 12, price: 999, mrp: 1188 });
    let r = await owner.patch('/api/admin/products/classic', { name: 'Classic Salted+', short: 'New short', badge: 'NEW', variants });
    assert.equal(r.status, 200, r.text);
    const pub = (await call(app.base, 'GET', '/api/products')).json.products.find((p) => p.id === 'classic');
    assert.equal(pub.name, 'Classic Salted+');
    assert.equal(pub.badge, 'NEW');
    assert.equal(pub.slug, 'classic-slug', 'fields the form does not edit are kept');
    assert.deepEqual(pub.variants.map((v) => v.id), ['single', 'three', 'six', 'twelve']);
    assert.equal((await quote([{ productId: 'classic', variantId: 'single', qty: 1 }])).subtotal, 109);
    assert.equal((await quote([{ productId: 'classic', variantId: 'twelve', qty: 1 }])).subtotal, 999);
    // remove a variant
    r = await owner.patch('/api/admin/products/classic', { variants: variants.filter((v) => v.id !== 'six') });
    assert.equal(r.status, 200);
    assert.equal((await quote([{ productId: 'classic', variantId: 'six', qty: 1 }])).errors[0].code, 'unknown_variant');
    const audit = (await owner.get('/api/admin/audit')).json.entries.find((e) => e.action === 'product.updated');
    assert.deepEqual(audit.detail['variant six'], ['removed', null]);
  });

  it('edits product copy (tagline, description, ingredients, allergens, shelf life, highlights)', async () => {
    const r = await owner.patch('/api/admin/products/peri', {
      tagline: 'HEAT ON.',
      description: 'Smoky and tangy.\nSecond paragraph.',
      ingredients: 'Makhana, peri peri seasoning',
      allergens: 'Contains milk solids',
      shelfLife: '6 months',
      notes: ['Spicy', '  ', 'Roasted'],
    });
    assert.equal(r.status, 200, r.text);
    const peri = (await call(app.base, 'GET', '/api/products')).json.products.find((p) => p.id === 'peri');
    assert.equal(peri.description, 'Smoky and tangy.\nSecond paragraph.');
    assert.equal(peri.ingredients, 'Makhana, peri peri seasoning');
    assert.deepEqual(peri.notes, ['Spicy', 'Roasted']);
    assert.equal((await owner.patch('/api/admin/products/peri', { notes: Array(9).fill('x') })).status, 400);
  });

  it('npm run catalog:import re-applies products.json (backup first, visibility kept)', async () => {
    await owner.patch('/api/admin/products/raw', { active: false });
    const fs = require('node:fs');
    const file = path.join(app.catalogDir, 'products.json');
    const catalog = JSON.parse(fs.readFileSync(file, 'utf8'));
    catalog.products.find((p) => p.id === 'raw').variants[0].price = 205;
    catalog.products.push({ id: 'new-one', slug: 'new-one', type: 'raw', name: 'New One', inStock: true, variants: [{ id: 'x', label: 'X', packs: 1, price: 10, mrp: 10 }] });
    fs.writeFileSync(file, JSON.stringify(catalog));
    const run = spawnSync(process.execPath, ['--disable-warning=ExperimentalWarning', path.join(ROOT, 'scripts', 'catalog-import.js')], {
      env: { ...process.env, DATA_DIR: app.dataDir, CATALOG_DIR: app.catalogDir, DATA_KEY: app.env.DATA_KEY },
      encoding: 'utf8',
    });
    assert.equal(run.status, 0, run.stderr + run.stdout);
    assert.match(run.stdout, /products updated, 1 added/);
    const admin = (await owner.get('/api/admin/products')).json.products;
    const raw = admin.find((p) => p.id === 'raw');
    assert.equal(raw.variants[0].price, 205);
    assert.equal(raw.active, false, 'hidden stays hidden');
    assert.ok((await call(app.base, 'GET', '/api/products')).json.products.some((p) => p.id === 'new-one'));
    assert.ok(fs.readdirSync(path.join(app.dataDir, 'backups')).some((n) => n.startsWith('pre-catalog-import-')));
  });

  it('validates prices, MRP, weight and variant ids', async () => {
    const bad = [{ id: 'single', label: '1 pack', weight: 'x'.repeat(41), packs: 0, price: 0, mrp: 50 }, { id: 'single', label: '', packs: 1, price: 99.5, mrp: 99 }];
    const r = await owner.patch('/api/admin/products/peri', { variants: bad });
    assert.equal(r.status, 400);
    const f = r.json.fields;
    for (const k of ['variants.0.weight', 'variants.0.packs', 'variants.0.price', 'variants.1.id', 'variants.1.label', 'variants.1.price']) assert.ok(f[k], k);
    const mrp = await owner.patch('/api/admin/products/peri', { variants: [{ id: 'single', label: '1', packs: 1, price: 120, mrp: 100 }] });
    assert.match(mrp.json.fields['variants.0.mrp'], /lower than the price/);
    assert.equal((await owner.patch('/api/admin/products/peri', { variants: [] })).status, 400);
    assert.equal((await owner.patch('/api/admin/products/nope', { name: 'x' })).status, 404);
  });

  it('hides products (excluded from the shop and checkout) and only deletes products without orders', async () => {
    let r = await owner.patch('/api/admin/products/mint', { active: false });
    assert.equal(r.status, 200);
    let pub = (await call(app.base, 'GET', '/api/products')).json;
    assert.ok(!pub.products.some((p) => p.id === 'mint'));
    assert.ok(!pub.buildBox.eligible.includes('mint'), 'hidden flavours are not offered in Build Your Box');
    assert.equal((await quote([{ productId: 'mint', variantId: 'single', qty: 1 }])).errors[0].code, 'unknown_product');
    assert.equal((await quote([{ productId: 'build-box', size: 5, picks: { mint: 5 } }])).errors[0].code, 'invalid_picks');
    assert.ok((await owner.get('/api/admin/products')).json.products.some((p) => p.id === 'mint' && p.active === false), 'still listed for the admin');
    await owner.patch('/api/admin/products/mint', { active: true });
    assert.ok((await call(app.base, 'GET', '/api/products')).json.products.some((p) => p.id === 'mint'));

    // out of stock toggle
    await owner.patch('/api/admin/products/cream', { inStock: false });
    assert.equal((await quote([{ productId: 'cream', variantId: 'single', qty: 1 }])).errors[0].code, 'out_of_stock');

    // delete: refused once ordered, allowed otherwise
    await call(app.base, 'POST', '/api/orders', orderBody({ items: [{ productId: 'build-box', size: 5, picks: { cheese: 5 } }] }));
    r = await owner.del('/api/admin/products/cheese');
    assert.equal(r.status, 409, 'cheese was ordered inside a Build Your Box');
    assert.equal(r.json.error, 'has_orders');
    assert.equal((await owner.del('/api/admin/products/seasonal')).status, 200);
    pub = (await call(app.base, 'GET', '/api/products')).json;
    assert.ok(!pub.products.some((p) => p.id === 'seasonal'));
  });

  it('edits Build Your Box sizes and prices', async () => {
    let r = await owner.put('/api/admin/build-box', { sizes: [{ size: 5, pricePerPack: 80 }, { size: 5, pricePerPack: 70 }] });
    assert.equal(r.status, 400);
    r = await owner.put('/api/admin/build-box', { sizes: [{ size: 6, pricePerPack: 80 }], eligible: ['classic', 'peri'] });
    assert.equal(r.status, 200);
    const pub = (await call(app.base, 'GET', '/api/products')).json.buildBox;
    assert.deepEqual(pub.sizes, [{ size: 6, pricePerPack: 80 }]);
    assert.deepEqual(pub.eligible, ['classic', 'peri']);
    assert.equal((await quote([{ productId: 'build-box', size: 6, picks: { classic: 6 } }])).subtotal, 480);
    assert.equal((await quote([{ productId: 'build-box', size: 5, picks: { classic: 5 } }])).errors[0].code, 'invalid_box_size');
  });

  it('edits settings; /api/config and /api/quote use them immediately', async () => {
    let r = await owner.patch('/api/admin/settings', { shippingFee: -1, cod: { fee: 'x' }, legal: { fssai: '123', gstin: 'bad' }, contact: { email: 'nope' }, blockedPincodePrefixes: ['abc'] });
    assert.equal(r.status, 400);
    for (const k of ['shippingFee', 'cod.fee', 'legal.fssai', 'legal.gstin', 'contact.email', 'blockedPincodePrefixes']) assert.ok(r.json.fields[k], k);
    r = await owner.patch('/api/admin/settings', {
      freeShippingThreshold: 999,
      shippingFee: 59,
      cod: { fee: 40 },
      dispatchDays: '1 business day',
      contact: { instagram: 'gullypop.in' },
      legal: { fssai: '10012345678901', gstin: '10abcde1234f1z5', address: 'Darbhanga, Bihar' },
      blockedPincodePrefixes: ['744', '682559'],
    });
    assert.equal(r.status, 200, r.text);
    const cfg = (await call(app.base, 'GET', '/api/config')).json;
    assert.equal(cfg.freeShippingThreshold, 999);
    assert.equal(cfg.shippingFee, 59);
    assert.deepEqual(cfg.cod, { enabled: true, fee: 40, maxOrderTotal: 2000 }, 'nested settings are merged');
    assert.equal(cfg.contact.instagram, '@gullypop.in');
    assert.equal(cfg.contact.email, 'hello@example.in', 'untouched contact fields are kept');
    assert.equal(cfg.legal.gstin, '10ABCDE1234F1Z5');
    assert.deepEqual(cfg.blockedPincodePrefixes, ['744', '682559']);
    const q = await quote([{ productId: 'peri', variantId: 'six', qty: 1 }], { paymentMethod: 'cod', pincode: '682559' });
    assert.equal(q.shipping, 59, '529 < 999 free-shipping threshold');
    assert.equal(q.codFee, 40);
    assert.equal(q.pincode.serviceable, false);
    r = await owner.patch('/api/admin/settings', { cod: { enabled: false } });
    assert.equal((await quote([{ productId: 'peri', variantId: 'six', qty: 1 }], { paymentMethod: 'cod' })).cod.available, false);
    assert.ok((await owner.get('/api/admin/audit')).json.entries.some((e) => e.action === 'settings.updated'));
  });
});

describe('admin: coupons', () => {
  let app;
  let owner;
  before(async () => {
    app = await startApp();
    owner = await ownerClient(app);
  });
  after(() => app.close());
  const quote = (coupon) => call(app.base, 'POST', '/api/quote', { items: [{ productId: 'classic', variantId: 'six', qty: 1 }], coupon }).then((r) => r.json);

  it('creates, edits and deactivates coupons with validation', async () => {
    let r = await owner.post('/api/admin/coupons', { code: 'x', type: 'percent', value: 150 });
    assert.equal(r.status, 400);
    assert.ok(r.json.fields.code && r.json.fields.value);
    r = await owner.post('/api/admin/coupons', { code: 'popkaro10', type: 'flat', value: 5 });
    assert.match(r.json.fields.code, /already exists/);
    r = await owner.post('/api/admin/coupons', { code: 'launch20', type: 'percent', value: 20, minSubtotal: 100, maxDiscount: 50, expiresOn: '2099-12-31' });
    assert.equal(r.status, 201);
    assert.equal(r.json.code, 'LAUNCH20');
    assert.equal(r.json.label, '20% off orders above ₹100');
    assert.equal((await quote('Launch20')).discount, 50, 'capped at maxDiscount');
    r = await owner.patch('/api/admin/coupons/LAUNCH20', { value: 5 });
    assert.equal(r.status, 200);
    assert.equal((await quote('LAUNCH20')).discount, 26, '5% of 529, under the cap');
    r = await owner.patch('/api/admin/coupons/LAUNCH20', { active: false });
    assert.match((await quote('LAUNCH20')).coupon.message, /no longer active/);
    r = await owner.patch('/api/admin/coupons/POPKARO10', { expiresOn: '2020-01-01' });
    assert.match((await quote('POPKARO10')).coupon.message, /expired/);
    assert.equal((await owner.patch('/api/admin/coupons/NOPE1', { active: false })).status, 404);
  });

  it('counts uses inside the order transaction: max uses holds under concurrent orders', async () => {
    assert.equal((await owner.post('/api/admin/coupons', { code: 'FIRST2', type: 'flat', value: 25, maxUses: 2 })).status, 201);
    const results = await Promise.all(Array.from({ length: 6 }, () => call(app.base, 'POST', '/api/orders', orderBody({ coupon: 'first2' }))));
    const ok = results.filter((r) => r.status === 201);
    const refused = results.filter((r) => r.status === 400);
    assert.equal(ok.length, 2);
    assert.equal(refused.length, 4);
    for (const r of refused) assert.match(r.json.fields.coupon, /fully used/);
    for (const r of ok) assert.equal(r.json.total, 558 + 30 - 25);
    const c = (await owner.get('/api/admin/coupons')).json.coupons.find((x) => x.code === 'FIRST2');
    assert.equal(c.usedCount, 2);
    assert.equal((await owner.get('/api/admin/orders')).json.orders.filter((o) => o.coupon && o.coupon.code === 'FIRST2').length, 2);
  });
});

describe('production safety', () => {
  it('refuses to start without DATA_KEY (createServer and npm start)', () => {
    assert.throws(() => createServer({ env: { NODE_ENV: 'production', DATA_DIR: tempDir('prodnokey') } }), /DATA_KEY/);
    const run = spawnSync(process.execPath, ['--disable-warning=ExperimentalWarning', path.join(ROOT, 'server.js')], {
      env: { ...process.env, NODE_ENV: 'production', DATA_KEY: '', DATA_DIR: tempDir('prodnokey2'), PORT: '0' },
      encoding: 'utf8',
      timeout: 10000,
    });
    assert.equal(run.status, 1);
    assert.match(run.stderr, /DATA_KEY is not set/);
  });

  it('disables demo payments in production even if the setting says demo', async () => {
    const app = await startApp({ env: { NODE_ENV: 'production' }, config: { demo: true } });
    try {
      const cfg = (await call(app.base, 'GET', '/api/config')).json;
      assert.equal(cfg.demo, false);
      assert.deepEqual(cfg.payments, { online: false, provider: null, keyId: null, demo: false });
      const online = await call(app.base, 'POST', '/api/orders', orderBody({ paymentMethod: 'online' }));
      assert.equal(online.status, 400);
      assert.ok(online.json.fields.paymentMethod);
      const cod = (await call(app.base, 'POST', '/api/orders', orderBody())).json;
      assert.equal((await call(app.base, 'POST', `/api/orders/${cod.orderId}/demo-pay`, { accessKey: cod.accessKey })).status, 403);
      const owner = await ownerClient(app);
      const r = await owner.patch('/api/admin/settings', { demo: true });
      assert.equal(r.status, 400);
      assert.match(r.json.fields.demo, /production/);
      assert.equal((await owner.get('/api/admin/settings')).json.production, true);
    } finally {
      await app.close();
    }
  });

  it('FORCE_HTTPS redirects plain HTTP and sends HSTS on HTTPS (via TRUST_PROXY)', async () => {
    const app = await startApp({ env: { FORCE_HTTPS: '1', TRUST_PROXY: '1' } });
    try {
      const res = await fetch(`${app.base}/shop?x=1`, { redirect: 'manual' });
      assert.equal(res.status, 301);
      assert.equal(res.headers.get('location'), `https://${new URL(app.base).host}/shop?x=1`);
      const post = await fetch(`${app.base}/api/quote`, { method: 'POST', redirect: 'manual', headers: { 'content-type': 'application/json' }, body: '{}' });
      assert.equal(post.status, 308);
      assert.equal((await fetch(`${app.base}/api/health`)).status, 200, 'health checks are not redirected');
      const secure = await call(app.base, 'GET', '/shop', undefined, { 'x-forwarded-proto': 'https' });
      assert.equal(secure.status, 200);
      assert.equal(secure.headers.get('strict-transport-security'), 'max-age=31536000; includeSubDomains');
    } finally {
      await app.close();
    }
  });

  it('never logs request bodies, cookies or PII', async () => {
    const lines = [];
    const orig = console.log;
    const origWarn = console.warn;
    console.log = (...a) => lines.push(a.join(' '));
    console.warn = (...a) => lines.push(a.join(' '));
    let server;
    try {
      const dataDir = tempDir('logs');
      server = createServer({ env: { DATA_KEY: newKey(), DATA_DIR: dataDir, CATALOG_DIR: writeCatalog(tempDir('logscat')), PUBLIC_DIR, BACKUP_AUTO: '0' }, onSetupCode: () => {} });
      await new Promise((r) => server.listen(0, '127.0.0.1', r));
      const base = `http://127.0.0.1:${server.address().port}`;
      const o = (await call(base, 'POST', '/api/orders', orderBody({ customer: { name: 'Loggable Name', phone: '9123412341', email: 'logme@example.com' } }))).json;
      await call(base, 'GET', `/api/orders/${o.orderId}?k=${o.accessKey}`);
      await call(base, 'POST', '/api/track', { orderId: o.orderId, phone: '9123412341' });
      await new AdminClient(base).login('who@example.com', 'some password typed here');
    } finally {
      console.log = orig;
      console.warn = origWarn;
      if (server) await new Promise((r) => (server.closeAllConnections(), server.close(r)));
    }
    const all = lines.join('\n');
    assert.match(all, /POST \/api\/orders 201/);
    for (const needle of ['Loggable', '9123412341', 'logme@', 'who@example.com', 'some password', 'k=']) assert.ok(!all.includes(needle), needle);
  });
});
