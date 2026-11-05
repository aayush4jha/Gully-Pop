'use strict';
/* Environment helpers: .env loading, DATA_KEY resolution, typed env readers. */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

/** Tiny .env parser (later lines win, like dotenv). Never overrides variables that are already set. */
function loadEnvFile(file, target = process.env) {
  let text;
  try {
    text = fs.readFileSync(file, 'utf8');
  } catch {
    return false;
  }
  const parsed = {};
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
    parsed[key] = value;
  }
  for (const [key, value] of Object.entries(parsed)) if (target[key] === undefined) target[key] = value;
  return true;
}

function generateDataKey() {
  return crypto.randomBytes(32).toString('base64');
}

function isProduction(env) {
  return String(env.NODE_ENV || '').toLowerCase() === 'production';
}

function dataDirFrom(env, rootDir) {
  return path.resolve(env.DATA_DIR || path.join(rootDir, 'data'));
}

/**
 * Makes sure env.DATA_KEY is set before the store opens.
 * - production: never generates; throws if missing.
 * - development: generates one into .env when there is no database yet.
 *   If a database already exists, a missing key is an error (a new key could not read the old data).
 */
function ensureDataKey(env, { rootDir, envFile, warn = console.warn }) {
  if (env.DATA_KEY) return { generated: false };
  const dbFile = path.join(dataDirFrom(env, rootDir), 'gullypop.db');
  if (isProduction(env)) {
    throw new Error(
      'DATA_KEY is not set. In production the server refuses to start without it. ' +
        'Set DATA_KEY to the key this database was created with (or run `npm run gen-key` for a brand-new store).',
    );
  }
  if (fs.existsSync(dbFile)) {
    throw new Error(
      `DATA_KEY is not set, but ${dbFile} already exists. Put the original DATA_KEY back in .env; ` +
        'a new key could not read the customer data already stored.',
    );
  }
  const key = generateDataKey();
  let existing = '';
  try {
    existing = fs.readFileSync(envFile, 'utf8');
  } catch {
    /* no .env yet */
  }
  if (/^DATA_KEY=[ \t]*$/m.test(existing)) {
    fs.writeFileSync(envFile, existing.replace(/^DATA_KEY=[ \t]*$/m, `DATA_KEY=${key}`), { mode: 0o600 });
  } else {
    const block =
      '\n# Generated automatically for local development on ' +
      new Date().toISOString().slice(0, 10) +
      '.\n# Back it up: without it the customer data in the database cannot be read.\nDATA_KEY=' +
      key +
      '\n';
    fs.appendFileSync(envFile, block, { mode: 0o600 });
  }
  env.DATA_KEY = key;
  const bar = '!'.repeat(78);
  warn(
    `\n${bar}\n  DATA_KEY was missing, so a new one was generated and saved to ${envFile}\n` +
      '  This is fine for local development. Back it up: losing it means losing access\n' +
      '  to customer data. In production set DATA_KEY yourself (npm run gen-key).\n' +
      `${bar}\n`,
  );
  return { generated: true };
}

function intEnv(env, name, fallback, { min = 0 } = {}) {
  const n = parseInt(env[name], 10);
  return Number.isFinite(n) && n >= min ? n : fallback;
}

module.exports = { loadEnvFile, generateDataKey, ensureDataKey, isProduction, dataDirFrom, intEnv };
