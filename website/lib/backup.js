'use strict';
/*
 * Database backups with VACUUM INTO: a consistent, compacted copy taken while the store keeps running.
 * Files: <dir>/gullypop-YYYYMMDD-HHMM.db (India time). Customer data inside stays encrypted, so a backup
 * is useless without DATA_KEY: back the key up separately.
 */
const fs = require('fs');
const path = require('path');
const { istDate } = require('./ids');

const DAY_MS = 24 * 60 * 60 * 1000;
const ROUTINE_RE = /^gullypop-\d{8}-\d{4}(-\d+)?\.db$/;

function stamp(ms) {
  const t = istDate(ms).toISOString(); // 2026-11-05T14:03:...
  return `${t.slice(0, 4)}${t.slice(5, 7)}${t.slice(8, 10)}-${t.slice(11, 13)}${t.slice(14, 16)}`;
}

/** Writes a backup now and returns its path. */
function backupNow(db, dir, { prefix = 'gullypop', now = Date.now() } = {}) {
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  const base = `${prefix}-${stamp(now)}`;
  let file = path.join(dir, `${base}.db`);
  for (let i = 2; fs.existsSync(file); i++) file = path.join(dir, `${base}-${i}.db`);
  db.exec(`VACUUM INTO '${file.replace(/'/g, "''")}'`);
  try {
    fs.chmodSync(file, 0o600);
  } catch {
    /* best effort */
  }
  return file;
}

/** Routine backups (not pre-migration ones), newest first. */
function listBackups(dir) {
  let names;
  try {
    names = fs.readdirSync(dir);
  } catch {
    return [];
  }
  return names
    .filter((n) => ROUTINE_RE.test(n))
    .map((n) => {
      const file = path.join(dir, n);
      const st = fs.statSync(file);
      return { file, name: n, mtimeMs: st.mtimeMs, size: st.size };
    })
    .sort((a, b) => b.mtimeMs - a.mtimeMs || b.name.localeCompare(a.name));
}

function pruneBackups(dir, keep) {
  if (!(keep > 0)) return [];
  const removed = [];
  for (const b of listBackups(dir).slice(keep)) {
    fs.unlinkSync(b.file);
    removed.push(b.name);
  }
  return removed;
}

function lastBackupMs(dir) {
  const [latest] = listBackups(dir);
  return latest ? latest.mtimeMs : 0;
}

/** Daily automatic backups: one at startup if the newest is over 24 h old, then checked hourly. */
function createBackupScheduler({ db, dir, keep = 14, log = () => {}, warn = () => {}, intervalMs = 60 * 60 * 1000 }) {
  let timer = null;
  function run() {
    try {
      const file = backupNow(db, dir);
      const removed = pruneBackups(dir, keep);
      log(`[backup] wrote ${path.basename(file)}${removed.length ? `, removed ${removed.length} old` : ''}`);
      return file;
    } catch (err) {
      warn(`[backup] FAILED: ${err.message}`);
      return null;
    }
  }
  function check() {
    if (!db.isOpen) return null;
    if (Date.now() - lastBackupMs(dir) >= DAY_MS) return run();
    return null;
  }
  return {
    start() {
      const file = check();
      timer = setInterval(check, intervalMs);
      timer.unref();
      return file;
    },
    stop() {
      if (timer) clearInterval(timer);
      timer = null;
    },
    runNow: run,
  };
}

module.exports = { backupNow, listBackups, pruneBackups, lastBackupMs, createBackupScheduler };
