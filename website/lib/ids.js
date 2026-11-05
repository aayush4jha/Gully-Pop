'use strict';
/* Order ids and India-time date helpers. */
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

/** UTC ISO timestamp of the most recent India-time midnight at or before `ms`. */
function istMidnightIso(ms = Date.now()) {
  const t = istDate(ms);
  t.setUTCHours(0, 0, 0, 0);
  return new Date(t.getTime() - IST_OFFSET_MS).toISOString();
}

/** "2026-11-05 14:03" in India time. */
function fmtIst(iso) {
  if (!iso) return '';
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return '';
  return istDate(new Date(t)).toISOString().slice(0, 16).replace('T', ' ');
}

function newOrderId(ms = Date.now()) {
  const t = istDate(ms);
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

module.exports = { ORDER_ID_RE, istDate, istDayKey, istMidnightIso, fmtIst, newOrderId, newAccessKey };
