#!/usr/bin/env node
'use strict';
/* npm run gen-key -> prints a new random DATA_KEY (32 bytes, base64). Nothing is written to disk. */
const { generateDataKey } = require('../lib/env');

const key = generateDataKey();
if (process.argv.includes('--raw')) {
  process.stdout.write(`${key}\n`);
} else {
  console.log(`DATA_KEY=${key}`);
  console.log(
    '\nPut this in the environment (or .env) as DATA_KEY. Store a copy in a password manager:\n' +
      'without it, the customer data in the database and in every backup cannot be read.\n' +
      'Never change DATA_KEY on an existing store except through `npm run rotate-key` (see README).',
  );
}
