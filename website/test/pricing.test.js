'use strict';
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const pricing = require('../lib/pricing');
const { stripPrivate } = require('../lib/importer');
const { ROOT, fixtureCatalog, fixtureConfig } = require('./helpers');

const CATALOG = fixtureCatalog();
const CONFIG = fixtureConfig();
const q = (items, extra = {}, config = CONFIG) => pricing.quote({ items, ...extra }, CATALOG, config);

describe('pricing.quote', () => {
  it('prices a single pack below the free-shipping threshold', () => {
    const r = q([{ productId: 'classic', variantId: 'single', qty: 1 }]);
    assert.equal(r.subtotal, 99);
    assert.equal(r.shipping, 49);
    assert.equal(r.total, 148);
    assert.equal(r.freeShippingRemaining, 400);
    assert.equal(r.codFee, 0);
    assert.deepEqual(r.errors, []);
    assert.equal(r.lines[0].key, 'classic:single');
  });

  it('prices multi-pack variants with MRP and pack counts', () => {
    const r = q([{ productId: 'classic', variantId: 'three', qty: 2 }]);
    assert.equal(r.lines[0].unitPrice, 279);
    assert.equal(r.lines[0].unitMrp, 297);
    assert.equal(r.lines[0].lineTotal, 558);
    assert.equal(r.lines[0].packs, 6);
    assert.equal(r.mrpTotal, 594);
    assert.equal(r.shipping, 0);
    assert.equal(r.total, 558);
  });

  it('prices the combo box', () => {
    const r = q([{ productId: 'gang-box', variantId: 'box', qty: 1 }]);
    assert.equal(r.subtotal, 449);
    assert.equal(r.total, 498);
  });

  it('prices build-your-box by size x pricePerPack', () => {
    const r = q([{ productId: 'build-box', size: 5, picks: { peri: 3, classic: 2 } }]);
    assert.deepEqual(r.errors, []);
    assert.deepEqual(r.lines[0].picks, { classic: 2, peri: 3 });
    assert.equal(r.lines[0].unitPrice, 450);
    assert.equal(r.lines[0].unitMrp, 495);
    assert.equal(r.lines[0].key, 'build-box:5:classic2-peri3');
    const ten = q([{ productId: 'build-box', size: 10, picks: { classic: 2, peri: 2, cream: 2, cheese: 2, mint: 2 }, qty: 2 }]);
    assert.equal(ten.subtotal, 1700);
  });

  it('rejects bad build-your-box lines without throwing', () => {
    const cases = [
      [{ productId: 'build-box', size: 5, picks: { classic: 2, peri: 2 } }, 'invalid_picks'],
      [{ productId: 'build-box', size: 5, picks: { classic: 3, raw: 2 } }, 'invalid_picks'],
      [{ productId: 'build-box', size: 7, picks: { classic: 7 } }, 'invalid_box_size'],
      [{ productId: 'build-box', size: 5, picks: { classic: 6, peri: -1 } }, 'invalid_picks'],
      [{ productId: 'build-box', size: 5 }, 'invalid_picks'],
      [{ productId: 'build-box', size: 5, picks: { classic: 5 }, qty: 0 }, 'invalid_qty'],
    ];
    for (const [item, code] of cases) {
      const r = q([item]);
      assert.equal(r.lines.length, 0, JSON.stringify(item));
      assert.equal(r.errors[0].code, code, JSON.stringify(item));
    }
  });

  it('reports unknown, out-of-stock and bad-quantity lines and still prices the rest', () => {
    const r = q([
      { productId: 'nope', variantId: 'single', qty: 1 },
      { productId: 'classic', variantId: 'jumbo', qty: 1 },
      { productId: 'seasonal', variantId: 'single', qty: 1 },
      { productId: 'peri', variantId: 'single', qty: 0 },
      { productId: 'peri', variantId: 'single', qty: 21 },
      { productId: 'peri', variantId: 'single', qty: 1.5 },
      null,
      { productId: 'mint', variantId: 'single', qty: 1 },
    ]);
    assert.deepEqual(r.errors.map((e) => e.code), ['unknown_product', 'unknown_variant', 'out_of_stock', 'invalid_qty', 'invalid_qty', 'invalid_qty', 'invalid_item']);
    assert.equal(r.subtotal, 99);
  });

  it('merges duplicate lines and ignores client-sent prices', () => {
    const r = q([
      { productId: 'classic', variantId: 'single', qty: 1, price: 1 },
      { productId: 'classic', variantId: 'single', qty: 2, unitPrice: 1 },
    ]);
    assert.equal(r.lines.length, 1);
    assert.equal(r.subtotal, 297);
  });

  it('applies percent and flat coupons (case-insensitive, min subtotal, free shipping after discount)', () => {
    const pct = q([{ productId: 'classic', variantId: 'three', qty: 2 }], { coupon: ' popkaro10 ' });
    assert.equal(pct.coupon.valid, true);
    assert.equal(pct.discount, 56);
    assert.equal(pct.total, 502);
    const below = q([{ productId: 'classic', variantId: 'three', qty: 1 }], { coupon: 'POPKARO10' });
    assert.equal(below.coupon.valid, false);
    assert.match(below.coupon.message, /₹20 more/);
    const flat = q([{ productId: 'classic', variantId: 'six', qty: 1 }], { coupon: 'gully50' });
    assert.equal(flat.discount, 50);
    assert.equal(flat.shipping, 49);
    assert.equal(flat.total, 528);
    assert.equal(q([{ productId: 'classic', variantId: 'six', qty: 1 }], { coupon: 'NOPE' }).coupon.valid, false);
  });

  it('honours coupon expiry, active flag and max uses', () => {
    const items = [{ productId: 'classic', variantId: 'six', qty: 1 }];
    const base = { type: 'flat', value: 20, minSubtotal: 0 };
    const cfg = (def) => fixtureConfig({ coupons: { X: { ...base, ...def } } });
    assert.equal(q(items, { coupon: 'x' }, cfg({})).discount, 20);
    assert.match(q(items, { coupon: 'x', now: Date.parse('2030-01-02') }, cfg({ expiresAt: '2030-01-01T23:59:59+05:30' })).coupon.message, /expired/);
    assert.match(q(items, { coupon: 'x' }, cfg({ active: false })).coupon.message, /no longer active/);
    assert.match(q(items, { coupon: 'x' }, cfg({ maxUses: 2, usedCount: 2 })).coupon.message, /fully used/);
    assert.equal(q(items, { coupon: 'x' }, cfg({ maxUses: 2, usedCount: 1 })).coupon.valid, true);
  });

  it('adds the COD fee only for cash on delivery and enforces the COD max', () => {
    const items = [{ productId: 'classic', variantId: 'three', qty: 2 }];
    assert.equal(q(items, { paymentMethod: 'cod' }).total, 588);
    assert.equal(q(items, { paymentMethod: 'online' }).codFee, 0);
    const big = q([{ productId: 'classic', variantId: 'six', qty: 4 }], { paymentMethod: 'cod' });
    assert.equal(big.cod.available, false);
    const empty = q([], { paymentMethod: 'cod' });
    assert.equal(empty.total, 0);
  });

  it('checks pincodes', () => {
    const pin = (p) => q([], { pincode: p }).pincode;
    assert.equal(pin('846004').serviceable, true);
    assert.equal(pin('046004').valid, false);
    assert.equal(pin('744101').serviceable, false);
    assert.equal(pin(undefined), null);
  });

  it('never throws on garbage input', () => {
    assert.doesNotThrow(() => pricing.quote(null, null, null));
    assert.equal(pricing.quote({ items: 'x' }, CATALOG, CONFIG).errors[0].code, 'invalid_items');
  });

  it('prices every variant in the real data/products.json seed', () => {
    const real = stripPrivate(JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'products.json'), 'utf8')));
    const realConfig = stripPrivate(JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'config.json'), 'utf8')));
    for (const p of real.products) {
      if (p.inStock === false) continue;
      for (const v of p.variants) {
        const r = pricing.quote({ items: [{ productId: p.id, variantId: v.id, qty: 1 }] }, real, realConfig);
        assert.deepEqual(r.errors, [], `${p.id}/${v.id}`);
        assert.equal(r.subtotal, v.price);
      }
    }
  });
});
