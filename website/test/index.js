'use strict';
/* Entry point for `node --test test/` (Node 22+ treats test/ as a module path: see test/package.json). */
require('./pricing.test.js');
require('./storefront.test.js');
require('./db.test.js');
require('./auth.test.js');
require('./admin.test.js');
