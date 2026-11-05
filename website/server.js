#!/usr/bin/env node
'use strict';
/*
 * GULLY POP store server. Zero npm dependencies: Node built-ins only (node:sqlite for storage).
 *   npm start            production-style start (node --disable-warning=ExperimentalWarning server.js)
 *   npm run dev          restart on file changes
 * See README.md for setup, configuration and operations.
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { URL } = require('url');

const pricing = require('./lib/pricing');
const validate = require('./lib/validate');
const { loadEnvFile, ensureDataKey, isProduction, intEnv } = require('./lib/env');
const { openStore } = require('./lib/bootstrap');
const { createBackupScheduler } = require('./lib/backup');
const { ORDER_ID_RE, newOrderId, newAccessKey } = require('./lib/ids');
const { ORDER_STATUSES, publicTimeline, markPaid, ordersCsv } = require('./lib/orders');
const { createAdminApi } = require('./lib/admin-api');
const authLib = require('./lib/auth');
const {
  HttpError, sendJson, sendText, validationError, readBody, isJsonContentType, parseJson, parseCookies, serializeCookie, csvCell,
} = require('./lib/http');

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

/* Storefront: Razorpay Checkout + Google Fonts. The SVG artwork uses inline style attributes. */
const STORE_CSP = [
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

/* Admin and API: nothing third-party except fonts, never framed. */
const ADMIN_CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com",
  "img-src 'self' data:",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

const PERMISSIONS_POLICY =
  'camera=(), microphone=(), geolocation=(), usb=(), payment=(self "https://checkout.razorpay.com" "https://api.razorpay.com")';

const IDLE_MS = 2 * 60 * 60 * 1000;
const ABSOLUTE_MS = 12 * 60 * 60 * 1000;
const SETUP_CODE_MS = 60 * 60 * 1000;
const COOKIE_PLAIN = 'gp_session';
const COOKIE_SECURE = '__Host-gp_session';

const isObj = validate.isObj;

function str(v, fallback) {
  return typeof v === 'string' && v.trim() ? v : fallback;
}

function hmacHex(secret, data) {
  return crypto.createHmac('sha256', secret).update(data).digest('hex');
}

function defaultSetupPrinter(code, expiresAt) {
  const bar = '='.repeat(72);
  console.log(
    `\n${bar}\n  FIRST-RUN SETUP: no admin account exists yet.\n\n` +
      `  1. Open /admin on this site (for example http://localhost:3000/admin)\n` +
      `  2. Enter this one-time setup code:   ${authLib.formatSetupCode(code)}\n` +
      `  3. Create the owner account (name, email, password)\n\n` +
      `  The code works once and expires at ${new Date(expiresAt).toISOString()} (60 minutes).\n` +
      `  Restart the server for a new code, or run: npm run admin:create\n${bar}\n`,
  );
}

/* ---------------- the server ---------------- */

function createServer(options = {}) {
  const env = options.env || process.env;
  const rootDir = options.rootDir || __dirname;
  const prod = isProduction(env);
  const clock = options.now || Date.now;
  const iso = () => new Date(clock()).toISOString();
  const publicDir = path.resolve(options.publicDir || env.PUBLIC_DIR || path.join(rootDir, 'public'));
  const catalogDir = path.resolve(options.catalogDir || env.CATALOG_DIR || path.join(rootDir, 'data'));
  const dataDir = path.resolve(options.dataDir || env.DATA_DIR || path.join(rootDir, 'data'));
  const backupDir = path.resolve(env.BACKUP_DIR || path.join(dataDir, 'backups'));
  const quiet = options.log === false || env.LOG === '0';
  const log = quiet ? () => {} : (...a) => console.log(...a);
  const warn = quiet ? () => {} : (...a) => console.warn(...a);
  const fetchImpl = options.fetch || globalThis.fetch;

  if (!env.DATA_KEY) {
    throw new Error(
      prod
        ? 'DATA_KEY is not set. In production the server refuses to start without it (see README: "Encryption key").'
        : 'DATA_KEY is not set. Run `npm run gen-key` and put the value in .env.',
    );
  }

  const store = openStore({ env, dataDir, catalogDir, backupDir, now: clock, log, warn });
  const { db, repo } = store;

  const backups = createBackupScheduler({ db, dir: backupDir, keep: intEnv(env, 'BACKUP_KEEP', 14, { min: 1 }), log, warn });
  if (env.BACKUP_AUTO !== '0') backups.start();

  const rzp = {
    keyId: env.RAZORPAY_KEY_ID || '',
    keySecret: env.RAZORPAY_KEY_SECRET || '',
    webhookSecret: env.RAZORPAY_WEBHOOK_SECRET || '',
    apiBase: (env.RAZORPAY_API_BASE || 'https://api.razorpay.com').replace(/\/+$/, ''),
  };
  rzp.enabled = Boolean(rzp.keyId && rzp.keySecret);
  const trustProxy = env.TRUST_PROXY === 'true' ? 1 : Math.max(0, parseInt(env.TRUST_PROXY, 10) || 0);
  const forceHttps = env.FORCE_HTTPS === '1' || env.FORCE_HTTPS === 'true';
  const limits = {
    post: intEnv(env, 'RATE_LIMIT_POST', 60),
    quote: intEnv(env, 'RATE_LIMIT_QUOTE', 120),
    orders: intEnv(env, 'RATE_LIMIT_ORDERS', 10),
    track: intEnv(env, 'RATE_LIMIT_TRACK', 20),
  };

  /* ---- store settings (DB) in the shape pricing.quote expects ---- */
  function getConfig() {
    const s = repo.getSettings();
    delete s.buildBox;
    return { ...s, coupons: repo.couponMap() };
  }
  const demoActive = (config) => !prod && config.demo === true;
  function paymentModes(config) {
    return {
      online: rzp.enabled,
      provider: rzp.enabled ? 'razorpay' : null,
      keyId: rzp.enabled ? rzp.keyId : null,
      demo: !rzp.enabled && demoActive(config),
    };
  }
  const storeName = (config) => str(config.storeName, 'GULLY POP');

  /* ---- rate limiting: fixed windows per key ---- */
  const buckets = new Map();
  function hit(key, limit, windowMs = 60000) {
    const t = clock();
    let b = buckets.get(key);
    if (!b || t - b.start >= windowMs) {
      b = { start: t, count: 0 };
      buckets.set(key, b);
    }
    b.count++;
    if (buckets.size > 20000) {
      for (const [k, v] of buckets) if (t - v.start >= 15 * 60000) buckets.delete(k);
    }
    return { ok: limit <= 0 || b.count <= limit, retryAfter: Math.max(1, Math.ceil((b.start + windowMs - t) / 1000)) };
  }
  function rateCheck(bucket, ip) {
    const r = hit(`${bucket}:${ip}`, limits[bucket]);
    if (!r.ok) {
      throw new HttpError(429, 'rate_limited', 'Too many requests. Please wait a minute and try again.', null, {
        'Retry-After': String(r.retryAfter),
      });
    }
  }

  function forwarded(req, header) {
    const list = String(req.headers[header] || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    return list.length ? list[Math.max(0, list.length - trustProxy)] : null;
  }
  function clientIp(req) {
    if (trustProxy > 0) {
      const ip = forwarded(req, 'x-forwarded-for');
      if (ip) return ip;
    }
    return req.socket.remoteAddress || 'unknown';
  }
  function isSecure(req) {
    if (req.socket.encrypted) return true;
    return trustProxy > 0 && String(forwarded(req, 'x-forwarded-proto') || '').toLowerCase() === 'https';
  }
  function sameOrigin(req, secure) {
    const host = String(req.headers.host || '').toLowerCase();
    if (!host) return false;
    const expected = `${secure ? 'https' : 'http'}://${host}`;
    const origin = req.headers.origin;
    if (origin) return origin.toLowerCase() === expected;
    const referer = req.headers.referer;
    if (!referer) return false;
    try {
      return new URL(referer).origin.toLowerCase() === expected;
    } catch {
      return false;
    }
  }

  /* ---- admin sessions ---- */
  const cookieName = (secure) => (secure ? COOKIE_SECURE : COOKIE_PLAIN);
  function setCookie(ctx, value, maxAgeSec) {
    ctx.res.setHeader('Set-Cookie', serializeCookie(cookieName(ctx.secure), value, { maxAge: maxAgeSec, secure: ctx.secure }));
  }
  const sessionToken = (req, secure) => parseCookies(req.headers.cookie).get(cookieName(secure)) || null;
  const sessions = {
    IDLE_MS,
    ABSOLUTE_MS,
    start(ctx, admin) {
      const s = repo.createSession({ adminId: admin.id, ip: ctx.ip, userAgent: ctx.req.headers['user-agent'], absoluteMs: ABSOLUTE_MS });
      setCookie(ctx, s.token, ABSOLUTE_MS / 1000);
      return s;
    },
    endCurrent(ctx) {
      const token = sessionToken(ctx.req, ctx.secure);
      if (token) repo.deleteSession(authLib.sha256hex(token));
    },
    clearCookie(ctx) {
      setCookie(ctx, '', 0);
    },
  };
  function authenticate(req, secure) {
    const token = sessionToken(req, secure);
    if (!token || token.length > 100) return null;
    const hash = authLib.sha256hex(token);
    const s = repo.getSession(hash);
    if (!s) return { expired: true };
    const t = clock();
    if (t >= s.expires_at || t - s.last_seen_at >= IDLE_MS) {
      repo.deleteSession(hash);
      return { expired: true };
    }
    const admin = repo.getAdminById(s.admin_id);
    if (!admin) return { expired: true };
    if (t - s.last_seen_at > 30000) {
      repo.touchSession(hash, t);
      s.last_seen_at = t;
    }
    return { admin, session: s };
  }

  /* ---- first-run setup code (hash only, in memory) ---- */
  const setup = { state: { hash: null, expiresAt: 0, failures: 0 } };
  function issueSetupCode() {
    const code = authLib.newSetupCode();
    setup.state = { hash: authLib.sha256hex(code), expiresAt: clock() + SETUP_CODE_MS, failures: 0 };
    (options.onSetupCode || defaultSetupPrinter)(code, setup.state.expiresAt);
  }
  if (repo.countAdmins() === 0) issueSetupCode();

  /* ---- Razorpay ---- */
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
      body: JSON.stringify({ amount: order.totals.total * 100, currency: 'INR', receipt: order.id, notes: { orderId: order.id } }),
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
      const detail = data && data.error && data.error.description ? `: ${String(data.error.description).slice(0, 200)}` : '';
      throw new Error(`Razorpay order create failed (HTTP ${res.status}${detail})`);
    }
    return data;
  }

  function orderWithKey(rawId, key) {
    const id = String(rawId || '').trim().toUpperCase();
    const order = ORDER_ID_RE.test(id) ? repo.getOrderWithKey(id, key) : null;
    if (!order) throw new HttpError(404, 'not_found', "We couldn't find that order.");
    return order;
  }

  /* ---------------- public API ---------------- */

  const api = {
    health(ctx) {
      let ok = false;
      try {
        ok = db.get('SELECT 1 AS ok').ok === 1;
      } catch {
        ok = false;
      }
      sendJson(ctx.res, ok ? 200 : 503, { ok, db: ok });
    },

    config(ctx) {
      const config = getConfig();
      const s = pricing.settings(config);
      sendJson(ctx.res, 200, {
        storeName: storeName(config),
        demo: demoActive(config),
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
        blockedPincodePrefixes: s.blockedPincodePrefixes,
        states: validate.REGIONS,
      });
    },

    products(ctx) {
      sendJson(ctx.res, 200, repo.catalog());
    },

    quote(ctx) {
      const b = ctx.body;
      const q = pricing.quote(
        { items: b.items, coupon: b.coupon, pincode: b.pincode, paymentMethod: b.paymentMethod, now: clock() },
        repo.catalog(),
        getConfig(),
      );
      sendJson(ctx.res, 200, q);
    },

    async createOrder(ctx) {
      const body = ctx.body;
      const config = getConfig();
      const payments = paymentModes(config);
      const checked = validate.validateCheckout(body);
      const fields = checked.fields;
      const method = body.paymentMethod;

      const q = pricing.quote(
        { items: body.items, coupon: body.coupon, pincode: checked.address.pincode || null, paymentMethod: method, now: clock() },
        repo.catalog(),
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
        throw new HttpError(409, 'price_changed', 'Prices changed since you opened checkout. Please review your order.', { quote: q });
      }

      const at = iso();
      const isCod = method === 'cod';
      const status = isCod ? 'confirmed' : 'pending_payment';
      const provider = isCod ? 'cod' : payments.online ? 'razorpay' : 'demo';
      const accessKey = newAccessKey();
      const couponCode = q.coupon && q.coupon.valid ? q.coupon.code : null;

      // One transaction: claim the coupon use and save the order, or neither.
      const order = db.tx(() => {
        if (couponCode && !repo.consumeCoupon(couponCode)) {
          throw validationError({ coupon: 'This code has just been fully used.' });
        }
        let id;
        do id = newOrderId(clock());
        while (repo.orderExists(id));
        const o = {
          id,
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
          coupon: couponCode ? { code: couponCode, label: q.coupon.label, discount: q.discount } : null,
          notes: checked.notes,
          courier: null,
          trackingId: null,
          timeline: [{ status, at, note: isCod ? 'Order placed (cash on delivery)' : 'Order placed, waiting for payment', by: 'customer' }],
        };
        repo.insertOrder(o, { accessKey });
        return o;
      });
      log(`[order] ${order.id} created: ${method}, ₹${order.totals.total}`);

      let payment;
      if (provider === 'cod') payment = { provider: 'cod' };
      else if (provider === 'demo') payment = { provider: 'demo' };
      else {
        try {
          const rp = await createRazorpayOrder(order);
          const saved = repo.updateOrder(order.id, (o) => {
            o.payment.razorpayOrderId = rp.id;
            o.updatedAt = iso();
          });
          payment = razorpayCheckout(saved, config);
        } catch (err) {
          warn(`[razorpay] ${order.id}: ${err.message}`);
          db.tx(() => {
            repo.updateOrder(order.id, (o) => {
              const t = iso();
              o.status = 'payment_failed';
              o.payment.status = 'failed';
              o.payment.error = 'gateway_unavailable';
              o.updatedAt = t;
              o.timeline.push({ status: 'payment_failed', at: t, note: 'Payment could not be started', by: 'system' });
            });
            if (couponCode) repo.releaseCoupon(couponCode); // the order was never payable
          });
          throw new HttpError(
            502,
            'payment_gateway',
            'We couldn’t start the payment just now. Please try again in a minute, or choose cash on delivery.',
            { orderId: order.id },
          );
        }
      }

      sendJson(ctx.res, 201, { orderId: order.id, accessKey, status: order.status, total: order.totals.total, payment });
    },

    getOrder(ctx) {
      const order = orderWithKey(ctx.params[0], ctx.url.searchParams.get('k'));
      sendJson(ctx.res, 200, publicOrder(order, getConfig()));
    },

    verify(ctx) {
      const body = ctx.body;
      const order = orderWithKey(ctx.params[0], body.accessKey);
      if (!rzp.enabled) throw new HttpError(409, 'online_payments_disabled', 'Online payments aren’t set up on this store.');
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
      if (!authLib.safeEqual(expected, sig)) {
        warn(`[razorpay] ${order.id}: bad payment signature`);
        throw new HttpError(
          400,
          'bad_signature',
          'We couldn’t verify this payment. If money was deducted it will be confirmed automatically or refunded. Contact us with your order ID.',
        );
      }
      const updated = repo.updateOrder(order.id, (o) =>
        markPaid(o, { provider: 'razorpay', razorpayPaymentId: rPay, via: 'checkout', at: iso() }),
      );
      log(`[order] ${order.id} payment verified (${updated.status})`);
      sendJson(ctx.res, 200, { ok: true, status: updated.status });
    },

    demoPay(ctx) {
      if (!paymentModes(getConfig()).demo) throw new HttpError(403, 'demo_disabled', 'Demo payments are switched off on this store.');
      const order = orderWithKey(ctx.params[0], ctx.body.accessKey);
      if (order.paymentMethod !== 'online') throw new HttpError(409, 'not_payable', 'This is a cash on delivery order.');
      if (!['pending_payment', 'payment_failed'].includes(order.status) && !(order.payment && order.payment.paidAt)) {
        throw new HttpError(409, 'not_payable', 'This order can’t be paid now.');
      }
      const updated = repo.updateOrder(order.id, (o) =>
        markPaid(o, { provider: 'demo', via: 'demo', note: 'Payment received (demo mode)', at: iso() }),
      );
      sendJson(ctx.res, 200, { ok: true, status: updated.status });
    },

    webhook(ctx) {
      if (!rzp.webhookSecret) {
        throw new HttpError(503, 'webhook_disabled', 'Set RAZORPAY_WEBHOOK_SECRET to enable the Razorpay webhook.');
      }
      const sig = String(ctx.req.headers['x-razorpay-signature'] || '');
      if (!sig || !authLib.safeEqual(hmacHex(rzp.webhookSecret, ctx.raw), sig)) {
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
      let order = ourId ? repo.getOrder(ourId) : null;
      if (order && razorpayOrderId && order.payment && order.payment.razorpayOrderId !== razorpayOrderId) order = null;
      if (!order && razorpayOrderId) order = repo.findOrderByRazorpayOrderId(razorpayOrderId);
      if (!order) {
        warn(`[webhook] ${type}: no matching order for ${razorpayOrderId || ourId || 'unknown'}`);
        return sendJson(ctx.res, 200, { ok: true, matched: false });
      }
      const paymentId = typeof pay.id === 'string' && pay.id.length <= 100 ? pay.id : undefined;
      if (type === 'payment.failed') {
        repo.updateOrder(order.id, (o) => {
          if (o.payment && o.payment.paidAt) return false;
          const reason = typeof pay.error_description === 'string' ? `: ${pay.error_description.slice(0, 200)}` : '';
          o.timeline.push({ status: o.status, at: iso(), note: `Payment attempt failed${reason}`, internal: true, by: 'webhook' });
          o.updatedAt = iso();
        });
        return sendJson(ctx.res, 200, { ok: true, matched: true });
      }
      const paid = type === 'order.paid' && Number.isFinite(rOrder.amount_paid) ? rOrder.amount_paid : pay.amount;
      if (Number.isFinite(paid) && paid < order.totals.total * 100) {
        repo.updateOrder(order.id, (o) => {
          o.timeline.push({
            status: o.status,
            at: iso(),
            note: `Webhook ${type} reported ₹${paid / 100}, expected ₹${o.totals.total}. Not marked paid.`,
            internal: true,
            by: 'webhook',
          });
          o.updatedAt = iso();
        });
        warn(`[webhook] ${order.id}: amount mismatch (${paid} paise)`);
        return sendJson(ctx.res, 200, { ok: true, matched: true, paid: false });
      }
      const updated = repo.updateOrder(order.id, (o) =>
        markPaid(o, { provider: 'razorpay', razorpayPaymentId: paymentId, via: 'webhook', at: iso() }),
      );
      log(`[webhook] ${type} -> ${order.id} (${updated.status})`);
      sendJson(ctx.res, 200, { ok: true, matched: true, status: updated.status });
    },

    track(ctx) {
      const body = ctx.body;
      const orderId = typeof body.orderId === 'string' ? body.orderId.trim().toUpperCase() : '';
      const phone = validate.normalizePhone(body.phone);
      const fields = {};
      if (!ORDER_ID_RE.test(orderId)) fields.orderId = 'Enter your order ID, like GP-261105-AB2C';
      if (!phone) fields.phone = 'Enter the 10-digit mobile number you ordered with';
      if (Object.keys(fields).length) throw validationError(fields);
      // Phone check uses the blind index only; the order is decrypted only after it matches.
      const order = repo.orderPhoneMatches(orderId, phone) ? repo.getOrder(orderId) : null;
      if (!order) throw new HttpError(404, 'not_found', 'We couldn’t find an order with that ID and phone number.');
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

    subscribe(ctx) {
      const email = validate.normalizeEmail(ctx.body.email);
      if (!email) throw validationError({ email: 'Enter a valid email address' });
      if (ctx.body._hp) return sendJson(ctx.res, 200, { ok: true });
      const source = typeof ctx.body.source === 'string' ? validate.cleanText(ctx.body.source).slice(0, 40) : '';
      repo.addSubscriber(email, { source: source || null });
      sendJson(ctx.res, 200, { ok: true });
    },

    contact(ctx) {
      const { fields, value } = validate.validateContact(ctx.body);
      if (Object.keys(fields).length) throw validationError(fields);
      if (ctx.body._hp) return sendJson(ctx.res, 200, { ok: true });
      repo.addMessage(value);
      log(`[contact] new ${value.topic} message`);
      sendJson(ctx.res, 200, { ok: true });
    },
  };

  // [method, path regex, handler, options]. Each public POST counts against one rate-limit bucket.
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
    ...createAdminApi({ repo, db, prod, clock, iso, log, warn, hit, sessions, setup }),
  ];

  const WRITE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

  async function handleApi(req, res, url, ip, secure) {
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
    const ctx = { req, res, url, params, ip, secure, body: {}, raw: null, auth: null };
    const write = WRITE_METHODS.has(method);

    if (opts.auth) {
      if (write && !sameOrigin(req, secure)) {
        warn(`[csrf] blocked ${method} ${pathname}: Origin/Referer doesn't match this site${trustProxy ? '' : ' (behind a proxy? set TRUST_PROXY=1)'}`);
        throw new HttpError(403, 'csrf', 'This request was blocked because it didn’t come from this site.');
      }
      if (opts.auth === 'session') {
        const auth = authenticate(req, secure);
        if (!auth || auth.expired) {
          if (auth && auth.expired) sessions.clearCookie(ctx);
          throw new HttpError(401, 'unauthorized', auth && auth.expired ? 'Your session ended. Please sign in again.' : 'Please sign in.');
        }
        if (opts.role === 'owner' && auth.admin.role !== 'owner') {
          throw new HttpError(403, 'forbidden', 'Only the store owner can do this.');
        }
        if (write && !authLib.safeEqual(String(req.headers['x-csrf-token'] || ''), auth.session.csrf_token)) {
          throw new HttpError(403, 'csrf', 'Security token missing or out of date. Reload the page and try again.');
        }
        ctx.auth = auth;
      }
    }

    if (write) {
      if (!opts.auth && !opts.noRateLimit) rateCheck(opts.limit || 'post', ip);
      ctx.raw = await readBody(req);
      if (!opts.raw) {
        if (ctx.raw.length && !isJsonContentType(req.headers['content-type'])) {
          throw new HttpError(415, 'unsupported_media_type', 'Send JSON with the header Content-Type: application/json.');
        }
        ctx.body = parseJson(ctx.raw);
      }
    }
    await handler(ctx);
  }

  /* ---------------- static files ---------------- */

  function cacheControlFor(ext, rel) {
    if (ext === '.html') return 'no-cache';
    // Scripts, styles and artwork change with every edit: always revalidate (the ETag makes that a cheap 304).
    if (rel.startsWith('/brand/') || ['.js', '.mjs', '.css', '.svg', '.json', '.map', '.webmanifest'].includes(ext)) {
      return 'no-cache';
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

  const ADMIN_PAGE_HEADERS = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' };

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
      return sendFile(req, res, path.join(publicDir, 'admin.html'), '/admin.html', ADMIN_PAGE_HEADERS);
    }
    const segments = rel.split('/').filter(Boolean);
    // Block traversal and dotfiles (.env, .git, ...).
    if (segments.some((s) => s === '..' || s.startsWith('.'))) return sendText(req, res, 404, 'Not found');
    const ext = path.extname(segments[segments.length - 1] || '').toLowerCase();
    if (!ext) return sendFile(req, res, path.join(publicDir, 'index.html'), '/index.html');
    const file = path.resolve(publicDir, ...segments);
    if (!file.startsWith(publicDir + path.sep)) return sendText(req, res, 404, 'Not found');
    return sendFile(req, res, file, rel, rel === '/admin.html' ? ADMIN_PAGE_HEADERS : null);
  }

  /* ---------------- request entry point ---------------- */

  const isAdminPath = (p) => p === '/admin' || p === '/admin/' || p === '/admin.html' || p.startsWith('/api/');

  async function handle(req, res) {
    const started = process.hrtime.bigint();
    let logPath = '/';
    res.on('finish', () => {
      const ms = Number(process.hrtime.bigint() - started) / 1e6;
      log(`${req.method} ${logPath} ${res.statusCode} ${ms.toFixed(1)}ms`);
    });

    let url;
    try {
      url = new URL(req.url, 'http://localhost');
    } catch {
      return sendText(req, res, 400, 'Bad request');
    }
    logPath = url.pathname.slice(0, 200); // path only: query strings can hold access keys
    const secure = isSecure(req);

    if (forceHttps && !secure && url.pathname !== '/api/health') {
      const host = String(req.headers.host || '');
      if (!/^[a-z0-9.-]+(:\d+)?$/i.test(host)) return sendText(req, res, 400, 'Bad request');
      res.writeHead(req.method === 'GET' || req.method === 'HEAD' ? 301 : 308, {
        Location: `https://${host}${url.pathname}${url.search}`,
        'Cache-Control': 'no-store',
      });
      return res.end();
    }

    const adminish = isAdminPath(url.pathname);
    res.setHeader('Content-Security-Policy', adminish ? ADMIN_CSP : STORE_CSP);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('X-Frame-Options', adminish ? 'DENY' : 'SAMEORIGIN');
    res.setHeader('Permissions-Policy', PERMISSIONS_POLICY);
    // Storefront pages keep popups opened by Razorpay Checkout (bank/wallet windows) connected.
    res.setHeader('Cross-Origin-Opener-Policy', adminish ? 'same-origin' : 'same-origin-allow-popups');
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    if (forceHttps && secure) res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');

    const isApi = url.pathname === '/api' || url.pathname.startsWith('/api/');
    try {
      if (isApi) await handleApi(req, res, url, clientIp(req), secure);
      else await serveStatic(req, res, url.pathname);
    } catch (err) {
      if (res.headersSent) {
        res.destroy();
        return;
      }
      if (err instanceof HttpError) {
        if (isApi) return sendJson(res, err.status, { error: err.code, message: err.message, ...(err.extra || {}) }, err.headers);
        return sendText(req, res, err.status, err.message, err.headers);
      }
      console.error(`[error] ${req.method} ${logPath}: ${err && err.stack ? err.stack : err}`);
      if (isApi) return sendJson(res, 500, { error: 'server_error', message: 'Something went wrong on our side. Please try again.' });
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
  server.on('close', () => {
    backups.stop();
    db.close();
  });

  server.store = { db, repo, backups };
  server.storeInfo = {
    publicDir,
    catalogDir,
    dataDir,
    backupDir,
    production: prod,
    razorpay: rzp.enabled,
    webhook: Boolean(rzp.webhookSecret),
    keyMode: rzp.keyId.startsWith('rzp_live_') ? 'live' : rzp.keyId.startsWith('rzp_test_') ? 'test' : rzp.keyId ? 'unknown' : null,
    trustProxy,
    forceHttps,
    imported: store.imported,
    keyNeedsRotation: store.keyStatus.needsRotation,
    setupPending: () => Boolean(setup.state.hash) && repo.countAdmins() === 0,
    demo: () => demoActive(getConfig()),
  };
  return server;
}

/* ---------------- CLI ---------------- */

function main() {
  loadEnvFile(path.join(__dirname, '.env'));
  try {
    ensureDataKey(process.env, { rootDir: __dirname, envFile: path.join(__dirname, '.env') });
  } catch (err) {
    console.error(`\n[startup] ${err.message}\n`);
    process.exit(1);
  }
  const portEnv = process.env.PORT;
  const port = portEnv !== undefined && portEnv !== '' ? Number(portEnv) : 3000;
  let server;
  try {
    server = createServer();
  } catch (err) {
    console.error(`\n[startup] ${err.message}\n`);
    process.exit(1);
  }
  const info = server.storeInfo;
  const loud = (msg) => console.warn(`\n${'!'.repeat(72)}\n  ${msg}\n${'!'.repeat(72)}`);

  server.listen(port, process.env.HOST || undefined, () => {
    const addr = server.address();
    console.log(`GULLY POP store running on http://localhost:${addr.port}${info.production ? ' (production)' : ''}`);
    const mode = info.razorpay ? `Razorpay (${info.keyMode} keys)` : info.demo() ? 'demo (simulated payments)' : 'cash on delivery only';
    console.log(`  payments: ${mode}`);
    console.log(`  admin:    /admin${info.setupPending() ? ' (first-run setup pending, see the setup code above)' : ''}`);
    console.log(`  data:     ${info.dataDir}`);
    console.log(`  backups:  ${info.backupDir}`);
    if (info.keyNeedsRotation) console.warn('  note: some data still uses DATA_KEY_OLD. Run `npm run rotate-key` to finish the rotation.');
    if (info.production) {
      if (!info.razorpay) loud('RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET are not set: online payments are OFF (cash on delivery still works).');
      if (info.razorpay && !info.webhook) loud('RAZORPAY_WEBHOOK_SECRET is not set: payments only confirm if the customer returns to the site.');
      if (info.keyMode === 'test') loud('Razorpay TEST keys are configured in production. Switch to live keys before taking real orders.');
      if (!info.trustProxy) console.warn('  note: TRUST_PROXY is not set. Behind Render/Railway/nginx set TRUST_PROXY=1, or admin sign-in will be blocked.');
      if (!info.forceHttps) console.warn('  note: FORCE_HTTPS is off. Set FORCE_HTTPS=1 unless your proxy already redirects to HTTPS.');
    } else {
      if (info.razorpay && info.demo()) console.warn('  warning: demo mode is on while Razorpay keys are set (Razorpay wins).');
    }
  });

  let closing = false;
  const shutdown = (signal) => {
    if (closing) return;
    closing = true;
    console.log(`${signal} received, shutting down`);
    server.close(() => process.exit(0)); // 'close' stops backups and closes the database
    if (server.closeIdleConnections) server.closeIdleConnections();
    setTimeout(() => {
      try {
        server.store.db.close();
      } catch {
        /* already closed */
      }
      process.exit(0);
    }, 5000).unref();
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
  const crash = (kind) => (err) => {
    console.error(`[fatal] ${kind}: ${err && err.stack ? err.stack : err}`);
    try {
      server.store.db.close();
    } catch {
      /* ignore */
    }
    process.exit(1); // the host (systemd / Render / Railway) restarts the process
  };
  process.on('uncaughtException', crash('uncaught exception'));
  process.on('unhandledRejection', crash('unhandled rejection'));
}

if (require.main === module) main();

module.exports = { createServer, loadEnvFile, ordersCsv, csvCell, ORDER_STATUSES };
