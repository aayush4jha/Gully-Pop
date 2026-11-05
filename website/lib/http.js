'use strict';
/* Small HTTP helpers shared by the public and admin APIs. */

const BODY_LIMIT = 32 * 1024;
const BODY_HARD_CAP = 1024 * 1024;

class HttpError extends Error {
  constructor(status, code, message, extra, headers) {
    super(message);
    this.status = status;
    this.code = code;
    this.extra = extra || null;
    this.headers = headers || null;
  }
}

function sendJson(res, status, data, headers) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Robots-Tag': 'noindex',
    'Content-Length': Buffer.byteLength(body),
    ...(headers || {}),
  });
  res.end(body);
}

function sendText(req, res, status, text, headers) {
  res.writeHead(status, {
    'Content-Type': 'text/plain; charset=utf-8',
    'Content-Length': Buffer.byteLength(text),
    'Cache-Control': 'no-cache',
    ...(headers || {}),
  });
  res.end(req.method === 'HEAD' ? undefined : text);
}

function validationError(fields, extra) {
  return new HttpError(400, 'validation', 'Please check the highlighted fields.', { fields, ...(extra || {}) });
}

/** Reads the raw body; 413 above `limit` (keeps draining up to a hard cap so the response can be read). */
function readBody(req, limit = BODY_LIMIT) {
  return new Promise((resolve, reject) => {
    const tooBig = (close) =>
      new HttpError(413, 'payload_too_large', 'Request body is too large (32 KB max).', null, close ? { Connection: 'close' } : null);
    const declared = Number(req.headers['content-length']);
    if (Number.isFinite(declared) && declared > BODY_HARD_CAP) return reject(tooBig(true));
    const chunks = [];
    let size = 0;
    let done = false;
    req.on('data', (chunk) => {
      if (done) return;
      size += chunk.length;
      if (size > limit) {
        chunks.length = 0;
        if (size > BODY_HARD_CAP) {
          done = true;
          reject(tooBig(true));
        }
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (done) return;
      done = true;
      if (size > limit) reject(tooBig(false));
      else resolve(Buffer.concat(chunks));
    });
    req.on('error', (err) => {
      if (done) return;
      done = true;
      reject(err);
    });
    req.on('close', () => {
      if (done) return;
      done = true;
      reject(new HttpError(400, 'aborted', 'Request was interrupted.'));
    });
  });
}

function isJsonContentType(header) {
  const type = String(header || '').split(';')[0].trim().toLowerCase();
  return type === 'application/json' || /^application\/[a-z0-9.+-]+\+json$/.test(type);
}

function parseJson(raw) {
  if (!raw.length) return {};
  let data;
  try {
    data = JSON.parse(raw.toString('utf8'));
  } catch {
    throw new HttpError(400, 'bad_json', 'Request body must be valid JSON.');
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new HttpError(400, 'bad_json', 'Request body must be a JSON object.');
  }
  return data;
}

function parseCookies(header) {
  const out = new Map();
  for (const part of String(header || '').split(';')) {
    const i = part.indexOf('=');
    if (i <= 0) continue;
    const name = part.slice(0, i).trim();
    let value = part.slice(i + 1).trim();
    if (value.startsWith('"') && value.endsWith('"')) value = value.slice(1, -1);
    if (!out.has(name)) out.set(name, value);
  }
  return out;
}

function serializeCookie(name, value, { maxAge, secure, httpOnly = true, sameSite = 'Strict', path = '/' } = {}) {
  const parts = [`${name}=${value}`, `Path=${path}`];
  if (maxAge !== undefined) parts.push(`Max-Age=${Math.max(0, Math.floor(maxAge))}`);
  if (httpOnly) parts.push('HttpOnly');
  if (secure) parts.push('Secure');
  if (sameSite) parts.push(`SameSite=${sameSite}`);
  return parts.join('; ');
}

function csvCell(v) {
  if (v === null || v === undefined) return '';
  let s = String(v);
  if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = "'" + s;
  if (/[",\r\n]/.test(s)) s = '"' + s.replace(/"/g, '""') + '"';
  return s;
}

module.exports = {
  BODY_LIMIT,
  HttpError,
  sendJson,
  sendText,
  validationError,
  readBody,
  isJsonContentType,
  parseJson,
  parseCookies,
  serializeCookie,
  csvCell,
};
