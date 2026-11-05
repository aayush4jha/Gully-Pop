#!/usr/bin/env node
'use strict';
/*
 * GULLY POP store server. Zero dependencies: Node built-ins + global fetch.
 *   node server.js            (PORT env, default 3000)
 * See README.md for configuration.
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { URL } = require('url');

const pricing = require('./lib/pricing');
const validate = require('./lib/validate');
const { createStore, ORDER_ID_RE, newAccessKey, istDayKey, istDate } = require('./lib/store');

const BODY_LIMIT = 32 * 1024;
const BODY_HARD_CAP = 1024 * 1024;
const ORDER_STATUSES = [
  'pending_payment', 'payment_failed', 'confirmed', 'paid', 'packed', 'shipped', 'delivered', 'cancelled', 'refunded',
];
const NOT_COUNTED_AS_REVENUE = ['cancelled', 'refunded'];

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.avif': 'image/avif',
  '.ico': 'image/x-icon',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.pdf': 'application/pdf',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
};

const CSP = [
  "default-src 'self'",
  "script-src 'self' https://checkout.razorpay.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com data:",
  "img-src 'self' data: blob: https:",
  "connect-src 'self' https://api.razorpay.com https://lumberjack.razorpay.com",
  'frame-src https://api.razorpay.com https://checkout.razorpay.com',
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self' https://api.razorpay.com https://checkout.razorpay.com",
  "frame-ancestors 'self'",
].join('; ');

const PERMISSIONS_POLICY =
  'camera=(), microphone=(), geolocation=(), usb=(), payment=(self "https://checkout.razorpay.com" "https://api.razorpay.com")';

class HttpError extends Error {
  constructor(status, code, message, extra, headers) {
    super(message);
    this.status = status;
    this.code = code;
    this.extra = extra || null;
    this.headers = headers || null;
  }
}

const isObj = validate.isObj;
const nowIso = () => new Date().toISOString();

function str(v, fallback) {
  return typeof v === 'string' && v.trim() ? v : fallback;
}

/* ---------------- .env loader (tiny; never overrides real env vars) ---------------- */

function loadEnvFile(file, target = process.env) {
  let text;
  try {
    text = fs.readFileSync(file, 'utf8');
  } catch {
    return false;
  }
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const m = /^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/.exec(line);
    if (!m) continue;
    const key = m[1];
    let value = m[2];
    const q = value[0];
    if ((q === '"' || q === "'") && value.length >= 2 && value.endsWith(q)) {
      value = value.slice(1, -1);
      if (q === '"') value = value.replace(/\\n/g, '\n').replace(/\\"/g, '"');
    } else {
      const hash = value.search(/\s#/);
      if (hash >= 0) value = value.slice(0, hash);
      value = value.trim();
    }
    if (target[key] === undefined) target[key] = value;
  }
  return true;
}

/* ---------------- products.json / config.json, reloaded when the file changes ---------------- */

function stripPrivate(v) {
  if (Array.isArray(v)) return v.map(stripPrivate);
  if (isObj(v)) {
    const out = {};
    for (const [k, val] of Object.entries(v)) if (!k.startsWith('_')) out[k] = stripPrivate(val);
    return out;
  }
  return v;
}

function deepFreeze(v) {
  if (v && typeof v === 'object') {
    Object.freeze(v);
    for (const val of Object.values(v)) deepFreeze(val);
  }
  return v;
}

function createCatalog(dir, warn) {
  const cache = new Map();
  function load(name) {
    const file = path.join(dir, name);
    let st;
    try {
      st = fs.statSync(file);
    } catch {
      const c = cache.get(name);
      if (c) return c.data;
      throw new HttpError(500, 'store_unavailable', 'The store is being set up. Please try again shortly.');
    }
    const c = cache.get(name);
    if (c && c.mtimeMs === st.mtimeMs && c.size === st.size) return c.data;
    try {
      const data = deepFreeze(stripPrivate(JSON.parse(fs.readFileSync(file, 'utf8'))));
      cache.set(name, { mtimeMs: st.mtimeMs, size: st.size, data, badMtime: null });
      if (c) warn(`[catalog] reloaded ${name}`);
      return data;
    } catch (err) {
      if (c) {
        if (c.badMtime !== st.mtimeMs) warn(`[catalog] ${name} has an error (${err.message}); still using the previous version`);
        c.badMtime = st.mtimeMs;
        return c.data;
      }
      warn(`[catalog] could not load ${name}: ${err.message}`);
      throw new HttpError(500, 'store_unavailable', 'The store is being set up. Please try again shortly.');
    }
  }
  return {
    products: () => load('products.json'),
    config: () => load('config.json'),
  };
}

/* ---------------- small helpers ---------------- */

function sha256(s) {
  return crypto.createHash('sha256').update(String(s)).digest();
}

/** Constant-time comparison of two strings of any length. */
function safeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  return crypto.timingSafeEqual(sha256(a), sha256(b)) && a.length === b.length;
}

function hmacHex(secret, data) {
  return crypto.createHmac('sha256', secret).update(data).digest('hex');
}

function fmtIst(iso) {
  if (!iso) return '';
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return '';
  return istDate(new Date(t)).toISOString().slice(0, 16).replace('T', ' ');
}

function publicTimeline(timeline) {
  return (Array.isArray(timeline) ? timeline : [])
    .filter((e) => e && !e.internal)
    .map((e) => ({ status: e.status, at: e.at, note: e.note || '' }));
}

function csvCell(v) {
  if (v === null || v === undefined) return '';
  let s = String(v);
  if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = "'" + s;
  if (/[",\r\n]/.test(s)) s = '"' + s.replace(/"/g, '""') + '"';
  return s;
}

const CSV_COLUMNS = [
  ['Order ID', (o) => o.id],
  ['Created (IST)', (o) => fmtIst(o.createdAt)],
  ['Status', (o) => o.status],
  ['Payment method', (o) => o.paymentMethod],
  ['Payment provider', (o) => o.payment && o.payment.provider],
  ['Payment status', (o) => o.payment && o.payment.status],
  ['Paid at (IST)', (o) => fmtIst(o.payment && o.payment.paidAt)],
  ['Razorpay order ID', (o) => o.payment && o.payment.razorpayOrderId],
  ['Razorpay payment ID', (o) => o.payment && o.payment.razorpayPaymentId],
  ['Customer name', (o) => o.customer && o.customer.name],
  ['Phone', (o) => o.customer && o.customer.phone],
  ['Email', (o) => o.customer && o.customer.email],
  ['Address line 1', (o) => o.address && o.address.line1],
  ['Address line 2', (o) => o.address && o.address.line2],
  ['Landmark', (o) => o.address && o.address.landmark],
  ['City', (o) => o.address && o.address.city],
  ['State', (o) => o.address && o.address.state],
  ['Pincode', (o) => o.address && o.address.pincode],
  ['Items', (o) => (o.lines || []).map((l) => `${l.qty} x ${l.name} (${l.label})`).join('; ')],
  ['Packs', (o) => (o.lines || []).reduce((n, l) => n + (l.packs || 0), 0)],
  ['Subtotal', (o) => o.totals && o.totals.subtotal],
  ['Coupon', (o) => o.coupon && o.coupon.code],
  ['Discount', (o) => o.totals && o.totals.discount],
  ['Shipping', (o) => o.totals && o.totals.shipping],
  ['COD fee', (o) => o.totals && o.totals.codFee],
  ['Total', (o) => o.totals && o.totals.total],
  ['Courier', (o) => o.courier],
  ['Tracking ID', (o) => o.trackingId],
  ['Customer notes', (o) => o.notes],
];

function ordersCsv(orders) {
  const rows = [CSV_COLUMNS.map(([h]) => csvCell(h)).join(',')];
  for (const o of orders) rows.push(CSV_COLUMNS.map(([, get]) => csvCell(get(o))).join(','));
  return '﻿' + rows.join('\r\n') + '\r\n';
}

function filterOrders(orders, params) {
  const status = params.get('status') || '';
  const q = (params.get('q') || '').trim().toLowerCase();
  const digits = q.replace(/\D/g, '');
  return orders.filter((o) => {
    if (status && o.status !== status) return false;
    if (!q) return true;
    const c = o.customer || {};
    return (
      String(o.id).toLowerCase().includes(q) ||
      String(c.name || '').toLowerCase().includes(q) ||
      String(c.email || '').toLowerCase().includes(q) ||
      (digits.length >= 3 && String(c.phone || '').includes(digits))
    );
  });
}

function isRevenue(o) {
  return Boolean(o.payment && o.payment.paidAt) && !NOT_COUNTED_AS_REVENUE.includes(o.status);
}

const DEFAULT_STATUS_NOTES = {
  pending_payment: 'Waiting for payment',
  payment_failed: 'Payment failed',
  confirmed: 'Order confirmed',
  paid: 'Payment received',
  packed: 'Packed and ready to ship',
  shipped: 'Shipped',
  delivered: 'Delivered',
  cancelled: 'Order cancelled',
  refunded: 'Refund issued',
};

function trackingNote(o) {
  const bits = [o.courier, o.trackingId ? `tracking ID ${o.trackingId}` : ''].filter(Boolean);
  return bits.length ? `Shipping details: ${bits.join(', ')}` : 'Shipping details updated';
}

/** Marks an order paid (idempotent). Returns false when nothing changed. */
function markPaid(o, { provider, razorpayPaymentId, via, note }) {
  const at = nowIso();
  o.payment = isObj(o.payment) ? o.payment : {};
  o.timeline = Array.isArray(o.timeline) ? o.timeline : [];
  if (o.payment.paidAt) {
    if (razorpayPaymentId && !o.payment.razorpayPaymentId) {
      o.payment.razorpayPaymentId = razorpayPaymentId;
      o.updatedAt = at;
      return true;
    }
    return false;
  }
  o.payment.provider = provider;
  o.payment.status = 'paid';
  o.payment.paidAt = at;
  o.payment.via = via;
  if (razorpayPaymentId) o.payment.razorpayPaymentId = razorpayPaymentId;
  delete o.payment.error;
  o.updatedAt = at;
  if (o.status === 'pending_payment' || o.status === 'payment_failed') {
    o.status = 'paid';
    o.timeline.push({ status: 'paid', at, note: note || 'Payment received' });
  } else {
    o.timeline.push({
      status: o.status,
      at,
      note: `Payment received while the order was ${o.status}. Check whether a refund is needed.`,
      internal: true,
    });
  }
  return true;
}

/* ---------------- the server ---------------- */

function createServer(options = {}) {
  const env = options.env || process.env;
  const rootDir = options.rootDir || __dirname;
  const publicDir = path.resolve(options.publicDir || env.PUBLIC_DIR || path.join(rootDir, 'public'));
  const catalogDir = path.resolve(options.catalogDir || env.CATALOG_DIR || path.join(rootDir, 'data'));
  const dataDir = path.resolve(options.dataDir || env.DATA_DIR || path.join(rootDir, 'data'));
  const quiet = options.log === false || env.LOG === '0';
  const log = quiet ? () => {} : (...a) => console.log(...a);
  const warn = quiet ? () => {} : (...a) => console.warn(...a);
  const fetchImpl = options.fetch || globalThis.fetch;

  const store = createStore(dataDir);
  const catalog = createCatalog(catalogDir, warn);

  const rzp = {
    keyId: env.RAZORPAY_KEY_ID || '',
    keySecret: env.RAZORPAY_KEY_SECRET || '',
    webhookSecret: env.RAZORPAY_WEBHOOK_SECRET || '',
    apiBase: (env.RAZORPAY_API_BASE || 'https://api.razorpay.com').replace(/\/+$/, ''),
  };
  rzp.enabled = Boolean(rzp.keyId && rzp.keySecret);
  const adminToken = env.ADMIN_TOKEN || '';
  const trustProxy = env.TRUST_PROXY === 'true' ? 1 : Math.max(0, parseInt(env.TRUST_PROXY, 10) || 0);
  const intEnv = (name, fallback) => {
    const n = parseInt(env[name], 10);
    return Number.isFinite(n) && n >= 0 ? n : fallback;
  };
  const limits = {
    post: intEnv('RATE_LIMIT_POST', 60),
    quote: intEnv('RATE_LIMIT_QUOTE', 120),
    orders: intEnv('RATE_LIMIT_ORDERS', 10),
    track: intEnv('RATE_LIMIT_TRACK', 20),
    adminFail: 20,
  };

  /* ---- rate limiting: fixed one-minute windows per IP and bucket ---- */
  const buckets = new Map();
  function hit(key, limit, peek = false) {
    const now = Date.now();
    let b = buckets.get(key);
    if (!b || now - b.start >= 60000) {
      b = { start: now, count: 0 };
      buckets.set(key, b);
    }
    if (!peek) b.count++;
    if (buckets.size > 20000) {
      for (const [k, v] of buckets) if (now - v.start >= 60000) buckets.delete(k);
    }
    return { ok: limit <= 0 || b.count <= limit, retryAfter: Math.max(1, Math.ceil((b.start + 60000 - now) / 1000)) };
  }
  function rateCheck(bucket, ip) {
    const limit = limits[bucket];
    const r = hit(`${bucket}:${ip}`, limit);
    if (!r.ok) {
      throw new HttpError(429, 'rate_limited', 'Too many requests. Please wait a minute and try again.', null, {
        'Retry-After': String(r.retryAfter),
      });
    }
  }

  function clientIp(req) {
    if (trustProxy > 0) {
      const xff = String(req.headers['x-forwarded-for'] || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      if (xff.length) return xff[Math.max(0, xff.length - trustProxy)];
    }
    return req.socket.remoteAddress || 'unknown';
  }

  function checkAdmin(req, ip) {
    if (!adminToken) throw new HttpError(503, 'admin_disabled', 'Set ADMIN_TOKEN to enable admin');
    const key = `adminFail:${ip}`;
    if (!hit(key, limits.adminFail, true).ok) {
      throw new HttpError(429, 'rate_limited', 'Too many wrong tokens. Wait a minute and try again.');
    }
    const m = /^Bearer\s+(\S+)\s*$/i.exec(String(req.headers.authorization || ''));
    if (!m || !safeEqual(m[1], adminToken)) {
      hit(key, limits.adminFail);
      throw new HttpError(401, 'unauthorized', 'Admin token missing or incorrect.', null, { 'WWW-Authenticate': 'Bearer' });
    }
  }

  function paymentModes(config) {
    return {
      online: rzp.enabled,
      provider: rzp.enabled ? 'razorpay' : null,
      keyId: rzp.enabled ? rzp.keyId : null,
      demo: !rzp.enabled && config.demo === true,
    };
  }

  function storeName(config) {
    return str(config.storeName, 'GULLY POP');
  }

  function razorpayCheckout(order, config) {
    return {
      provider: 'razorpay',
      keyId: rzp.keyId,
      razorpayOrderId: order.payment.razorpayOrderId,
      amount: order.totals.total * 100,
      currency: 'INR',
      name: storeName(config),
      description: `Order ${order.id}`,
      prefill: { name: order.customer.name, email: order.customer.email, contact: `+91${order.customer.phone}` },
    };
  }

  function checkoutFor(order, config) {
    if (order.paymentMethod !== 'online') return null;
    if (order.status !== 'pending_payment' && order.status !== 'payment_failed') return null;
    if (order.payment && order.payment.provider === 'razorpay' && rzp.enabled && order.payment.razorpayOrderId) {
      return razorpayCheckout(order, config);
    }
    if (paymentModes(config).demo) return { provider: 'demo' };
    return null;
  }

  function publicOrder(o, config) {
    const p = o.payment || {};
    return {
      id: o.id,
      createdAt: o.createdAt,
      updatedAt: o.updatedAt,
      status: o.status,
      paymentMethod: o.paymentMethod,
      payment: {
        provider: p.provider || null,
        status: p.status || null,
        paidAt: p.paidAt || null,
        razorpayOrderId: p.razorpayOrderId || null,
      },
      customer: o.customer,
      address: o.address,
      lines: o.lines,
      totals: o.totals,
      coupon: o.coupon ? { code: o.coupon.code, label: o.coupon.label || null } : null,
      notes: o.notes || '',
      courier: o.courier || null,
      trackingId: o.trackingId || null,
      timeline: publicTimeline(o.timeline),
      checkout: checkoutFor(o, config),
    };
  }

  async function createRazorpayOrder(order) {
    const auth = Buffer.from(`${rzp.keyId}:${rzp.keySecret}`).toString('base64');
    const res = await fetchImpl(`${rzp.apiBase}/v1/orders`, {
      method: 'POST',
      headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        amount: order.totals.total * 100,
        currency: 'INR',
        receipt: order.id,
        notes: { orderId: order.id },
      }),
      signal: AbortSignal.timeout(15000),
    });
    const text = await res.text();
    let data = null;
    try {
      data = JSON.parse(text);
    } catch {
      /* not JSON */
    }
    if (!res.ok || !data || typeof data.id !== 'string') {
      const detail = data && data.error && data.error.description ? `: ${data.error.description}` : '';
      throw new Error(`Razorpay order create failed (HTTP ${res.status}${detail})`);
    }
    return data;
  }

  async function orderWithKey(rawId, key) {
    const id = String(rawId || '').trim().toUpperCase();
    const order = ORDER_ID_RE.test(id) ? await store.getOrder(id) : null;
    if (!order || typeof key !== 'string' || !safeEqual(key, String(order.accessKey || ''))) {
      throw new HttpError(404, 'not_found', "We couldn't find that order.");
    }
    return order;
  }

  /* ---- response helpers ---- */

  function sendJson(res, status, data, headers) {
    const body = JSON.stringify(data);
    res.writeHead(status, {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Robots-Tag': 'noindex',
      'Content-Length': Buffer.byteLength(body),
      ...(headers || {}),
    });
    res.end(body);
  }

  function sendText(req, res, status, text, headers) {
    res.writeHead(status, {
      'Content-Type': 'text/plain; charset=utf-8',
      'Content-Length': Buffer.byteLength(text),
      'Cache-Control': 'no-cache',
      ...(headers || {}),
    });
    res.end(req.method === 'HEAD' ? undefined : text);
  }

  function validationError(fields, extra) {
    return new HttpError(400, 'validation', 'Please check the highlighted fields.', { fields, ...(extra || {}) });
  }

  /* ---- body reading ---- */

  function readBody(req) {
    return new Promise((resolve, reject) => {
      const tooBig = (close) =>
        new HttpError(413, 'payload_too_large', 'Request body is too large (32 KB max).', null, close ? { Connection: 'close' } : null);
      const declared = Number(req.headers['content-length']);
      if (Number.isFinite(declared) && declared > BODY_HARD_CAP) return reject(tooBig(true));
      const chunks = [];
      let size = 0;
      let done = false;
      req.on('data', (chunk) => {
        if (done) return;
        size += chunk.length;
        if (size > BODY_LIMIT) {
          chunks.length = 0;
          if (size > BODY_HARD_CAP) {
            done = true;
            reject(tooBig(true));
          }
          return;
        }
        chunks.push(chunk);
      });
      req.on('end', () => {
        if (done) return;
        done = true;
        if (size > BODY_LIMIT) reject(tooBig(false));
        else resolve(Buffer.concat(chunks));
      });
      req.on('error', (err) => {
        if (done) return;
        done = true;
        reject(err);
      });
      req.on('close', () => {
        if (done) return;
        done = true;
        reject(new HttpError(400, 'aborted', 'Request was interrupted.'));
      });
    });
  }

  function parseJson(raw) {
    if (!raw.length) return {};
    let data;
    try {
      data = JSON.parse(raw.toString('utf8'));
    } catch {
      throw new HttpError(400, 'bad_json', 'Request body must be valid JSON.');
    }
    if (!isObj(data)) throw new HttpError(400, 'bad_json', 'Request body must be a JSON object.');
    return data;
  }

  /* ---------------- API handlers ---------------- */

  const api = {
    health(ctx) {
      sendJson(ctx.res, 200, { ok: true });
    },

    config(ctx) {
      const config = catalog.config();
      const s = pricing.settings(config);
      sendJson(ctx.res, 200, {
        storeName: storeName(config),
        demo: config.demo === true,
        currency: str(config.currency, 'INR'),
        freeShippingThreshold: s.freeShippingThreshold,
        shippingFee: s.shippingFee,
        cod: { enabled: s.cod.enabled, fee: s.cod.fee, maxOrderTotal: s.cod.maxOrderTotal },
        dispatchDays: config.dispatchDays ?? null,
        deliveryDays: config.deliveryDays ?? null,
        contact: isObj(config.contact) ? config.contact : {},
        legal: isObj(config.legal) ? config.legal : {},
        payments: paymentModes(config),
        maxQtyPerLine: s.maxQtyPerLine,
        states: validate.REGIONS,
      });
    },

    products(ctx) {
      const data = catalog.products();
      sendJson(ctx.res, 200, {
        products: Array.isArray(data.products) ? data.products : [],
        buildBox: isObj(data.buildBox) ? data.buildBox : null,
      });
    },

    quote(ctx) {
      const b = ctx.body;
      const q = pricing.quote(
        { items: b.items, coupon: b.coupon, pincode: b.pincode, paymentMethod: b.paymentMethod },
        catalog.products(),
        catalog.config(),
      );
      sendJson(ctx.res, 200, q);
    },

    async createOrder(ctx) {
      const body = ctx.body;
      const config = catalog.config();
      const payments = paymentModes(config);
      const checked = validate.validateCheckout(body);
      const fields = checked.fields;
      const method = body.paymentMethod;

      const q = pricing.quote(
        { items: body.items, coupon: body.coupon, pincode: checked.address.pincode || null, paymentMethod: method },
        catalog.products(),
        config,
      );

      if (!checked.address.pincode) fields['address.pincode'] = 'Enter your 6-digit pincode';
      else if (!q.pincode || !q.pincode.valid) fields['address.pincode'] = 'Enter a valid 6-digit pincode';
      else if (!q.pincode.serviceable) fields['address.pincode'] = q.pincode.message;

      if (q.errors.length) fields.items = q.errors[0].message;
      else if (!q.lines.length) fields.items = 'Your cart is empty';

      if (q.coupon && !q.coupon.valid) fields.coupon = q.coupon.message;

      if (method !== 'online' && method !== 'cod') fields.paymentMethod = 'Choose how you’d like to pay';
      else if (method === 'cod' && q.lines.length && !q.cod.available) {
        fields.paymentMethod = q.cod.message || 'Cash on delivery isn’t available for this order.';
      } else if (method === 'online' && !payments.online && !payments.demo) {
        fields.paymentMethod = 'Online payment isn’t available right now. Please choose cash on delivery.';
      }

      if (Object.keys(fields).length) throw validationError(fields, q.errors.length ? { errors: q.errors } : null);

      if (typeof body.expectedTotal === 'number' && body.expectedTotal !== q.total) {
        throw new HttpError(409, 'price_changed', 'Prices changed since you opened checkout. Please review your order.', {
          quote: q,
        });
      }

      const at = nowIso();
      const isCod = method === 'cod';
      const status = isCod ? 'confirmed' : 'pending_payment';
      const provider = isCod ? 'cod' : payments.online ? 'razorpay' : 'demo';
      const order = await store.createOrder((id) => ({
        id,
        accessKey: newAccessKey(),
        createdAt: at,
        updatedAt: at,
        status,
        paymentMethod: method,
        payment: { provider, status: isCod ? 'due' : 'pending' },
        customer: checked.customer,
        address: { ...checked.address, pincode: q.pincode.pincode },
        lines: q.lines,
        totals: {
          subtotal: q.subtotal,
          mrpTotal: q.mrpTotal,
          discount: q.discount,
          shipping: q.shipping,
          codFee: q.codFee,
          total: q.total,
        },
        coupon: q.coupon && q.coupon.valid ? { code: q.coupon.code, label: q.coupon.label, discount: q.discount } : null,
        notes: checked.notes,
        courier: null,
        trackingId: null,
        timeline: [{ status, at, note: isCod ? 'Order placed (cash on delivery)' : 'Order placed, waiting for payment' }],
      }));
      log(`[order] ${order.id} created: ${method}, ₹${order.totals.total}`);

      let payment;
      if (provider === 'cod') payment = { provider: 'cod' };
      else if (provider === 'demo') payment = { provider: 'demo' };
      else {
        try {
          const rp = await createRazorpayOrder(order);
          const saved = await store.updateOrder(order.id, (o) => {
            o.payment.razorpayOrderId = rp.id;
            o.updatedAt = nowIso();
          });
          payment = razorpayCheckout(saved, config);
        } catch (err) {
          warn(`[razorpay] ${order.id}: ${err.message}`);
          await store.updateOrder(order.id, (o) => {
            const t = nowIso();
            o.status = 'payment_failed';
            o.payment.status = 'failed';
            o.payment.error = 'gateway_unavailable';
            o.updatedAt = t;
            o.timeline.push({ status: 'payment_failed', at: t, note: 'Payment could not be started' });
          });
          throw new HttpError(
            502,
            'payment_gateway',
            'We couldn’t start the payment just now. Please try again in a minute, or choose cash on delivery.',
            { orderId: order.id },
          );
        }
      }

      sendJson(ctx.res, 201, {
        orderId: order.id,
        accessKey: order.accessKey,
        status: order.status,
        total: order.totals.total,
        payment,
      });
    },

    async getOrder(ctx) {
      const order = await orderWithKey(ctx.params[0], ctx.url.searchParams.get('k'));
      sendJson(ctx.res, 200, publicOrder(order, catalog.config()));
    },

    async verify(ctx) {
      const body = ctx.body;
      const order = await orderWithKey(ctx.params[0], body.accessKey);
      if (!rzp.enabled) {
        throw new HttpError(409, 'online_payments_disabled', 'Online payments aren’t set up on this store.');
      }
      const rOrder = body.razorpay_order_id;
      const rPay = body.razorpay_payment_id;
      const sig = body.razorpay_signature;
      if (![rOrder, rPay, sig].every((s) => typeof s === 'string' && s.length > 0 && s.length <= 200)) {
        throw new HttpError(400, 'validation', 'Payment details are missing.');
      }
      if (!order.payment || !order.payment.razorpayOrderId || rOrder !== order.payment.razorpayOrderId) {
        throw new HttpError(400, 'payment_mismatch', 'This payment doesn’t belong to this order.');
      }
      const expected = hmacHex(rzp.keySecret, `${order.payment.razorpayOrderId}|${rPay}`);
      if (!safeEqual(expected, sig)) {
        warn(`[razorpay] ${order.id}: bad payment signature`);
        throw new HttpError(
          400,
          'bad_signature',
          'We couldn’t verify this payment. If money was deducted it will be confirmed automatically or refunded. Contact us with your order ID.',
        );
      }
      const updated = await store.updateOrder(order.id, (o) =>
        markPaid(o, { provider: 'razorpay', razorpayPaymentId: rPay, via: 'checkout' }),
      );
      log(`[order] ${order.id} payment verified (${updated.status})`);
      sendJson(ctx.res, 200, { ok: true, status: updated.status });
    },

    async demoPay(ctx) {
      const config = catalog.config();
      if (!paymentModes(config).demo) {
        throw new HttpError(403, 'demo_disabled', 'Demo payments are switched off on this store.');
      }
      const order = await orderWithKey(ctx.params[0], ctx.body.accessKey);
      if (order.paymentMethod !== 'online') {
        throw new HttpError(409, 'not_payable', 'This is a cash on delivery order.');
      }
      if (!['pending_payment', 'payment_failed'].includes(order.status) && !(order.payment && order.payment.paidAt)) {
        throw new HttpError(409, 'not_payable', 'This order can’t be paid now.');
      }
      const updated = await store.updateOrder(order.id, (o) =>
        markPaid(o, { provider: 'demo', via: 'demo', note: 'Payment received (demo mode)' }),
      );
      sendJson(ctx.res, 200, { ok: true, status: updated.status });
    },

    async webhook(ctx) {
      if (!rzp.webhookSecret) {
        throw new HttpError(503, 'webhook_disabled', 'Set RAZORPAY_WEBHOOK_SECRET to enable the Razorpay webhook.');
      }
      const sig = String(ctx.req.headers['x-razorpay-signature'] || '');
      const expected = hmacHex(rzp.webhookSecret, ctx.raw);
      if (!sig || !safeEqual(expected, sig)) {
        warn('[webhook] rejected: bad signature');
        throw new HttpError(400, 'bad_signature', 'Invalid webhook signature.');
      }
      const event = parseJson(ctx.raw);
      const type = event.event;
      if (!['payment.captured', 'order.paid', 'payment.failed'].includes(type)) {
        return sendJson(ctx.res, 200, { ok: true, ignored: true });
      }
      const payload = isObj(event.payload) ? event.payload : {};
      const pay = isObj(payload.payment) && isObj(payload.payment.entity) ? payload.payment.entity : {};
      const rOrder = isObj(payload.order) && isObj(payload.order.entity) ? payload.order.entity : {};
      const razorpayOrderId = [pay.order_id, rOrder.id].find((x) => typeof x === 'string' && x) || null;
      const ourId = [isObj(pay.notes) && pay.notes.orderId, isObj(rOrder.notes) && rOrder.notes.orderId, rOrder.receipt].find(
        (x) => typeof x === 'string' && ORDER_ID_RE.test(x),
      );

      let order = ourId ? await store.getOrder(ourId) : null;
      if (order && razorpayOrderId && order.payment && order.payment.razorpayOrderId !== razorpayOrderId) order = null;
      if (!order && razorpayOrderId) order = await store.findOrderByRazorpayOrderId(razorpayOrderId);
      if (!order) {
        warn(`[webhook] ${type}: no matching order for ${razorpayOrderId || ourId || 'unknown'}`);
        return sendJson(ctx.res, 200, { ok: true, matched: false });
      }

      const paymentId = typeof pay.id === 'string' && pay.id.length <= 100 ? pay.id : undefined;
      if (type === 'payment.failed') {
        await store.updateOrder(order.id, (o) => {
          if (o.payment && o.payment.paidAt) return false;
          const reason = typeof pay.error_description === 'string' ? `: ${pay.error_description.slice(0, 200)}` : '';
          o.timeline.push({ status: o.status, at: nowIso(), note: `Payment attempt failed${reason}`, internal: true });
          o.updatedAt = nowIso();
        });
        return sendJson(ctx.res, 200, { ok: true, matched: true });
      }

      const paid = type === 'order.paid' && Number.isFinite(rOrder.amount_paid) ? rOrder.amount_paid : pay.amount;
      if (Number.isFinite(paid) && paid < order.totals.total * 100) {
        await store.updateOrder(order.id, (o) => {
          o.timeline.push({
            status: o.status,
            at: nowIso(),
            note: `Webhook ${type} reported ₹${paid / 100}, expected ₹${o.totals.total}. Not marked paid.`,
            internal: true,
          });
        });
        warn(`[webhook] ${order.id}: amount mismatch (${paid} paise)`);
        return sendJson(ctx.res, 200, { ok: true, matched: true, paid: false });
      }

      const updated = await store.updateOrder(order.id, (o) =>
        markPaid(o, { provider: 'razorpay', razorpayPaymentId: paymentId, via: 'webhook' }),
      );
      log(`[webhook] ${type} -> ${order.id} (${updated.status})`);
      sendJson(ctx.res, 200, { ok: true, matched: true, status: updated.status });
    },

    async track(ctx) {
      const body = ctx.body;
      const orderId = typeof body.orderId === 'string' ? body.orderId.trim().toUpperCase() : '';
      const phone = validate.normalizePhone(body.phone);
      const fields = {};
      if (!ORDER_ID_RE.test(orderId)) fields.orderId = 'Enter your order ID, like GP-261105-AB2C';
      if (!phone) fields.phone = 'Enter the 10-digit mobile number you ordered with';
      if (Object.keys(fields).length) throw validationError(fields);
      const order = await store.getOrder(orderId);
      if (!order || !order.customer || !safeEqual(String(order.customer.phone), phone)) {
        throw new HttpError(404, 'not_found', 'We couldn’t find an order with that ID and phone number.');
      }
      const out = {
        orderId: order.id,
        status: order.status,
        createdAt: order.createdAt,
        paymentMethod: order.paymentMethod,
        timeline: publicTimeline(order.timeline),
        lines: (order.lines || []).map((l) => ({ name: l.name, label: l.label, qty: l.qty })),
        total: order.totals.total,
      };
      if (order.courier) out.courier = order.courier;
      if (order.trackingId) out.trackingId = order.trackingId;
      sendJson(ctx.res, 200, out);
    },

    async subscribe(ctx) {
      const email = validate.normalizeEmail(ctx.body.email);
      if (!email) throw validationError({ email: 'Enter a valid email address' });
      if (ctx.body._hp) return sendJson(ctx.res, 200, { ok: true });
      const source = typeof ctx.body.source === 'string' ? validate.cleanText(ctx.body.source).slice(0, 40) : '';
      await store.addSubscriber(email, source ? { source } : {});
      sendJson(ctx.res, 200, { ok: true });
    },

    async contact(ctx) {
      const { fields, value } = validate.validateContact(ctx.body);
      if (Object.keys(fields).length) throw validationError(fields);
      if (ctx.body._hp) return sendJson(ctx.res, 200, { ok: true });
      await store.addMessage(value);
      log(`[contact] new ${value.topic} message`);
      sendJson(ctx.res, 200, { ok: true });
    },

    /* ---- admin ---- */

    async adminOrders(ctx) {
      const orders = filterOrders(await store.listOrders(), ctx.url.searchParams);
      sendJson(ctx.res, 200, { orders, total: orders.length });
    },

    async adminOrder(ctx) {
      const id = String(ctx.params[0]).trim().toUpperCase();
      const order = ORDER_ID_RE.test(id) ? await store.getOrder(id) : null;
      if (!order) throw new HttpError(404, 'not_found', 'Order not found.');
      sendJson(ctx.res, 200, order);
    },

    async adminUpdate(ctx) {
      const id = String(ctx.params[0]).trim().toUpperCase();
      const body = ctx.body;
      const fields = {};
      let status;
      if (body.status !== undefined && body.status !== null && body.status !== '') {
        if (ORDER_STATUSES.includes(body.status)) status = body.status;
        else fields.status = `Status must be one of: ${ORDER_STATUSES.join(', ')}`;
      }
      const courier = body.courier === undefined ? undefined : validate.cleanText(body.courier);
      if (courier === null || (courier && courier.length > 80)) fields.courier = 'Courier should be under 80 characters';
      const trackingId = body.trackingId === undefined ? undefined : validate.cleanText(body.trackingId);
      if (trackingId === null || (trackingId && trackingId.length > 100)) fields.trackingId = 'Tracking ID should be under 100 characters';
      const note = body.note === undefined ? '' : validate.cleanText(body.note, true);
      if (note === null || note.length > 1000) fields.note = 'Note should be under 1000 characters';
      if (Object.keys(fields).length) throw validationError(fields);
      if (status === undefined && courier === undefined && trackingId === undefined && !note) {
        throw new HttpError(400, 'validation', 'Nothing to update.', { fields: {} });
      }
      const internal = body.internal === true;

      const updated = await store.updateOrder(id, (o) => {
        const at = nowIso();
        o.timeline = Array.isArray(o.timeline) ? o.timeline : [];
        o.payment = isObj(o.payment) ? o.payment : {};
        let shippingChanged = false;
        if (courier !== undefined && courier !== (o.courier || '')) {
          o.courier = courier || null;
          shippingChanged = true;
        }
        if (trackingId !== undefined && trackingId !== (o.trackingId || '')) {
          o.trackingId = trackingId || null;
          shippingChanged = true;
        }
        const statusChanged = Boolean(status) && status !== o.status;
        if (statusChanged) {
          o.status = status;
          if (status === 'paid' && !o.payment.paidAt) {
            o.payment.status = 'paid';
            o.payment.paidAt = at;
            o.payment.via = 'admin';
          }
          if (status === 'delivered' && o.paymentMethod === 'cod' && !o.payment.paidAt) {
            o.payment.status = 'paid';
            o.payment.paidAt = at;
            o.payment.via = 'cod';
          }
          if (status === 'refunded') {
            o.payment.status = 'refunded';
            o.payment.refundedAt = at;
          }
        }
        const publicNote = note && !internal ? note : '';
        const entries = [];
        if (statusChanged) {
          let def = DEFAULT_STATUS_NOTES[status] || '';
          if (status === 'shipped' && (o.courier || o.trackingId)) def = `Shipped. ${trackingNote(o)}`;
          entries.push({ status: o.status, at, note: publicNote || def });
        } else if (shippingChanged) {
          entries.push({ status: o.status, at, note: publicNote || trackingNote(o) });
        } else if (publicNote) {
          entries.push({ status: o.status, at, note: publicNote });
        }
        if (note && internal) entries.push({ status: o.status, at, note, internal: true });
        if (!entries.length) return false;
        o.timeline.push(...entries);
        o.updatedAt = at;
        return true;
      });
      if (!updated) throw new HttpError(404, 'not_found', 'Order not found.');
      log(`[admin] ${updated.id} -> ${updated.status}`);
      sendJson(ctx.res, 200, updated);
    },

    async adminCsv(ctx) {
      const orders = filterOrders(await store.listOrders(), ctx.url.searchParams);
      const csv = ordersCsv(orders);
      ctx.res.writeHead(200, {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="gully-pop-orders-${istDayKey()}.csv"`,
        'Cache-Control': 'no-store',
        'Content-Length': Buffer.byteLength(csv),
      });
      ctx.res.end(csv);
    },

    async adminSubscribers(ctx) {
      const subscribers = await store.listSubscribers();
      sendJson(ctx.res, 200, { subscribers, total: subscribers.length });
    },

    async adminMessages(ctx) {
      const messages = await store.listMessages();
      sendJson(ctx.res, 200, { messages, total: messages.length });
    },

    async adminStats(ctx) {
      const [orders, subscribers, messages] = await Promise.all([
        store.listOrders(),
        store.listSubscribers(),
        store.listMessages(),
      ]);
      const byStatus = Object.fromEntries(ORDER_STATUSES.map((s) => [s, 0]));
      const todayKey = istDayKey();
      const today = { orders: 0, value: 0, revenuePaid: 0 };
      let revenuePaid = 0;
      for (const o of orders) {
        byStatus[o.status] = (byStatus[o.status] || 0) + 1;
        const total = (o.totals && o.totals.total) || 0;
        if (isRevenue(o)) revenuePaid += total;
        if (o.createdAt && istDayKey(o.createdAt) === todayKey) {
          today.orders++;
          if (!['cancelled', 'refunded', 'payment_failed', 'pending_payment'].includes(o.status)) today.value += total;
          if (isRevenue(o)) today.revenuePaid += total;
        }
      }
      sendJson(ctx.res, 200, {
        orders: orders.length,
        revenuePaid,
        byStatus,
        today,
        subscribers: subscribers.length,
        messages: messages.length,
      });
    },
  };

  // [method, path regex, handler, options]. Each public POST counts against one rate-limit bucket:
  // its own `limit` bucket if it has one, otherwise the shared 'post' bucket.
  const routes = [
    ['GET', /^\/api\/health$/, api.health],
    ['GET', /^\/api\/config$/, api.config],
    ['GET', /^\/api\/products$/, api.products],
    ['POST', /^\/api\/quote$/, api.quote, { limit: 'quote' }],
    ['POST', /^\/api\/orders$/, api.createOrder, { limit: 'orders' }],
    ['GET', /^\/api\/orders\/([^/]+)$/, api.getOrder],
    ['POST', /^\/api\/orders\/([^/]+)\/verify$/, api.verify],
    ['POST', /^\/api\/orders\/([^/]+)\/demo-pay$/, api.demoPay],
    ['POST', /^\/api\/razorpay\/webhook$/, api.webhook, { raw: true, noRateLimit: true }],
    ['POST', /^\/api\/track$/, api.track, { limit: 'track' }],
    ['POST', /^\/api\/subscribe$/, api.subscribe],
    ['POST', /^\/api\/contact$/, api.contact],
    ['GET', /^\/api\/admin\/orders\.csv$/, api.adminCsv, { admin: true }],
    ['GET', /^\/api\/admin\/orders$/, api.adminOrders, { admin: true }],
    ['GET', /^\/api\/admin\/orders\/([^/]+)$/, api.adminOrder, { admin: true }],
    ['PATCH', /^\/api\/admin\/orders\/([^/]+)$/, api.adminUpdate, { admin: true }],
    ['GET', /^\/api\/admin\/subscribers$/, api.adminSubscribers, { admin: true }],
    ['GET', /^\/api\/admin\/messages$/, api.adminMessages, { admin: true }],
    ['GET', /^\/api\/admin\/stats$/, api.adminStats, { admin: true }],
  ];

  async function handleApi(req, res, url, ip) {
    const pathname = url.pathname.length > 1 ? url.pathname.replace(/\/+$/, '') : url.pathname;
    const matching = routes.filter(([, re]) => re.test(pathname));
    if (!matching.length) throw new HttpError(404, 'not_found', 'No such API endpoint.');
    const route = matching.find(([method]) => method === req.method);
    if (!route) {
      const allow = [...new Set(matching.map(([m]) => m))].join(', ');
      throw new HttpError(405, 'method_not_allowed', 'Method not allowed.', null, { Allow: allow });
    }
    const [method, re, handler, opts = {}] = route;
    let params;
    try {
      params = re.exec(pathname).slice(1).map((p) => decodeURIComponent(p));
    } catch {
      throw new HttpError(404, 'not_found', 'Not found.');
    }
    if (opts.admin) checkAdmin(req, ip);
    const ctx = { req, res, url, params, ip, body: {}, raw: null };
    if (method === 'POST' || method === 'PATCH') {
      if (!opts.admin && !opts.noRateLimit) rateCheck(opts.limit || 'post', ip);
      ctx.raw = await readBody(req);
      if (!opts.raw) ctx.body = parseJson(ctx.raw);
    }
    await handler(ctx);
  }

  /* ---------------- static files ---------------- */

  function cacheControlFor(ext, rel) {
    if (ext === '.html') return 'no-cache';
    if (rel.startsWith('/brand/') || ['.js', '.mjs', '.css', '.svg', '.json', '.map', '.webmanifest'].includes(ext)) {
      return 'public, max-age=300';
    }
    if (['.txt', '.xml'].includes(ext)) return 'public, max-age=3600';
    return 'public, max-age=86400';
  }

  async function sendFile(req, res, file, rel, extraHeaders) {
    let st;
    try {
      st = await fs.promises.stat(file);
    } catch {
      st = null;
    }
    if (!st || !st.isFile()) return sendText(req, res, 404, 'Not found');
    const ext = path.extname(file).toLowerCase();
    const etag = `W/"${st.size.toString(16)}-${Math.floor(st.mtimeMs).toString(16)}"`;
    const headers = {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Cache-Control': cacheControlFor(ext, rel),
      ETag: etag,
      'Last-Modified': st.mtime.toUTCString(),
      ...(extraHeaders || {}),
    };
    if (req.headers['if-none-match'] === etag) {
      res.writeHead(304, headers);
      return res.end();
    }
    headers['Content-Length'] = st.size;
    res.writeHead(200, headers);
    if (req.method === 'HEAD') return res.end();
    await new Promise((resolve) => {
      const stream = fs.createReadStream(file);
      stream.on('error', (err) => {
        warn(`[static] ${rel}: ${err.message}`);
        res.destroy();
        resolve();
      });
      stream.on('end', resolve);
      res.on('close', resolve);
      stream.pipe(res);
    });
  }

  async function serveStatic(req, res, pathname) {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      return sendText(req, res, 405, 'Method not allowed', { Allow: 'GET, HEAD' });
    }
    let rel;
    try {
      rel = decodeURIComponent(pathname);
    } catch {
      return sendText(req, res, 400, 'Bad request');
    }
    if (rel.includes('\0') || rel.includes('\\')) return sendText(req, res, 404, 'Not found');
    if (rel === '/admin' || rel === '/admin/') {
      return sendFile(req, res, path.join(publicDir, 'admin.html'), '/admin.html', {
        'Cache-Control': 'no-store',
        'X-Robots-Tag': 'noindex, nofollow',
      });
    }
    const segments = rel.split('/').filter(Boolean);
    // Block traversal and dotfiles (.env, .git, ...).
    if (segments.some((s) => s === '..' || s.startsWith('.'))) return sendText(req, res, 404, 'Not found');
    const ext = path.extname(segments[segments.length - 1] || '').toLowerCase();
    if (!ext) return sendFile(req, res, path.join(publicDir, 'index.html'), '/index.html');
    const file = path.resolve(publicDir, ...segments);
    if (!file.startsWith(publicDir + path.sep)) return sendText(req, res, 404, 'Not found');
    const extra = rel === '/admin.html' ? { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' } : null;
    return sendFile(req, res, file, rel, extra);
  }

  /* ---------------- request entry point ---------------- */

  async function handle(req, res) {
    const started = process.hrtime.bigint();
    let logPath = '/';
    res.on('finish', () => {
      const ms = Number(process.hrtime.bigint() - started) / 1e6;
      log(`${req.method} ${logPath} ${res.statusCode} ${ms.toFixed(1)}ms`);
    });
    res.setHeader('Content-Security-Policy', CSP);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('Permissions-Policy', PERMISSIONS_POLICY);

    let url;
    try {
      url = new URL(req.url, 'http://localhost');
    } catch {
      return sendText(req, res, 400, 'Bad request');
    }
    logPath = url.pathname.slice(0, 200); // never log the query string (it can hold access keys)
    const isApi = url.pathname === '/api' || url.pathname.startsWith('/api/');
    try {
      if (isApi) await handleApi(req, res, url, clientIp(req));
      else await serveStatic(req, res, url.pathname);
    } catch (err) {
      if (res.headersSent) {
        res.destroy();
        return;
      }
      if (err instanceof HttpError) {
        if (isApi) {
          return sendJson(res, err.status, { error: err.code, message: err.message, ...(err.extra || {}) }, err.headers);
        }
        return sendText(req, res, err.status, err.message, err.headers);
      }
      console.error(`[error] ${req.method} ${logPath}:`, err);
      if (isApi) {
        return sendJson(res, 500, { error: 'server_error', message: 'Something went wrong on our side. Please try again.' });
      }
      return sendText(req, res, 500, 'Server error');
    }
  }

  const server = http.createServer((req, res) => {
    handle(req, res).catch((err) => {
      console.error('[fatal request error]', err);
      if (!res.headersSent) res.writeHead(500);
      res.end();
    });
  });
  server.headersTimeout = 15000;
  server.requestTimeout = 30000;
  server.on('clientError', (err, socket) => {
    if (socket.writable) socket.end('HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n');
    else socket.destroy();
  });

  server.storeInfo = {
    publicDir,
    catalogDir,
    dataDir,
    adminEnabled: Boolean(adminToken),
    razorpay: rzp.enabled,
    webhook: Boolean(rzp.webhookSecret),
    keyMode: rzp.keyId.startsWith('rzp_live_') ? 'live' : rzp.keyId.startsWith('rzp_test_') ? 'test' : rzp.keyId ? 'unknown' : null,
    trustProxy,
    adminTokenShort: Boolean(adminToken) && adminToken.length < 16,
    config: () => catalog.config(),
  };
  return server;
}

/* ---------------- CLI ---------------- */

function main() {
  loadEnvFile(path.join(__dirname, '.env'));
  const portEnv = process.env.PORT;
  const port = portEnv !== undefined && portEnv !== '' ? Number(portEnv) : 3000;
  const server = createServer();
  const info = server.storeInfo;
  server.listen(port, process.env.HOST || undefined, () => {
    const addr = server.address();
    console.log(`GULLY POP store running on http://localhost:${addr.port}`);
    let demo = false;
    try {
      demo = info.config().demo === true;
    } catch (err) {
      console.warn(`[startup] config.json could not be read: ${err.message}`);
    }
    const mode = info.razorpay ? `Razorpay (${info.keyMode} keys)` : demo ? 'demo (simulated payments)' : 'cash on delivery only';
    console.log(`  payments: ${mode}`);
    console.log(`  admin:    ${info.adminEnabled ? '/admin' : 'disabled (set ADMIN_TOKEN)'}`);
    console.log(`  data:     ${info.dataDir}`);
    if (info.razorpay && !info.webhook) console.warn('  warning: RAZORPAY_WEBHOOK_SECRET is not set; payments only confirm via the browser.');
    if (info.razorpay && demo) console.warn('  warning: config.json has demo=true while Razorpay keys are set.');
    if (info.adminTokenShort) console.warn('  warning: ADMIN_TOKEN is short; use 32+ random characters.');
  });
  let closing = false;
  const shutdown = (signal) => {
    if (closing) return;
    closing = true;
    console.log(`${signal} received, shutting down`);
    server.close(() => process.exit(0));
    if (server.closeIdleConnections) server.closeIdleConnections();
    setTimeout(() => process.exit(0), 5000).unref();
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

if (require.main === module) main();

module.exports = { createServer, loadEnvFile, ordersCsv, csvCell, ORDER_STATUSES };
