'use strict';
/*
 * GULLY POP pricing. Pure functions: no I/O, no globals.
 * quote() is the single source of truth for every rupee the store charges;
 * /api/quote and /api/orders both call it, and client-sent prices are ignored.
 * All amounts are integer rupees.
 */

const PINCODE_RE = /^[1-9][0-9]{5}$/;
const MAX_LINES = 50;
const DEFAULT_MAX_QTY = 20;

function isObj(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

// Integer from a number or numeric string; NaN otherwise.
function toInt(v) {
  const n = typeof v === 'string' && v.trim() !== '' ? Number(v) : v;
  return Number.isInteger(n) ? n : NaN;
}

function money(n) {
  return '₹' + Number(n).toLocaleString('en-IN');
}

function numOr(v, fallback) {
  const n = typeof v === 'string' && v.trim() !== '' ? Number(v) : v;
  return typeof n === 'number' && Number.isFinite(n) && n >= 0 ? n : fallback;
}

/** Normalised view of config.json with safe defaults (never throws). */
function settings(config) {
  const c = isObj(config) ? config : {};
  const cod = isObj(c.cod) ? c.cod : {};
  const maxQty = toInt(c.maxQtyPerLine);
  return {
    freeShippingThreshold: numOr(c.freeShippingThreshold, null),
    shippingFee: numOr(c.shippingFee, 0),
    cod: {
      enabled: cod.enabled === true,
      fee: numOr(cod.fee, 0),
      maxOrderTotal: numOr(cod.maxOrderTotal, null),
    },
    coupons: isObj(c.coupons) ? c.coupons : {},
    maxQtyPerLine: maxQty >= 1 ? maxQty : DEFAULT_MAX_QTY,
    blockedPincodePrefixes: Array.isArray(c.blockedPincodePrefixes)
      ? c.blockedPincodePrefixes.map((p) => String(p).trim()).filter(Boolean)
      : [],
  };
}

/** Pincode check. Returns null when no pincode was given. */
function checkPincode(pincode, config) {
  if (pincode === undefined || pincode === null) return null;
  if (typeof pincode !== 'string' && typeof pincode !== 'number') {
    return { pincode: '', valid: false, serviceable: false, message: 'Enter a valid 6-digit pincode' };
  }
  const pin = String(pincode).replace(/\s+/g, '');
  if (pin === '') return null;
  if (!PINCODE_RE.test(pin)) {
    return { pincode: pin, valid: false, serviceable: false, message: 'Enter a valid 6-digit pincode' };
  }
  const s = settings(config);
  if (s.blockedPincodePrefixes.some((p) => pin.startsWith(p))) {
    return { pincode: pin, valid: true, serviceable: false, message: "Sorry, we don't deliver to this pincode yet" };
  }
  return { pincode: pin, valid: true, serviceable: true, message: `Great, we deliver to ${pin}` };
}

function lineError(code, message) {
  return { error: { code, message } };
}

function qtyFrom(raw, fallback) {
  return raw === undefined || raw === null ? fallback : toInt(raw);
}

function findProduct(products, id) {
  if (typeof id !== 'string' || !id) return null;
  return products.find((p) => p && p.id === id) || products.find((p) => p && p.slug === id) || null;
}

function priceRegular(item, products, s) {
  const p = findProduct(products, item.productId);
  if (!p) return lineError('unknown_product', "One of the items in your cart isn't available any more.");
  const variants = Array.isArray(p.variants) ? p.variants.filter(isObj) : [];
  let v = variants.find((x) => x.id === item.variantId);
  if (!v && (item.variantId === undefined || item.variantId === null) && variants.length === 1) v = variants[0];
  if (!v) return lineError('unknown_variant', `Choose a pack size for ${p.name}.`);
  if (p.inStock === false || v.inStock === false) {
    return lineError('out_of_stock', `${p.name} (${v.label}) is out of stock right now.`);
  }
  const qty = qtyFrom(item.qty, 1);
  if (!(qty >= 1 && qty <= s.maxQtyPerLine)) {
    return lineError('invalid_qty', `Quantity for ${p.name} must be between 1 and ${s.maxQtyPerLine}.`);
  }
  const price = toInt(v.price);
  const mrp = toInt(v.mrp);
  if (!(price >= 0)) return lineError('unavailable', `${p.name} isn't available right now.`);
  const unitPacks = toInt(v.packs) >= 1 ? toInt(v.packs) : 1;
  return {
    line: {
      key: `${p.id}:${v.id}`,
      productId: p.id,
      variantId: v.id,
      type: p.type || null,
      slug: p.slug || null,
      name: p.name,
      label: v.label,
      weight: v.weight || null,
      qty,
      unitPrice: price,
      unitMrp: mrp >= price ? mrp : price,
      unitPacks,
    },
  };
}

// MRP of a single pack of a flavour (used to show the saving on a build-your-box).
function singlePackMrp(p) {
  const variants = Array.isArray(p.variants) ? p.variants.filter(isObj) : [];
  const single = variants.find((v) => toInt(v.packs) === 1 && toInt(v.mrp) >= 0);
  if (single) return toInt(single.mrp);
  const any = variants.find((v) => toInt(v.packs) >= 1 && toInt(v.mrp) >= 0);
  return any ? Math.round(toInt(any.mrp) / toInt(any.packs)) : 0;
}

function priceBuildBox(item, bb, products, s) {
  if (bb.inStock === false) return lineError('out_of_stock', `${bb.name || 'Build Your Box'} is unavailable right now.`);
  const sizes = Array.isArray(bb.sizes) ? bb.sizes.filter(isObj) : [];
  const size = toInt(item.size);
  const sizeDef = sizes.find((z) => toInt(z.size) === size);
  if (!sizeDef) {
    const options = sizes.map((z) => z.size).join(' or ');
    return lineError('invalid_box_size', `Pick a box size: ${options} packs.`);
  }
  const perPack = toInt(sizeDef.pricePerPack);
  if (!(perPack >= 0)) return lineError('unavailable', 'Build Your Box is unavailable right now.');
  if (!isObj(item.picks)) return lineError('invalid_picks', 'Choose the flavours for your box.');

  const eligible = Array.isArray(bb.eligible) ? bb.eligible : [];
  const counts = new Map();
  for (const [id, raw] of Object.entries(item.picks)) {
    if (!eligible.includes(id)) return lineError('invalid_picks', "One of the flavours you picked can't go in a box.");
    const n = toInt(raw);
    if (n === 0) continue;
    if (!(n >= 1)) return lineError('invalid_picks', 'Each flavour in your box needs a whole number of packs.');
    counts.set(id, n);
  }
  const picks = {};
  const names = [];
  let sum = 0;
  let mrp = 0;
  for (const id of eligible) {
    if (!counts.has(id)) continue;
    const n = counts.get(id);
    const p = findProduct(products, id);
    if (!p) return lineError('unknown_product', "One of the flavours in your box isn't available any more.");
    if (p.inStock === false) return lineError('out_of_stock', `${p.name} is out of stock right now. Swap it for another flavour.`);
    picks[id] = n;
    names.push(`${p.name} ×${n}`);
    sum += n;
    mrp += singlePackMrp(p) * n;
  }
  if (sum !== size) {
    return lineError('invalid_picks', `Your box needs exactly ${size} packs (you picked ${sum}).`);
  }
  const qty = qtyFrom(item.qty, 1);
  if (!(qty >= 1 && qty <= s.maxQtyPerLine)) {
    return lineError('invalid_qty', `Quantity for ${bb.name || 'Build Your Box'} must be between 1 and ${s.maxQtyPerLine}.`);
  }
  const price = size * perPack;
  return {
    line: {
      key: `${bb.id}:${size}:` + Object.entries(picks).map(([k, n]) => `${k}${n}`).join('-'),
      productId: bb.id,
      type: 'build-box',
      name: bb.name || 'Build Your Box',
      label: `Box of ${size}: ${names.join(', ')}`,
      qty,
      unitPrice: price,
      unitMrp: mrp >= price ? mrp : price,
      unitPacks: size,
      size,
      picks,
      pricePerPack: perPack,
    },
  };
}

function findCoupon(code, coupons) {
  const norm = String(code).trim().toUpperCase();
  for (const [k, def] of Object.entries(coupons)) {
    if (k.trim().toUpperCase() === norm && isObj(def)) return def;
  }
  return null;
}

function applyCoupon(rawCode, subtotal, s, now) {
  if (rawCode === undefined || rawCode === null) return { coupon: null, discount: 0 };
  if (typeof rawCode !== 'string') {
    return { coupon: { code: '', valid: false, label: null, message: "That code doesn't look right." }, discount: 0 };
  }
  const code = rawCode.trim().toUpperCase().slice(0, 40);
  if (!code) return { coupon: null, discount: 0 };
  const def = findCoupon(code, s.coupons);
  const invalid = (message, label = null) => ({ coupon: { code, valid: false, label, message }, discount: 0 });
  if (!def) return invalid("That code doesn't look right. Check the spelling and try again.");
  const label = typeof def.label === 'string' ? def.label : null;
  if (def.active === false) return invalid('This code is no longer active.', label);
  if (Number.isInteger(def.maxUses) && def.maxUses > 0 && (Number(def.usedCount) || 0) >= def.maxUses) {
    return invalid('This code has been fully used.', label);
  }
  if (def.expiresAt && Number.isFinite(Date.parse(def.expiresAt)) && Date.parse(def.expiresAt) < now) {
    return invalid('This code has expired.', label);
  }
  const value = numOr(def.value, NaN);
  if (!Number.isFinite(value) || (def.type !== 'percent' && def.type !== 'flat')) {
    return invalid("This code isn't available right now.", label);
  }
  if (subtotal <= 0) return invalid('Add something to your cart to use this code.', label);
  const min = numOr(def.minSubtotal, 0);
  if (subtotal < min) return invalid(`Add ${money(min - subtotal)} more to use ${code}.`, label);

  let discount = def.type === 'percent' ? Math.round((subtotal * Math.min(value, 100)) / 100) : Math.round(value);
  const cap = numOr(def.maxDiscount, null);
  if (cap !== null) discount = Math.min(discount, Math.round(cap));
  discount = Math.max(0, Math.min(discount, subtotal));
  return {
    coupon: { code, valid: true, label, message: `${code} applied. You save ${money(discount)}.` },
    discount,
  };
}

/**
 * quote({ items, coupon, pincode, paymentMethod }, catalog, config)
 * catalog = parsed products.json ({ products, buildBox }); config = parsed config.json.
 * Never throws on bad input: problems with cart lines are reported in `errors`.
 */
function quote(input, catalog, config) {
  const { items, coupon, pincode, paymentMethod, now } = isObj(input) ? input : {};
  const s = settings(config);
  const products = isObj(catalog) && Array.isArray(catalog.products) ? catalog.products.filter(isObj) : [];
  const bb = isObj(catalog) && isObj(catalog.buildBox) ? catalog.buildBox : null;

  const errors = [];
  const lines = [];
  const byKey = new Map();

  let list = [];
  if (Array.isArray(items)) list = items;
  else if (items !== undefined && items !== null) {
    errors.push({ index: null, productId: null, code: 'invalid_items', message: "We couldn't read your cart." });
  }
  if (list.length > MAX_LINES) {
    errors.push({ index: null, productId: null, code: 'too_many_items', message: `Your cart can have up to ${MAX_LINES} different items.` });
    list = list.slice(0, MAX_LINES);
  }

  list.forEach((item, index) => {
    if (!isObj(item)) {
      errors.push({ index, productId: null, code: 'invalid_item', message: "We couldn't read one of the items in your cart." });
      return;
    }
    const productId = typeof item.productId === 'string' ? item.productId : null;
    const r = bb && productId === bb.id ? priceBuildBox(item, bb, products, s) : priceRegular(item, products, s);
    if (r.error) {
      errors.push({ index, productId, variantId: typeof item.variantId === 'string' ? item.variantId : undefined, ...r.error });
      return;
    }
    const existing = byKey.get(r.line.key);
    if (!existing) {
      byKey.set(r.line.key, r.line);
      lines.push(r.line);
      return;
    }
    existing.qty += r.line.qty;
    if (existing.qty > s.maxQtyPerLine) {
      existing.qty = s.maxQtyPerLine;
      errors.push({
        index,
        key: existing.key,
        productId: existing.productId,
        code: 'invalid_qty',
        message: `You can add up to ${s.maxQtyPerLine} of ${existing.name} (${existing.label}).`,
      });
    }
  });

  let subtotal = 0;
  let mrpTotal = 0;
  let packs = 0;
  for (const l of lines) {
    l.lineTotal = l.unitPrice * l.qty;
    l.lineMrp = l.unitMrp * l.qty;
    l.packs = l.unitPacks * l.qty;
    subtotal += l.lineTotal;
    mrpTotal += l.lineMrp;
    packs += l.packs;
  }

  const c = applyCoupon(coupon, subtotal, s, Number.isFinite(now) ? now : Date.now());
  const discount = c.discount;
  const net = subtotal - discount;
  const threshold = s.freeShippingThreshold;
  const shipping = lines.length === 0 ? 0 : threshold !== null && net >= threshold ? 0 : s.shippingFee;
  const codFee = paymentMethod === 'cod' && s.cod.enabled && lines.length > 0 ? s.cod.fee : 0;
  const total = net + shipping + codFee;

  // What a COD order for this cart would total, and whether COD is allowed for it.
  const codTotal = net + shipping + (s.cod.enabled ? s.cod.fee : 0);
  let codMessage = null;
  if (!s.cod.enabled) codMessage = "Cash on delivery isn't available right now.";
  else if (s.cod.maxOrderTotal !== null && codTotal > s.cod.maxOrderTotal) {
    codMessage = `Cash on delivery is available on orders up to ${money(s.cod.maxOrderTotal)}.`;
  }

  return {
    lines,
    subtotal,
    mrpTotal,
    discount,
    coupon: c.coupon,
    shipping,
    codFee,
    total,
    freeShippingThreshold: threshold,
    freeShippingRemaining: threshold === null ? null : Math.max(0, threshold - net),
    packs,
    currency: 'INR',
    pincode: checkPincode(pincode, config),
    cod: {
      enabled: s.cod.enabled,
      fee: s.cod.fee,
      maxOrderTotal: s.cod.maxOrderTotal,
      available: s.cod.enabled && lines.length > 0 && codMessage === null,
      message: codMessage,
    },
    errors,
  };
}

module.exports = { quote, settings, checkPincode, applyCoupon, money, toInt, PINCODE_RE };
