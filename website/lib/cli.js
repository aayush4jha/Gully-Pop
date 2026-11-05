'use strict';
/* Shared helpers for the npm CLI scripts: environment, store access, prompts (hidden for passwords). */
const path = require('path');
const readline = require('readline');
const { loadEnvFile, dataDirFrom } = require('./env');
const { openStore } = require('./bootstrap');

const ROOT = path.join(__dirname, '..');

function cliEnv() {
  loadEnvFile(path.join(ROOT, '.env'));
  const env = process.env;
  const dataDir = dataDirFrom(env, ROOT);
  return {
    env,
    rootDir: ROOT,
    dataDir,
    catalogDir: path.resolve(env.CATALOG_DIR || path.join(ROOT, 'data')),
    backupDir: path.resolve(env.BACKUP_DIR || path.join(dataDir, 'backups')),
  };
}

function openCliStore({ imports = true } = {}) {
  const c = cliEnv();
  if (!c.env.DATA_KEY) fail('DATA_KEY is not set (put it in .env or the environment). Run `npm run gen-key` for a new store.');
  return { ...c, ...openStore({ ...c, imports, log: (m) => console.log(m), warn: (m) => console.warn(m) }) };
}

function fail(message, code = 1) {
  console.error(`\nError: ${message}\n`);
  process.exit(code);
}

/** Prompts on a TTY (passwords hidden) or reads lines from piped stdin (for scripting). */
function createPrompter() {
  const stdin = process.stdin;
  if (!stdin.isTTY) {
    const rl = readline.createInterface({ input: stdin, terminal: false });
    const lines = [];
    const waiters = [];
    let closed = false;
    rl.on('line', (l) => (waiters.length ? waiters.shift()(l) : lines.push(l)));
    rl.on('close', () => {
      closed = true;
      while (waiters.length) waiters.shift()(null);
    });
    const next = () =>
      lines.length ? Promise.resolve(lines.shift()) : closed ? Promise.resolve(null) : new Promise((r) => waiters.push(r));
    const ask = async (q) => {
      process.stdout.write(q);
      const v = await next();
      process.stdout.write('\n');
      if (v === null) fail('Input ended before all questions were answered.');
      return v;
    };
    return { ask, askHidden: ask, close: () => rl.close() };
  }
  const readLine = (q, hidden) =>
    new Promise((resolve) => {
      process.stdout.write(q);
      stdin.setRawMode(true);
      stdin.resume();
      stdin.setEncoding('utf8');
      let buf = '';
      const onData = (chunk) => {
        for (const ch of chunk) {
          if (ch === '\r' || ch === '\n') {
            stdin.setRawMode(false);
            stdin.pause();
            stdin.removeListener('data', onData);
            process.stdout.write('\n');
            resolve(buf);
            return;
          }
          if (ch === '\u0003') {
            stdin.setRawMode(false);
            process.stdout.write('\n');
            process.exit(130);
          }
          if (ch === '\u007f' || ch === '\b') {
            if (buf.length) {
              buf = buf.slice(0, -1);
              if (!hidden) process.stdout.write('\b \b');
            }
            continue;
          }
          if (ch < ' ') continue;
          buf += ch;
          if (!hidden) process.stdout.write(ch);
        }
      };
      stdin.on('data', onData);
    });
  return { ask: (q) => readLine(q, false), askHidden: (q) => readLine(q, true), close() {} };
}

module.exports = { ROOT, cliEnv, openCliStore, createPrompter, fail };
