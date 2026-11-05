'use strict';
/* Shared test fixtures: temp dirs, fixture catalogue/config, app factory with an injectable clock,
   a cookie-aware admin client. Nothing here touches the real data/ directory. */
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const crypto = require('node:crypto');

const ROOT = path.join(__dirname, '..');
const { createServer } = require('../server.js');

const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'gullypop-test-'));
process.on('exit', () => fs.rmSync(TMP, { recursive: true, force: true }));

const ORDER_ID_RE = /^GP-\d{6}-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{4}$/;
const OWNER = { name: 'Owner One', email: 'owner@example.com', password: 'mango lassi on a rainy tuesday' };
const newKey = () => crypto.randomBytes(32).toString('base64');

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
  ].map(([id, name]) => ({ id, slug: `${id}-slug`, type: 'flavoured', name, short: `${name} short`, badge: 'B', inStock: true, _note: 'private product note', variants: flavourVariants() }));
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
    contact: { email: 'hello@example.in', phone: '+91 90000 00000', instagram: '@gullypop.in' },
    legal: { companyName: 'Test Foods Pvt Ltd', fssai: '12345678901234', gstin: '10ABCDE1234F1Z5' },
    ...overrides,
  };
}

const PUBLIC_DIR = path.join(TMP, 'public');
fs.mkdirSync(path.join(PUBLIC_DIR, 'js'), { recursive: true });
fs.mkdirSync(path.join(PUBLIC_DIR, 'brand'), { recursive: true });
fs.writeFileSync(path.join(PUBLIC_DIR, 'index.html'), '<!doctype html><title>Store</title>SPA-INDEX');
fs.writeFileSync(path.join(PUBLIC_DIR, 'admin.html'), '<!doctype html><title>Admin</title>ADMIN-PAGE');
fs.writeFileSync(path.join(PUBLIC_DIR, 'js', 'app.js'), 'console.log("app");');
fs.writeFileSync(path.join(PUBLIC_DIR, 'brand', 'logo.svg'), '<svg xmlns="http://www.w3.org/2000/svg"></svg>');
fs.writeFileSync(path.join(PUBLIC_DIR, '.hidden'), 'HIDDEN-DOTFILE');
fs.writeFileSync(path.join(TMP, 'secret.txt'), 'TOP-SECRET');

let counter = 0;
function tempDir(name) {
  const dir = path.join(TMP, `${name}-${++counter}`);
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function writeCatalog(dir, configOverrides = {}, catalog = fixtureCatalog()) {
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'products.json'), JSON.stringify(catalog, null, 2));
  fs.writeFileSync(path.join(dir, 'config.json'), JSON.stringify(fixtureConfig(configOverrides), null, 2));
  return dir;
}

/**
 * Starts a server on a random port. Options:
 *   env (merged over defaults), config (config.json overrides), dataDir (reuse), clock (start ms),
 *   catalog (products.json object)
 */
async function startApp({ env = {}, config = {}, dataDir, catalogDir, clock: startClock, catalog } = {}) {
  const name = `app${++counter}`;
  const catDir = catalogDir || writeCatalog(path.join(TMP, `${name}-catalog`), config, catalog);
  const dDir = dataDir || path.join(TMP, `${name}-data`);
  const fullEnv = {
    DATA_KEY: env.DATA_KEY || newKey(),
    DATA_DIR: dDir,
    CATALOG_DIR: catDir,
    PUBLIC_DIR,
    LOG: '0',
    BACKUP_AUTO: '0',
    RATE_LIMIT_POST: '100000',
    RATE_LIMIT_ORDERS: '100000',
    RATE_LIMIT_TRACK: '100000',
    RATE_LIMIT_QUOTE: '100000',
    ...env,
  };
  for (const k of Object.keys(fullEnv)) if (fullEnv[k] === undefined) delete fullEnv[k];
  const clock = { now: startClock || Date.now() };
  const useClock = startClock !== undefined;
  let setupCode = null;
  const server = createServer({
    env: fullEnv,
    now: useClock ? () => clock.now : undefined,
    onSetupCode: (code) => {
      setupCode = code;
    },
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  return {
    base,
    server,
    env: fullEnv,
    dataDir: dDir,
    catalogDir: catDir,
    get setupCode() {
      return setupCode;
    },
    advance(ms) {
      clock.now += ms;
    },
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
  return { status: res.status, headers: res.headers, text, json, setCookie: res.headers.getSetCookie() };
}

/** Browser-like admin client: keeps the session cookie, sends Origin and the CSRF token. */
class AdminClient {
  constructor(base, { origin = base, headers = {} } = {}) {
    this.base = base;
    this.origin = origin;
    this.extra = headers;
    this.cookie = '';
    this.csrf = null;
    this.me = null;
  }
  async req(method, p, body, headers = {}) {
    const h = { origin: this.origin, ...this.extra, ...headers };
    if (this.cookie) h.cookie = this.cookie;
    if (method !== 'GET' && this.csrf && h['x-csrf-token'] === undefined) h['x-csrf-token'] = this.csrf;
    for (const k of Object.keys(h)) if (h[k] === null) delete h[k];
    const r = await call(this.base, method, p, body, h);
    for (const c of r.setCookie) {
      const [pair] = c.split(';');
      const value = pair.slice(pair.indexOf('=') + 1);
      this.cookie = value ? pair : '';
    }
    if (r.json && r.json.csrfToken) {
      this.csrf = r.json.csrfToken;
      this.me = r.json;
    }
    return r;
  }
  get(p, h) {
    return this.req('GET', p, undefined, h);
  }
  post(p, body = {}, h) {
    return this.req('POST', p, body, h);
  }
  patch(p, body = {}, h) {
    return this.req('PATCH', p, body, h);
  }
  put(p, body = {}, h) {
    return this.req('PUT', p, body, h);
  }
  del(p, h) {
    return this.req('DELETE', p, undefined, h);
  }
  login(email, password) {
    return this.post('/api/admin/login', { email, password });
  }
}

/** Creates the first owner through the setup-code flow and returns a signed-in client. */
async function ownerClient(app, owner = OWNER) {
  const c = new AdminClient(app.base);
  const r = await c.post('/api/admin/setup', { setupCode: app.setupCode, ...owner, confirmPassword: owner.password });
  if (r.status !== 201) throw new Error(`setup failed: ${r.status} ${r.text}`);
  return c;
}

function orderBody(over = {}) {
  return {
    items: [{ productId: 'classic', variantId: 'three', qty: 2 }],
    paymentMethod: 'cod',
    customer: { name: 'Asha Kumari', phone: '+91 98765 43210', email: 'Asha@Example.com' },
    address: { line1: '12, Station Road', city: 'Darbhanga', state: 'bihar', pincode: '846004' },
    ...over,
  };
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

module.exports = {
  ROOT,
  TMP,
  PUBLIC_DIR,
  ORDER_ID_RE,
  OWNER,
  newKey,
  tempDir,
  fixtureCatalog,
  fixtureConfig,
  writeCatalog,
  startApp,
  call,
  AdminClient,
  ownerClient,
  orderBody,
  rawGet,
};
