'use strict';
/*
 * GULLY POP backend tests. Run: node --test test/
 * Each server runs on a random port against temp data/catalog/public dirs, so real data is never touched.
 */
const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawn } = require('node:child_process');

const ROOT = path.join(__dirname, '..');
const { createServer, loadEnvFile, csvCell } = require('../server.js');
const pricing = require('../lib/pricing');

const ADMIN_TOKEN = 'test-admin-token-0123456789abcdef';
const RZP_KEY_ID = 'rzp_test_KEY123';
const RZP_SECRET = 'test_secret_abc123';
const WEBHOOK_SECRET = 'whsec_test_456';
const ORDER_ID_RE = /^GP-\d{6}-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{4}$/;

const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'gullypop-test-'));
after(() => fs.rmSync(TMP, { recursive: true, force: true }));

/* ---------------- fixtures ---------------- */

function flavourVariants() {
  return [
    { id: 'single', label: '1 pack', packs: 1, weight: '50 g', price: 99, mrp: 99 },
    { id: 'three', label: '3 packs', packs: 3, weight: '3 x 50 g', price: 279, mrp: 297 },
    { id: 'six', label: '6 packs', packs: 6, weight: '6 x 50 g', price: 529, mrp: 594 },
  ];
}

function fixtureCatalog() {
  const flavours = [
    ['classic', 'Classic Salted'],
    ['peri', 'Peri Peri'],
    ['cream', 'Cream & Onion'],
    ['cheese', 'Cheese Blast'],
    ['mint', 'Mint Masala'],
  ].map(([id, name]) => ({
    id,
    slug: id + '-slug',
    type: 'flavoured',
    name,
    inStock: true,
    _note: 'private product note',
    variants: flavourVariants(),
  }));
  return {
    _note: 'SAMPLE prices',
    products: [
      ...flavours,
      {
        id: 'raw',
        slug: 'raw-makhana',
        type: 'raw',
        name: 'Raw Makhana',
        inStock: true,
        variants: [
          { id: 'regular', label: 'Regular', packs: 1, price: 199, mrp: 199 },
          { id: 'family', label: 'Family', packs: 1, price: 379, mrp: 398 },
        ],
      },
      {
        id: 'gang-box',
        slug: 'gully-gang-box',
        type: 'combo',
        name: 'The Gully Gang Box',
        inStock: true,
        contents: ['classic', 'peri', 'cream', 'cheese', 'mint'],
        variants: [{ id: 'box', label: '5 packs, one of each', packs: 5, price: 449, mrp: 495 }],
      },
      {
        id: 'seasonal',
        slug: 'seasonal',
        type: 'flavoured',
        name: 'Seasonal Special',
        inStock: false,
        variants: [{ id: 'single', label: '1 pack', packs: 1, price: 99, mrp: 99 }],
      },
    ],
    buildBox: {
      id: 'build-box',
      name: 'Build Your Box',
      eligible: ['classic', 'peri', 'cream', 'cheese', 'mint'],
      sizes: [
        { size: 5, pricePerPack: 90 },
        { size: 10, pricePerPack: 85 },
      ],
    },
  };
}

function fixtureConfig(overrides = {}) {
  return {
    _note: 'SAMPLE settings',
    storeName: 'GULLY POP',
    demo: true,
    currency: 'INR',
    freeShippingThreshold: 499,
    shippingFee: 49,
    cod: { enabled: true, fee: 30, maxOrderTotal: 2000 },
    coupons: {
      POPKARO10: { type: 'percent', value: 10, minSubtotal: 299, label: '10% off orders above ₹299' },
      GULLY50: { type: 'flat', value: 50, minSubtotal: 499, label: '₹50 off orders above ₹499' },
    },
    maxQtyPerLine: 20,
    blockedPincodePrefixes: ['744'],
    dispatchDays: '1–2 business days',
    deliveryDays: '3–7 business days',
    contact: { email: 'hello@example.in', phone: '+91 90000 00000' },
    legal: { companyName: 'Test Foods Pvt Ltd', fssai: '12345678901234', gstin: '10ABCDE1234F1Z5' },
    ...overrides,
  };
}

const CATALOG = fixtureCatalog();
const CONFIG = fixtureConfig();

const PUBLIC_DIR = path.join(TMP, 'public');
fs.mkdirSync(path.join(PUBLIC_DIR, 'js'), { recursive: true });
fs.mkdirSync(path.join(PUBLIC_DIR, 'brand'), { recursive: true });
fs.writeFileSync(path.join(PUBLIC_DIR, 'index.html'), '<!doctype html><title>Store</title>SPA-INDEX');
fs.writeFileSync(path.join(PUBLIC_DIR, 'admin.html'), '<!doctype html><title>Admin</title>ADMIN-PAGE');
fs.writeFileSync(path.join(PUBLIC_DIR, 'js', 'app.js'), 'console.log("app");');
fs.writeFileSync(path.join(PUBLIC_DIR, 'brand', 'logo.svg'), '<svg xmlns="http://www.w3.org/2000/svg"></svg>');
fs.writeFileSync(path.join(PUBLIC_DIR, '.hidden'), 'HIDDEN-DOTFILE');
fs.writeFileSync(path.join(TMP, 'secret.txt'), 'TOP-SECRET');

let appCounter = 0;
async function startApp(env = {}, configOverrides = {}) {
  const name = `app${++appCounter}`;
  const catalogDir = path.join(TMP, `${name}-catalog`);
  fs.mkdirSync(catalogDir, { recursive: true });
  fs.writeFileSync(path.join(catalogDir, 'products.json'), JSON.stringify(fixtureCatalog(), null, 2));
  fs.writeFileSync(path.join(catalogDir, 'config.json'), JSON.stringify(fixtureConfig(configOverrides), null, 2));
  const dataDir = path.join(TMP, `${name}-data`);
  const fullEnv = {
    DATA_DIR: dataDir,
    CATALOG_DIR: catalogDir,
    PUBLIC_DIR,
    LOG: '0',
    RATE_LIMIT_POST: '100000',
    RATE_LIMIT_ORDERS: '100000',
    RATE_LIMIT_TRACK: '100000',
    RATE_LIMIT_QUOTE: '100000',
    ...env,
  };
  for (const k of Object.keys(fullEnv)) if (fullEnv[k] === undefined) delete fullEnv[k];
  const server = createServer({ env: fullEnv });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  return {
    base,
    dataDir,
    catalogDir,
    close: () =>
      new Promise((resolve) => {
        server.closeAllConnections();
        server.close(resolve);
      }),
  };
}

async function call(base, method, p, body, headers = {}) {
  const opts = { method, headers: { ...headers } };
  if (body !== undefined) {
    opts.body = typeof body === 'string' ? body : JSON.stringify(body);
    if (!opts.headers['content-type']) opts.headers['content-type'] = 'application/json';
  }
  const res = await fetch(base + p, opts);
  const text = Buffer.from(await res.arrayBuffer()).toString('utf8'); // keeps a BOM, unlike res.text()
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    /* not JSON */
  }
  return { status: res.status, headers: res.headers, text, json };
}

// Sends the path exactly as written (fetch would normalise "../" away).
function rawGet(base, rawPath) {
  const { hostname, port } = new URL(base);
  return new Promise((resolve, reject) => {
    const req = http.request({ hostname, port, path: rawPath, method: 'GET' }, (res) => {
      let body = '';
      res.on('data', (c) => (body += c));
      res.on('end', () => resolve({ status: res.statusCode, body }));
    });
    req.on('error', reject);
    req.end();
  });
}

const admin = { authorization: `Bearer ${ADMIN_TOKEN}` };

function orderBody(over = {}) {
  return {
    items: [{ productId: 'classic', variantId: 'three', qty: 2 }],
    paymentMethod: 'cod',
    customer: { name: 'Asha Kumari', phone: '+91 98765 43210', email: 'Asha@Example.com' },
    address: { line1: '12, Station Road', city: 'Darbhanga', state: 'bihar', pincode: '846004' },
    ...over,
  };
}

function q(items, extra = {}, config = CONFIG) {
  return pricing.quote({ items, ...extra }, CATALOG, config);
}

/* ---------------- pricing (pure) ---------------- */

describe('pricing.quote', () => {
  it('prices a single pack below the free-shipping threshold', () => {
    const r = q([{ productId: 'classic', variantId: 'single', qty: 1 }]);
    assert.equal(r.subtotal, 99);
    assert.equal(r.shipping, 49);
    assert.equal(r.total, 148);
    assert.equal(r.freeShippingRemaining, 400);
    assert.equal(r.codFee, 0);
    assert.deepEqual(r.errors, []);
    const line = r.lines[0];
    assert.equal(line.key, 'classic:single');
    assert.equal(line.name, 'Classic Salted');
    assert.equal(line.label, '1 pack');
    assert.equal(line.unitPrice, 99);
    assert.equal(line.lineTotal, 99);
  });

  it('prices multi-pack variants with MRP and pack counts', () => {
    const r = q([{ productId: 'classic', variantId: 'three', qty: 2 }]);
    const line = r.lines[0];
    assert.equal(line.unitPrice, 279);
    assert.equal(line.unitMrp, 297);
    assert.equal(line.lineTotal, 558);
    assert.equal(line.packs, 6);
    assert.equal(r.subtotal, 558);
    assert.equal(r.mrpTotal, 594);
    assert.equal(r.shipping, 0, 'free shipping at or above 499');
    assert.equal(r.freeShippingRemaining, 0);
    assert.equal(r.total, 558);
  });

  it('prices the combo box', () => {
    const r = q([{ productId: 'gang-box', variantId: 'box', qty: 1 }]);
    assert.equal(r.subtotal, 449);
    assert.equal(r.lines[0].packs, 5);
    assert.equal(r.shipping, 49);
    assert.equal(r.total, 498);
  });

  it('prices build-your-box by size x pricePerPack', () => {
    const r = q([{ productId: 'build-box', size: 5, picks: { peri: 3, classic: 2 } }]);
    assert.deepEqual(r.errors, []);
    const line = r.lines[0];
    assert.equal(line.productId, 'build-box');
    assert.equal(line.size, 5);
    assert.deepEqual(line.picks, { classic: 2, peri: 3 });
    assert.equal(line.qty, 1);
    assert.equal(line.unitPrice, 450);
    assert.equal(line.unitMrp, 495);
    assert.equal(line.key, 'build-box:5:classic2-peri3');
    assert.match(line.label, /Classic Salted/);

    const ten = q([{ productId: 'build-box', size: 10, picks: { classic: 2, peri: 2, cream: 2, cheese: 2, mint: 2 }, qty: 2 }]);
    assert.equal(ten.lines[0].unitPrice, 850);
    assert.equal(ten.lines[0].lineTotal, 1700);
    assert.equal(ten.subtotal, 1700);
  });

  it('rejects bad build-your-box lines without throwing', () => {
    const cases = [
      [{ productId: 'build-box', size: 5, picks: { classic: 2, peri: 2 } }, 'invalid_picks'],
      [{ productId: 'build-box', size: 5, picks: { classic: 3, raw: 2 } }, 'invalid_picks'],
      [{ productId: 'build-box', size: 7, picks: { classic: 7 } }, 'invalid_box_size'],
      [{ productId: 'build-box', size: 5, picks: { classic: 6, peri: -1 } }, 'invalid_picks'],
      [{ productId: 'build-box', size: 5, picks: { classic: 2.5, peri: 2.5 } }, 'invalid_picks'],
      [{ productId: 'build-box', size: 5 }, 'invalid_picks'],
      [{ productId: 'build-box', size: 5, picks: { classic: 5 }, qty: 0 }, 'invalid_qty'],
    ];
    for (const [item, code] of cases) {
      const r = q([item]);
      assert.equal(r.lines.length, 0, JSON.stringify(item));
      assert.equal(r.errors[0].code, code, JSON.stringify(item));
      assert.equal(typeof r.errors[0].message, 'string');
    }
  });

  it('reports unknown, out-of-stock and bad-quantity lines as errors and still prices the rest', () => {
    const r = q([
      { productId: 'nope', variantId: 'single', qty: 1 },
      { productId: 'classic', variantId: 'jumbo', qty: 1 },
      { productId: 'seasonal', variantId: 'single', qty: 1 },
      { productId: 'peri', variantId: 'single', qty: 0 },
      { productId: 'peri', variantId: 'single', qty: 21 },
      { productId: 'peri', variantId: 'single', qty: 1.5 },
      null,
      { productId: 'mint', variantId: 'single', qty: 1 },
    ]);
    assert.deepEqual(
      r.errors.map((e) => e.code),
      ['unknown_product', 'unknown_variant', 'out_of_stock', 'invalid_qty', 'invalid_qty', 'invalid_qty', 'invalid_item'],
    );
    assert.deepEqual(r.errors.map((e) => e.index), [0, 1, 2, 3, 4, 5, 6]);
    assert.equal(r.lines.length, 1);
    assert.equal(r.subtotal, 99);
  });

  it('merges duplicate lines', () => {
    const r = q([
      { productId: 'classic', variantId: 'single', qty: 1 },
      { productId: 'classic', variantId: 'single', qty: 2 },
    ]);
    assert.equal(r.lines.length, 1);
    assert.equal(r.lines[0].qty, 3);
    assert.equal(r.subtotal, 297);
  });

  it('ignores client-sent prices', () => {
    const r = q([{ productId: 'classic', variantId: 'six', qty: 1, price: 1, unitPrice: 1, lineTotal: 1 }]);
    assert.equal(r.subtotal, 529);
  });

  it('applies a percent coupon case-insensitively', () => {
    const r = q([{ productId: 'classic', variantId: 'three', qty: 2 }], { coupon: ' popkaro10 ' });
    assert.equal(r.coupon.valid, true);
    assert.equal(r.coupon.code, 'POPKARO10');
    assert.equal(r.discount, 56); // 10% of 558 = 55.8, rounded
    assert.equal(r.shipping, 0); // 502 >= 499
    assert.equal(r.total, 502);
  });

  it('rejects a coupon below its minimum subtotal', () => {
    const r = q([{ productId: 'classic', variantId: 'three', qty: 1 }], { coupon: 'POPKARO10' });
    assert.equal(r.subtotal, 279);
    assert.equal(r.coupon.valid, false);
    assert.equal(r.discount, 0);
    assert.match(r.coupon.message, /₹20 more/);
    assert.equal(r.total, 279 + 49);
  });

  it('applies a flat coupon and checks free shipping against the discounted subtotal', () => {
    const r = q([{ productId: 'classic', variantId: 'six', qty: 1 }], { coupon: 'gully50' });
    assert.equal(r.subtotal, 529);
    assert.equal(r.discount, 50);
    assert.equal(r.shipping, 49, '529 - 50 = 479 is below 499');
    assert.equal(r.total, 528);
    assert.equal(r.freeShippingRemaining, 20);

    const below = q([{ productId: 'gang-box', variantId: 'box', qty: 1 }], { coupon: 'GULLY50' });
    assert.equal(below.coupon.valid, false);
    assert.equal(below.discount, 0);
  });

  it('flags unknown coupons', () => {
    const r = q([{ productId: 'classic', variantId: 'six', qty: 1 }], { coupon: 'FREEMONEY' });
    assert.equal(r.coupon.valid, false);
    assert.equal(r.coupon.code, 'FREEMONEY');
    assert.equal(r.discount, 0);
    assert.equal(q([], { coupon: '' }).coupon, null);
  });

  it('gives free shipping exactly at the threshold and none for an empty cart', () => {
    const config = fixtureConfig({ freeShippingThreshold: 198 });
    assert.equal(q([{ productId: 'classic', variantId: 'single', qty: 2 }], {}, config).shipping, 0);
    assert.equal(q([{ productId: 'classic', variantId: 'single', qty: 1 }], {}, config).shipping, 49);
    const empty = q([], { paymentMethod: 'cod' });
    assert.equal(empty.shipping, 0);
    assert.equal(empty.codFee, 0);
    assert.equal(empty.total, 0);
  });

  it('adds the COD fee only for cash on delivery and enforces the COD max', () => {
    const items = [{ productId: 'classic', variantId: 'three', qty: 2 }];
    assert.equal(q(items, { paymentMethod: 'cod' }).codFee, 30);
    assert.equal(q(items, { paymentMethod: 'cod' }).total, 588);
    assert.equal(q(items, { paymentMethod: 'online' }).codFee, 0);
    assert.equal(q(items, { paymentMethod: 'online' }).cod.available, true);
    const big = q([{ productId: 'classic', variantId: 'six', qty: 4 }], { paymentMethod: 'cod' });
    assert.equal(big.subtotal, 2116);
    assert.equal(big.cod.available, false);
    assert.match(big.cod.message, /2,000/);
    const off = q(items, { paymentMethod: 'cod' }, fixtureConfig({ cod: { enabled: false, fee: 30, maxOrderTotal: 2000 } }));
    assert.equal(off.codFee, 0);
    assert.equal(off.cod.available, false);
  });

  it('checks pincodes', () => {
    const pin = (p) => q([], { pincode: p }).pincode;
    assert.deepEqual(
      { valid: pin('846004').valid, serviceable: pin('846004').serviceable },
      { valid: true, serviceable: true },
    );
    assert.equal(pin('046004').valid, false);
    assert.equal(pin('84600').valid, false);
    assert.equal(pin('8460045').valid, false);
    assert.equal(pin('744101').valid, true);
    assert.equal(pin('744101').serviceable, false);
    assert.equal(pin(undefined), null);
    assert.equal(pin(''), null);
  });

  it('never throws on garbage input', () => {
    assert.doesNotThrow(() => pricing.quote(null, null, null));
    assert.doesNotThrow(() => pricing.quote({ items: 'x' }, CATALOG, CONFIG));
    assert.doesNotThrow(() => pricing.quote({ items: [1, 'a', [], {}] }, CATALOG, CONFIG));
    assert.equal(pricing.quote({ items: 'x' }, CATALOG, CONFIG).errors[0].code, 'invalid_items');
  });

  it('prices every variant in the real data/products.json', () => {
    const real = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'products.json'), 'utf8'));
    const realConfig = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'config.json'), 'utf8'));
    for (const p of real.products) {
      for (const v of p.variants) {
        const r = pricing.quote({ items: [{ productId: p.id, variantId: v.id, qty: 1 }] }, real, realConfig);
        if (p.inStock === false) continue;
        assert.deepEqual(r.errors, [], `${p.id}/${v.id}`);
        assert.equal(r.subtotal, v.price);
      }
    }
    const bb = real.buildBox;
    for (const s of bb.sizes) {
      const picks = { [bb.eligible[0]]: s.size };
      const r = pricing.quote({ items: [{ productId: bb.id, size: s.size, picks }] }, real, realConfig);
      assert.equal(r.subtotal, s.size * s.pricePerPack);
    }
  });
});

describe('helpers', () => {
  it('escapes CSV cells and blocks formula injection', () => {
    assert.equal(csvCell('=1+1'), "'=1+1");
    assert.equal(csvCell('+91 98765'), "'+91 98765");
    assert.equal(csvCell('-5'), "'-5");
    assert.equal(csvCell('@SUM(A1)'), "'@SUM(A1)");
    assert.equal(csvCell('a,b'), '"a,b"');
    assert.equal(csvCell('say "hi"'), '"say ""hi"""');
    assert.equal(csvCell(42), '42');
    assert.equal(csvCell(null), '');
  });

  it('loads .env files without overriding existing variables', () => {
    const file = path.join(TMP, 'test.env');
    fs.writeFileSync(file, '# comment\nA=1\nexport B="two words"\nC=three # trailing\nD=keep\n\nbad line\n');
    const target = { D: 'existing' };
    assert.equal(loadEnvFile(file, target), true);
    assert.deepEqual(target, { A: '1', B: 'two words', C: 'three', D: 'existing' });
    assert.equal(loadEnvFile(path.join(TMP, 'missing.env'), {}), false);
  });
});

/* ---------------- API: demo store (no Razorpay keys) ---------------- */

describe('API (demo store)', () => {
  let app;
  before(async () => {
    app = await startApp({ ADMIN_TOKEN });
  });
  after(() => app.close());

  it('GET /api/config returns the public subset only', async () => {
    const r = await call(app.base, 'GET', '/api/config');
    assert.equal(r.status, 200);
    const c = r.json;
    assert.equal(c.storeName, 'GULLY POP');
    assert.equal(c.demo, true);
    assert.equal(c.currency, 'INR');
    assert.equal(c.freeShippingThreshold, 499);
    assert.equal(c.shippingFee, 49);
    assert.deepEqual(c.cod, { enabled: true, fee: 30, maxOrderTotal: 2000 });
    assert.deepEqual(c.payments, { online: false, provider: null, keyId: null, demo: true });
    assert.equal(c.dispatchDays, '1–2 business days');
    assert.equal(c.legal.fssai, '12345678901234');
    assert.equal(c.states.length, 36);
    assert.ok(!('coupons' in c));
    assert.ok(!r.text.includes('POPKARO10'));
    assert.ok(!r.text.includes('_note'));
    assert.ok(!('blockedPincodePrefixes' in c));
  });

  it('GET /api/products returns products and buildBox without _note', async () => {
    const r = await call(app.base, 'GET', '/api/products');
    assert.equal(r.status, 200);
    assert.equal(r.json.products.length, CATALOG.products.length);
    assert.equal(r.json.buildBox.id, 'build-box');
    assert.ok(!r.text.includes('_note'));
  });

  it('POST /api/quote matches lib/pricing', async () => {
    const body = {
      items: [
        { productId: 'classic', variantId: 'three', qty: 2 },
        { productId: 'build-box', size: 5, picks: { classic: 2, peri: 3 } },
      ],
      coupon: 'popkaro10',
      pincode: '846004',
      paymentMethod: 'cod',
    };
    const r = await call(app.base, 'POST', '/api/quote', body);
    assert.equal(r.status, 200);
    assert.equal(r.json.subtotal, 1008);
    assert.equal(r.json.discount, 101);
    assert.equal(r.json.shipping, 0);
    assert.equal(r.json.codFee, 30);
    assert.equal(r.json.total, 937);
    assert.deepEqual(r.json.pincode, { pincode: '846004', valid: true, serviceable: true, message: r.json.pincode.message });
    const { now, ...rest } = body;
    assert.deepEqual(r.json, JSON.parse(JSON.stringify(pricing.quote(rest, CATALOG, CONFIG))));
  });

  it('rejects bad JSON, non-object bodies, unknown routes and wrong methods', async () => {
    let r = await call(app.base, 'POST', '/api/quote', '{"items": [');
    assert.equal(r.status, 400);
    assert.equal(r.json.error, 'bad_json');
    r = await call(app.base, 'POST', '/api/quote', '[1,2]');
    assert.equal(r.status, 400);
    r = await call(app.base, 'GET', '/api/nope');
    assert.equal(r.status, 404);
    assert.equal(r.json.error, 'not_found');
    assert.equal(typeof r.json.message, 'string');
    r = await call(app.base, 'GET', '/api/quote');
    assert.equal(r.status, 405);
    assert.equal(r.headers.get('allow'), 'POST');
  });

  it('enforces the 32 KB body limit', async () => {
    const big = JSON.stringify({ items: [], pad: 'x'.repeat(33 * 1024) });
    const r = await call(app.base, 'POST', '/api/quote', big);
    assert.equal(r.status, 413);
    assert.equal(r.json.error, 'payload_too_large');
    const ok = await call(app.base, 'POST', '/api/quote', { items: [], pad: 'x'.repeat(30 * 1024) });
    assert.equal(ok.status, 200);
  });

  it('validates orders with field-level messages', async () => {
    let r = await call(app.base, 'POST', '/api/orders', {});
    assert.equal(r.status, 400);
    assert.equal(r.json.error, 'validation');
    for (const key of [
      'customer.name', 'customer.phone', 'customer.email', 'address.line1', 'address.city',
      'address.state', 'address.pincode', 'items', 'paymentMethod',
    ]) {
      assert.equal(typeof r.json.fields[key], 'string', key);
    }
    assert.equal(r.json.fields['customer.phone'], 'Enter a 10-digit mobile number');

    r = await call(
      app.base,
      'POST',
      '/api/orders',
      orderBody({
        customer: { name: 'A', phone: '12345', email: 'not-an-email' },
        address: { line1: 'ab', city: 'X', state: 'Narnia', pincode: '000000' },
        items: [{ productId: 'classic', variantId: 'single', qty: 21 }],
        coupon: 'NOPE',
        paymentMethod: 'bitcoin',
      }),
    );
    assert.equal(r.status, 400);
    assert.deepEqual(Object.keys(r.json.fields).sort(), [
      'address.city', 'address.line1', 'address.pincode', 'address.state', 'coupon',
      'customer.email', 'customer.name', 'customer.phone', 'items', 'paymentMethod',
    ]);
    assert.equal(r.json.errors[0].code, 'invalid_qty');

    r = await call(app.base, 'POST', '/api/orders', orderBody({ address: { ...orderBody().address, pincode: '744101' } }));
    assert.equal(r.status, 400);
    assert.match(r.json.fields['address.pincode'], /don't deliver/);

    r = await call(app.base, 'POST', '/api/orders', orderBody({ items: [{ productId: 'seasonal', variantId: 'single', qty: 1 }] }));
    assert.equal(r.status, 400);
    assert.match(r.json.fields.items, /out of stock/);

    r = await call(app.base, 'POST', '/api/orders', orderBody({ items: [] }));
    assert.equal(r.json.fields.items, 'Your cart is empty');
  });

  it('creates a COD order and stores it as a JSON file', async () => {
    const r = await call(app.base, 'POST', '/api/orders', orderBody({ notes: 'Ring the bell' }));
    assert.equal(r.status, 201);
    assert.match(r.json.orderId, ORDER_ID_RE);
    assert.match(r.json.accessKey, /^[A-Za-z0-9_-]{24}$/);
    assert.equal(r.json.status, 'confirmed');
    assert.equal(r.json.total, 588);
    assert.deepEqual(r.json.payment, { provider: 'cod' });

    const file = path.join(app.dataDir, 'orders', `${r.json.orderId}.json`);
    const saved = JSON.parse(fs.readFileSync(file, 'utf8'));
    assert.equal(saved.customer.phone, '9876543210');
    assert.equal(saved.customer.email, 'asha@example.com');
    assert.equal(saved.address.state, 'Bihar');
    assert.deepEqual(saved.totals, { subtotal: 558, mrpTotal: 594, discount: 0, shipping: 0, codFee: 30, total: 588 });
    assert.equal(saved.timeline[0].status, 'confirmed');
    assert.equal(saved.notes, 'Ring the bell');
    assert.deepEqual(fs.readdirSync(path.join(app.dataDir, 'orders')).filter((f) => f.endsWith('.tmp')), []);
  });

  it('refuses COD above the maximum and ignores tampered prices', async () => {
    let r = await call(app.base, 'POST', '/api/orders', orderBody({ items: [{ productId: 'classic', variantId: 'six', qty: 4 }] }));
    assert.equal(r.status, 400);
    assert.match(r.json.fields.paymentMethod, /up to/);

    r = await call(
      app.base,
      'POST',
      '/api/orders',
      orderBody({ items: [{ productId: 'cheese', variantId: 'six', qty: 1, price: 1, unitPrice: 1 }], total: 1 }),
    );
    assert.equal(r.status, 201);
    assert.equal(r.json.total, 529 + 30);
  });

  it('applies coupons on orders and rejects price drift when expectedTotal is sent', async () => {
    let r = await call(app.base, 'POST', '/api/orders', orderBody({ coupon: 'popkaro10' }));
    assert.equal(r.status, 201);
    assert.equal(r.json.total, 558 - 56 + 30);
    r = await call(app.base, 'POST', '/api/orders', orderBody({ expectedTotal: 1 }));
    assert.equal(r.status, 409);
    assert.equal(r.json.error, 'price_changed');
    assert.equal(r.json.quote.total, 588);
  });

  it('GET /api/orders/:id needs the access key and does not reveal which part was wrong', async () => {
    const created = (await call(app.base, 'POST', '/api/orders', orderBody())).json;
    const ok = await call(app.base, 'GET', `/api/orders/${created.orderId}?k=${created.accessKey}`);
    assert.equal(ok.status, 200);
    assert.equal(ok.json.id, created.orderId);
    assert.equal(ok.json.address.city, 'Darbhanga');
    assert.equal(ok.json.totals.total, 588);
    assert.ok(!('accessKey' in ok.json));

    const wrongKey = await call(app.base, 'GET', `/api/orders/${created.orderId}?k=wrongwrongwrongwrongwron`);
    const unknown = await call(app.base, 'GET', `/api/orders/GP-200101-ZZZZ?k=${created.accessKey}`);
    const noKey = await call(app.base, 'GET', `/api/orders/${created.orderId}`);
    assert.equal(wrongKey.status, 404);
    assert.equal(unknown.status, 404);
    assert.equal(noKey.status, 404);
    assert.equal(wrongKey.text, unknown.text);
  });

  it('runs the demo payment flow', async () => {
    const created = await call(app.base, 'POST', '/api/orders', orderBody({ paymentMethod: 'online' }));
    assert.equal(created.status, 201);
    assert.equal(created.json.status, 'pending_payment');
    assert.equal(created.json.total, 558);
    assert.deepEqual(created.json.payment, { provider: 'demo' });
    const { orderId, accessKey } = created.json;

    const view = await call(app.base, 'GET', `/api/orders/${orderId}?k=${accessKey}`);
    assert.deepEqual(view.json.checkout, { provider: 'demo' });

    let r = await call(app.base, 'POST', `/api/orders/${orderId}/demo-pay`, { accessKey: 'nope' });
    assert.equal(r.status, 404);
    r = await call(app.base, 'POST', `/api/orders/${orderId}/demo-pay`, { accessKey });
    assert.equal(r.status, 200);
    assert.deepEqual(r.json, { ok: true, status: 'paid' });
    r = await call(app.base, 'POST', `/api/orders/${orderId}/demo-pay`, { accessKey });
    assert.deepEqual(r.json, { ok: true, status: 'paid' });

    const after = await call(app.base, 'GET', `/api/orders/${orderId}?k=${accessKey}`);
    assert.equal(after.json.status, 'paid');
    assert.equal(after.json.payment.provider, 'demo');
    assert.equal(after.json.checkout, null);
    assert.equal(after.json.timeline.filter((e) => e.status === 'paid').length, 1);

    const cod = (await call(app.base, 'POST', '/api/orders', orderBody())).json;
    r = await call(app.base, 'POST', `/api/orders/${cod.orderId}/demo-pay`, { accessKey: cod.accessKey });
    assert.equal(r.status, 409);
  });

  it('refuses Razorpay verify and webhook when they are not configured', async () => {
    const created = (await call(app.base, 'POST', '/api/orders', orderBody({ paymentMethod: 'online' }))).json;
    const r = await call(app.base, 'POST', `/api/orders/${created.orderId}/verify`, {
      accessKey: created.accessKey,
      razorpay_order_id: 'order_x',
      razorpay_payment_id: 'pay_x',
      razorpay_signature: 'abc',
    });
    assert.equal(r.status, 409);
    const w = await call(app.base, 'POST', '/api/razorpay/webhook', { event: 'payment.captured' });
    assert.equal(w.status, 503);
  });

  it('tracks an order only when the phone matches', async () => {
    const created = (await call(app.base, 'POST', '/api/orders', orderBody())).json;
    let r = await call(app.base, 'POST', '/api/track', { orderId: created.orderId.toLowerCase(), phone: '098765 43210' });
    assert.equal(r.status, 200);
    assert.equal(r.json.orderId, created.orderId);
    assert.equal(r.json.status, 'confirmed');
    assert.equal(r.json.total, 588);
    assert.deepEqual(r.json.lines, [{ name: 'Classic Salted', label: '3 packs', qty: 2 }]);
    assert.ok(Array.isArray(r.json.timeline));
    for (const hidden of ['address', 'customer', 'email', 'accessKey']) assert.ok(!(hidden in r.json), hidden);
    assert.ok(!r.text.includes('asha@example.com'));
    assert.ok(!r.text.includes('Station Road'));

    const wrong = await call(app.base, 'POST', '/api/track', { orderId: created.orderId, phone: '9123456789' });
    const missing = await call(app.base, 'POST', '/api/track', { orderId: 'GP-200101-ZZZZ', phone: '9876543210' });
    assert.equal(wrong.status, 404);
    assert.equal(missing.status, 404);
    assert.equal(wrong.text, missing.text);

    const bad = await call(app.base, 'POST', '/api/track', { orderId: 'hello', phone: '1' });
    assert.equal(bad.status, 400);
    assert.ok(bad.json.fields.orderId && bad.json.fields.phone);
  });

  it('subscribes emails with de-duplication', async () => {
    let r = await call(app.base, 'POST', '/api/subscribe', { email: 'fan@example.com' });
    assert.deepEqual(r.json, { ok: true });
    r = await call(app.base, 'POST', '/api/subscribe', { email: 'FAN@example.com ' });
    assert.deepEqual(r.json, { ok: true });
    r = await call(app.base, 'POST', '/api/subscribe', { email: 'nope' });
    assert.equal(r.status, 400);
    assert.ok(r.json.fields.email);
    const lines = fs.readFileSync(path.join(app.dataDir, 'subscribers.jsonl'), 'utf8').trim().split('\n');
    assert.equal(lines.length, 1);
    assert.equal(JSON.parse(lines[0]).email, 'fan@example.com');
  });

  it('accepts contact messages and validates them', async () => {
    let r = await call(app.base, 'POST', '/api/contact', {
      name: 'Ravi',
      email: 'ravi@shop.in',
      phone: '+91 91234 56789',
      topic: 'wholesale',
      message: 'We would like to stock GULLY POP in our store.',
    });
    assert.deepEqual(r.json, { ok: true });
    r = await call(app.base, 'POST', '/api/contact', { name: 'R', email: 'x', topic: 'spam', message: 'short', phone: 'call me' });
    assert.equal(r.status, 400);
    assert.deepEqual(Object.keys(r.json.fields).sort(), ['email', 'message', 'name', 'phone', 'topic']);
    r = await call(app.base, 'POST', '/api/contact', {
      name: 'Meera', email: 'meera@office.in', phone: '(0612) 222-3334', topic: 'other', message: 'Landline numbers should be fine too.',
    });
    assert.deepEqual(r.json, { ok: true });
    const saved = fs.readFileSync(path.join(app.dataDir, 'messages.jsonl'), 'utf8').trim().split('\n');
    assert.equal(saved.length, 2);
  });

  it('protects admin endpoints with the bearer token', async () => {
    for (const p of ['/api/admin/orders', '/api/admin/stats', '/api/admin/orders.csv', '/api/admin/subscribers', '/api/admin/messages']) {
      const none = await call(app.base, 'GET', p);
      assert.equal(none.status, 401, p);
      const wrong = await call(app.base, 'GET', p, undefined, { authorization: 'Bearer wrong' });
      assert.equal(wrong.status, 401, p);
      const ok = await call(app.base, 'GET', p, undefined, admin);
      assert.equal(ok.status, 200, p);
    }
    const patch = await call(app.base, 'PATCH', '/api/admin/orders/GP-200101-ZZZZ', { status: 'paid' });
    assert.equal(patch.status, 401);
  });

  it('lists, filters, updates and exports orders', async () => {
    const created = (
      await call(
        app.base,
        'POST',
        '/api/orders',
        orderBody({
          customer: { name: '@Evil Name', phone: '9811122233', email: 'evil@example.com' },
          address: { line1: '=HYPERLINK("http://x")', line2: '+cmd|calc', city: 'Patna', state: 'Bihar', pincode: '800001' },
        }),
      )
    ).json;

    let list = await call(app.base, 'GET', '/api/admin/orders', undefined, admin);
    assert.ok(list.json.total >= 1);
    const dates = list.json.orders.map((o) => o.createdAt);
    assert.deepEqual(dates, [...dates].sort().reverse(), 'newest first');

    list = await call(app.base, 'GET', '/api/admin/orders?q=98111', undefined, admin);
    assert.deepEqual(list.json.orders.map((o) => o.id), [created.orderId]);
    list = await call(app.base, 'GET', `/api/admin/orders?q=${created.orderId.toLowerCase()}`, undefined, admin);
    assert.equal(list.json.orders.length, 1);
    list = await call(app.base, 'GET', '/api/admin/orders?q=EVIL@example', undefined, admin);
    assert.equal(list.json.orders.length, 1);
    list = await call(app.base, 'GET', '/api/admin/orders?status=paid', undefined, admin);
    assert.ok(list.json.orders.every((o) => o.status === 'paid'));

    const one = await call(app.base, 'GET', `/api/admin/orders/${created.orderId}`, undefined, admin);
    assert.equal(one.status, 200);
    assert.equal(one.json.address.city, 'Patna');

    let r = await call(app.base, 'PATCH', `/api/admin/orders/${created.orderId}`, { status: 'teleported' }, admin);
    assert.equal(r.status, 400);
    assert.ok(r.json.fields.status);
    r = await call(app.base, 'PATCH', `/api/admin/orders/${created.orderId}`, {}, admin);
    assert.equal(r.status, 400);
    r = await call(app.base, 'PATCH', '/api/admin/orders/GP-200101-ZZZZ', { status: 'paid' }, admin);
    assert.equal(r.status, 404);

    r = await call(
      app.base,
      'PATCH',
      `/api/admin/orders/${created.orderId}`,
      { status: 'shipped', courier: 'Delhivery', trackingId: 'AWB123', note: 'On its way!' },
      admin,
    );
    assert.equal(r.status, 200);
    assert.equal(r.json.status, 'shipped');
    assert.equal(r.json.courier, 'Delhivery');
    assert.equal(r.json.trackingId, 'AWB123');
    const last = r.json.timeline[r.json.timeline.length - 1];
    assert.equal(last.status, 'shipped');
    assert.equal(last.note, 'On its way!');

    r = await call(app.base, 'PATCH', `/api/admin/orders/${created.orderId}`, { note: 'Customer was rude', internal: true }, admin);
    assert.equal(r.status, 200);
    assert.equal(r.json.timeline[r.json.timeline.length - 1].internal, true);

    const tracked = await call(app.base, 'POST', '/api/track', { orderId: created.orderId, phone: '9811122233' });
    assert.equal(tracked.json.status, 'shipped');
    assert.equal(tracked.json.courier, 'Delhivery');
    assert.equal(tracked.json.trackingId, 'AWB123');
    assert.ok(tracked.json.timeline.some((e) => e.note === 'On its way!'));
    assert.ok(!tracked.text.includes('rude'), 'internal notes stay internal');

    r = await call(app.base, 'PATCH', `/api/admin/orders/${created.orderId}`, { status: 'delivered' }, admin);
    assert.equal(r.json.payment.status, 'paid', 'COD is collected on delivery');

    const csv = await call(app.base, 'GET', '/api/admin/orders.csv', undefined, admin);
    assert.equal(csv.status, 200);
    assert.match(csv.headers.get('content-type'), /^text\/csv/);
    assert.match(csv.headers.get('content-disposition'), /attachment; filename="gully-pop-orders-\d{4}-\d{2}-\d{2}\.csv"/);
    assert.ok(csv.text.startsWith('﻿Order ID,'));
    assert.ok(csv.text.includes('\r\n'));
    assert.ok(csv.text.includes(`"'=HYPERLINK(""http://x"")"`));
    assert.ok(csv.text.includes("'+cmd|calc"));
    assert.ok(csv.text.includes("'@Evil Name"));
    assert.ok(!/(^|,)=HYPERLINK/m.test(csv.text));
    const filtered = await call(app.base, 'GET', '/api/admin/orders.csv?status=delivered', undefined, admin);
    assert.equal(filtered.text.trim().split('\r\n').length, 2);

    const stats = await call(app.base, 'GET', '/api/admin/stats', undefined, admin);
    assert.equal(stats.status, 200);
    assert.ok(stats.json.orders >= 1);
    assert.ok(stats.json.byStatus.delivered >= 1);
    assert.ok(stats.json.revenuePaid >= 558 + 588, 'demo-paid and COD-delivered orders count as revenue');
    assert.equal(typeof stats.json.today.orders, 'number');
    assert.equal(stats.json.subscribers, 1);

    const subs = await call(app.base, 'GET', '/api/admin/subscribers', undefined, admin);
    assert.equal(subs.json.subscribers[0].email, 'fan@example.com');
    const msgs = await call(app.base, 'GET', '/api/admin/messages', undefined, admin);
    assert.deepEqual(msgs.json.messages.map((m) => m.topic), ['other', 'wholesale'], 'newest first');
  });

  it('serves static files, SPA routes and security headers', async () => {
    for (const p of ['/', '/shop', '/product/peri-peri', '/checkout', '/order/GP-261105-ABCD', '/track', '/our-story', '/faq', '/policies/returns']) {
      const r = await call(app.base, 'GET', p);
      assert.equal(r.status, 200, p);
      assert.ok(r.text.includes('SPA-INDEX'), p);
      assert.match(r.headers.get('content-type'), /^text\/html/);
      assert.equal(r.headers.get('cache-control'), 'no-cache');
    }
    const adminPage = await call(app.base, 'GET', '/admin');
    assert.equal(adminPage.status, 200);
    assert.ok(adminPage.text.includes('ADMIN-PAGE'));

    const js = await call(app.base, 'GET', '/js/app.js');
    assert.equal(js.status, 200);
    assert.match(js.headers.get('content-type'), /^text\/javascript/);
    assert.match(js.headers.get('cache-control'), /max-age=\d+/);
    const svg = await call(app.base, 'GET', '/brand/logo.svg');
    assert.equal(svg.headers.get('content-type'), 'image/svg+xml');

    const etag = js.headers.get('etag');
    const cached = await call(app.base, 'GET', '/js/app.js', undefined, { 'if-none-match': etag });
    assert.equal(cached.status, 304);

    assert.equal((await call(app.base, 'GET', '/js/missing.js')).status, 404);
    assert.equal((await call(app.base, 'GET', '/images/nope.png')).status, 404);
    assert.equal((await call(app.base, 'POST', '/shop', {})).status, 405);

    const h = js.headers;
    const csp = h.get('content-security-policy');
    assert.match(csp, /default-src 'self'/);
    assert.match(csp, /script-src 'self' https:\/\/checkout\.razorpay\.com/);
    assert.match(csp, /style-src 'self' 'unsafe-inline' https:\/\/fonts\.googleapis\.com/);
    assert.match(csp, /font-src [^;]*https:\/\/fonts\.gstatic\.com/);
    assert.match(csp, /frame-src https:\/\/api\.razorpay\.com https:\/\/checkout\.razorpay\.com/);
    assert.match(csp, /connect-src 'self' https:\/\/api\.razorpay\.com https:\/\/lumberjack\.razorpay\.com/);
    assert.match(csp, /img-src 'self' data:/);
    assert.equal(h.get('x-content-type-options'), 'nosniff');
    assert.equal(h.get('referrer-policy'), 'strict-origin-when-cross-origin');
    assert.equal(h.get('x-frame-options'), 'SAMEORIGIN');
    assert.ok(h.get('permissions-policy'));
    const apiRes = await call(app.base, 'GET', '/api/config');
    assert.equal(apiRes.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(apiRes.headers.get('cache-control'), 'no-store');
  });

  it('blocks path traversal and dotfiles', async () => {
    const attempts = [
      '/../secret.txt',
      '/..%2fsecret.txt',
      '/%2e%2e/secret.txt',
      '/%2e%2e%2fsecret.txt',
      '/js/..%2f..%2fsecret.txt',
      '/js/%2e%2e/%2e%2e/secret.txt',
      '/..%5csecret.txt',
      '/....//secret.txt',
      '/%252e%252e/secret.txt',
      '/.hidden',
      '/js/../../../secret.txt',
    ];
    for (const p of attempts) {
      const r = await rawGet(app.base, p);
      assert.ok(!r.body.includes('TOP-SECRET'), p);
      assert.ok(!r.body.includes('HIDDEN-DOTFILE'), p);
      assert.ok([400, 404].includes(r.status) || r.body.includes('SPA-INDEX'), `${p} -> ${r.status}`);
    }
  });
});

/* ---------------- API: Razorpay mode ---------------- */

function startMockRazorpay() {
  const state = { fail: false, calls: [], n: 0 };
  const server = http.createServer((req, res) => {
    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', () => {
      const parsed = body ? JSON.parse(body) : {};
      state.calls.push({ method: req.method, url: req.url, auth: req.headers.authorization, body: parsed });
      res.setHeader('content-type', 'application/json');
      if (state.fail) {
        res.writeHead(500);
        return res.end(JSON.stringify({ error: { description: 'mock failure' } }));
      }
      state.n++;
      res.writeHead(200);
      res.end(JSON.stringify({ id: `order_MOCK${state.n}`, entity: 'order', amount: parsed.amount, currency: parsed.currency, receipt: parsed.receipt, notes: parsed.notes, status: 'created' }));
    });
  });
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      state.base = `http://127.0.0.1:${server.address().port}`;
      state.close = () => new Promise((r) => {
        server.closeAllConnections();
        server.close(r);
      });
      resolve(state);
    });
  });
}

const sign = (secret, data) => crypto.createHmac('sha256', secret).update(data).digest('hex');

describe('API (Razorpay configured)', () => {
  let app;
  let mock;
  before(async () => {
    mock = await startMockRazorpay();
    app = await startApp({
      ADMIN_TOKEN,
      RAZORPAY_KEY_ID: RZP_KEY_ID,
      RAZORPAY_KEY_SECRET: RZP_SECRET,
      RAZORPAY_WEBHOOK_SECRET: WEBHOOK_SECRET,
      RAZORPAY_API_BASE: mock.base,
    });
  });
  after(async () => {
    await app.close();
    await mock.close();
  });

  async function onlineOrder(over = {}) {
    const r = await call(app.base, 'POST', '/api/orders', orderBody({ paymentMethod: 'online', ...over }));
    assert.equal(r.status, 201, r.text);
    return r.json;
  }

  it('advertises Razorpay in /api/config without leaking secrets', async () => {
    const r = await call(app.base, 'GET', '/api/config');
    assert.deepEqual(r.json.payments, { online: true, provider: 'razorpay', keyId: RZP_KEY_ID, demo: false });
    assert.ok(!r.text.includes(RZP_SECRET));
    assert.ok(!r.text.includes(WEBHOOK_SECRET));
  });

  it('creates a Razorpay order and returns checkout options', async () => {
    const before = mock.calls.length;
    const o = await onlineOrder();
    assert.equal(o.status, 'pending_payment');
    assert.equal(o.total, 558);
    const p = o.payment;
    assert.equal(p.provider, 'razorpay');
    assert.equal(p.keyId, RZP_KEY_ID);
    assert.match(p.razorpayOrderId, /^order_MOCK\d+$/);
    assert.equal(p.amount, 55800);
    assert.equal(p.currency, 'INR');
    assert.equal(p.name, 'GULLY POP');
    assert.ok(p.description.includes(o.orderId));
    assert.deepEqual(p.prefill, { name: 'Asha Kumari', email: 'asha@example.com', contact: '+919876543210' });

    const sent = mock.calls[before];
    assert.equal(sent.method, 'POST');
    assert.equal(sent.url, '/v1/orders');
    assert.equal(sent.auth, 'Basic ' + Buffer.from(`${RZP_KEY_ID}:${RZP_SECRET}`).toString('base64'));
    assert.deepEqual(sent.body, { amount: 55800, currency: 'INR', receipt: o.orderId, notes: { orderId: o.orderId } });

    const view = await call(app.base, 'GET', `/api/orders/${o.orderId}?k=${o.accessKey}`);
    assert.equal(view.json.checkout.razorpayOrderId, p.razorpayOrderId);
    assert.equal(view.json.payment.razorpayOrderId, p.razorpayOrderId);
  });

  it('verifies the checkout signature', async () => {
    const o = await onlineOrder();
    const rzpOrderId = o.payment.razorpayOrderId;
    const url = `/api/orders/${o.orderId}/verify`;
    const paymentId = 'pay_TEST123';

    let r = await call(app.base, 'POST', url, {
      accessKey: o.accessKey,
      razorpay_order_id: rzpOrderId,
      razorpay_payment_id: paymentId,
      razorpay_signature: sign('wrong-secret', `${rzpOrderId}|${paymentId}`),
    });
    assert.equal(r.status, 400);
    assert.equal(r.json.error, 'bad_signature');

    r = await call(app.base, 'POST', url, {
      accessKey: o.accessKey,
      razorpay_order_id: 'order_SOMEONEELSE',
      razorpay_payment_id: paymentId,
      razorpay_signature: sign(RZP_SECRET, `order_SOMEONEELSE|${paymentId}`),
    });
    assert.equal(r.status, 400);

    r = await call(app.base, 'POST', url, {
      accessKey: 'wrong',
      razorpay_order_id: rzpOrderId,
      razorpay_payment_id: paymentId,
      razorpay_signature: sign(RZP_SECRET, `${rzpOrderId}|${paymentId}`),
    });
    assert.equal(r.status, 404);

    let stored = await call(app.base, 'GET', `/api/admin/orders/${o.orderId}`, undefined, admin);
    assert.equal(stored.json.status, 'pending_payment');

    const good = {
      accessKey: o.accessKey,
      razorpay_order_id: rzpOrderId,
      razorpay_payment_id: paymentId,
      razorpay_signature: sign(RZP_SECRET, `${rzpOrderId}|${paymentId}`),
    };
    r = await call(app.base, 'POST', url, good);
    assert.equal(r.status, 200);
    assert.deepEqual(r.json, { ok: true, status: 'paid' });
    r = await call(app.base, 'POST', url, good);
    assert.deepEqual(r.json, { ok: true, status: 'paid' });

    stored = await call(app.base, 'GET', `/api/admin/orders/${o.orderId}`, undefined, admin);
    assert.equal(stored.json.status, 'paid');
    assert.equal(stored.json.payment.razorpayPaymentId, paymentId);
    assert.equal(stored.json.timeline.filter((e) => e.status === 'paid').length, 1);
  });

  it('does not allow demo payments when Razorpay is configured', async () => {
    const o = await onlineOrder();
    const r = await call(app.base, 'POST', `/api/orders/${o.orderId}/demo-pay`, { accessKey: o.accessKey });
    assert.equal(r.status, 403);
  });

  it('marks orders paid from a signed webhook, idempotently', async () => {
    const o = await onlineOrder();
    const payload = JSON.stringify({
      entity: 'event',
      event: 'payment.captured',
      payload: {
        payment: {
          entity: { id: 'pay_WEBHOOK1', order_id: o.payment.razorpayOrderId, amount: 55800, status: 'captured', notes: { orderId: o.orderId } },
        },
      },
    });

    let r = await call(app.base, 'POST', '/api/razorpay/webhook', payload, { 'x-razorpay-signature': sign('nope', payload) });
    assert.equal(r.status, 400);
    r = await call(app.base, 'POST', '/api/razorpay/webhook', payload);
    assert.equal(r.status, 400);

    const headers = { 'x-razorpay-signature': sign(WEBHOOK_SECRET, payload) };
    r = await call(app.base, 'POST', '/api/razorpay/webhook', payload, headers);
    assert.equal(r.status, 200);
    assert.equal(r.json.matched, true);
    assert.equal(r.json.status, 'paid');
    r = await call(app.base, 'POST', '/api/razorpay/webhook', payload, headers);
    assert.equal(r.status, 200);

    const stored = await call(app.base, 'GET', `/api/admin/orders/${o.orderId}`, undefined, admin);
    assert.equal(stored.json.status, 'paid');
    assert.equal(stored.json.payment.razorpayPaymentId, 'pay_WEBHOOK1');
    assert.equal(stored.json.payment.via, 'webhook');
    assert.equal(stored.json.timeline.filter((e) => e.status === 'paid').length, 1);
  });

  it('matches order.paid webhooks by Razorpay order id and ignores other events', async () => {
    const o = await onlineOrder();
    const payload = JSON.stringify({
      event: 'order.paid',
      payload: {
        order: { entity: { id: o.payment.razorpayOrderId, amount: 55800, amount_paid: 55800, notes: [] } },
        payment: { entity: { id: 'pay_WEBHOOK2', order_id: o.payment.razorpayOrderId, amount: 55800 } },
      },
    });
    let r = await call(app.base, 'POST', '/api/razorpay/webhook', payload, { 'x-razorpay-signature': sign(WEBHOOK_SECRET, payload) });
    assert.equal(r.json.status, 'paid');

    const other = JSON.stringify({ event: 'refund.created', payload: {} });
    r = await call(app.base, 'POST', '/api/razorpay/webhook', other, { 'x-razorpay-signature': sign(WEBHOOK_SECRET, other) });
    assert.deepEqual(r.json, { ok: true, ignored: true });

    const big = JSON.stringify({ event: 'payment.captured', pad: 'x'.repeat(40 * 1024) });
    r = await call(app.base, 'POST', '/api/razorpay/webhook', big, { 'x-razorpay-signature': sign(WEBHOOK_SECRET, big) });
    assert.equal(r.status, 413);
  });

  it('returns 502 and marks the order payment_failed when Razorpay is down', async () => {
    mock.fail = true;
    try {
      const r = await call(app.base, 'POST', '/api/orders', orderBody({ paymentMethod: 'online' }));
      assert.equal(r.status, 502);
      assert.equal(r.json.error, 'payment_gateway');
      assert.match(r.json.orderId, ORDER_ID_RE);
      const stored = await call(app.base, 'GET', `/api/admin/orders/${r.json.orderId}`, undefined, admin);
      assert.equal(stored.json.status, 'payment_failed');
    } finally {
      mock.fail = false;
    }
    const cod = await call(app.base, 'POST', '/api/orders', orderBody());
    assert.equal(cod.status, 201);
    assert.deepEqual(cod.json.payment, { provider: 'cod' });
  });
});

/* ---------------- other configurations ---------------- */

describe('API (other configurations)', () => {
  it('returns 503 for admin endpoints when ADMIN_TOKEN is unset', async () => {
    const app = await startApp({ ADMIN_TOKEN: undefined });
    try {
      const r = await call(app.base, 'GET', '/api/admin/orders', undefined, admin);
      assert.equal(r.status, 503);
      assert.equal(r.json.message, 'Set ADMIN_TOKEN to enable admin');
    } finally {
      await app.close();
    }
  });

  it('rejects online payment when demo=false and Razorpay is not configured', async () => {
    const app = await startApp({}, { demo: false });
    try {
      const c = await call(app.base, 'GET', '/api/config');
      assert.deepEqual(c.json.payments, { online: false, provider: null, keyId: null, demo: false });
      const r = await call(app.base, 'POST', '/api/orders', orderBody({ paymentMethod: 'online' }));
      assert.equal(r.status, 400);
      assert.ok(r.json.fields.paymentMethod);
      const cod = await call(app.base, 'POST', '/api/orders', orderBody());
      assert.equal(cod.status, 201);
      const demo = await call(app.base, 'POST', `/api/orders/${cod.json.orderId}/demo-pay`, { accessKey: cod.json.accessKey });
      assert.equal(demo.status, 403);
    } finally {
      await app.close();
    }
  });

  it('rate-limits order creation per IP', async () => {
    const app = await startApp({ RATE_LIMIT_ORDERS: '2' });
    try {
      assert.equal((await call(app.base, 'POST', '/api/orders', orderBody())).status, 201);
      assert.equal((await call(app.base, 'POST', '/api/orders', orderBody())).status, 201);
      const r = await call(app.base, 'POST', '/api/orders', orderBody());
      assert.equal(r.status, 429);
      assert.equal(r.json.error, 'rate_limited');
      assert.ok(Number(r.headers.get('retry-after')) > 0);
      assert.equal((await call(app.base, 'POST', '/api/quote', { items: [] })).status, 200, 'other POSTs have their own budget');
    } finally {
      await app.close();
    }
  });

  it('reloads products.json when it changes, keeping the last good version on a bad edit', async () => {
    const app = await startApp();
    try {
      const body = { items: [{ productId: 'classic', variantId: 'single', qty: 1 }] };
      assert.equal((await call(app.base, 'POST', '/api/quote', body)).json.subtotal, 99);
      const file = path.join(app.catalogDir, 'products.json');
      const catalog = fixtureCatalog();
      catalog.products[0].variants[0].price = 1099;
      fs.writeFileSync(file, JSON.stringify(catalog, null, 2));
      assert.equal((await call(app.base, 'POST', '/api/quote', body)).json.subtotal, 1099);
      fs.writeFileSync(file, '{ "products": [ broken');
      const r = await call(app.base, 'POST', '/api/quote', body);
      assert.equal(r.status, 200);
      assert.equal(r.json.subtotal, 1099);
    } finally {
      await app.close();
    }
  });
});

describe('node server.js', () => {
  it('starts from the command line and serves /api/health', async () => {
    const dataDir = path.join(TMP, 'cli-data');
    const env = { ...process.env, PORT: '0', DATA_DIR: dataDir, PUBLIC_DIR, ADMIN_TOKEN: '' };
    delete env.RAZORPAY_KEY_ID;
    delete env.RAZORPAY_KEY_SECRET;
    const child = spawn(process.execPath, [path.join(ROOT, 'server.js')], { env, stdio: ['ignore', 'pipe', 'pipe'] });
    try {
      const port = await new Promise((resolve, reject) => {
        let out = '';
        const timer = setTimeout(() => reject(new Error(`server did not start: ${out}`)), 5000);
        child.stdout.on('data', (c) => {
          out += c;
          const m = /running on http:\/\/localhost:(\d+)/.exec(out);
          if (m) {
            clearTimeout(timer);
            resolve(Number(m[1]));
          }
        });
        child.on('exit', (code) => reject(new Error(`server exited (${code}): ${out}`)));
      });
      const r = await call(`http://127.0.0.1:${port}`, 'GET', '/api/health');
      assert.deepEqual(r.json, { ok: true });
      const products = await call(`http://127.0.0.1:${port}`, 'GET', '/api/products');
      assert.ok(products.json.products.length > 0);
    } finally {
      child.kill('SIGTERM');
      await new Promise((resolve) => (child.exitCode !== null ? resolve() : child.on('exit', resolve)));
    }
  });
});
