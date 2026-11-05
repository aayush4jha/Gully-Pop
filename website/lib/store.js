'use strict';
/*
 * File persistence.
 *   <dataDir>/orders/<id>.json   one file per order, written atomically (temp file + fsync + rename)
 *   <dataDir>/subscribers.jsonl  one JSON object per line
 *   <dataDir>/messages.jsonl     one JSON object per line
 * Writes to the same order/file are serialised with an in-process lock, so a webhook and a
 * browser verify call landing at the same moment can't overwrite each other.
 * Run a single server process per data directory.
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ID_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'; // no 0/O, 1/I
const ORDER_ID_RE = /^GP-\d{6}-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{4}$/;
const IST_OFFSET_MS = 330 * 60 * 1000;

function istDate(d = new Date()) {
  return new Date(new Date(d).getTime() + IST_OFFSET_MS);
}

/** "YYYY-MM-DD" in India time. */
function istDayKey(d = new Date()) {
  return istDate(d).toISOString().slice(0, 10);
}

function newOrderId(now = new Date()) {
  const t = istDate(now);
  const ymd =
    String(t.getUTCFullYear() % 100).padStart(2, '0') +
    String(t.getUTCMonth() + 1).padStart(2, '0') +
    String(t.getUTCDate()).padStart(2, '0');
  let suffix = '';
  for (let i = 0; i < 4; i++) suffix += ID_ALPHABET[crypto.randomInt(ID_ALPHABET.length)];
  return `GP-${ymd}-${suffix}`;
}

/** 24 url-safe random characters. */
function newAccessKey() {
  return crypto.randomBytes(18).toString('base64url');
}

function createStore(dataDir) {
  const ordersDir = path.join(dataDir, 'orders');
  const subscribersFile = path.join(dataDir, 'subscribers.jsonl');
  const messagesFile = path.join(dataDir, 'messages.jsonl');
  const locks = new Map();

  function withLock(key, fn) {
    const prev = locks.get(key) || Promise.resolve();
    const run = prev.then(() => fn());
    const tail = run.catch(() => {});
    locks.set(key, tail);
    tail.then(() => {
      if (locks.get(key) === tail) locks.delete(key);
    });
    return run;
  }

  async function writeJsonAtomic(file, data) {
    await fs.promises.mkdir(path.dirname(file), { recursive: true });
    const tmp = `${file}.${process.pid}.${crypto.randomBytes(6).toString('hex')}.tmp`;
    try {
      const fh = await fs.promises.open(tmp, 'w', 0o640);
      try {
        await fh.writeFile(JSON.stringify(data, null, 2) + '\n', 'utf8');
        await fh.sync();
      } finally {
        await fh.close();
      }
      await fs.promises.rename(tmp, file);
    } catch (err) {
      await fs.promises.unlink(tmp).catch(() => {});
      throw err;
    }
  }

  function orderFile(id) {
    return typeof id === 'string' && ORDER_ID_RE.test(id) ? path.join(ordersDir, `${id}.json`) : null;
  }

  async function readOrderFile(file) {
    try {
      return JSON.parse(await fs.promises.readFile(file, 'utf8'));
    } catch (err) {
      if (err.code === 'ENOENT') return null;
      throw err;
    }
  }

  async function getOrder(id) {
    const file = orderFile(id);
    return file ? readOrderFile(file) : null;
  }

  /** build(id) returns the order object to save; the id is guaranteed unused. */
  function createOrder(build) {
    return withLock('orders:create', async () => {
      await fs.promises.mkdir(ordersDir, { recursive: true });
      let id;
      for (let attempt = 0; ; attempt++) {
        id = newOrderId();
        if (!fs.existsSync(orderFile(id))) break;
        if (attempt > 50) throw new Error('Could not allocate an order id');
      }
      const order = build(id);
      await writeJsonAtomic(orderFile(id), order);
      return order;
    });
  }

  /**
   * Read-modify-write under a lock. mutate(order) changes the order in place and returns
   * false to skip the write. Resolves to the (possibly updated) order, or null if missing.
   */
  function updateOrder(id, mutate) {
    const file = orderFile(id);
    if (!file) return Promise.resolve(null);
    return withLock(`order:${id}`, async () => {
      const order = await readOrderFile(file);
      if (!order) return null;
      const changed = await mutate(order);
      if (changed !== false) await writeJsonAtomic(file, order);
      return order;
    });
  }

  /** All orders, newest first. Unreadable files are skipped (and reported). */
  async function listOrders() {
    let names;
    try {
      names = await fs.promises.readdir(ordersDir);
    } catch (err) {
      if (err.code === 'ENOENT') return [];
      throw err;
    }
    const ids = names.filter((n) => n.endsWith('.json')).map((n) => n.slice(0, -5)).filter((id) => ORDER_ID_RE.test(id));
    const orders = await Promise.all(
      ids.map((id) =>
        readOrderFile(orderFile(id)).catch((err) => {
          console.error(`[store] skipping unreadable order ${id}: ${err.message}`);
          return null;
        }),
      ),
    );
    return orders
      .filter(Boolean)
      .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)) || String(b.id).localeCompare(String(a.id)));
  }

  async function findOrderByRazorpayOrderId(razorpayOrderId) {
    if (!razorpayOrderId) return null;
    const orders = await listOrders();
    return orders.find((o) => o.payment && o.payment.razorpayOrderId === razorpayOrderId) || null;
  }

  async function readJsonl(file) {
    let text;
    try {
      text = await fs.promises.readFile(file, 'utf8');
    } catch (err) {
      if (err.code === 'ENOENT') return [];
      throw err;
    }
    const out = [];
    for (const line of text.split('\n')) {
      if (!line.trim()) continue;
      try {
        out.push(JSON.parse(line));
      } catch {
        /* skip a damaged line */
      }
    }
    return out;
  }

  async function appendJsonl(file, record) {
    await fs.promises.mkdir(path.dirname(file), { recursive: true });
    await fs.promises.appendFile(file, JSON.stringify(record) + '\n', { encoding: 'utf8', mode: 0o640 });
  }

  /** Resolves to { added: boolean }. Emails are compared case-insensitively. */
  function addSubscriber(email, extra = {}) {
    return withLock('subscribers', async () => {
      const norm = String(email).trim().toLowerCase();
      const existing = await readJsonl(subscribersFile);
      if (existing.some((s) => String(s.email).toLowerCase() === norm)) return { added: false };
      await appendJsonl(subscribersFile, { ...extra, email: norm, at: new Date().toISOString() });
      return { added: true };
    });
  }

  async function listSubscribers() {
    return (await readJsonl(subscribersFile)).reverse();
  }

  function addMessage(message) {
    return withLock('messages', async () => {
      const record = { ...message, id: crypto.randomBytes(6).toString('hex'), at: new Date().toISOString() };
      await appendJsonl(messagesFile, record);
      return record;
    });
  }

  async function listMessages() {
    return (await readJsonl(messagesFile)).reverse();
  }

  return {
    dataDir,
    ordersDir,
    getOrder,
    createOrder,
    updateOrder,
    listOrders,
    findOrderByRazorpayOrderId,
    addSubscriber,
    listSubscribers,
    addMessage,
    listMessages,
  };
}

module.exports = { createStore, ORDER_ID_RE, newOrderId, newAccessKey, istDayKey, istDate };
