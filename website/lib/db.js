'use strict';
/*
 * SQLite via the built-in node:sqlite (DatabaseSync).
 *   WAL journal, synchronous=FULL (a committed order survives power loss), foreign keys on, busy timeout.
 *   Versioned migrations in MIGRATIONS below; each runs in its own transaction and is recorded in
 *   schema_version. Before migrating a database that already has data, a backup is taken.
 * To change the schema later: append a new { version, name, sql } entry. Never edit an applied one.
 */
const fs = require('fs');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');

const MIGRATIONS = [
  {
    version: 1,
    name: 'initial schema',
    sql: `
      CREATE TABLE meta (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );

      CREATE TABLE admins (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        email TEXT NOT NULL UNIQUE,
        name TEXT NOT NULL,
        role TEXT NOT NULL CHECK (role IN ('owner', 'staff')),
        password_hash TEXT NOT NULL,
        failed_logins INTEGER NOT NULL DEFAULT 0,
        locked_until INTEGER,
        last_login_at TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE sessions (
        token_hash TEXT PRIMARY KEY,
        sid TEXT NOT NULL UNIQUE,
        admin_id INTEGER NOT NULL REFERENCES admins(id) ON DELETE CASCADE,
        csrf_token TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        last_seen_at INTEGER NOT NULL,
        expires_at INTEGER NOT NULL,
        ip TEXT,
        user_agent TEXT
      );
      CREATE INDEX idx_sessions_admin ON sessions(admin_id);

      CREATE TABLE products (
        id TEXT PRIMARY KEY,
        position INTEGER NOT NULL,
        active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
        data TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE coupons (
        code TEXT PRIMARY KEY,
        type TEXT NOT NULL CHECK (type IN ('percent', 'flat')),
        value INTEGER NOT NULL CHECK (value > 0),
        min_subtotal INTEGER NOT NULL DEFAULT 0,
        max_discount INTEGER,
        label TEXT,
        expires_at TEXT,
        max_uses INTEGER,
        used_count INTEGER NOT NULL DEFAULT 0,
        active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE orders (
        id TEXT PRIMARY KEY,
        access_key_hash TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        status TEXT NOT NULL,
        payment_method TEXT NOT NULL CHECK (payment_method IN ('cod', 'online')),
        payment TEXT NOT NULL,
        razorpay_order_id TEXT UNIQUE,
        customer_enc TEXT NOT NULL,
        address_enc TEXT NOT NULL,
        notes_enc TEXT,
        phone_bidx TEXT NOT NULL,
        email_bidx TEXT NOT NULL,
        lines TEXT NOT NULL,
        totals TEXT NOT NULL,
        total INTEGER NOT NULL,
        coupon_code TEXT,
        coupon TEXT,
        courier TEXT,
        tracking_id TEXT,
        paid_at TEXT
      );
      CREATE INDEX idx_orders_created ON orders(created_at);
      CREATE INDEX idx_orders_status ON orders(status);
      CREATE INDEX idx_orders_phone ON orders(phone_bidx);
      CREATE INDEX idx_orders_email ON orders(email_bidx);

      CREATE TABLE order_items (
        order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
        product_id TEXT NOT NULL,
        variant_id TEXT,
        qty INTEGER NOT NULL
      );
      CREATE INDEX idx_order_items_order ON order_items(order_id);
      CREATE INDEX idx_order_items_product ON order_items(product_id);

      CREATE TABLE order_events (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
        at TEXT NOT NULL,
        status TEXT NOT NULL,
        note TEXT NOT NULL DEFAULT '',
        internal INTEGER NOT NULL DEFAULT 0 CHECK (internal IN (0, 1)),
        actor TEXT
      );
      CREATE INDEX idx_order_events_order ON order_events(order_id, id);

      CREATE TABLE subscribers (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        email_enc TEXT NOT NULL,
        email_bidx TEXT NOT NULL UNIQUE,
        source TEXT,
        created_at TEXT NOT NULL
      );

      CREATE TABLE messages (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        legacy_id TEXT UNIQUE,
        created_at TEXT NOT NULL,
        topic TEXT NOT NULL,
        data_enc TEXT NOT NULL,
        email_bidx TEXT
      );
      CREATE INDEX idx_messages_created ON messages(created_at);

      CREATE TABLE audit_log (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        at TEXT NOT NULL,
        admin_id INTEGER,
        admin_email TEXT,
        action TEXT NOT NULL,
        target TEXT,
        ip TEXT,
        detail TEXT
      );
      CREATE INDEX idx_audit_at ON audit_log(at);
    `,
  },
];

const LATEST_VERSION = MIGRATIONS[MIGRATIONS.length - 1].version;

function toParam(v) {
  if (v === undefined) return null;
  if (typeof v === 'boolean') return v ? 1 : 0;
  return v;
}

function plain(row) {
  return row ? { ...row } : undefined;
}

/** Thin wrapper: statement cache, boolean/undefined binding, plain-object rows, nested transactions. */
function wrap(raw, file) {
  const cache = new Map();
  let depth = 0;
  let closed = false;
  const stmt = (sql) => {
    let s = cache.get(sql);
    if (!s) {
      s = raw.prepare(sql);
      cache.set(sql, s);
    }
    return s;
  };
  const db = {
    file,
    raw,
    exec: (sql) => raw.exec(sql),
    run: (sql, ...params) => stmt(sql).run(...params.map(toParam)),
    get: (sql, ...params) => plain(stmt(sql).get(...params.map(toParam))),
    all: (sql, ...params) => stmt(sql).all(...params.map(toParam)).map(plain),
    /** Runs fn inside a transaction (savepoint when nested). fn must be synchronous. */
    tx(fn) {
      if (depth > 0) {
        const name = `sp_${depth}`;
        raw.exec(`SAVEPOINT ${name}`);
        depth++;
        try {
          const result = fn();
          raw.exec(`RELEASE ${name}`);
          return result;
        } catch (err) {
          raw.exec(`ROLLBACK TO ${name}`);
          raw.exec(`RELEASE ${name}`);
          throw err;
        } finally {
          depth--;
        }
      }
      raw.exec('BEGIN IMMEDIATE');
      depth++;
      try {
        const result = fn();
        if (result && typeof result.then === 'function') throw new Error('db.tx callbacks must be synchronous');
        raw.exec('COMMIT');
        return result;
      } catch (err) {
        try {
          raw.exec('ROLLBACK');
        } catch {
          /* already rolled back */
        }
        throw err;
      } finally {
        depth--;
      }
    },
    get isOpen() {
      return !closed;
    },
    close() {
      if (closed) return;
      closed = true;
      cache.clear();
      try {
        raw.exec('PRAGMA optimize');
      } catch {
        /* best effort */
      }
      raw.close();
    },
  };
  return db;
}

function schemaVersion(db) {
  const exists = db.get("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'schema_version'");
  if (!exists) return 0;
  return db.get('SELECT COALESCE(MAX(version), 0) AS v FROM schema_version').v;
}

/**
 * Applies pending migrations. `beforeMigrate(fromVersion)` runs first when an existing database
 * needs upgrading (used to take a safety backup).
 */
function migrate(db, { beforeMigrate } = {}) {
  db.exec(
    'CREATE TABLE IF NOT EXISTS schema_version (version INTEGER PRIMARY KEY, name TEXT NOT NULL, applied_at TEXT NOT NULL)',
  );
  const current = schemaVersion(db);
  if (current > LATEST_VERSION) {
    throw new Error(
      `The database is at schema version ${current}, newer than this code supports (${LATEST_VERSION}). Deploy the newer code.`,
    );
  }
  const pending = MIGRATIONS.filter((m) => m.version > current);
  if (!pending.length) return { from: current, to: current, applied: [] };
  if (current > 0 && beforeMigrate) beforeMigrate(current, db);
  for (const m of pending) {
    db.tx(() => {
      db.exec(m.sql);
      db.run('INSERT INTO schema_version (version, name, applied_at) VALUES (?, ?, ?)', m.version, m.name, new Date().toISOString());
    });
  }
  return { from: current, to: LATEST_VERSION, applied: pending.map((m) => m.version) };
}

function openDatabase(file, { beforeMigrate } = {}) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const raw = new DatabaseSync(file);
  const db = wrap(raw, file);
  try {
    db.get('PRAGMA journal_mode = WAL');
    db.exec('PRAGMA synchronous = FULL');
    db.exec('PRAGMA foreign_keys = ON');
    db.exec('PRAGMA busy_timeout = 5000');
    try {
      fs.chmodSync(file, 0o600);
    } catch {
      /* not fatal on filesystems without modes */
    }
    db.migration = migrate(db, { beforeMigrate });
  } catch (err) {
    db.close();
    throw err;
  }
  return db;
}

module.exports = { openDatabase, migrate, schemaVersion, MIGRATIONS, LATEST_VERSION };
