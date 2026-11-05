'use strict';
/*
 * Customer-data encryption at rest.
 *   - AES-256-GCM, random 12-byte IV per value, 16-byte tag, optional AAD (binds a value to its column/row).
 *   - Stored format: "v1.<kid>.<iv>.<tag>.<ciphertext>" (base64url parts). <kid> identifies the key,
 *     so values written with DATA_KEY_OLD can still be read during a key rotation.
 *   - Blind indexes: HMAC-SHA256 with a separate key (HKDF from DATA_KEY), for exact-match lookups
 *     on normalised phone numbers and lowercased emails without storing them in plaintext.
 */
const crypto = require('crypto');

const FORMAT = 'v1';

class KeyError extends Error {}

function parseKey(value, name = 'DATA_KEY') {
  if (!value) return null;
  const s = String(value).trim();
  const buf = Buffer.from(s.replace(/-/g, '+').replace(/_/g, '/'), 'base64');
  if (buf.length !== 32) {
    throw new KeyError(`${name} must be 32 random bytes encoded as base64 (run \`npm run gen-key\`).`);
  }
  return buf;
}

function hkdf(master, info, length = 32) {
  return Buffer.from(crypto.hkdfSync('sha256', master, Buffer.alloc(0), Buffer.from(info, 'utf8'), length));
}

function deriveKeys(master) {
  return {
    enc: hkdf(master, 'gullypop/enc/v1'),
    bidx: hkdf(master, 'gullypop/blind-index/v1'),
    kid: hkdf(master, 'gullypop/key-id/v1', 6).toString('hex'),
  };
}

const b64 = (buf) => buf.toString('base64url');
const unb64 = (s) => Buffer.from(s, 'base64url');

function createVault({ key, oldKey } = {}) {
  const master = parseKey(key, 'DATA_KEY');
  if (!master) throw new KeyError('DATA_KEY is not set.');
  const primary = deriveKeys(master);
  const old = oldKey ? deriveKeys(parseKey(oldKey, 'DATA_KEY_OLD')) : null;
  if (old && old.kid === primary.kid) throw new KeyError('DATA_KEY_OLD is the same as DATA_KEY.');
  const byKid = new Map([[primary.kid, primary]]);
  if (old) byKid.set(old.kid, old);

  function encrypt(plaintext, aad = '') {
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', primary.enc, iv);
    cipher.setAAD(Buffer.from(aad, 'utf8'));
    const ct = Buffer.concat([cipher.update(String(plaintext), 'utf8'), cipher.final()]);
    return [FORMAT, primary.kid, b64(iv), b64(cipher.getAuthTag()), b64(ct)].join('.');
  }

  function decrypt(token, aad = '') {
    const parts = typeof token === 'string' ? token.split('.') : [];
    if (parts.length !== 5 || parts[0] !== FORMAT) throw new KeyError('Not an encrypted value.');
    const keys = byKid.get(parts[1]);
    if (!keys) {
      throw new KeyError('A value was encrypted with a key that is not configured (check DATA_KEY / DATA_KEY_OLD).');
    }
    const decipher = crypto.createDecipheriv('aes-256-gcm', keys.enc, unb64(parts[2]));
    decipher.setAAD(Buffer.from(aad, 'utf8'));
    decipher.setAuthTag(unb64(parts[3]));
    return Buffer.concat([decipher.update(unb64(parts[4])), decipher.final()]).toString('utf8');
  }

  const encryptJson = (obj, aad) => encrypt(JSON.stringify(obj), aad);
  const decryptJson = (token, aad) => JSON.parse(decrypt(token, aad));

  function blindIndexWith(keys, kind, value) {
    return crypto.createHmac('sha256', keys.bidx).update(`${kind}:${value}`, 'utf8').digest('hex');
  }

  return {
    kid: primary.kid,
    hasOldKey: Boolean(old),
    encrypt,
    decrypt,
    encryptJson,
    decryptJson,
    /** Key id a stored value was written with (null if not a vault value). */
    kidOf(token) {
      const parts = typeof token === 'string' ? token.split('.') : [];
      return parts.length === 5 && parts[0] === FORMAT ? parts[1] : null;
    },
    /** Blind index with the current key (what new rows store). */
    blindIndex: (kind, value) => blindIndexWith(primary, kind, value),
    /** Blind indexes for every configured key: lookups keep working mid-rotation. */
    blindIndexes: (kind, value) => [...byKid.values()].map((k) => blindIndexWith(k, kind, value)),
  };
}

module.exports = { createVault, parseKey, KeyError };
