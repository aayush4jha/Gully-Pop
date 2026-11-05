'use strict';
/*
 * First-run seeding and one-time import of the old file-based data.
 *   Seeds (once, tracked in the meta table): products + buildBox from products.json, settings and coupons
 *   from config.json. After seeding, the database is the source of truth; the JSON files are not read again.
 *   Imports (once, tracked by marker files): DATA_DIR/orders/*.json, subscribers.jsonl, messages.jsonl.
 *   Original files are kept; a `.migrated` marker is written next to them. Re-running is harmless.
 */
const fs = require('fs');
const path = require('path');
const { SETTINGS_KEYS } = require('./repo');
const { ORDER_ID_RE, newAccessKey } = require('./ids');
const { normalizePhone } = require('./validate');
const { sha256hex } = require('./auth');

function stripPrivate(v) {
  if (Array.isArray(v)) return v.map(stripPrivate);
  if (v && typeof v === 'object') {
    const out = {};
    for (const [k, val] of Object.entries(v)) if (!k.startsWith('_')) out[k] = stripPrivate(val);
    return out;
  }
  return v;
}

function readJson(file) {
  return stripPrivate(JSON.parse(fs.readFileSync(file, 'utf8')));
}

function readJsonl(file) {
  const out = [];
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    if (!line.trim()) continue;
    try {
      out.push(JSON.parse(line));
    } catch {
      /* skip a damaged line */
    }
  }
  return out;
}

function writeMarker(file, info) {
  fs.writeFileSync(
    file,
    JSON.stringify(
      {
        migratedAt: new Date().toISOString(),
        ...info,
        note:
          'Imported into gullypop.db, which is now the source of truth. The original file(s) still hold plaintext ' +
          'customer data: delete them once you have checked the data in the admin and have a backup.',
      },
      null,
      2,
    ) + '\n',
    { mode: 0o600 },
  );
}

const intOr = (v, d) => (Number.isInteger(v) ? v : d);

function legacyOrder(o) {
  if (!o || typeof o !== 'object' || !ORDER_ID_RE.test(String(o.id))) throw new Error('not an order file');
  const c = o.customer || {};
  const a = o.address || {};
  const phone = normalizePhone(c.phone) || String(c.phone || '').replace(/\D/g, '').slice(-10);
  const createdAt = o.createdAt || new Date().toISOString();
  const timeline = (Array.isArray(o.timeline) ? o.timeline : [])
    .filter((e) => e && e.status && e.at)
    .map((e) => ({ status: String(e.status), at: String(e.at), note: String(e.note || ''), ...(e.internal ? { internal: true } : {}) }));
  const totals = o.totals || {};
  return {
    id: o.id,
    createdAt,
    updatedAt: o.updatedAt || createdAt,
    status: String(o.status || 'confirmed'),
    paymentMethod: o.paymentMethod === 'cod' ? 'cod' : 'online',
    payment: o.payment && typeof o.payment === 'object' ? o.payment : {},
    customer: { name: String(c.name || ''), phone, email: String(c.email || '').trim().toLowerCase() },
    address: {
      line1: String(a.line1 || ''),
      line2: String(a.line2 || ''),
      landmark: String(a.landmark || ''),
      city: String(a.city || ''),
      state: String(a.state || ''),
      pincode: String(a.pincode || ''),
    },
    lines: Array.isArray(o.lines) ? o.lines : [],
    totals: {
      subtotal: intOr(totals.subtotal, 0),
      mrpTotal: intOr(totals.mrpTotal, intOr(totals.subtotal, 0)),
      discount: intOr(totals.discount, 0),
      shipping: intOr(totals.shipping, 0),
      codFee: intOr(totals.codFee, 0),
      total: intOr(totals.total, 0),
    },
    coupon: o.coupon || null,
    notes: String(o.notes || ''),
    courier: o.courier || null,
    trackingId: o.trackingId || null,
    timeline: timeline.length ? timeline : [{ status: String(o.status || 'confirmed'), at: createdAt, note: 'Imported order' }],
  };
}

function runImports({ db, repo, dataDir, catalogDir, log = () => {}, warn = () => {} }) {
  const result = { products: 0, settings: 0, coupons: 0, orders: 0, subscribers: 0, messages: 0 };
  const now = () => new Date().toISOString();

  /* ---- catalogue seed ---- */
  if (!repo.getMeta('seed.products')) {
    const file = path.join(catalogDir, 'products.json');
    try {
      const data = readJson(file);
      db.tx(() => {
        (Array.isArray(data.products) ? data.products : []).forEach((p, i) => {
          if (p && typeof p.id === 'string' && !repo.getProduct(p.id)) {
            repo.insertProduct(p, i, true);
            result.products++;
          }
        });
        if (data.buildBox && repo.getSetting('buildBox') === undefined) repo.setSetting('buildBox', data.buildBox);
        repo.setMeta('seed.products', JSON.stringify({ at: now(), count: result.products }));
      });
      log(`[seed] ${result.products} products from ${path.basename(file)}`);
    } catch (err) {
      warn(`[seed] WARNING: could not seed products from ${file}: ${err.message}. The shop has no products until this is fixed.`);
    }
  }

  let config = null;
  if (!repo.getMeta('seed.settings') || !repo.getMeta('seed.coupons')) {
    const file = path.join(catalogDir, 'config.json');
    try {
      config = readJson(file);
    } catch (err) {
      warn(`[seed] WARNING: could not read ${file}: ${err.message}. Using built-in defaults for store settings.`);
      config = {};
    }
  }

  /* ---- settings seed ---- */
  if (!repo.getMeta('seed.settings')) {
    db.tx(() => {
      for (const key of SETTINGS_KEYS) {
        if (config[key] !== undefined && repo.getSetting(key) === undefined) {
          repo.setSetting(key, config[key]);
          result.settings++;
        }
      }
      repo.setMeta('seed.settings', JSON.stringify({ at: now(), count: result.settings }));
    });
  }

  /* ---- coupons seed ---- */
  if (!repo.getMeta('seed.coupons')) {
    db.tx(() => {
      const coupons = config.coupons && typeof config.coupons === 'object' ? config.coupons : {};
      for (const [rawCode, def] of Object.entries(coupons)) {
        const code = String(rawCode).trim().toUpperCase();
        const value = Math.round(Number(def && def.value));
        if (!/^[A-Z0-9_-]{3,30}$/.test(code) || !['percent', 'flat'].includes(def && def.type) || !(value > 0)) {
          warn(`[seed] skipped coupon ${code}: invalid definition`);
          continue;
        }
        if (repo.getCoupon(code)) continue;
        repo.insertCoupon({
          code,
          type: def.type,
          value: def.type === 'percent' ? Math.min(value, 100) : value,
          minSubtotal: Math.max(0, Math.round(Number(def.minSubtotal) || 0)),
          maxDiscount: Number.isFinite(Number(def.maxDiscount)) && def.maxDiscount !== null && def.maxDiscount !== undefined ? Math.round(Number(def.maxDiscount)) : null,
          label: typeof def.label === 'string' ? def.label : null,
          expiresAt: typeof def.expiresAt === 'string' ? def.expiresAt : null,
          maxUses: Number.isInteger(def.maxUses) && def.maxUses > 0 ? def.maxUses : null,
          active: def.active !== false,
        });
        result.coupons++;
      }
      repo.setMeta('seed.coupons', JSON.stringify({ at: now(), count: result.coupons }));
    });
  }

  /* ---- old order files ---- */
  const ordersDir = path.join(dataDir, 'orders');
  const ordersMarker = path.join(ordersDir, '.migrated');
  if (fs.existsSync(ordersDir) && !fs.existsSync(ordersMarker)) {
    const files = fs.readdirSync(ordersDir).filter((n) => /^GP-\d{6}-[A-Z0-9]{4}\.json$/.test(n));
    const imported = [];
    const skipped = [];
    const failed = [];
    for (const name of files) {
      try {
        const raw = JSON.parse(fs.readFileSync(path.join(ordersDir, name), 'utf8'));
        const order = legacyOrder(raw);
        if (repo.orderExists(order.id)) {
          skipped.push(order.id);
          continue;
        }
        const accessKeyHash = typeof raw.accessKey === 'string' && raw.accessKey ? sha256hex(raw.accessKey) : sha256hex(newAccessKey());
        repo.insertOrder(order, { accessKeyHash });
        imported.push(order.id);
      } catch (err) {
        failed.push(name);
        warn(`[import] could not import ${name}: ${err.message}`);
      }
    }
    result.orders = imported.length;
    if (failed.length) {
      warn(`[import] ${failed.length} order file(s) failed; fix them and restart (already-imported orders are skipped).`);
    } else if (files.length) {
      writeMarker(ordersMarker, { imported, skipped });
    }
    if (files.length) log(`[import] orders: ${imported.length} imported, ${skipped.length} already present, ${failed.length} failed`);
  }

  /* ---- subscribers.jsonl / messages.jsonl ---- */
  const subsFile = path.join(dataDir, 'subscribers.jsonl');
  if (fs.existsSync(subsFile) && !fs.existsSync(`${subsFile}.migrated`)) {
    db.tx(() => {
      for (const s of readJsonl(subsFile)) {
        if (s && typeof s.email === 'string' && s.email.includes('@')) {
          if (repo.addSubscriber(s.email, { source: s.source || null, createdAt: s.at }).added) result.subscribers++;
        }
      }
    });
    writeMarker(`${subsFile}.migrated`, { imported: result.subscribers });
    log(`[import] subscribers: ${result.subscribers} imported`);
  }
  const msgsFile = path.join(dataDir, 'messages.jsonl');
  if (fs.existsSync(msgsFile) && !fs.existsSync(`${msgsFile}.migrated`)) {
    db.tx(() => {
      for (const m of readJsonl(msgsFile)) {
        if (!m || typeof m.message !== 'string') continue;
        const added = repo.addMessage(
          { name: m.name || '', email: m.email || '', phone: m.phone || '', topic: m.topic || 'other', message: m.message },
          { legacyId: m.id ? String(m.id) : null, createdAt: m.at },
        );
        if (added.added) result.messages++;
      }
    });
    writeMarker(`${msgsFile}.migrated`, { imported: result.messages });
    log(`[import] messages: ${result.messages} imported`);
  }

  return result;
}

module.exports = { runImports, legacyOrder, stripPrivate };
