'use strict';
/* Validation for admin edits: settings, products/variants, Build Your Box, coupons, admin users. */
const { cleanText, normalizeEmail, isObj } = require('./validate');

const isInt = (v) => Number.isInteger(v);
const isBool = (v) => typeof v === 'boolean';

function intField(fields, key, v, { min, max, label }) {
  if (!isInt(v) || v < min || v > max) {
    fields[key] = `${label} must be a whole number from ${min} to ${max}`;
    return undefined;
  }
  return v;
}

function textField(fields, key, v, { max, min = 0, label, required = false }) {
  const s = cleanText(v);
  if (s === null) {
    fields[key] = `${label} must be text`;
    return undefined;
  }
  if (required && !s) {
    fields[key] = `${label} is required`;
    return undefined;
  }
  if (s.length < min || s.length > max) {
    fields[key] = min ? `${label} must be ${min}–${max} characters` : `${label} must be at most ${max} characters`;
    return undefined;
  }
  return s;
}

/* ---------------- settings ---------------- */

const GSTIN_RE = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

/** Validates a partial settings patch. Returns { fields, patch } where patch holds only valid provided keys. */
function validateSettingsPatch(body, { production }) {
  const fields = {};
  const patch = {};
  if (body.freeShippingThreshold !== undefined) {
    patch.freeShippingThreshold = intField(fields, 'freeShippingThreshold', body.freeShippingThreshold, { min: 0, max: 100000, label: 'Free-shipping threshold' });
  }
  if (body.shippingFee !== undefined) {
    patch.shippingFee = intField(fields, 'shippingFee', body.shippingFee, { min: 0, max: 10000, label: 'Shipping fee' });
  }
  if (body.maxQtyPerLine !== undefined) {
    patch.maxQtyPerLine = intField(fields, 'maxQtyPerLine', body.maxQtyPerLine, { min: 1, max: 100, label: 'Max quantity per item' });
  }
  if (body.cod !== undefined) {
    if (!isObj(body.cod)) fields.cod = 'Invalid cash-on-delivery settings';
    else {
      const cod = {};
      if (body.cod.enabled !== undefined) {
        if (isBool(body.cod.enabled)) cod.enabled = body.cod.enabled;
        else fields['cod.enabled'] = 'Must be on or off';
      }
      if (body.cod.fee !== undefined) cod.fee = intField(fields, 'cod.fee', body.cod.fee, { min: 0, max: 1000, label: 'COD fee' });
      if (body.cod.maxOrderTotal !== undefined) {
        cod.maxOrderTotal = intField(fields, 'cod.maxOrderTotal', body.cod.maxOrderTotal, { min: 1, max: 1000000, label: 'COD maximum order' });
      }
      patch.cod = cod;
    }
  }
  for (const key of ['dispatchDays', 'deliveryDays']) {
    if (body[key] !== undefined) patch[key] = textField(fields, key, body[key], { max: 60, min: 1, label: key === 'dispatchDays' ? 'Dispatch time' : 'Delivery time', required: true });
  }
  if (body.blockedPincodePrefixes !== undefined) {
    const list = Array.isArray(body.blockedPincodePrefixes) ? body.blockedPincodePrefixes.map((p) => String(p).trim()).filter(Boolean) : null;
    if (!list || list.length > 200 || list.some((p) => !/^[1-9]\d{0,5}$/.test(p))) {
      fields.blockedPincodePrefixes = 'Use 1–6 digit pincode prefixes, separated by commas';
    } else patch.blockedPincodePrefixes = [...new Set(list)];
  }
  if (body.contact !== undefined) {
    if (!isObj(body.contact)) fields.contact = 'Invalid contact details';
    else {
      const c = {};
      const ct = body.contact;
      if (ct.email !== undefined) {
        const raw = cleanText(ct.email);
        const email = raw ? normalizeEmail(raw) : '';
        if (raw === null || email === null) fields['contact.email'] = 'Enter a valid email address';
        else c.email = email;
      }
      if (ct.phone !== undefined) c.phone = textField(fields, 'contact.phone', ct.phone, { max: 30, label: 'Phone' });
      if (ct.whatsapp !== undefined) c.whatsapp = textField(fields, 'contact.whatsapp', ct.whatsapp, { max: 30, label: 'WhatsApp' });
      if (ct.instagram !== undefined) {
        const ig = textField(fields, 'contact.instagram', ct.instagram, { max: 60, label: 'Instagram' });
        if (ig && !/^@?[A-Za-z0-9._]{1,30}$/.test(ig)) fields['contact.instagram'] = 'Enter an Instagram handle like @gullypop.in';
        else if (ig !== undefined) c.instagram = ig && !ig.startsWith('@') ? `@${ig}` : ig;
      }
      if (ct.address !== undefined) c.address = textField(fields, 'contact.address', ct.address, { max: 300, label: 'Address' });
      patch.contact = c;
    }
  }
  if (body.legal !== undefined) {
    if (!isObj(body.legal)) fields.legal = 'Invalid legal details';
    else {
      const l = {};
      const lg = body.legal;
      if (lg.companyName !== undefined) l.companyName = textField(fields, 'legal.companyName', lg.companyName, { max: 120, label: 'Company name' });
      if (lg.address !== undefined) l.address = textField(fields, 'legal.address', lg.address, { max: 300, label: 'Registered address' });
      if (lg.fssai !== undefined) {
        const v = textField(fields, 'legal.fssai', lg.fssai, { max: 20, label: 'FSSAI licence number' });
        if (v && !/^\d{14}$/.test(v.replace(/\s/g, ''))) fields['legal.fssai'] = 'FSSAI licence numbers are 14 digits';
        else if (v !== undefined) l.fssai = v.replace(/\s/g, '');
      }
      if (lg.gstin !== undefined) {
        const v = textField(fields, 'legal.gstin', lg.gstin, { max: 20, label: 'GSTIN' });
        if (v && !GSTIN_RE.test(v.toUpperCase())) fields['legal.gstin'] = 'Enter a 15-character GSTIN, like 10ABCDE1234F1Z5';
        else if (v !== undefined) l.gstin = v.toUpperCase();
      }
      patch.legal = l;
    }
  }
  if (body.demo !== undefined) {
    if (!isBool(body.demo)) fields.demo = 'Must be on or off';
    else if (body.demo && production) fields.demo = 'Demo mode can’t be turned on in production';
    else patch.demo = body.demo;
  }
  return { fields, patch };
}

/* ---------------- products ---------------- */

const VARIANT_ID_RE = /^[a-z0-9][a-z0-9-]{0,29}$/;

function validateVariants(fields, list) {
  if (!Array.isArray(list) || list.length < 1 || list.length > 10) {
    fields.variants = 'A product needs 1–10 pack sizes';
    return undefined;
  }
  const seen = new Set();
  const out = [];
  list.forEach((v, i) => {
    const k = (f) => `variants.${i}.${f}`;
    if (!isObj(v)) {
      fields[`variants.${i}`] = 'Invalid pack size';
      return;
    }
    const id = typeof v.id === 'string' ? v.id.trim() : '';
    if (!VARIANT_ID_RE.test(id)) fields[k('id')] = 'Use lowercase letters, numbers and dashes';
    else if (seen.has(id)) fields[k('id')] = 'Each pack size needs a different id';
    seen.add(id);
    const label = textField(fields, k('label'), v.label, { max: 40, min: 1, label: 'Label', required: true });
    const weight = textField(fields, k('weight'), v.weight ?? '', { max: 40, label: 'Weight' });
    const packs = intField(fields, k('packs'), v.packs, { min: 1, max: 100, label: 'Packs' });
    const price = intField(fields, k('price'), v.price, { min: 1, max: 100000, label: 'Price' });
    const mrp = intField(fields, k('mrp'), v.mrp, { min: 1, max: 100000, label: 'MRP' });
    if (isInt(price) && isInt(mrp) && mrp < price) fields[k('mrp')] = 'MRP can’t be lower than the price';
    let inStock;
    if (v.inStock !== undefined) {
      if (isBool(v.inStock)) inStock = v.inStock;
      else fields[k('inStock')] = 'Must be on or off';
    }
    out.push({ id, label, weight, packs, price, mrp, ...(inStock === false ? { inStock: false } : {}) });
  });
  return out;
}

function validateProductPatch(body) {
  const fields = {};
  const patch = {};
  if (body.name !== undefined) patch.name = textField(fields, 'name', body.name, { min: 1, max: 80, label: 'Name', required: true });
  if (body.short !== undefined) patch.short = textField(fields, 'short', body.short, { max: 200, label: 'Short description' });
  if (body.badge !== undefined) patch.badge = textField(fields, 'badge', body.badge, { max: 20, label: 'Badge' });
  if (body.tagline !== undefined) patch.tagline = textField(fields, 'tagline', body.tagline, { max: 80, label: 'Tagline' });
  for (const [key, label, max] of [['description', 'Description', 2000], ['ingredients', 'Ingredients', 1000], ['allergens', 'Allergens', 500], ['shelfLife', 'Shelf life', 200]]) {
    if (body[key] !== undefined) {
      const v = cleanText(body[key], true);
      if (v === null || v.length > max) fields[key] = `${label} must be at most ${max} characters`;
      else patch[key] = v;
    }
  }
  if (body.notes !== undefined) {
    const list = Array.isArray(body.notes) ? body.notes.map((n) => cleanText(n)).filter((n) => n) : null;
    if (!list || list.length > 8 || list.some((n) => n === null || n.length > 60)) fields.notes = 'Up to 8 highlights, each at most 60 characters';
    else patch.notes = list;
  }
  for (const key of ['inStock', 'active']) {
    if (body[key] !== undefined) {
      if (isBool(body[key])) patch[key] = body[key];
      else fields[key] = 'Must be on or off';
    }
  }
  if (body.variants !== undefined) patch.variants = validateVariants(fields, body.variants);
  return { fields, patch };
}

function validateBuildBox(body, flavourIds) {
  const fields = {};
  const value = {};
  if (!Array.isArray(body.sizes) || body.sizes.length < 1 || body.sizes.length > 6) {
    fields.sizes = 'Add 1–6 box sizes';
  } else {
    const seen = new Set();
    value.sizes = body.sizes.map((s, i) => {
      const size = intField(fields, `sizes.${i}.size`, s && s.size, { min: 1, max: 50, label: 'Box size' });
      const pricePerPack = intField(fields, `sizes.${i}.pricePerPack`, s && s.pricePerPack, { min: 1, max: 10000, label: 'Price per pack' });
      if (isInt(size) && seen.has(size)) fields[`sizes.${i}.size`] = 'Each box size must be different';
      seen.add(size);
      return { size, pricePerPack };
    });
    value.sizes.sort((a, b) => a.size - b.size);
  }
  if (body.eligible !== undefined) {
    if (!Array.isArray(body.eligible) || !body.eligible.length || body.eligible.some((id) => !flavourIds.includes(id))) {
      fields.eligible = 'Pick at least one flavour';
    } else value.eligible = [...new Set(body.eligible)];
  }
  return { fields, value };
}

/* ---------------- coupons ---------------- */

const COUPON_CODE_RE = /^[A-Z0-9_-]{3,30}$/;

/** `existing` is the stored coupon when editing (the code can't change). */
function validateCoupon(body, { existing = null } = {}) {
  const fields = {};
  const c = existing ? { ...existing } : {};
  if (!existing) {
    const code = typeof body.code === 'string' ? body.code.trim().toUpperCase() : '';
    if (!COUPON_CODE_RE.test(code)) fields.code = 'Use 3–30 letters, numbers, dashes or underscores';
    c.code = code;
  }
  const type = body.type !== undefined ? body.type : c.type;
  if (type !== 'percent' && type !== 'flat') fields.type = 'Choose percent or flat';
  c.type = type;
  if (body.value !== undefined || !existing) {
    c.value = intField(fields, 'value', body.value, type === 'percent' ? { min: 1, max: 100, label: 'Percent off' } : { min: 1, max: 100000, label: 'Amount off' });
  } else if (type === 'percent' && c.value > 100) fields.value = 'Percent off must be 1–100';
  if (body.minSubtotal !== undefined || !existing) {
    c.minSubtotal = intField(fields, 'minSubtotal', body.minSubtotal ?? 0, { min: 0, max: 1000000, label: 'Minimum order' });
  }
  if (body.maxDiscount !== undefined) {
    c.maxDiscount = body.maxDiscount === null || body.maxDiscount === '' ? null : intField(fields, 'maxDiscount', body.maxDiscount, { min: 1, max: 100000, label: 'Maximum discount' });
  }
  if (body.maxUses !== undefined) {
    c.maxUses = body.maxUses === null || body.maxUses === '' ? null : intField(fields, 'maxUses', body.maxUses, { min: 1, max: 1000000, label: 'Maximum uses' });
  }
  if (body.expiresOn !== undefined) {
    if (body.expiresOn === null || body.expiresOn === '') c.expiresAt = null;
    else if (typeof body.expiresOn !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(body.expiresOn) || !Number.isFinite(Date.parse(body.expiresOn))) {
      fields.expiresOn = 'Pick a valid date';
    } else c.expiresAt = `${body.expiresOn}T23:59:59.999+05:30`; // end of that day, India time
  }
  if (body.label !== undefined) c.label = textField(fields, 'label', body.label, { max: 80, label: 'Label' }) || null;
  if (body.active !== undefined) {
    if (isBool(body.active)) c.active = body.active;
    else fields.active = 'Must be on or off';
  } else if (!existing) c.active = true;
  if (!c.label && !fields.value && !fields.type && isInt(c.value)) {
    const off = c.type === 'percent' ? `${c.value}% off` : `₹${c.value} off`;
    c.label = c.minSubtotal ? `${off} orders above ₹${c.minSubtotal}` : off;
  }
  return { fields, coupon: c };
}

/* ---------------- admin users ---------------- */

function validateAdminFields(body, { requireAll = true } = {}) {
  const fields = {};
  const out = {};
  if (body.name !== undefined || requireAll) out.name = textField(fields, 'name', body.name, { min: 1, max: 60, label: 'Name', required: true });
  if (body.email !== undefined || requireAll) {
    const email = normalizeEmail(typeof body.email === 'string' ? body.email : '');
    if (!email) fields.email = 'Enter a valid email address';
    else out.email = email;
  }
  if (body.role !== undefined || requireAll) {
    if (body.role === 'owner' || body.role === 'staff') out.role = body.role;
    else if (requireAll && body.role === undefined) out.role = 'staff';
    else fields.role = 'Role must be owner or staff';
  }
  return { fields, value: out };
}

module.exports = { validateSettingsPatch, validateProductPatch, validateBuildBox, validateCoupon, validateAdminFields };
