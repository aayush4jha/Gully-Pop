#!/usr/bin/env node
'use strict';
/*
 * Key rotation. Steps (see README "Rotating DATA_KEY"):
 *   1. npm run gen-key                         -> new key
 *   2. set DATA_KEY=<new> and DATA_KEY_OLD=<current>, restart the server (it reads both)
 *   3. npm run rotate-key                      -> re-encrypts everything with DATA_KEY (backup taken first)
 *   4. remove DATA_KEY_OLD and restart
 */
const path = require('path');
const { openCliStore, fail } = require('../lib/cli');
const { backupNow } = require('../lib/backup');

const store = openCliStore({ imports: false });
try {
  if (!store.env.DATA_KEY_OLD) {
    if (!store.keyStatus.needsRotation) {
      console.log(
        'Nothing to rotate: all data already uses DATA_KEY.\n\nTo rotate: run `npm run gen-key`, set DATA_KEY to the new key and\n' +
          'DATA_KEY_OLD to the current one, restart the server, then run this again.',
      );
      process.exitCode = 0;
    } else {
      fail('Some data uses an older key. Set that key as DATA_KEY_OLD and run again.');
    }
  } else {
    const file = backupNow(store.db, store.backupDir, { prefix: 'pre-rotation' });
    console.log(`Backup taken first: ${path.basename(file)} (readable with the OLD key)`);
    const counts = store.repo.reencryptAll();
    console.log(`Re-encrypted ${counts.orders} orders, ${counts.subscribers} subscribers and ${counts.messages} messages with DATA_KEY.`);
    console.log('Now remove DATA_KEY_OLD from the environment and restart the server.');
    console.log('Keep the old key until you no longer need backups taken before this rotation.');
  }
} finally {
  store.db.close();
}
