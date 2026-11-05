#!/usr/bin/env node
'use strict';
/*
 * Admin account tools for someone with access to the server:
 *   npm run admin:create                  create an owner account (add -- --staff for a staff account)
 *   npm run admin:reset-password          set a new password for an existing admin (also unlocks it
 *                                         and signs out all of its sessions)
 * Passwords are typed hidden and never printed or logged.
 */
const { openCliStore, createPrompter, fail } = require('../lib/cli');
const auth = require('../lib/auth');
const { normalizeEmail, cleanText } = require('../lib/validate');

const CLI_ACTOR = { id: null, email: 'cli (server console)' };

async function askPassword(p, email) {
  console.log(`\nPassword rules: ${auth.PASSWORD_RULES.join('; ')}.`);
  for (let attempt = 0; attempt < 3; attempt++) {
    const pw = await p.askHidden('New password: ');
    const problems = auth.passwordProblems(pw, email);
    if (problems.length) {
      console.log(`  ${problems.join(' ')}`);
      continue;
    }
    const again = await p.askHidden('Repeat the password: ');
    if (again !== pw) {
      console.log('  The passwords don’t match.');
      continue;
    }
    return pw;
  }
  fail('No acceptable password entered.');
}

async function create(store, p, role) {
  const email = normalizeEmail(await p.ask('Email: '));
  if (!email) fail('That is not a valid email address.');
  if (store.repo.getAdminByEmail(email)) fail('An admin with that email already exists. Use admin:reset-password instead.');
  const name = cleanText(await p.ask('Display name: '));
  if (!name || name.length > 60) fail('Enter a name of 1–60 characters.');
  const password = await askPassword(p, email);
  const passwordHash = await auth.hashPassword(password);
  store.repo.insertAdmin({ email, name, role, passwordHash });
  store.repo.audit({ admin: CLI_ACTOR, action: 'admin.created', target: email, detail: { role, via: 'cli' } });
  console.log(`\nCreated ${role} account for ${email}. Sign in at /admin.`);
}

async function resetPassword(store, p) {
  const email = normalizeEmail(await p.ask('Email of the admin account: '));
  const admin = email && store.repo.getAdminByEmail(email);
  if (!admin) fail('No admin account has that email.');
  const password = await askPassword(p, admin.email);
  const passwordHash = await auth.hashPassword(password);
  const signedOut = store.db.tx(() => {
    store.repo.updateAdmin(admin.id, { passwordHash, unlock: true });
    return store.repo.deleteOtherSessions(admin.id, '');
  });
  store.repo.audit({ admin: CLI_ACTOR, action: 'password.reset', target: admin.email, detail: { via: 'cli', sessionsSignedOut: signedOut } });
  console.log(`\nPassword updated for ${admin.email}. The account is unlocked and ${signedOut} session(s) were signed out.`);
}

async function main() {
  const cmd = process.argv[2];
  if (cmd !== 'create' && cmd !== 'reset-password') {
    fail('Usage: node scripts/admin.js create [--staff] | reset-password');
  }
  const store = openCliStore();
  const p = createPrompter();
  try {
    if (cmd === 'create') await create(store, p, process.argv.includes('--staff') ? 'staff' : 'owner');
    else await resetPassword(store, p);
  } finally {
    p.close();
    store.db.close();
  }
}

main().catch((err) => fail(err.message));
