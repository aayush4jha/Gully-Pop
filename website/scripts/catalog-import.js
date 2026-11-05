#!/usr/bin/env node
'use strict';
/*
 * npm run catalog:import  ->  re-applies data/products.json (or CATALOG_DIR/products.json) to the database.
 * The database is the source of truth after the first start; use this when product copy or prices were
 * edited in the JSON file instead of the admin. It takes a backup first, then for each product in the file:
 * updates it in place (keeping whether it's visible), or adds it. Build Your Box is replaced from the file.
 * Products that are only in the database are left alone. Orders, settings and coupons are not touched.
 */
const path = require('path');
const { openCliStore, fail } = require('../lib/cli');
const { backupNow } = require('../lib/backup');
const { stripPrivate } = require('../lib/importer');

const store = openCliStore();
try {
  const file = path.join(store.catalogDir, 'products.json');
  let data;
  try {
    data = stripPrivate(JSON.parse(require('fs').readFileSync(file, 'utf8')));
  } catch (err) {
    fail(`Could not read ${file}: ${err.message}`);
  }
  if (!Array.isArray(data.products)) fail(`${file} has no "products" list.`);
  const backup = backupNow(store.db, store.backupDir, { prefix: 'pre-catalog-import' });
  const counts = { updated: 0, added: 0 };
  store.db.tx(() => {
    const existing = store.repo.listProducts({ includeHidden: true });
    let position = existing.reduce((m, p) => Math.max(m, p.position), -1) + 1;
    data.products.forEach((p) => {
      if (!p || typeof p.id !== 'string') return;
      const current = store.repo.getProduct(p.id);
      if (current) {
        store.repo.saveProduct({ ...p, id: current.id, active: current.active });
        counts.updated++;
      } else {
        store.repo.insertProduct(p, position++, true);
        counts.added++;
      }
    });
    if (data.buildBox && typeof data.buildBox === 'object') store.repo.setSetting('buildBox', data.buildBox);
    store.repo.audit({ admin: { id: null, email: 'cli (server console)' }, action: 'catalog.imported', target: path.basename(file), detail: counts });
  });
  console.log(`Backup taken first: ${path.basename(backup)}`);
  console.log(`Applied ${file}: ${counts.updated} products updated, ${counts.added} added. The shop shows the changes now.`);
} finally {
  store.db.close();
}
