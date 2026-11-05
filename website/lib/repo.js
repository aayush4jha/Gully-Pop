'use strict';
/*
 * Data access. Every read/write of customer data goes through here, so encryption and blind indexes
 * are applied in one place.
 *   orders.customer_enc / address_enc / notes_enc, subscribers.email_enc, messages.data_enc: AES-256-GCM
 *   orders.phone_bidx / email_bidx, subscribers.email_bidx, messages.email_bidx: HMAC blind indexes
 */
const { sha256hex, randomToken, safeEqual } = require('./auth');
const { normalizePhone } = require('./validate');

const SETTINGS_KEYS = [
  'storeName', 'demo', 'currency', 'freeShippingThreshold', 'shippingFee', 'cod', 'maxQtyPerLine',
  'blockedPincodePrefixes', 'dispatchDays', 'deliveryDays', 'contact', 'legal',
];

const AAD = {
  customer: (id) => `orders.customer:${id}`,
  address: (id) => `orders.address:${id}`,
  notes: (id) => `orders.notes:${id}`,
  subscriber: 'subscribers.email',
  message: 'messages.data',
  keyCheck: 'meta.key_check',
};

const parse = (s, fallback = null) => {
  if (s === null || s === undefined) return fallback;
  try {
    return JSON.parse(s);
  } catch {
    return fallback;
  }
};

const placeholders = (n) => Array.from({ length: n }, () => '?').join(', ');

function createRepo(db, vault, { now = Date.now } = {}) {
  const iso = () => new Date(now()).toISOString();
  const emailIdx = (email) => vault.blindIndex('email', String(email).trim().toLowerCase());
  const phoneIdx = (phone) => vault.blindIndex('phone', phone);

  /* ---------------- meta ---------------- */

  const getMeta = (key) => {
    const r = db.get('SELECT value FROM meta WHERE key = ?', key);
    return r ? r.value : null;
  };
  const setMeta = (key, value) =>
    db.run('INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value', key, String(value));

  /* ---------------- settings ---------------- */

  function getSettings() {
    const out = {};
    for (const r of db.all('SELECT key, value FROM settings')) out[r.key] = parse(r.value);
    return out;
  }
  function setSetting(key, value) {
    db.run(
      'INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at',
      key,
      JSON.stringify(value),
      iso(),
    );
  }
  const getSetting = (key) => {
    const r = db.get('SELECT value FROM settings WHERE key = ?', key);
    return r ? parse(r.value) : undefined;
  };

  /* ---------------- products ---------------- */

  function rowToProduct(r) {
    return { ...parse(r.data, {}), id: r.id, active: r.active === 1, position: r.position };
  }
  function listProducts({ includeHidden = false } = {}) {
    const rows = db.all('SELECT id, position, active, data FROM products ORDER BY position, id');
    return rows.filter((r) => includeHidden || r.active === 1).map(rowToProduct);
  }
  function getProduct(id) {
    const r = db.get('SELECT id, position, active, data FROM products WHERE id = ?', id);
    return r ? rowToProduct(r) : null;
  }
  function insertProduct(product, position, active = true) {
    const { active: _a, position: _p, ...data } = product;
    db.run(
      'INSERT INTO products (id, position, active, data, updated_at) VALUES (?, ?, ?, ?, ?)',
      product.id,
      position,
      active ? 1 : 0,
      JSON.stringify(data),
      iso(),
    );
  }
  function saveProduct(product) {
    const { active, position: _p, ...data } = product;
    db.run('UPDATE products SET data = ?, active = ?, updated_at = ? WHERE id = ?', JSON.stringify(data), active ? 1 : 0, iso(), product.id);
  }
  const deleteProduct = (id) => db.run('DELETE FROM products WHERE id = ?', id).changes > 0;
  const productHasOrders = (id) => Boolean(db.get('SELECT 1 AS x FROM order_items WHERE product_id = ? LIMIT 1', id));

  /** What the storefront sees: active products only, Build Your Box limited to active flavours. */
  function catalog() {
    const products = listProducts().map(({ active, position, ...p }) => p);
    const ids = new Set(products.map((p) => p.id));
    const bb = getSetting('buildBox');
    const buildBox = bb && typeof bb === 'object' ? { ...bb, eligible: (bb.eligible || []).filter((id) => ids.has(id)) } : null;
    return { products, buildBox };
  }

  /* ---------------- coupons ---------------- */

  function rowToCoupon(r) {
    return {
      code: r.code,
      type: r.type,
      value: r.value,
      minSubtotal: r.min_subtotal,
      maxDiscount: r.max_discount,
      label: r.label,
      expiresAt: r.expires_at,
      maxUses: r.max_uses,
      usedCount: r.used_count,
      active: r.active === 1,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    };
  }
  const listCoupons = () => db.all('SELECT * FROM coupons ORDER BY active DESC, code').map(rowToCoupon);
  function getCoupon(code) {
    const r = db.get('SELECT * FROM coupons WHERE code = ?', String(code).toUpperCase());
    return r ? rowToCoupon(r) : null;
  }
  /** Shape expected by pricing.quote (config.coupons). */
  function couponMap() {
    const out = {};
    for (const c of listCoupons()) out[c.code] = c;
    return out;
  }
  function insertCoupon(c) {
    const at = iso();
    db.run(
      `INSERT INTO coupons (code, type, value, min_subtotal, max_discount, label, expires_at, max_uses, used_count, active, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      c.code, c.type, c.value, c.minSubtotal || 0, c.maxDiscount ?? null, c.label || null, c.expiresAt || null,
      c.maxUses ?? null, c.usedCount || 0, c.active === false ? 0 : 1, at, at,
    );
  }
  function updateCoupon(c) {
    db.run(
      `UPDATE coupons SET type = ?, value = ?, min_subtotal = ?, max_discount = ?, label = ?, expires_at = ?, max_uses = ?,
       active = ?, updated_at = ? WHERE code = ?`,
      c.type, c.value, c.minSubtotal || 0, c.maxDiscount ?? null, c.label || null, c.expiresAt || null, c.maxUses ?? null,
      c.active === false ? 0 : 1, iso(), c.code,
    );
  }
  /** Atomically claims one use. False when the code is inactive or used up. */
  const consumeCoupon = (code) =>
    db.run(
      'UPDATE coupons SET used_count = used_count + 1 WHERE code = ? AND active = 1 AND (max_uses IS NULL OR used_count < max_uses)',
      code,
    ).changes === 1;
  const releaseCoupon = (code) => db.run('UPDATE coupons SET used_count = MAX(used_count - 1, 0) WHERE code = ?', code);

  /* ---------------- orders ---------------- */

  function eventsFor(ids) {
    const map = new Map(ids.map((id) => [id, []]));
    if (!ids.length) return map;
    const rows = db.all(
      'SELECT order_id, at, status, note, internal, actor FROM order_events WHERE order_id IN (SELECT value FROM json_each(?)) ORDER BY id',
      JSON.stringify(ids),
    );
    for (const e of rows) {
      const entry = { status: e.status, at: e.at, note: e.note };
      if (e.internal) entry.internal = true;
      if (e.actor) entry.by = e.actor;
      map.get(e.order_id).push(entry);
    }
    return map;
  }

  function rowToOrder(r, timeline) {
    return {
      id: r.id,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
      status: r.status,
      paymentMethod: r.payment_method,
      payment: parse(r.payment, {}),
      customer: vault.decryptJson(r.customer_enc, AAD.customer(r.id)),
      address: vault.decryptJson(r.address_enc, AAD.address(r.id)),
      lines: parse(r.lines, []),
      totals: parse(r.totals, {}),
      coupon: parse(r.coupon),
      notes: r.notes_enc ? vault.decrypt(r.notes_enc, AAD.notes(r.id)) : '',
      courier: r.courier || null,
      trackingId: r.tracking_id || null,
      timeline,
    };
  }

  function insertEvents(orderId, entries) {
    for (const e of entries) {
      db.run(
        'INSERT INTO order_events (order_id, at, status, note, internal, actor) VALUES (?, ?, ?, ?, ?, ?)',
        orderId,
        e.at,
        e.status,
        e.note || '',
        e.internal ? 1 : 0,
        e.by || null,
      );
    }
  }

  function itemRows(lines) {
    const rows = [];
    for (const l of lines || []) {
      if (!l || !l.productId) continue;
      const qty = Number.isInteger(l.qty) ? l.qty : 1;
      rows.push([l.productId, l.variantId || (l.size ? `size-${l.size}` : null), qty]);
      if (l.picks && typeof l.picks === 'object') {
        for (const [pid, n] of Object.entries(l.picks)) rows.push([pid, null, (Number(n) || 0) * qty]);
      }
    }
    return rows;
  }

  /** Inserts a complete order. Pass accessKey (plain, hashed here) or accessKeyHash (imports). */
  function insertOrder(o, { accessKey, accessKeyHash }) {
    const keyHash = accessKeyHash || sha256hex(accessKey);
    db.tx(() => {
      db.run(
        `INSERT INTO orders (id, access_key_hash, created_at, updated_at, status, payment_method, payment, razorpay_order_id,
           customer_enc, address_enc, notes_enc, phone_bidx, email_bidx, lines, totals, total, coupon_code, coupon,
           courier, tracking_id, paid_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        o.id,
        keyHash,
        o.createdAt,
        o.updatedAt || o.createdAt,
        o.status,
        o.paymentMethod,
        JSON.stringify(o.payment || {}),
        (o.payment && o.payment.razorpayOrderId) || null,
        vault.encryptJson(o.customer, AAD.customer(o.id)),
        vault.encryptJson(o.address, AAD.address(o.id)),
        o.notes ? vault.encrypt(o.notes, AAD.notes(o.id)) : null,
        phoneIdx(o.customer.phone),
        emailIdx(o.customer.email),
        JSON.stringify(o.lines || []),
        JSON.stringify(o.totals || {}),
        (o.totals && o.totals.total) || 0,
        (o.coupon && o.coupon.code) || null,
        o.coupon ? JSON.stringify(o.coupon) : null,
        o.courier || null,
        o.trackingId || null,
        (o.payment && o.payment.paidAt) || null,
      );
      for (const [pid, vid, qty] of itemRows(o.lines)) {
        db.run('INSERT INTO order_items (order_id, product_id, variant_id, qty) VALUES (?, ?, ?, ?)', o.id, pid, vid, qty);
      }
      insertEvents(o.id, o.timeline || []);
    });
  }

  const orderExists = (id) => Boolean(db.get('SELECT 1 AS x FROM orders WHERE id = ?', id));

  function getOrder(id) {
    const r = db.get('SELECT * FROM orders WHERE id = ?', id);
    return r ? rowToOrder(r, eventsFor([r.id]).get(r.id)) : null;
  }

  /** The order only if `key` matches its access key (constant-time). */
  function getOrderWithKey(id, key) {
    const r = db.get('SELECT * FROM orders WHERE id = ?', id);
    const ok = r && typeof key === 'string' && safeEqual(sha256hex(key), r.access_key_hash);
    return ok ? rowToOrder(r, eventsFor([r.id]).get(r.id)) : null;
  }

  function findOrderByRazorpayOrderId(rid) {
    const r = rid ? db.get('SELECT * FROM orders WHERE razorpay_order_id = ?', rid) : null;
    return r ? rowToOrder(r, eventsFor([r.id]).get(r.id)) : null;
  }

  /** True when `phone` (normalised) is the phone on the order. Uses the blind index, no decryption. */
  function orderPhoneMatches(id, phone) {
    const r = db.get('SELECT phone_bidx FROM orders WHERE id = ?', id);
    if (!r || !phone) return false;
    return vault.blindIndexes('phone', phone).some((h) => safeEqual(h, r.phone_bidx));
  }

  /**
   * q matches: order id (partial), an exact phone number or an exact email (blind index),
   * otherwise a customer-name substring among the most recent 1000 orders.
   */
  function listOrders({ status, q, limit = 200, offset = 0 } = {}) {
    const where = [];
    const params = [];
    if (status) {
      where.push('status = ?');
      params.push(status);
    }
    const query = String(q || '').trim();
    let textQuery = null;
    if (query) {
      const phone = /^[+\d][\d\s()-]{6,}$/.test(query) ? normalizePhone(query) : null;
      if (phone) {
        const idx = vault.blindIndexes('phone', phone);
        where.push(`phone_bidx IN (${placeholders(idx.length)})`);
        params.push(...idx);
      } else if (query.includes('@')) {
        const idx = vault.blindIndexes('email', query.toLowerCase());
        where.push(`email_bidx IN (${placeholders(idx.length)})`);
        params.push(...idx);
      } else {
        textQuery = query;
      }
    }
    const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const order = 'ORDER BY created_at DESC, rowid DESC';
    let rows;
    let total;
    if (textQuery) {
      // Order id (partial, any age) OR customer name (substring, newest 1000 orders; names are encrypted).
      const byKey = new Map();
      if (/^[A-Za-z0-9-]+$/.test(textQuery)) {
        const idClause = `${clause ? `${clause} AND` : 'WHERE'} id LIKE ? ESCAPE '\\'`;
        const like = `%${textQuery.toUpperCase().replace(/[%_\\]/g, '\\$&')}%`;
        for (const r of db.all(`SELECT rowid AS _rowid, * FROM orders ${idClause} ${order} LIMIT 1000`, ...params, like)) byKey.set(r.id, r);
      }
      const needle = textQuery.toLowerCase();
      for (const r of db.all(`SELECT rowid AS _rowid, * FROM orders ${clause} ${order} LIMIT 1000`, ...params)) {
        if (byKey.has(r.id)) continue;
        const c = vault.decryptJson(r.customer_enc, AAD.customer(r.id));
        if (String(c.name || '').toLowerCase().includes(needle)) byKey.set(r.id, r);
      }
      const matched = [...byKey.values()].sort((a, b) => b.created_at.localeCompare(a.created_at) || b._rowid - a._rowid);
      total = matched.length;
      rows = matched.slice(offset, offset + limit);
    } else {
      total = db.get(`SELECT COUNT(*) AS n FROM orders ${clause}`, ...params).n;
      rows = db.all(`SELECT * FROM orders ${clause} ORDER BY created_at DESC, rowid DESC LIMIT ? OFFSET ?`, ...params, limit, offset);
    }
    const events = eventsFor(rows.map((r) => r.id));
    return { orders: rows.map((r) => rowToOrder(r, events.get(r.id))), total };
  }

  function saveOrderState(o) {
    db.run(
      `UPDATE orders SET updated_at = ?, status = ?, payment = ?, razorpay_order_id = ?, courier = ?, tracking_id = ?, paid_at = ?
       WHERE id = ?`,
      o.updatedAt,
      o.status,
      JSON.stringify(o.payment || {}),
      (o.payment && o.payment.razorpayOrderId) || null,
      o.courier || null,
      o.trackingId || null,
      (o.payment && o.payment.paidAt) || null,
      o.id,
    );
  }

  /**
   * Read-modify-write in one transaction. mutate(order) edits the order in place (appending to
   * order.timeline adds events) and returns false to skip the write. Returns the order or null.
   */
  function updateOrder(id, mutate) {
    return db.tx(() => {
      const order = getOrder(id);
      if (!order) return null;
      const before = order.timeline.length;
      const changed = mutate(order);
      if (changed === false) return order;
      saveOrderState(order);
      insertEvents(order.id, order.timeline.slice(before));
      return order;
    });
  }

  function orderStats(todayIso) {
    const byStatus = {};
    for (const r of db.all('SELECT status, COUNT(*) AS n FROM orders GROUP BY status')) byStatus[r.status] = r.n;
    const revenue = `CASE WHEN paid_at IS NOT NULL AND status NOT IN ('cancelled', 'refunded') THEN total ELSE 0 END`;
    const all = db.get(`SELECT COUNT(*) AS n, COALESCE(SUM(${revenue}), 0) AS paid FROM orders`);
    const today = db.get(
      `SELECT COUNT(*) AS n,
         COALESCE(SUM(CASE WHEN status NOT IN ('cancelled', 'refunded', 'payment_failed', 'pending_payment') THEN total ELSE 0 END), 0) AS value,
         COALESCE(SUM(${revenue}), 0) AS paid
       FROM orders WHERE created_at >= ?`,
      todayIso,
    );
    return {
      orders: all.n,
      revenuePaid: all.paid,
      byStatus,
      today: { orders: today.n, value: today.value, revenuePaid: today.paid },
    };
  }

  /* ---------------- subscribers & messages ---------------- */

  function addSubscriber(email, { source = null, createdAt } = {}) {
    const norm = String(email).trim().toLowerCase();
    const idx = vault.blindIndexes('email', norm);
    if (db.get(`SELECT 1 AS x FROM subscribers WHERE email_bidx IN (${placeholders(idx.length)})`, ...idx)) return { added: false };
    db.run(
      'INSERT INTO subscribers (email_enc, email_bidx, source, created_at) VALUES (?, ?, ?, ?)',
      vault.encrypt(norm, AAD.subscriber),
      emailIdx(norm),
      source,
      createdAt || iso(),
    );
    return { added: true };
  }
  const listSubscribers = () =>
    db.all('SELECT id, email_enc, source, created_at FROM subscribers ORDER BY created_at DESC, id DESC').map((r) => ({
      email: vault.decrypt(r.email_enc, AAD.subscriber),
      at: r.created_at,
      source: r.source || '',
    }));
  const countSubscribers = () => db.get('SELECT COUNT(*) AS n FROM subscribers').n;

  function addMessage({ name, email, phone, topic, message }, { legacyId = null, createdAt } = {}) {
    if (legacyId && db.get('SELECT 1 AS x FROM messages WHERE legacy_id = ?', legacyId)) return { added: false };
    db.run(
      'INSERT INTO messages (legacy_id, created_at, topic, data_enc, email_bidx) VALUES (?, ?, ?, ?, ?)',
      legacyId,
      createdAt || iso(),
      topic,
      vault.encryptJson({ name, email, phone: phone || '', message }, AAD.message),
      email ? emailIdx(email) : null,
    );
    return { added: true };
  }
  const listMessages = () =>
    db.all('SELECT id, created_at, topic, data_enc FROM messages ORDER BY created_at DESC, id DESC').map((r) => ({
      id: r.id,
      at: r.created_at,
      topic: r.topic,
      ...vault.decryptJson(r.data_enc, AAD.message),
    }));
  const countMessages = () => db.get('SELECT COUNT(*) AS n FROM messages').n;

  /* ---------------- admins ---------------- */

  const adminPublic = (a) =>
    a && {
      id: a.id,
      email: a.email,
      name: a.name,
      role: a.role,
      createdAt: a.created_at,
      lastLoginAt: a.last_login_at,
      lockedUntil: a.locked_until && a.locked_until > now() ? new Date(a.locked_until).toISOString() : null,
    };
  const countAdmins = () => db.get('SELECT COUNT(*) AS n FROM admins').n;
  const countOwners = () => db.get("SELECT COUNT(*) AS n FROM admins WHERE role = 'owner'").n;
  const getAdminByEmail = (email) => db.get('SELECT * FROM admins WHERE email = ?', String(email || '').trim().toLowerCase());
  const getAdminById = (id) => db.get('SELECT * FROM admins WHERE id = ?', id);
  const listAdmins = () => db.all('SELECT * FROM admins ORDER BY role DESC, created_at').map(adminPublic);
  function insertAdmin({ email, name, role, passwordHash }) {
    const at = iso();
    return Number(
      db.run(
        'INSERT INTO admins (email, name, role, password_hash, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
        String(email).trim().toLowerCase(),
        name,
        role,
        passwordHash,
        at,
        at,
      ).lastInsertRowid,
    );
  }
  function updateAdmin(id, fields) {
    const cols = { email: 'email', name: 'name', role: 'role', passwordHash: 'password_hash' };
    const sets = [];
    const params = [];
    for (const [k, col] of Object.entries(cols)) {
      if (fields[k] !== undefined) {
        sets.push(`${col} = ?`);
        params.push(k === 'email' ? String(fields[k]).trim().toLowerCase() : fields[k]);
      }
    }
    if (fields.unlock) sets.push('failed_logins = 0', 'locked_until = NULL');
    sets.push('updated_at = ?');
    params.push(iso(), id);
    db.run(`UPDATE admins SET ${sets.join(', ')} WHERE id = ?`, ...params);
  }
  const deleteAdmin = (id) => db.run('DELETE FROM admins WHERE id = ?', id).changes > 0;
  /** Counts a wrong password; locks the account after `max` in a row. Returns true if now locked. */
  function recordLoginFailure(id, { max, lockMs }) {
    return db.tx(() => {
      const a = getAdminById(id);
      if (!a) return false;
      const failures = a.failed_logins + 1;
      if (failures >= max) {
        db.run('UPDATE admins SET failed_logins = 0, locked_until = ? WHERE id = ?', now() + lockMs, id);
        return true;
      }
      db.run('UPDATE admins SET failed_logins = ? WHERE id = ?', failures, id);
      return false;
    });
  }
  const recordLoginSuccess = (id) =>
    db.run('UPDATE admins SET failed_logins = 0, locked_until = NULL, last_login_at = ? WHERE id = ?', iso(), id);

  /* ---------------- sessions ---------------- */

  function createSession({ adminId, ip, userAgent, absoluteMs }) {
    const token = randomToken(32);
    const tokenHash = sha256hex(token);
    const sid = randomToken(9);
    const csrfToken = randomToken(24);
    const t = now();
    db.run(
      `INSERT INTO sessions (token_hash, sid, admin_id, csrf_token, created_at, last_seen_at, expires_at, ip, user_agent)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      tokenHash,
      sid,
      adminId,
      csrfToken,
      t,
      t,
      t + absoluteMs,
      String(ip || '').slice(0, 64),
      String(userAgent || '').slice(0, 200),
    );
    return { token, tokenHash, sid, csrfToken, createdAt: t, lastSeenAt: t, expiresAt: t + absoluteMs };
  }
  const getSession = (tokenHash) => db.get('SELECT * FROM sessions WHERE token_hash = ?', tokenHash);
  const touchSession = (tokenHash, t) => db.run('UPDATE sessions SET last_seen_at = ? WHERE token_hash = ?', t, tokenHash);
  const deleteSession = (tokenHash) => db.run('DELETE FROM sessions WHERE token_hash = ?', tokenHash).changes > 0;
  const deleteSessionBySid = (adminId, sid) => db.run('DELETE FROM sessions WHERE admin_id = ? AND sid = ?', adminId, sid).changes > 0;
  const deleteOtherSessions = (adminId, keepHash) =>
    db.run('DELETE FROM sessions WHERE admin_id = ? AND token_hash != ?', adminId, keepHash || '').changes;
  const listSessions = (adminId) =>
    db.all('SELECT * FROM sessions WHERE admin_id = ? ORDER BY last_seen_at DESC', adminId);
  const purgeSessions = (idleMs) => db.run('DELETE FROM sessions WHERE expires_at <= ? OR last_seen_at <= ?', now(), now() - idleMs).changes;

  /* ---------------- audit ---------------- */

  function audit({ admin, action, target = null, ip = null, detail = null }) {
    db.run(
      'INSERT INTO audit_log (at, admin_id, admin_email, action, target, ip, detail) VALUES (?, ?, ?, ?, ?, ?, ?)',
      iso(),
      admin ? admin.id : null,
      admin ? admin.email : null,
      action,
      target === null ? null : String(target).slice(0, 200),
      ip ? String(ip).slice(0, 64) : null,
      detail === null ? null : JSON.stringify(detail),
    );
  }
  function listAudit({ limit = 100, before = null } = {}) {
    const rows = before
      ? db.all('SELECT * FROM audit_log WHERE id < ? ORDER BY id DESC LIMIT ?', before, limit)
      : db.all('SELECT * FROM audit_log ORDER BY id DESC LIMIT ?', limit);
    return rows.map((r) => ({
      id: r.id,
      at: r.at,
      admin: r.admin_email,
      action: r.action,
      target: r.target,
      ip: r.ip,
      detail: parse(r.detail),
    }));
  }

  /* ---------------- key rotation ---------------- */

  /** Re-encrypts everything not written with the current key and rebuilds blind indexes. */
  function reencryptAll() {
    const counts = { orders: 0, subscribers: 0, messages: 0 };
    db.tx(() => {
      for (const r of db.all('SELECT id, customer_enc, address_enc, notes_enc FROM orders')) {
        const customer = vault.decryptJson(r.customer_enc, AAD.customer(r.id));
        const address = vault.decryptJson(r.address_enc, AAD.address(r.id));
        const notes = r.notes_enc ? vault.decrypt(r.notes_enc, AAD.notes(r.id)) : null;
        db.run(
          'UPDATE orders SET customer_enc = ?, address_enc = ?, notes_enc = ?, phone_bidx = ?, email_bidx = ? WHERE id = ?',
          vault.encryptJson(customer, AAD.customer(r.id)),
          vault.encryptJson(address, AAD.address(r.id)),
          notes ? vault.encrypt(notes, AAD.notes(r.id)) : null,
          phoneIdx(customer.phone),
          emailIdx(customer.email),
          r.id,
        );
        counts.orders++;
      }
      for (const r of db.all('SELECT id, email_enc FROM subscribers')) {
        const email = vault.decrypt(r.email_enc, AAD.subscriber);
        db.run('UPDATE subscribers SET email_enc = ?, email_bidx = ? WHERE id = ?', vault.encrypt(email, AAD.subscriber), emailIdx(email), r.id);
        counts.subscribers++;
      }
      for (const r of db.all('SELECT id, data_enc FROM messages')) {
        const data = vault.decryptJson(r.data_enc, AAD.message);
        db.run(
          'UPDATE messages SET data_enc = ?, email_bidx = ? WHERE id = ?',
          vault.encryptJson(data, AAD.message),
          data.email ? emailIdx(data.email) : null,
          r.id,
        );
        counts.messages++;
      }
      setMeta('key_check', vault.encrypt('gullypop-key-check', AAD.keyCheck));
    });
    return counts;
  }

  return {
    db,
    getMeta,
    setMeta,
    getSettings,
    getSetting,
    setSetting,
    listProducts,
    getProduct,
    insertProduct,
    saveProduct,
    deleteProduct,
    productHasOrders,
    catalog,
    listCoupons,
    getCoupon,
    couponMap,
    insertCoupon,
    updateCoupon,
    consumeCoupon,
    releaseCoupon,
    insertOrder,
    orderExists,
    getOrder,
    getOrderWithKey,
    findOrderByRazorpayOrderId,
    orderPhoneMatches,
    listOrders,
    updateOrder,
    orderStats,
    addSubscriber,
    listSubscribers,
    countSubscribers,
    addMessage,
    listMessages,
    countMessages,
    adminPublic,
    countAdmins,
    countOwners,
    getAdminByEmail,
    getAdminById,
    listAdmins,
    insertAdmin,
    updateAdmin,
    deleteAdmin,
    recordLoginFailure,
    recordLoginSuccess,
    createSession,
    getSession,
    touchSession,
    deleteSession,
    deleteSessionBySid,
    deleteOtherSessions,
    listSessions,
    purgeSessions,
    audit,
    listAudit,
    reencryptAll,
  };
}

module.exports = { createRepo, SETTINGS_KEYS, AAD };
