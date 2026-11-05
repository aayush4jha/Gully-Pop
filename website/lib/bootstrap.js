'use strict';
/* Opens the store: database + migrations, encryption key check, first-run seeding and imports.
   Shared by the server and the CLI scripts so they always use the same code paths. */
const path = require('path');
const { openDatabase } = require('./db');
const { createVault } = require('./vault');
const { createRepo, AAD } = require('./repo');
const { runImports } = require('./importer');
const { backupNow } = require('./backup');

const KEY_CHECK_VALUE = 'gullypop-key-check';

function checkKey(db, vault) {
  const row = db.get("SELECT value FROM meta WHERE key = 'key_check'");
  if (!row) {
    const hasData = db.get('SELECT (SELECT COUNT(*) FROM orders) + (SELECT COUNT(*) FROM subscribers) + (SELECT COUNT(*) FROM messages) AS n').n;
    if (hasData) throw new Error('The database holds customer data but no key check record. Refusing to continue.');
    db.run("INSERT INTO meta (key, value) VALUES ('key_check', ?)", vault.encrypt(KEY_CHECK_VALUE, AAD.keyCheck));
    return { created: true, needsRotation: false };
  }
  let value;
  try {
    value = vault.decrypt(row.value, AAD.keyCheck);
  } catch {
    value = null;
  }
  if (value !== KEY_CHECK_VALUE) {
    throw new Error(
      'DATA_KEY does not match the key this database was created with. Restore the original DATA_KEY ' +
        '(or, during a key rotation, set the old one as DATA_KEY_OLD).',
    );
  }
  return { created: false, needsRotation: vault.kidOf(row.value) !== vault.kid };
}

/**
 * @returns {{ db, vault, repo, dbFile, imported, keyStatus }}
 */
function openStore({ env, dataDir, catalogDir, backupDir, now = Date.now, log = () => {}, warn = () => {}, imports = true }) {
  const vault = createVault({ key: env.DATA_KEY, oldKey: env.DATA_KEY_OLD });
  const dbFile = path.join(dataDir, 'gullypop.db');
  const db = openDatabase(dbFile, {
    beforeMigrate: (fromVersion, openDb) => {
      const file = backupNow(openDb, backupDir || path.join(dataDir, 'backups'), { prefix: `pre-migration-v${fromVersion}` });
      log(`[db] backup before migrating from schema v${fromVersion}: ${path.basename(file)}`);
    },
  });
  try {
    if (db.migration.applied.length) log(`[db] schema migrated to v${db.migration.to}`);
    const keyStatus = checkKey(db, vault);
    const repo = createRepo(db, vault, { now });
    const imported = imports ? runImports({ db, repo, dataDir, catalogDir, log, warn }) : null;
    return { db, vault, repo, dbFile, imported, keyStatus };
  } catch (err) {
    db.close();
    throw err;
  }
}

module.exports = { openStore, checkKey };
