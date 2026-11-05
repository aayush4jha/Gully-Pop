'use strict';
/* Database: migrations, JSON import (idempotent), encryption at rest, blind indexes, key rotation, backups. */
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { openDatabase, LATEST_VERSION } = require('../lib/db');
const { openStore } = require('../lib/bootstrap');
const { createVault } = require('../lib/vault');
const { listBackups, pruneBackups, backupNow } = require('../lib/backup');
const { ROOT, newKey, tempDir, writeCatalog, startApp, call, orderBody } = require('./helpers');

const LEGACY_ORDER = {
  id: 'GP-261105-KVE8',
  accessKey: 'legacyAccessKey123456789',
  createdAt: '2026-11-05T09:06:26.054Z',
  updatedAt: '2026-11-05T09:10:33.803Z',
  status: 'delivered',
  paymentMethod: 'online',
  payment: { provider: 'demo', status: 'paid', paidAt: '2026-11-05T09:06:29.123Z', via: 'demo' },
  customer: { name: 'Legacy Person', phone: '9812345678', email: 'legacy.person@example.com' },
  address: { line1: '7 Old Lane, Laheriasarai', line2: 'Near Tower', landmark: '', city: 'Patna', state: 'Bihar', pincode: '800001' },
  lines: [{ key: 'peri:single', productId: 'peri', variantId: 'single', name: 'Peri Peri', label: '1 pack', qty: 1, unitPrice: 99, unitMrp: 99, unitPacks: 1, lineTotal: 99, lineMrp: 99, packs: 1 }],
  totals: { subtotal: 99, mrpTotal: 99, discount: 0, shipping: 49, codFee: 0, total: 148 },
  coupon: null,
  notes: 'Leave with the guard',
  courier: 'EKART',
  trackingId: '1828283',
  timeline: [
    { status: 'pending_payment', at: '2026-11-05T09:06:26.054Z', note: 'Order placed, waiting for payment' },
    { status: 'paid', at: '2026-11-05T09:06:29.123Z', note: 'Payment received (demo mode)' },
    { status: 'delivered', at: '2026-11-05T09:10:33.803Z', note: 'Delivered' },
  ],
};

function legacyDataDir() {
  const dir = tempDir('legacy');
  fs.mkdirSync(path.join(dir, 'orders'));
  fs.writeFileSync(path.join(dir, 'orders', `${LEGACY_ORDER.id}.json`), JSON.stringify(LEGACY_ORDER, null, 2));
  fs.writeFileSync(path.join(dir, 'subscribers.jsonl'), '{"email":"fan@example.com","at":"2026-11-05T10:00:00.000Z"}\n{"email":"FAN@example.com"}\nnot json\n');
  fs.writeFileSync(path.join(dir, 'messages.jsonl'), '{"id":"abc123","at":"2026-11-05T11:00:00.000Z","name":"Ravi","email":"ravi@shop.in","phone":"","topic":"wholesale","message":"Bulk order please, 500 packs."}\n');
  return dir;
}

function rawDbBytes(dir) {
  return Buffer.concat(['gullypop.db', 'gullypop.db-wal'].map((f) => path.join(dir, f)).filter((f) => fs.existsSync(f)).map((f) => fs.readFileSync(f)));
}

describe('database: migrations and first-run seeding', () => {
  it('creates the schema, records the version and seeds products, settings and coupons once', () => {
    const dataDir = tempDir('seed');
    const catalogDir = writeCatalog(tempDir('seedcat'));
    const env = { DATA_KEY: newKey() };
    let s = openStore({ env, dataDir, catalogDir });
    try {
      const v = s.db.get('SELECT MAX(version) AS v FROM schema_version').v;
      assert.equal(v, LATEST_VERSION);
      assert.equal(s.db.get('PRAGMA journal_mode').journal_mode, 'wal');
      assert.equal(s.db.get('PRAGMA synchronous').synchronous, 2, 'synchronous=FULL');
      assert.equal(s.db.get('PRAGMA foreign_keys').foreign_keys, 1);
      assert.equal(s.repo.listProducts().length, 8);
      assert.equal(s.repo.getSettings().freeShippingThreshold, 499);
      assert.deepEqual(s.repo.listCoupons().map((c) => c.code), ['GULLY50', 'POPKARO10']);
      assert.ok(!s.repo.getSettings().coupons, 'coupons are not stored as a setting');
      s.repo.setSetting('shippingFee', 59); // an admin edit
      s.db.run("DELETE FROM coupons WHERE code = 'GULLY50'");
    } finally {
      s.db.close();
    }
    s = openStore({ env, dataDir, catalogDir });
    try {
      assert.equal(s.repo.getSettings().shippingFee, 59, 'reopening never re-seeds over admin edits');
      assert.deepEqual(s.repo.listCoupons().map((c) => c.code), ['POPKARO10'], 'deleted seed coupons stay deleted');
      assert.equal(s.db.migration.applied.length, 0);
    } finally {
      s.db.close();
    }
  });

  it('refuses to open a database from newer code', () => {
    const dataDir = tempDir('newer');
    const s = openStore({ env: { DATA_KEY: newKey() }, dataDir, catalogDir: writeCatalog(tempDir('newercat')) });
    s.db.run('INSERT INTO schema_version (version, name, applied_at) VALUES (?, ?, ?)', LATEST_VERSION + 1, 'future', new Date().toISOString());
    s.db.close();
    assert.throws(() => openDatabase(path.join(dataDir, 'gullypop.db')), /newer than this code/);
  });

  it('refuses a DATA_KEY that does not match the database', () => {
    const dataDir = tempDir('wrongkey');
    const catalogDir = writeCatalog(tempDir('wrongkeycat'));
    openStore({ env: { DATA_KEY: newKey() }, dataDir, catalogDir }).db.close();
    assert.throws(() => openStore({ env: { DATA_KEY: newKey() }, dataDir, catalogDir }), /does not match/);
  });
});

describe('DATA_KEY handling (.env)', () => {
  const { loadEnvFile, ensureDataKey } = require('../lib/env');
  it('generates a dev key into an empty DATA_KEY= line, reuses it, and refuses when it would be unsafe', () => {
    const dir = tempDir('envkey');
    const envFile = path.join(dir, '.env');
    fs.writeFileSync(envFile, 'PORT=3000\nDATA_KEY=\n');
    const env = { DATA_DIR: path.join(dir, 'data') };
    loadEnvFile(envFile, env);
    assert.equal(ensureDataKey(env, { rootDir: dir, envFile, warn: () => {} }).generated, true);
    const again = { DATA_DIR: env.DATA_DIR };
    loadEnvFile(envFile, again);
    assert.equal(again.DATA_KEY, env.DATA_KEY);
    assert.equal(fs.readFileSync(envFile, 'utf8').match(/^DATA_KEY=/gm).length, 1);
    fs.mkdirSync(env.DATA_DIR);
    fs.writeFileSync(path.join(env.DATA_DIR, 'gullypop.db'), '');
    assert.throws(() => ensureDataKey({ DATA_DIR: env.DATA_DIR }, { rootDir: dir, envFile }), /already exists/);
    assert.throws(() => ensureDataKey({ NODE_ENV: 'production' }, { rootDir: dir, envFile }), /production/);
  });
});

describe('database: importing the old JSON files', () => {
  it('imports orders, subscribers and messages once, keeps the originals and writes markers', async () => {
    const dataDir = legacyDataDir();
    const app = await startApp({ dataDir });
    try {
      const repo = app.server.store.repo;
      const o = repo.getOrder(LEGACY_ORDER.id);
      assert.equal(o.status, 'delivered');
      assert.equal(o.customer.name, 'Legacy Person');
      assert.equal(o.address.line1, '7 Old Lane, Laheriasarai');
      assert.equal(o.notes, 'Leave with the guard');
      assert.equal(o.courier, 'EKART');
      assert.equal(o.timeline.length, 3);
      assert.equal(o.totals.total, 148);
      // the customer's old confirmation link (plain access key) still works
      const view = await call(app.base, 'GET', `/api/orders/${LEGACY_ORDER.id}?k=${LEGACY_ORDER.accessKey}`);
      assert.equal(view.status, 200);
      assert.equal(view.json.trackingId, '1828283');
      const tracked = await call(app.base, 'POST', '/api/track', { orderId: LEGACY_ORDER.id, phone: '+91 98123 45678' });
      assert.equal(tracked.json.status, 'delivered');
      assert.deepEqual(repo.listSubscribers().map((s) => s.email), ['fan@example.com']);
      assert.equal(repo.listMessages()[0].message, 'Bulk order please, 500 packs.');
      assert.ok(fs.existsSync(path.join(dataDir, 'orders', `${LEGACY_ORDER.id}.json`)), 'original kept');
      const marker = JSON.parse(fs.readFileSync(path.join(dataDir, 'orders', '.migrated'), 'utf8'));
      assert.deepEqual(marker.imported, [LEGACY_ORDER.id]);
      assert.ok(fs.existsSync(path.join(dataDir, 'subscribers.jsonl.migrated')));
      assert.ok(fs.existsSync(path.join(dataDir, 'messages.jsonl.migrated')));
      assert.equal(app.server.storeInfo.imported.orders, 1);
    } finally {
      await app.close();
    }
    // restart: nothing is imported twice, even if the markers are removed
    fs.rmSync(path.join(dataDir, 'orders', '.migrated'));
    fs.rmSync(path.join(dataDir, 'messages.jsonl.migrated'));
    fs.rmSync(path.join(dataDir, 'subscribers.jsonl.migrated'));
    const again = await startApp({ dataDir, env: { DATA_KEY: app.env.DATA_KEY } });
    try {
      const repo = again.server.store.repo;
      assert.equal(again.server.storeInfo.imported.orders, 0);
      assert.equal(repo.listOrders().total, 1);
      assert.equal(repo.listSubscribers().length, 1);
      assert.equal(repo.listMessages().length, 1);
      assert.equal(repo.getOrder(LEGACY_ORDER.id).timeline.length, 3);
    } finally {
      await again.close();
    }
  });
});

describe('encryption at rest', () => {
  it('round-trips, detects tampering and binds values to their column', () => {
    const v = createVault({ key: newKey() });
    const t = v.encrypt('hello नमस्ते', 'orders.customer:GP-1');
    assert.match(t, /^v1\.[0-9a-f]{12}\.[\w-]+\.[\w-]+\.[\w-]+$/);
    assert.equal(v.decrypt(t, 'orders.customer:GP-1'), 'hello नमस्ते');
    assert.notEqual(v.encrypt('same', 'a'), v.encrypt('same', 'a'), 'random IV per value');
    assert.throws(() => v.decrypt(t, 'orders.customer:GP-2'), 'AAD mismatch');
    const parts = t.split('.');
    parts[4] = Buffer.from('tampered').toString('base64url');
    assert.throws(() => v.decrypt(parts.join('.'), 'orders.customer:GP-1'));
    assert.throws(() => createVault({ key: 'short' }), /32 random bytes/);
    assert.equal(v.blindIndex('phone', '9876543210'), v.blindIndex('phone', '9876543210'));
    assert.notEqual(v.blindIndex('phone', '9876543210'), createVault({ key: newKey() }).blindIndex('phone', '9876543210'));
  });

  it('stores no plaintext name, phone, email or address for a test order (DB + WAL)', async () => {
    const app = await startApp();
    try {
      const body = orderBody({
        customer: { name: 'Zorawar Plaintextcheck', phone: '9988776655', email: 'zorawar.plain@example.com' },
        address: { line1: '42 Uniquestreet Marg', landmark: 'Opposite Rarebank', city: 'Muzaffarpur', state: 'Bihar', pincode: '842001' },
        notes: 'Secretnote please call',
      });
      const r = await call(app.base, 'POST', '/api/orders', body);
      assert.equal(r.status, 201);
      await call(app.base, 'POST', '/api/subscribe', { email: 'subscriber.plain@example.com' });
      await call(app.base, 'POST', '/api/contact', { name: 'Messagesender Plainname', email: 'contact.plain@example.com', topic: 'other', message: 'Hello this is a distinctive message body' });
      const bytes = rawDbBytes(app.dataDir);
      for (const needle of ['Zorawar', 'Plaintextcheck', '9988776655', 'zorawar.plain@example.com', 'Uniquestreet', 'Rarebank', 'Muzaffarpur', '842001', 'Secretnote', 'subscriber.plain', 'Messagesender', 'contact.plain', 'distinctive message']) {
        assert.ok(!bytes.includes(Buffer.from(needle)), `"${needle}" must not appear in the database file`);
      }
      // ...but the admin and the customer can still read it
      const o = app.server.store.repo.getOrder(r.json.orderId);
      assert.equal(o.customer.name, 'Zorawar Plaintextcheck');
      assert.equal(o.address.pincode, '842001');
      // and exact phone / email lookups work through the blind index
      assert.equal(app.server.store.repo.listOrders({ q: '+91 99887 76655' }).total, 1);
      assert.equal(app.server.store.repo.listOrders({ q: 'ZORAWAR.PLAIN@example.com' }).total, 1);
      const tracked = await call(app.base, 'POST', '/api/track', { orderId: r.json.orderId, phone: '9988776655' });
      assert.equal(tracked.status, 200);
    } finally {
      await app.close();
    }
  });

  it('rotates DATA_KEY: reads with DATA_KEY_OLD meanwhile, then re-encrypts everything', async () => {
    const oldKey = newKey();
    const newKey2 = newKey();
    const dataDir = tempDir('rotate');
    const catalogDir = writeCatalog(tempDir('rotatecat'));
    let app = await startApp({ dataDir, catalogDir, env: { DATA_KEY: oldKey } });
    const created = (await call(app.base, 'POST', '/api/orders', orderBody())).json;
    await call(app.base, 'POST', '/api/subscribe', { email: 'rotate@example.com' });
    await app.close();

    // step 2: new key + old key -> old data still readable, lookups still work
    app = await startApp({ dataDir, catalogDir, env: { DATA_KEY: newKey2, DATA_KEY_OLD: oldKey } });
    try {
      assert.equal(app.server.storeInfo.keyNeedsRotation, true);
      assert.equal((await call(app.base, 'POST', '/api/track', { orderId: created.orderId, phone: '9876543210' })).status, 200);
      assert.equal((await call(app.base, 'GET', `/api/orders/${created.orderId}?k=${created.accessKey}`)).json.customer.name, 'Asha Kumari');
    } finally {
      await app.close();
    }

    // step 3: npm run rotate-key
    const run = spawnSync(process.execPath, ['--disable-warning=ExperimentalWarning', path.join(ROOT, 'scripts', 'rotate-key.js')], {
      env: { ...process.env, DATA_DIR: dataDir, CATALOG_DIR: catalogDir, DATA_KEY: newKey2, DATA_KEY_OLD: oldKey },
      encoding: 'utf8',
    });
    assert.equal(run.status, 0, run.stderr + run.stdout);
    assert.match(run.stdout, /Re-encrypted 1 orders, 1 subscribers/);
    assert.ok(fs.readdirSync(path.join(dataDir, 'backups')).some((n) => n.startsWith('pre-rotation-')));

    // step 4: the old key is no longer needed
    app = await startApp({ dataDir, catalogDir, env: { DATA_KEY: newKey2 } });
    try {
      assert.equal(app.server.storeInfo.keyNeedsRotation, false);
      assert.equal((await call(app.base, 'POST', '/api/track', { orderId: created.orderId, phone: '9876543210' })).status, 200);
      assert.deepEqual(app.server.store.repo.listSubscribers().map((s) => s.email), ['rotate@example.com']);
    } finally {
      await app.close();
    }
    assert.throws(() => openStore({ env: { DATA_KEY: oldKey }, dataDir, catalogDir }), /does not match/);
  });
});

describe('backups', () => {
  it('takes a startup backup when none is recent, prunes to BACKUP_KEEP, and npm run backup works', async () => {
    const dataDir = tempDir('backup');
    const app = await startApp({ dataDir, env: { BACKUP_AUTO: '1', BACKUP_KEEP: '3' } });
    try {
      const dir = path.join(dataDir, 'backups');
      const first = listBackups(dir);
      assert.equal(first.length, 1, 'startup backup written');
      assert.match(first[0].name, /^gullypop-\d{8}-\d{4}\.db$/);
      // a backup is a complete, openable database
      const copy = openDatabase(first[0].file);
      assert.ok(copy.get('SELECT COUNT(*) AS n FROM products').n > 0);
      copy.close();
      for (let i = 0; i < 4; i++) backupNow(app.server.store.db, dir);
      pruneBackups(dir, 3);
      assert.equal(listBackups(dir).length, 3);
    } finally {
      await app.close();
    }
    const run = spawnSync(process.execPath, ['--disable-warning=ExperimentalWarning', path.join(ROOT, 'scripts', 'backup.js')], {
      env: { ...process.env, DATA_DIR: dataDir, BACKUP_KEEP: '3' },
      encoding: 'utf8',
    });
    assert.equal(run.status, 0, run.stderr);
    const file = /Backup written: (\S+)/.exec(run.stdout)[1];
    assert.ok(fs.existsSync(file));
    assert.equal(listBackups(path.join(dataDir, 'backups')).length, 3);
    assert.ok(!rawDbBytes(dataDir).includes(Buffer.from('Asha')), 'sanity');
  });
});
