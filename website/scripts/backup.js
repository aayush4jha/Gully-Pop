#!/usr/bin/env node
'use strict';
/*
 * npm run backup  ->  writes DATA_DIR/backups/gullypop-YYYYMMDD-HHMM.db now (safe while the store runs)
 * and removes routine backups beyond BACKUP_KEEP (default 14). Prints the file path.
 */
const path = require('path');
const fs = require('fs');
const { cliEnv, fail } = require('../lib/cli');
const { openDatabase } = require('../lib/db');
const { backupNow, pruneBackups } = require('../lib/backup');
const { intEnv } = require('../lib/env');

const { env, dataDir, backupDir } = cliEnv();
const dbFile = path.join(dataDir, 'gullypop.db');
if (!fs.existsSync(dbFile)) fail(`No database at ${dbFile}. Start the server once first (or check DATA_DIR).`);
const db = openDatabase(dbFile);
try {
  const file = backupNow(db, backupDir);
  const removed = pruneBackups(backupDir, intEnv(env, 'BACKUP_KEEP', 14, { min: 1 }));
  const size = (fs.statSync(file).size / 1024).toFixed(0);
  console.log(`Backup written: ${file} (${size} KB)${removed.length ? `; removed ${removed.length} old backup(s)` : ''}`);
  console.log('Copy it off this server, and keep DATA_KEY backed up separately: the backup is unreadable without it.');
} finally {
  db.close();
}
