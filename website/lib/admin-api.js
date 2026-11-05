'use strict';
/*
 * Admin API (everything under /api/admin). Session cookies + CSRF are enforced by the router in
 * server.js using each route's options:
 *   auth: 'public'  -> no session (setup/login); Origin check still applies to non-GET
 *   auth: 'session' -> signed-in admin; non-GET also needs X-CSRF-Token
 *   role: 'owner'   -> owner only (staff manage orders and read subscribers/messages)
 */
const { HttpError, sendJson, validationError } = require('./http');
const authLib = require('./auth');
const av = require('./admin-validate');
const { cleanText } = require('./validate');
const { ORDER_ID_RE, istMidnightIso, istDayKey } = require('./ids');
const { ORDER_STATUSES, applyAdminUpdate, ordersCsv } = require('./orders');

const LOCK_AFTER = 5;
const LOCK_MS = 15 * 60 * 1000;
const LOGIN_IP_LIMIT = 20;
const LOGIN_IP_WINDOW = 15 * 60 * 1000;
const GENERIC_LOGIN_ERROR = 'Email or password is incorrect.';

function createAdminApi(d) {
  const { repo, db, prod, clock, iso, log, warn, hit, sessions, setup } = d;

  const audit = (ctx, action, target = null, detail = null, admin = ctx.auth && ctx.auth.admin) =>
    repo.audit({ admin, action, target, ip: ctx.ip, detail });

  let dummyHash = null;
  const dummyReady = authLib.hashPassword(authLib.randomToken()).then((h) => (dummyHash = h));

  function meView(admin, session) {
    const expiresAt = Math.min(session.last_seen_at + sessions.IDLE_MS, session.expires_at);
    return {
      id: admin.id,
      email: admin.email,
      name: admin.name,
      role: admin.role,
      csrfToken: session.csrf_token,
      sessionExpiresAt: new Date(expiresAt).toISOString(),
      idleMinutes: sessions.IDLE_MS / 60000,
    };
  }

  function passwordFieldErrors(fields, key, password, email) {
    const problems = authLib.passwordProblems(password, email);
    if (problems.length) fields[key] = problems.join(' ');
  }

  function throttle(key, limit, windowMs, message) {
    if (!hit(key, limit, windowMs).ok) throw new HttpError(429, 'rate_limited', message);
  }

  const parseId = (s) => {
    const id = String(s || '').trim().toUpperCase();
    if (!ORDER_ID_RE.test(id)) throw new HttpError(404, 'not_found', 'Order not found.');
    return id;
  };

  /* ---------------- first-run setup ---------------- */

  function setupStatus(ctx) {
    sendJson(ctx.res, 200, { needed: repo.countAdmins() === 0, rules: authLib.PASSWORD_RULES });
  }

  async function setupCreate(ctx) {
    if (repo.countAdmins() > 0) throw new HttpError(409, 'already_set_up', 'This store already has an admin account. Sign in instead.');
    throttle(`setup:${ctx.ip}`, 10, LOGIN_IP_WINDOW, 'Too many attempts. Wait 15 minutes and try again.');
    const b = ctx.body;
    const { fields, value } = av.validateAdminFields({ name: b.name, email: b.email, role: 'owner' });
    const password = typeof b.password === 'string' ? b.password : '';
    passwordFieldErrors(fields, 'password', password, value.email);
    if (b.confirmPassword !== undefined && b.confirmPassword !== password) fields.confirmPassword = 'The passwords don’t match';
    const code = authLib.normalizeSetupCode(b.setupCode);
    const state = setup.state;
    if (!code) fields.setupCode = 'Enter the setup code from the server log';
    else if (!state.hash) fields.setupCode = 'No setup code is active. Restart the server to get a new one (it is printed in the log).';
    else if (clock() > state.expiresAt) fields.setupCode = 'This setup code has expired. Restart the server to get a new one (it is printed in the log).';
    else if (!authLib.safeEqual(authLib.sha256hex(code), state.hash)) {
      state.failures++;
      fields.setupCode = 'That setup code isn’t right.';
      if (state.failures >= 10) {
        state.hash = null;
        warn('[setup] 10 wrong setup codes: the code is now disabled. Restart the server for a new one.');
      }
    }
    if (Object.keys(fields).length) throw validationError(fields);
    state.hash = null; // single use
    const passwordHash = await authLib.hashPassword(password);
    const adminId = db.tx(() => {
      if (repo.countAdmins() > 0) throw new HttpError(409, 'already_set_up', 'This store already has an admin account. Sign in instead.');
      return repo.insertAdmin({ email: value.email, name: value.name, role: 'owner', passwordHash });
    });
    const admin = repo.getAdminById(adminId);
    const session = sessions.start(ctx, admin);
    audit(ctx, 'setup.owner_created', admin.email, null, admin);
    log('[setup] first owner account created');
    sendJson(ctx.res, 201, meView(admin, repo.getSession(session.tokenHash)));
  }

  /* ---------------- login / logout / me ---------------- */

  async function login(ctx) {
    throttle(`login:${ctx.ip}`, LOGIN_IP_LIMIT, LOGIN_IP_WINDOW, 'Too many sign-in attempts from this network. Wait 15 minutes and try again.');
    const email = typeof ctx.body.email === 'string' ? ctx.body.email.trim().toLowerCase().slice(0, 254) : '';
    const password = typeof ctx.body.password === 'string' ? ctx.body.password.slice(0, 1024) : '';
    const admin = email ? repo.getAdminByEmail(email) : null;
    if (!dummyHash) await dummyReady;
    const ok = await authLib.verifyPassword(password, admin ? admin.password_hash : dummyHash);
    const locked = Boolean(admin && admin.locked_until && admin.locked_until > clock());
    if (!admin || !ok || locked) {
      if (admin && !ok && !locked && repo.recordLoginFailure(admin.id, { max: LOCK_AFTER, lockMs: LOCK_MS })) {
        audit(ctx, 'login.locked', admin.email, { minutes: LOCK_MS / 60000 }, null);
        warn('[auth] an admin account was locked for 15 minutes after repeated failed sign-ins');
      }
      audit(ctx, 'login.failed', admin ? admin.email : '(unknown account)', locked ? { locked: true } : null, null);
      throw new HttpError(401, 'invalid_credentials', GENERIC_LOGIN_ERROR);
    }
    repo.recordLoginSuccess(admin.id);
    repo.purgeSessions(sessions.IDLE_MS); // housekeeping: drop expired sessions
    sessions.endCurrent(ctx); // rotate: never reuse a session id across sign-ins
    const session = sessions.start(ctx, admin);
    audit(ctx, 'login.success', admin.email, null, admin);
    sendJson(ctx.res, 200, meView(admin, repo.getSession(session.tokenHash)));
  }

  function logout(ctx) {
    repo.deleteSession(ctx.auth.session.token_hash);
    sessions.clearCookie(ctx);
    audit(ctx, 'logout', ctx.auth.admin.email);
    sendJson(ctx.res, 200, { ok: true });
  }

  function me(ctx) {
    sendJson(ctx.res, 200, meView(ctx.auth.admin, ctx.auth.session));
  }

  /* ---------------- account ---------------- */

  async function requireCurrentPassword(ctx, fields) {
    const current = typeof ctx.body.currentPassword === 'string' ? ctx.body.currentPassword : '';
    throttle(`pw:${ctx.auth.session.sid}`, 10, LOGIN_IP_WINDOW, 'Too many attempts. Wait 15 minutes and try again.');
    if (!current || !(await authLib.verifyPassword(current, ctx.auth.admin.password_hash))) {
      fields.currentPassword = 'Your current password is incorrect';
      return false;
    }
    return true;
  }

  async function updateAccount(ctx) {
    const b = ctx.body;
    const { fields, value } = av.validateAdminFields({ name: b.name, email: b.email }, { requireAll: false });
    if (value.email && value.email !== ctx.auth.admin.email && repo.getAdminByEmail(value.email)) fields.email = 'Another admin already uses this email';
    if (!Object.keys(value).length && !Object.keys(fields).length) throw new HttpError(400, 'validation', 'Nothing to update.', { fields: {} });
    await requireCurrentPassword(ctx, fields);
    if (Object.keys(fields).length) throw validationError(fields);
    repo.updateAdmin(ctx.auth.admin.id, value);
    const admin = repo.getAdminById(ctx.auth.admin.id);
    audit(ctx, 'account.updated', admin.email, { changed: Object.keys(value) }, admin);
    sendJson(ctx.res, 200, meView(admin, ctx.auth.session));
  }

  async function changePassword(ctx) {
    const b = ctx.body;
    const fields = {};
    const next = typeof b.newPassword === 'string' ? b.newPassword : '';
    passwordFieldErrors(fields, 'newPassword', next, ctx.auth.admin.email);
    if (b.confirmPassword !== undefined && b.confirmPassword !== next) fields.confirmPassword = 'The passwords don’t match';
    if (await requireCurrentPassword(ctx, fields)) {
      if (!fields.newPassword && b.currentPassword === next) fields.newPassword = 'Choose a password you haven’t used here';
    }
    if (Object.keys(fields).length) throw validationError(fields);
    const passwordHash = await authLib.hashPassword(next);
    const revoked = db.tx(() => {
      repo.updateAdmin(ctx.auth.admin.id, { passwordHash });
      return repo.deleteOtherSessions(ctx.auth.admin.id, ctx.auth.session.token_hash);
    });
    audit(ctx, 'password.changed', ctx.auth.admin.email, { otherSessionsSignedOut: revoked });
    sendJson(ctx.res, 200, { ok: true, otherSessionsSignedOut: revoked });
  }

  function listSessions(ctx) {
    repo.purgeSessions(sessions.IDLE_MS);
    const out = repo.listSessions(ctx.auth.admin.id).map((s) => ({
      id: s.sid,
      createdAt: new Date(s.created_at).toISOString(),
      lastSeenAt: new Date(s.last_seen_at).toISOString(),
      expiresAt: new Date(Math.min(s.last_seen_at + sessions.IDLE_MS, s.expires_at)).toISOString(),
      ip: s.ip,
      userAgent: s.user_agent,
      current: s.token_hash === ctx.auth.session.token_hash,
    }));
    sendJson(ctx.res, 200, { sessions: out });
  }

  function revokeSession(ctx) {
    const sid = ctx.params[0];
    const current = sid === ctx.auth.session.sid;
    if (!repo.deleteSessionBySid(ctx.auth.admin.id, sid)) throw new HttpError(404, 'not_found', 'Session not found.');
    if (current) sessions.clearCookie(ctx);
    audit(ctx, 'session.revoked', ctx.auth.admin.email, { current });
    sendJson(ctx.res, 200, { ok: true, signedOut: current });
  }

  function revokeOthers(ctx) {
    const n = repo.deleteOtherSessions(ctx.auth.admin.id, ctx.auth.session.token_hash);
    audit(ctx, 'sessions.revoked_others', ctx.auth.admin.email, { count: n });
    sendJson(ctx.res, 200, { ok: true, signedOut: n });
  }

  /* ---------------- admin users (owner) ---------------- */

  function listAdmins(ctx) {
    sendJson(ctx.res, 200, { admins: repo.listAdmins(), rules: authLib.PASSWORD_RULES, you: ctx.auth.admin.id });
  }

  async function createAdmin(ctx) {
    const { fields, value } = av.validateAdminFields(ctx.body);
    if (value.email && repo.getAdminByEmail(value.email)) fields.email = 'An admin with this email already exists';
    const password = typeof ctx.body.password === 'string' ? ctx.body.password : '';
    passwordFieldErrors(fields, 'password', password, value.email);
    if (Object.keys(fields).length) throw validationError(fields);
    const passwordHash = await authLib.hashPassword(password);
    const id = repo.insertAdmin({ ...value, passwordHash });
    audit(ctx, 'admin.created', value.email, { role: value.role });
    sendJson(ctx.res, 201, repo.adminPublic(repo.getAdminById(id)));
  }

  function updateAdmin(ctx) {
    const id = Number(ctx.params[0]);
    const target = repo.getAdminById(id);
    if (!target) throw new HttpError(404, 'not_found', 'Admin not found.');
    const b = ctx.body;
    const fields = {};
    const change = {};
    if (b.role !== undefined) {
      if (b.role !== 'owner' && b.role !== 'staff') fields.role = 'Role must be owner or staff';
      else if (id === ctx.auth.admin.id && b.role !== target.role) fields.role = 'You can’t change your own role';
      else if (target.role === 'owner' && b.role === 'staff' && repo.countOwners() <= 1) fields.role = 'The store needs at least one owner';
      else change.role = b.role;
    }
    if (b.name !== undefined) {
      const name = cleanText(b.name);
      if (!name || name.length > 60) fields.name = 'Name must be 1–60 characters';
      else change.name = name;
    }
    if (b.unlock === true) change.unlock = true;
    if (Object.keys(fields).length) throw validationError(fields);
    if (!Object.keys(change).length) throw new HttpError(400, 'validation', 'Nothing to update.', { fields: {} });
    db.tx(() => {
      repo.updateAdmin(id, change);
      if (change.role && change.role !== target.role) repo.deleteOtherSessions(id, ''); // new role takes effect on next sign-in
    });
    audit(ctx, 'admin.updated', target.email, { changed: Object.keys(change), role: change.role });
    sendJson(ctx.res, 200, repo.adminPublic(repo.getAdminById(id)));
  }

  function deleteAdmin(ctx) {
    const id = Number(ctx.params[0]);
    const target = repo.getAdminById(id);
    if (!target) throw new HttpError(404, 'not_found', 'Admin not found.');
    if (id === ctx.auth.admin.id) throw new HttpError(400, 'validation', 'You can’t remove your own account.', { fields: {} });
    if (target.role === 'owner' && repo.countOwners() <= 1) {
      throw new HttpError(400, 'validation', 'The store needs at least one owner.', { fields: {} });
    }
    repo.deleteAdmin(id);
    audit(ctx, 'admin.deleted', target.email, { role: target.role });
    sendJson(ctx.res, 200, { ok: true });
  }

  /* ---------------- orders ---------------- */

  function orderFilter(ctx) {
    const p = ctx.url.searchParams;
    const status = p.get('status') || '';
    if (status && !ORDER_STATUSES.includes(status)) return { status: '__none__', q: '' };
    return { status, q: (p.get('q') || '').slice(0, 200) };
  }

  function listOrders(ctx) {
    const p = ctx.url.searchParams;
    const limit = Math.min(500, Math.max(1, parseInt(p.get('limit'), 10) || 200));
    const offset = Math.max(0, parseInt(p.get('offset'), 10) || 0);
    const { orders, total } = repo.listOrders({ ...orderFilter(ctx), limit, offset });
    sendJson(ctx.res, 200, { orders, total, limit, offset });
  }

  function getOrder(ctx) {
    const order = repo.getOrder(parseId(ctx.params[0]));
    if (!order) throw new HttpError(404, 'not_found', 'Order not found.');
    sendJson(ctx.res, 200, order);
  }

  function updateOrder(ctx) {
    const id = parseId(ctx.params[0]);
    const b = ctx.body;
    const fields = {};
    let status;
    if (b.status !== undefined && b.status !== null && b.status !== '') {
      if (ORDER_STATUSES.includes(b.status)) status = b.status;
      else fields.status = `Status must be one of: ${ORDER_STATUSES.join(', ')}`;
    }
    const courier = b.courier === undefined ? undefined : cleanText(b.courier);
    if (courier === null || (courier && courier.length > 80)) fields.courier = 'Courier should be under 80 characters';
    const trackingId = b.trackingId === undefined ? undefined : cleanText(b.trackingId);
    if (trackingId === null || (trackingId && trackingId.length > 100)) fields.trackingId = 'Tracking ID should be under 100 characters';
    const note = b.note === undefined ? '' : cleanText(b.note, true);
    if (note === null || note.length > 1000) fields.note = 'Note should be under 1000 characters';
    if (Object.keys(fields).length) throw validationError(fields);
    if (status === undefined && courier === undefined && trackingId === undefined && !note) {
      throw new HttpError(400, 'validation', 'Nothing to update.', { fields: {} });
    }
    let summary = null;
    const updated = repo.updateOrder(id, (o) => {
      summary = applyAdminUpdate(o, { status, courier, trackingId, note, internal: b.internal === true }, { at: iso(), by: ctx.auth.admin.email });
      return summary !== false;
    });
    if (!updated) throw new HttpError(404, 'not_found', 'Order not found.');
    if (summary) {
      audit(ctx, 'order.updated', id, {
        ...(summary.statusChanged ? { from: summary.from, to: summary.to } : {}),
        ...(summary.shippingChanged ? { shipping: true } : {}),
        ...(note ? { note: b.internal === true ? 'internal' : 'public' } : {}),
      });
    }
    sendJson(ctx.res, 200, updated);
  }

  function exportCsv(ctx) {
    const filter = orderFilter(ctx);
    const { orders } = repo.listOrders({ ...filter, limit: 1000000, offset: 0 });
    const csv = ordersCsv(orders);
    audit(ctx, 'orders.exported', null, { count: orders.length, filtered: Boolean(filter.status || filter.q) });
    ctx.res.writeHead(200, {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="gully-pop-orders-${istDayKey(clock())}.csv"`,
      'Cache-Control': 'no-store',
      'Content-Length': Buffer.byteLength(csv),
    });
    ctx.res.end(csv);
  }

  function stats(ctx) {
    const s = repo.orderStats(istMidnightIso(clock()));
    const byStatus = Object.fromEntries(ORDER_STATUSES.map((st) => [st, 0]));
    Object.assign(byStatus, s.byStatus);
    sendJson(ctx.res, 200, { ...s, byStatus, subscribers: repo.countSubscribers(), messages: repo.countMessages() });
  }

  function subscribers(ctx) {
    const list = repo.listSubscribers();
    sendJson(ctx.res, 200, { subscribers: list, total: list.length });
  }

  function messages(ctx) {
    const list = repo.listMessages();
    sendJson(ctx.res, 200, { messages: list, total: list.length });
  }

  /* ---------------- products & Build Your Box (owner) ---------------- */

  const flavourIds = () => repo.listProducts({ includeHidden: true }).filter((p) => p.type === 'flavoured').map((p) => p.id);

  function productsView() {
    return {
      products: repo.listProducts({ includeHidden: true }).map((p) => ({ ...p, hasOrders: repo.productHasOrders(p.id) })),
      buildBox: repo.getSetting('buildBox') || null,
      flavourIds: flavourIds(),
    };
  }

  function listProducts(ctx) {
    sendJson(ctx.res, 200, productsView());
  }

  function productChanges(before, after) {
    const changes = {};
    for (const k of ['name', 'short', 'badge', 'tagline', 'description', 'ingredients', 'allergens', 'shelfLife', 'notes', 'inStock', 'active']) {
      if (JSON.stringify(before[k]) !== JSON.stringify(after[k])) changes[k] = [before[k] ?? null, after[k] ?? null];
    }
    const oldV = new Map((before.variants || []).map((v) => [v.id, v]));
    const newV = new Map((after.variants || []).map((v) => [v.id, v]));
    for (const [id, v] of newV) {
      const o = oldV.get(id);
      if (!o) changes[`variant ${id}`] = ['(new)', `${v.label} ₹${v.price}`];
      else {
        for (const k of ['label', 'weight', 'packs', 'price', 'mrp', 'inStock']) {
          if (JSON.stringify(o[k]) !== JSON.stringify(v[k])) changes[`${id}.${k}`] = [o[k] ?? null, v[k] ?? null];
        }
      }
    }
    for (const id of oldV.keys()) if (!newV.has(id)) changes[`variant ${id}`] = ['removed', null];
    return changes;
  }

  function updateProduct(ctx) {
    const product = repo.getProduct(ctx.params[0]);
    if (!product) throw new HttpError(404, 'not_found', 'Product not found.');
    const { fields, patch } = av.validateProductPatch(ctx.body);
    if (Object.keys(fields).length) throw validationError(fields);
    if (!Object.keys(patch).length) throw new HttpError(400, 'validation', 'Nothing to update.', { fields: {} });
    const next = { ...product, ...patch };
    if (patch.variants) {
      // keep fields the form doesn't edit (none today, but future-proof)
      const prev = new Map((product.variants || []).map((v) => [v.id, v]));
      next.variants = patch.variants.map((v) => ({ ...(prev.get(v.id) || {}), ...v }));
    }
    const changes = productChanges(product, next);
    db.tx(() => repo.saveProduct(next));
    audit(ctx, 'product.updated', product.id, changes);
    sendJson(ctx.res, 200, { ...repo.getProduct(product.id), hasOrders: repo.productHasOrders(product.id) });
  }

  function deleteProduct(ctx) {
    const product = repo.getProduct(ctx.params[0]);
    if (!product) throw new HttpError(404, 'not_found', 'Product not found.');
    if (repo.productHasOrders(product.id)) {
      throw new HttpError(409, 'has_orders', 'This product has orders, so it can’t be deleted. Hide it instead.');
    }
    db.tx(() => {
      repo.deleteProduct(product.id);
      const bb = repo.getSetting('buildBox');
      if (bb && Array.isArray(bb.eligible) && bb.eligible.includes(product.id)) {
        repo.setSetting('buildBox', { ...bb, eligible: bb.eligible.filter((id) => id !== product.id) });
      }
    });
    audit(ctx, 'product.deleted', product.id, { name: product.name });
    sendJson(ctx.res, 200, { ok: true });
  }

  function updateBuildBox(ctx) {
    const current = repo.getSetting('buildBox') || { id: 'build-box', name: 'Build Your Box', eligible: flavourIds(), sizes: [] };
    const { fields, value } = av.validateBuildBox(ctx.body, flavourIds());
    if (Object.keys(fields).length) throw validationError(fields);
    const next = { ...current, ...value };
    db.tx(() => repo.setSetting('buildBox', next));
    audit(ctx, 'buildbox.updated', next.id, { sizes: next.sizes, eligible: next.eligible });
    sendJson(ctx.res, 200, next);
  }

  /* ---------------- settings (owner) ---------------- */

  function settingsView() {
    const s = repo.getSettings();
    delete s.buildBox;
    return { settings: s, production: prod, demoEffective: !prod && s.demo === true };
  }

  function getSettings(ctx) {
    sendJson(ctx.res, 200, settingsView());
  }

  function updateSettings(ctx) {
    const { fields, patch } = av.validateSettingsPatch(ctx.body, { production: prod });
    if (Object.keys(fields).length) throw validationError(fields);
    const keys = Object.keys(patch);
    if (!keys.length) throw new HttpError(400, 'validation', 'Nothing to update.', { fields: {} });
    const current = repo.getSettings();
    db.tx(() => {
      for (const key of keys) {
        const val = patch[key];
        const merged = val && typeof val === 'object' && !Array.isArray(val) ? { ...(current[key] || {}), ...val } : val;
        repo.setSetting(key, merged);
      }
    });
    audit(ctx, 'settings.updated', null, { keys });
    sendJson(ctx.res, 200, settingsView());
  }

  /* ---------------- coupons (owner) ---------------- */

  function listCoupons(ctx) {
    sendJson(ctx.res, 200, { coupons: repo.listCoupons() });
  }

  function createCoupon(ctx) {
    const { fields, coupon } = av.validateCoupon(ctx.body);
    if (!fields.code && repo.getCoupon(coupon.code)) fields.code = 'A coupon with this code already exists';
    if (Object.keys(fields).length) throw validationError(fields);
    repo.insertCoupon(coupon);
    audit(ctx, 'coupon.created', coupon.code, { type: coupon.type, value: coupon.value, maxUses: coupon.maxUses ?? null });
    sendJson(ctx.res, 201, repo.getCoupon(coupon.code));
  }

  function updateCoupon(ctx) {
    const existing = repo.getCoupon(ctx.params[0]);
    if (!existing) throw new HttpError(404, 'not_found', 'Coupon not found.');
    const { fields, coupon } = av.validateCoupon(ctx.body, { existing });
    if (Object.keys(fields).length) throw validationError(fields);
    repo.updateCoupon(coupon);
    audit(ctx, 'coupon.updated', coupon.code, { active: coupon.active, value: coupon.value, maxUses: coupon.maxUses ?? null });
    sendJson(ctx.res, 200, repo.getCoupon(coupon.code));
  }

  /* ---------------- audit log (owner) ---------------- */

  function auditLog(ctx) {
    const p = ctx.url.searchParams;
    const limit = Math.min(500, Math.max(1, parseInt(p.get('limit'), 10) || 100));
    const before = parseInt(p.get('before'), 10) || null;
    const entries = repo.listAudit({ limit, before });
    sendJson(ctx.res, 200, { entries, nextBefore: entries.length === limit ? entries[entries.length - 1].id : null });
  }

  const pub = { auth: 'public' };
  const ses = { auth: 'session' };
  const own = { auth: 'session', role: 'owner' };
  return [
    ['GET', /^\/api\/admin\/setup$/, setupStatus, pub],
    ['POST', /^\/api\/admin\/setup$/, setupCreate, pub],
    ['POST', /^\/api\/admin\/login$/, login, pub],
    ['POST', /^\/api\/admin\/logout$/, logout, ses],
    ['GET', /^\/api\/admin\/me$/, me, ses],
    ['PATCH', /^\/api\/admin\/account$/, updateAccount, ses],
    ['POST', /^\/api\/admin\/account\/password$/, changePassword, ses],
    ['GET', /^\/api\/admin\/sessions$/, listSessions, ses],
    ['POST', /^\/api\/admin\/sessions\/revoke-others$/, revokeOthers, ses],
    ['DELETE', /^\/api\/admin\/sessions\/([A-Za-z0-9_-]{6,40})$/, revokeSession, ses],
    ['GET', /^\/api\/admin\/admins$/, listAdmins, own],
    ['POST', /^\/api\/admin\/admins$/, createAdmin, own],
    ['PATCH', /^\/api\/admin\/admins\/(\d{1,9})$/, updateAdmin, own],
    ['DELETE', /^\/api\/admin\/admins\/(\d{1,9})$/, deleteAdmin, own],
    ['GET', /^\/api\/admin\/orders\.csv$/, exportCsv, ses],
    ['GET', /^\/api\/admin\/orders$/, listOrders, ses],
    ['GET', /^\/api\/admin\/orders\/([^/]+)$/, getOrder, ses],
    ['PATCH', /^\/api\/admin\/orders\/([^/]+)$/, updateOrder, ses],
    ['GET', /^\/api\/admin\/stats$/, stats, ses],
    ['GET', /^\/api\/admin\/subscribers$/, subscribers, ses],
    ['GET', /^\/api\/admin\/messages$/, messages, ses],
    ['GET', /^\/api\/admin\/products$/, listProducts, own],
    ['PATCH', /^\/api\/admin\/products\/([a-z0-9-]{1,60})$/, updateProduct, own],
    ['DELETE', /^\/api\/admin\/products\/([a-z0-9-]{1,60})$/, deleteProduct, own],
    ['PUT', /^\/api\/admin\/build-box$/, updateBuildBox, own],
    ['GET', /^\/api\/admin\/settings$/, getSettings, own],
    ['PATCH', /^\/api\/admin\/settings$/, updateSettings, own],
    ['GET', /^\/api\/admin\/coupons$/, listCoupons, own],
    ['POST', /^\/api\/admin\/coupons$/, createCoupon, own],
    ['PATCH', /^\/api\/admin\/coupons\/([A-Za-z0-9_-]{3,30})$/, updateCoupon, own],
    ['GET', /^\/api\/admin\/audit$/, auditLog, own],
  ];
}

module.exports = { createAdminApi, GENERIC_LOGIN_ERROR, LOCK_AFTER, LOCK_MS };
