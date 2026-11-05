'use strict';
/* Admin authentication primitives: scrypt password hashes, password policy, tokens, setup codes. */
const crypto = require('crypto');

const SCRYPT = { N: 2 ** 15, r: 8, p: 1, keylen: 64, saltlen: 16 };
const SCRYPT_MAXMEM = 128 * 1024 * 1024;
const PASSWORD_MIN = 12;
const PASSWORD_MAX = 200;

function scrypt(password, salt, { N, r, p, keylen }) {
  return new Promise((resolve, reject) => {
    crypto.scrypt(String(password).normalize('NFKC'), salt, keylen, { N, r, p, maxmem: SCRYPT_MAXMEM }, (err, key) =>
      err ? reject(err) : resolve(key),
    );
  });
}

/** "scrypt$N=32768,r=8,p=1$<salt b64>$<hash b64>" */
async function hashPassword(password) {
  const salt = crypto.randomBytes(SCRYPT.saltlen);
  const key = await scrypt(password, salt, SCRYPT);
  return `scrypt$N=${SCRYPT.N},r=${SCRYPT.r},p=${SCRYPT.p}$${salt.toString('base64')}$${key.toString('base64')}`;
}

function parseHash(stored) {
  const m = /^scrypt\$N=(\d+),r=(\d+),p=(\d+)\$([A-Za-z0-9+/=]+)\$([A-Za-z0-9+/=]+)$/.exec(String(stored || ''));
  if (!m) return null;
  const hash = Buffer.from(m[5], 'base64');
  return { N: Number(m[1]), r: Number(m[2]), p: Number(m[3]), salt: Buffer.from(m[4], 'base64'), hash, keylen: hash.length };
}

async function verifyPassword(password, stored) {
  const parsed = parseHash(stored);
  if (!parsed || typeof password !== 'string') return false;
  const key = await scrypt(password, parsed.salt, parsed);
  return key.length === parsed.hash.length && crypto.timingSafeEqual(key, parsed.hash);
}

/* A short list of very common passwords that are 12+ characters (shorter ones fail the length rule). */
const COMMON_PASSWORDS = new Set(
  [
    'password1234', 'password12345', 'password123456', 'passwordpassword', 'password@123', 'password@1234',
    'p@ssw0rd1234', 'p@ssword1234', 'pa55word1234', 'qwerty123456', 'qwertyuiop12', 'qwertyuiopasdf',
    'qwertyuiop123', '1q2w3e4r5t6y', '1qaz2wsx3edc', 'zaq12wsxcde3', 'zaq1zaq1zaq1', 'asdfghjkl123',
    '123456789012', '1234567890123', '12345678901234', '123412341234', '123123123123', '111111111111',
    '000000000000', '121212121212', '987654321098', 'abcdefghijkl', 'abcd12345678', 'abc123abc123',
    'abcdef123456', 'iloveyou1234', 'iloveyou12345', 'welcome12345', 'welcome@1234', 'letmein12345',
    'changeme1234', 'changeme12345', 'administrator', 'administrator1', 'admin1234567', 'admin@123456',
    'adminadmin123', 'superman1234', 'batman123456', 'football1234', 'baseball1234', 'princess1234',
    'sunshine1234', 'monkey123456', 'dragon123456', 'trustno1trustno1', 'starwars1234', 'whatever1234',
    'india@123456', 'india1234567', 'bharat123456', 'jaihind12345', 'mumbai123456', 'delhi1234567',
    'cricket12345', 'sachin123456', 'qwerty@12345', 'computer1234', 'internet1234', 'secret123456',
    'master123456', 'shadow123456', 'michael12345', 'jennifer1234', 'hello1234567', 'helloworld12',
    'freedom12345', 'thomas123456', 'charlie12345', 'samsung12345', 'google123456', 'facebook1234',
    'myp@ssword12', 'mypassword12', 'mypassword123', 'letmeinplease', 'opensesame12', 'default12345',
  ].map((p) => p.toLowerCase()),
);

/** Returns a list of problems (empty when the password is acceptable). */
function passwordProblems(password, email) {
  const problems = [];
  if (typeof password !== 'string' || password.length < PASSWORD_MIN) {
    problems.push(`Use at least ${PASSWORD_MIN} characters.`);
    return problems;
  }
  if (password.length > PASSWORD_MAX) problems.push(`Use at most ${PASSWORD_MAX} characters.`);
  const lower = password.toLowerCase();
  const local = String(email || '').toLowerCase().split('@')[0].trim();
  if (local && local.length >= 3 && lower.includes(local)) problems.push('Don’t use your email name in the password.');
  if (COMMON_PASSWORDS.has(lower) || lower.replace(/[^a-z0-9]/g, '').includes('gullypop')) {
    problems.push('That password is too common or too easy to guess.');
  } else if (new Set(lower).size < 5) {
    problems.push('Use more variety: that password repeats too few characters.');
  }
  return problems;
}

const PASSWORD_RULES = [
  `At least ${PASSWORD_MIN} characters (a few random words work well)`,
  'Not your email name',
  'Not a common password or the store name',
];

function sha256hex(s) {
  return crypto.createHash('sha256').update(String(s)).digest('hex');
}

/** Constant-time comparison of two strings of any length. */
function safeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const ha = crypto.createHash('sha256').update(a).digest();
  const hb = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(ha, hb) && a.length === b.length;
}

const randomToken = (bytes = 32) => crypto.randomBytes(bytes).toString('base64url');

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function newSetupCode(length = 10) {
  let s = '';
  for (let i = 0; i < length; i++) s += CODE_ALPHABET[crypto.randomInt(CODE_ALPHABET.length)];
  return s;
}
const normalizeSetupCode = (s) => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const formatSetupCode = (s) => `${s.slice(0, 5)}-${s.slice(5)}`;

module.exports = {
  SCRYPT,
  hashPassword,
  verifyPassword,
  passwordProblems,
  PASSWORD_RULES,
  PASSWORD_MIN,
  sha256hex,
  safeEqual,
  randomToken,
  newSetupCode,
  normalizeSetupCode,
  formatSetupCode,
};
