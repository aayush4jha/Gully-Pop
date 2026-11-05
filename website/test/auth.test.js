'use strict';
/* Admin authentication: setup code, login + throttling, sessions, cookies, CSRF, roles, CLI. */
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const auth = require('../lib/auth');
const { ROOT, OWNER, startApp, call, AdminClient, ownerClient } = require('./helpers');

const MIN = 60 * 1000;
const HOUR = 60 * MIN;

describe('passwords', () => {
  it('hashes with scrypt (N=2^15, r=8, p=1, 64-byte key, 16-byte salt) and verifies in constant time', async () => {
    const h = await auth.hashPassword('mango lassi on a rainy tuesday');
    assert.match(h, /^scrypt\$N=32768,r=8,p=1\$[A-Za-z0-9+/=]{24}\$[A-Za-z0-9+/=]{88}$/);
    assert.equal(await auth.verifyPassword('mango lassi on a rainy tuesday', h), true);
    assert.equal(await auth.verifyPassword('mango lassi on a rainy wednesday', h), false);
    assert.notEqual(h, await auth.hashPassword('mango lassi on a rainy tuesday'), 'random salt');
  });

  it('enforces the password policy', () => {
    assert.ok(auth.passwordProblems('short', 'a@b.in').length);
    assert.ok(auth.passwordProblems('password1234', 'a@b.in').length, 'common');
    assert.ok(auth.passwordProblems('ravi.kumar.2026!!', 'ravi.kumar@shop.in').length, 'contains email local part');
    assert.ok(auth.passwordProblems('GullyPop2026!!', 'a@b.in').length, 'store name');
    assert.ok(auth.passwordProblems('aaaaaaaaaaaaaaa', 'a@b.in').length, 'too little variety');
    assert.deepEqual(auth.passwordProblems('mango lassi on a rainy tuesday', 'owner@example.com'), []);
  });
});

describe('first-run setup code', () => {
  it('is required, works once, and the admin endpoints are closed until then', async () => {
    const app = await startApp();
    try {
      assert.match(app.setupCode, /^[A-Z2-9]{10}$/);
      assert.deepEqual((await call(app.base, 'GET', '/api/admin/setup')).json.needed, true);
      const c = new AdminClient(app.base);
      assert.equal((await c.get('/api/admin/orders')).status, 401);
      let r = await c.post('/api/admin/setup', { setupCode: 'ABCDE-FGHJK', ...OWNER });
      assert.equal(r.status, 400);
      assert.match(r.json.fields.setupCode, /isn.t right/);
      r = await c.post('/api/admin/setup', { setupCode: app.setupCode, ...OWNER, password: 'password1234' });
      assert.equal(r.status, 400);
      assert.ok(r.json.fields.password);
      const formatted = `${app.setupCode.slice(0, 5)}-${app.setupCode.slice(5)}`.toLowerCase();
      r = await c.post('/api/admin/setup', { setupCode: formatted, ...OWNER, confirmPassword: OWNER.password });
      assert.equal(r.status, 201);
      assert.equal(r.json.role, 'owner');
      assert.equal((await c.get('/api/admin/orders')).status, 200, 'setup signs you in');
      const second = await new AdminClient(app.base).post('/api/admin/setup', { setupCode: app.setupCode, name: 'X', email: 'x@example.com', password: OWNER.password });
      assert.equal(second.status, 409, 'the code works once');
      assert.equal((await call(app.base, 'GET', '/api/admin/setup')).json.needed, false);
      const audit = app.server.store.repo.listAudit();
      assert.equal(audit[0].action, 'setup.owner_created');
      assert.ok(!JSON.stringify(audit).includes(OWNER.password));
    } finally {
      await app.close();
    }
  });

  it('expires after 60 minutes', async () => {
    const app = await startApp({ clock: Date.parse('2026-11-05T10:00:00Z') });
    try {
      app.advance(61 * MIN);
      const r = await new AdminClient(app.base).post('/api/admin/setup', { setupCode: app.setupCode, ...OWNER });
      assert.equal(r.status, 400);
      assert.match(r.json.fields.setupCode, /expired/);
    } finally {
      await app.close();
    }
  });
});

describe('login, lockout and throttling', () => {
  it('signs in, rotates the session, and uses one generic error for every failure', async () => {
    const app = await startApp({ clock: Date.parse('2026-11-05T10:00:00Z') });
    try {
      const first = await ownerClient(app);
      const c = new AdminClient(app.base);
      const unknown = await c.login('nobody@example.com', OWNER.password);
      const wrong = await c.login(OWNER.email, 'not the right password at all');
      assert.equal(unknown.status, 401);
      assert.equal(wrong.status, 401);
      assert.equal(unknown.json.message, 'Email or password is incorrect.');
      assert.equal(wrong.json.message, unknown.json.message);
      let r = await c.login(OWNER.email.toUpperCase(), OWNER.password);
      assert.equal(r.status, 200);
      assert.equal(r.json.email, OWNER.email);
      assert.ok(r.json.csrfToken);
      const firstCookie = c.cookie;
      r = await c.login(OWNER.email, OWNER.password);
      assert.notEqual(c.cookie, firstCookie, 'a new session id on every sign-in');
      const stale = new AdminClient(app.base);
      stale.cookie = firstCookie;
      assert.equal((await stale.get('/api/admin/me')).status, 401, 'the old session was ended');
      assert.equal((await first.get('/api/admin/me')).status, 200, 'other devices are unaffected');
      const actions = app.server.store.repo.listAudit().map((e) => e.action);
      assert.ok(actions.includes('login.failed') && actions.includes('login.success'));
      assert.ok(app.server.store.repo.listAudit().some((e) => e.action === 'login.failed' && e.target === '(unknown account)'));
    } finally {
      await app.close();
    }
  });

  it('locks an account for 15 minutes after 5 wrong passwords', async () => {
    const app = await startApp({ clock: Date.parse('2026-11-05T10:00:00Z') });
    try {
      await ownerClient(app);
      const c = new AdminClient(app.base);
      for (let i = 0; i < 5; i++) assert.equal((await c.login(OWNER.email, `wrong password number ${i}`)).status, 401);
      const locked = await c.login(OWNER.email, OWNER.password);
      assert.equal(locked.status, 401, 'correct password is refused while locked');
      assert.equal(locked.json.message, 'Email or password is incorrect.');
      assert.ok(app.server.store.repo.listAudit().some((e) => e.action === 'login.locked'));
      app.advance(15 * MIN + 1000);
      assert.equal((await c.login(OWNER.email, OWNER.password)).status, 200);
    } finally {
      await app.close();
    }
  });

  it('throttles an IP after 20 attempts in 15 minutes', async () => {
    const app = await startApp({ clock: Date.parse('2026-11-05T10:00:00Z') });
    try {
      const c = new AdminClient(app.base);
      for (let i = 0; i < 20; i++) assert.equal((await c.login(`guess${i}@example.com`, 'wrong password here')).status, 401);
      assert.equal((await c.login('guess@example.com', 'wrong password here')).status, 429);
      app.advance(15 * MIN + 1000);
      assert.equal((await c.login('guess@example.com', 'wrong password here')).status, 401);
    } finally {
      await app.close();
    }
  });
});

describe('session cookies and expiry', () => {
  it('sets HttpOnly, SameSite=Strict, Path=/ (no Secure over plain HTTP)', async () => {
    const app = await startApp();
    try {
      const c = new AdminClient(app.base);
      const r = await c.post('/api/admin/setup', { setupCode: app.setupCode, ...OWNER });
      const cookie = r.setCookie[0];
      assert.match(cookie, /^gp_session=[\w-]{43}; Path=\/; Max-Age=43200; HttpOnly; SameSite=Strict$/);
      assert.ok(!/Secure/.test(cookie));
      const row = app.server.store.db.get('SELECT token_hash FROM sessions');
      assert.ok(!r.setCookie[0].includes(row.token_hash), 'only a SHA-256 of the token is stored');
      assert.equal(r.headers.get('cache-control'), 'no-store');
    } finally {
      await app.close();
    }
  });

  it('uses a Secure __Host- cookie behind a trusted HTTPS proxy', async () => {
    const app = await startApp({ env: { TRUST_PROXY: '1' } });
    try {
      const httpsOrigin = app.base.replace('http://', 'https://');
      const c = new AdminClient(app.base, { origin: httpsOrigin, headers: { 'x-forwarded-proto': 'https' } });
      const r = await c.post('/api/admin/setup', { setupCode: app.setupCode, ...OWNER });
      assert.equal(r.status, 201);
      assert.match(r.setCookie[0], /^__Host-gp_session=[\w-]{43}; Path=\/; Max-Age=43200; HttpOnly; Secure; SameSite=Strict$/);
      assert.ok(!/Domain=/i.test(r.setCookie[0]));
      assert.equal((await c.get('/api/admin/me')).status, 200);
      // the Secure cookie is not accepted on a plain-HTTP request
      assert.equal((await c.get('/api/admin/me', { 'x-forwarded-proto': 'http' })).status, 401);
      // and the HTTP origin no longer matches for writes
      assert.equal((await c.post('/api/admin/logout', {}, { origin: app.base })).status, 403);
    } finally {
      await app.close();
    }
  });

  it('expires after 2 hours idle and 12 hours absolute', async () => {
    const app = await startApp({ clock: Date.parse('2026-11-05T08:00:00Z') });
    try {
      const c = await ownerClient(app);
      app.advance(2 * HOUR - MIN);
      assert.equal((await c.get('/api/admin/me')).status, 200, 'still active just under 2h');
      app.advance(2 * HOUR - MIN);
      assert.equal((await c.get('/api/admin/me')).status, 200, 'activity extends the idle window');
      app.advance(2 * HOUR + 1000);
      const idle = await c.get('/api/admin/me');
      assert.equal(idle.status, 401);
      assert.match(idle.json.message, /session ended/);

      const d = new AdminClient(app.base);
      await d.login(OWNER.email, OWNER.password);
      for (let i = 0; i < 11; i++) {
        app.advance(HOUR);
        assert.equal((await d.get('/api/admin/me')).status, 200, `hour ${i + 1}`);
      }
      app.advance(HOUR);
      assert.equal((await d.get('/api/admin/me')).status, 401, 'absolute 12h limit');
    } finally {
      await app.close();
    }
  });
});

describe('CSRF protection', () => {
  it('requires a matching X-CSRF-Token and same-origin Origin/Referer on every admin write', async () => {
    const app = await startApp();
    try {
      const c = await ownerClient(app);
      const body = { status: 'packed' };
      const order = (await call(app.base, 'POST', '/api/orders', require('./helpers').orderBody())).json;
      const url = `/api/admin/orders/${order.orderId}`;
      let r = await c.patch(url, body, { 'x-csrf-token': null });
      assert.equal(r.status, 403);
      assert.equal(r.json.error, 'csrf');
      r = await c.patch(url, body, { 'x-csrf-token': 'wrong-token' });
      assert.equal(r.status, 403);
      r = await c.patch(url, body, { origin: 'https://evil.example' });
      assert.equal(r.status, 403);
      r = await c.patch(url, body, { origin: null });
      assert.equal(r.status, 403, 'no Origin and no Referer');
      r = await c.patch(url, body, { origin: null, referer: `${app.base}/admin` });
      assert.equal(r.status, 200, 'a same-origin Referer is accepted');
      r = await c.patch(url, { status: 'shipped' });
      assert.equal(r.status, 200);
      const login = await new AdminClient(app.base, { origin: 'https://evil.example' }).login(OWNER.email, OWNER.password);
      assert.equal(login.status, 403, 'login CSRF is blocked too');
    } finally {
      await app.close();
    }
  });
});

describe('account management', () => {
  it('changing the password signs out every other session', async () => {
    const app = await startApp();
    try {
      const a = await ownerClient(app);
      const b = new AdminClient(app.base);
      await b.login(OWNER.email, OWNER.password);
      assert.equal((await b.get('/api/admin/me')).status, 200);
      assert.equal((await a.get('/api/admin/sessions')).json.sessions.length, 2);
      let r = await a.post('/api/admin/account/password', { currentPassword: 'wrong', newPassword: 'another good long password' });
      assert.equal(r.status, 400);
      assert.ok(r.json.fields.currentPassword);
      r = await a.post('/api/admin/account/password', { currentPassword: OWNER.password, newPassword: 'another good long password', confirmPassword: 'another good long password' });
      assert.equal(r.status, 200);
      assert.equal(r.json.otherSessionsSignedOut, 1);
      assert.equal((await b.get('/api/admin/me')).status, 401, 'other device signed out');
      assert.equal((await a.get('/api/admin/me')).status, 200, 'this device stays signed in');
      assert.equal((await new AdminClient(app.base).login(OWNER.email, OWNER.password)).status, 401);
      assert.equal((await new AdminClient(app.base).login(OWNER.email, 'another good long password')).status, 200);
    } finally {
      await app.close();
    }
  });

  it('updates name/email with the current password, lists and revokes sessions', async () => {
    const app = await startApp();
    try {
      const a = await ownerClient(app);
      let r = await a.patch('/api/admin/account', { name: 'New Name' });
      assert.equal(r.status, 400);
      r = await a.patch('/api/admin/account', { name: 'New Name', email: 'new.owner@example.com', currentPassword: OWNER.password });
      assert.equal(r.status, 200);
      assert.equal(r.json.email, 'new.owner@example.com');
      const b = new AdminClient(app.base);
      await b.login('new.owner@example.com', OWNER.password);
      const list = (await a.get('/api/admin/sessions')).json.sessions;
      assert.equal(list.length, 2);
      const other = list.find((s) => !s.current);
      assert.equal((await a.del(`/api/admin/sessions/${other.id}`)).status, 200);
      assert.equal((await b.get('/api/admin/me')).status, 401);
      await b.login('new.owner@example.com', OWNER.password);
      assert.equal((await a.post('/api/admin/sessions/revoke-others', {})).json.signedOut, 1);
      assert.equal((await b.get('/api/admin/me')).status, 401);
      assert.equal((await a.post('/api/admin/logout', {})).status, 200);
      assert.equal((await a.get('/api/admin/me')).status, 401);
    } finally {
      await app.close();
    }
  });
});

describe('roles: owner vs staff', () => {
  it('staff manage orders but not products, settings, coupons, admins or the audit log', async () => {
    const app = await startApp();
    try {
      const owner = await ownerClient(app);
      let r = await owner.post('/api/admin/admins', { name: 'Packer', email: 'staff@example.com', role: 'staff', password: 'wooden spoon kitchen 42' });
      assert.equal(r.status, 201);
      const staffId = r.json.id;
      assert.equal((await owner.post('/api/admin/admins', { name: 'Dup', email: 'staff@example.com', role: 'staff', password: 'wooden spoon kitchen 42' })).status, 400);
      const staff = new AdminClient(app.base);
      assert.equal((await staff.login('staff@example.com', 'wooden spoon kitchen 42')).json.role, 'staff');
      const order = (await call(app.base, 'POST', '/api/orders', require('./helpers').orderBody())).json;
      assert.equal((await staff.get('/api/admin/orders')).status, 200);
      assert.equal((await staff.patch(`/api/admin/orders/${order.orderId}`, { status: 'packed' })).status, 200);
      assert.equal((await staff.get('/api/admin/subscribers')).status, 200);
      for (const [m, p, b] of [
        ['GET', '/api/admin/products'],
        ['PATCH', '/api/admin/products/classic', { badge: 'X' }],
        ['GET', '/api/admin/settings'],
        ['PATCH', '/api/admin/settings', { shippingFee: 0 }],
        ['GET', '/api/admin/coupons'],
        ['POST', '/api/admin/coupons', { code: 'STAFF10', type: 'percent', value: 10 }],
        ['GET', '/api/admin/admins'],
        ['POST', '/api/admin/admins', { name: 'x', email: 'x@example.com', password: 'whatever long password' }],
        ['GET', '/api/admin/audit'],
      ]) {
        const res = await staff.req(m, p, b);
        assert.equal(res.status, 403, `${m} ${p}`);
        assert.equal(res.json.error, 'forbidden');
      }
      // owners can't remove themselves or the last owner, and can promote/remove staff
      const me = (await owner.get('/api/admin/me')).json;
      assert.equal((await owner.del(`/api/admin/admins/${me.id}`)).status, 400);
      assert.equal((await owner.patch(`/api/admin/admins/${me.id}`, { role: 'staff' })).status, 400);
      assert.equal((await owner.patch(`/api/admin/admins/${staffId}`, { role: 'owner' })).status, 200);
      assert.equal((await staff.get('/api/admin/me')).status, 401, 'a role change signs the user out');
      await staff.login('staff@example.com', 'wooden spoon kitchen 42');
      assert.equal((await staff.get('/api/admin/products')).status, 200, 'now an owner');
      assert.equal((await owner.del(`/api/admin/admins/${staffId}`)).status, 200);
      assert.equal((await staff.get('/api/admin/me')).status, 401);
    } finally {
      await app.close();
    }
  });
});

describe('admin CLI', () => {
  it('npm run admin:create and admin:reset-password work with piped input', async () => {
    const app = await startApp();
    try {
      const env = { ...process.env, DATA_DIR: app.dataDir, CATALOG_DIR: app.catalogDir, DATA_KEY: app.env.DATA_KEY };
      const script = path.join(ROOT, 'scripts', 'admin.js');
      let run = spawnSync(process.execPath, ['--disable-warning=ExperimentalWarning', script, 'create'], {
        env,
        input: `cli.owner@example.com\nCli Owner\nshort\nlong enough cli password 77\nlong enough cli password 77\n`,
        encoding: 'utf8',
      });
      assert.equal(run.status, 0, run.stderr + run.stdout);
      assert.match(run.stdout, /Created owner account/);
      assert.ok(!run.stdout.includes('long enough cli password 77'), 'password is never echoed');
      assert.equal((await new AdminClient(app.base).login('cli.owner@example.com', 'long enough cli password 77')).status, 200);
      assert.equal((await call(app.base, 'GET', '/api/admin/setup')).json.needed, false);

      // lock the account, then reset it from the CLI
      const c = new AdminClient(app.base);
      for (let i = 0; i < 5; i++) await c.login('cli.owner@example.com', `bad attempt ${i} xxxxxx`);
      run = spawnSync(process.execPath, ['--disable-warning=ExperimentalWarning', script, 'reset-password'], {
        env,
        input: `cli.owner@example.com\nbrand new cli password 88\nbrand new cli password 88\n`,
        encoding: 'utf8',
      });
      assert.equal(run.status, 0, run.stderr + run.stdout);
      assert.match(run.stdout, /unlocked/);
      assert.equal((await c.login('cli.owner@example.com', 'brand new cli password 88')).status, 200);
      assert.ok(app.server.store.repo.listAudit().some((e) => e.action === 'password.reset'));
    } finally {
      await app.close();
    }
  });
});
