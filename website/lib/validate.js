'use strict';
/* Input validation and normalisation for checkout, track, subscribe and contact. */

const STATES = [
  'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Goa', 'Gujarat',
  'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka', 'Kerala', 'Madhya Pradesh',
  'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Punjab',
  'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh',
  'Uttarakhand', 'West Bengal',
];
const UNION_TERRITORIES = [
  'Andaman and Nicobar Islands', 'Chandigarh', 'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi', 'Jammu and Kashmir', 'Ladakh', 'Lakshadweep', 'Puducherry',
];
const REGIONS = [...STATES, ...UNION_TERRITORIES];

const ALIASES = {
  orissa: 'Odisha',
  pondicherry: 'Puducherry',
  'new delhi': 'Delhi',
  'nct of delhi': 'Delhi',
  'national capital territory of delhi': 'Delhi',
  uttaranchal: 'Uttarakhand',
  'j and k': 'Jammu and Kashmir',
  'andaman and nicobar': 'Andaman and Nicobar Islands',
  'dadra and nagar haveli': 'Dadra and Nagar Haveli and Daman and Diu',
  'daman and diu': 'Dadra and Nagar Haveli and Daman and Diu',
};

function regionKey(s) {
  return String(s).toLowerCase().replace(/&/g, ' and ').replace(/[^a-z]+/g, ' ').trim();
}
const REGION_LOOKUP = new Map();
for (const r of REGIONS) REGION_LOOKUP.set(regionKey(r), r);
for (const [alias, r] of Object.entries(ALIASES)) REGION_LOOKUP.set(regionKey(alias), r);

/** Canonical state / UT name, or null. Case and "&" vs "and" don't matter. */
function matchState(v) {
  if (typeof v !== 'string') return null;
  return REGION_LOOKUP.get(regionKey(v)) || null;
}

const TOPICS = ['order', 'wholesale', 'collab', 'other'];
const EMAIL_RE = /^[^\s@<>()",;:\\]+@[^\s@<>()",;:\\]+\.[A-Za-z]{2,}$/;

function isObj(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

/** Trimmed string with control characters removed. '' for missing; null for a wrong type. */
function cleanText(v, multiline = false) {
  if (v === undefined || v === null) return '';
  if (typeof v !== 'string' && typeof v !== 'number') return null;
  let s = String(v).normalize('NFC');
  if (multiline) {
    s = s.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '');
  } else {
    s = s.replace(/[\u0000-\u001F\u007F]+/g, ' ').replace(/\s+/g, ' ');
  }
  return s.trim();
}

/** Indian mobile: accepts "+91", "91", "0", spaces and dashes. Returns 10 digits or null. */
function normalizePhone(v) {
  if (typeof v !== 'string' && typeof v !== 'number') return null;
  let d = String(v).trim().replace(/[\s\-().]/g, '');
  if (d.startsWith('+91')) d = d.slice(3);
  else if (d.startsWith('0091')) d = d.slice(4);
  else if (/^91\d{10}$/.test(d)) d = d.slice(2);
  else if (/^0\d{10}$/.test(d)) d = d.slice(1);
  return /^[6-9]\d{9}$/.test(d) ? d : null;
}

function normalizeEmail(v) {
  if (typeof v !== 'string') return null;
  const s = v.trim();
  return s.length <= 254 && EMAIL_RE.test(s) ? s.toLowerCase() : null;
}

function lengthCheck(fields, key, value, { min = 0, max, required = false, empty, range }) {
  if (value === null) {
    fields[key] = empty || 'This field is invalid';
    return;
  }
  if (!value) {
    if (required) fields[key] = empty;
    return;
  }
  if (value.length < min || value.length > max) fields[key] = range;
}

/**
 * Checks customer + address + notes of an order body.
 * Pincode serviceability is checked by the caller (it needs config).
 */
function validateCheckout(body) {
  const fields = {};
  const c = isObj(body.customer) ? body.customer : {};
  const a = isObj(body.address) ? body.address : {};

  const name = cleanText(c.name);
  lengthCheck(fields, 'customer.name', name, {
    min: 2, max: 80, required: true, empty: 'Enter your name', range: 'Name should be 2–80 characters',
  });

  const phone = normalizePhone(c.phone);
  if (!phone) fields['customer.phone'] = 'Enter a 10-digit mobile number';

  const emailRaw = cleanText(c.email);
  const email = normalizeEmail(emailRaw || '');
  if (!emailRaw) fields['customer.email'] = 'Enter your email address';
  else if (!email) fields['customer.email'] = 'Enter a valid email address';

  const line1 = cleanText(a.line1);
  lengthCheck(fields, 'address.line1', line1, {
    min: 3, max: 200, required: true, empty: 'Enter your house number and street', range: 'Address should be 3–200 characters',
  });
  const line2 = cleanText(a.line2);
  lengthCheck(fields, 'address.line2', line2, { max: 200, range: 'Keep this under 200 characters' });
  const landmark = cleanText(a.landmark);
  lengthCheck(fields, 'address.landmark', landmark, { max: 120, range: 'Keep the landmark under 120 characters' });
  const city = cleanText(a.city);
  lengthCheck(fields, 'address.city', city, {
    min: 2, max: 60, required: true, empty: 'Enter your city', range: 'City should be 2–60 characters',
  });
  const state = matchState(a.state);
  if (!state) fields['address.state'] = 'Choose your state or union territory';

  const pincode = typeof a.pincode === 'string' || typeof a.pincode === 'number' ? String(a.pincode).replace(/\s+/g, '') : '';

  const notes = cleanText(body.notes, true);
  lengthCheck(fields, 'notes', notes, { max: 500, range: 'Keep notes under 500 characters' });

  return {
    fields,
    customer: { name, phone, email },
    address: { line1, line2: line2 || '', landmark: landmark || '', city, state, pincode },
    notes: notes || '',
  };
}

function validateContact(body) {
  const fields = {};
  const name = cleanText(body.name);
  lengthCheck(fields, 'name', name, {
    min: 2, max: 80, required: true, empty: 'Enter your name', range: 'Name should be 2–80 characters',
  });
  const emailRaw = cleanText(body.email);
  const email = normalizeEmail(emailRaw || '');
  if (!emailRaw) fields.email = 'Enter your email address';
  else if (!email) fields.email = 'Enter a valid email address';
  const phone = cleanText(body.phone);
  if (phone === null || phone.length > 25 || (phone && !/^\+?\d{7,15}$/.test(phone.replace(/[\s\-().]/g, '')))) {
    fields.phone = 'Enter a valid phone number';
  }
  const topic = typeof body.topic === 'string' ? body.topic.trim().toLowerCase() : '';
  if (!TOPICS.includes(topic)) fields.topic = 'Choose what this is about';
  const message = cleanText(body.message, true);
  lengthCheck(fields, 'message', message, {
    min: 10, max: 2000, required: true, empty: 'Write your message', range: 'Message should be 10–2000 characters',
  });
  return { fields, value: { name, email, phone: phone || '', topic, message } };
}

module.exports = {
  STATES,
  UNION_TERRITORIES,
  REGIONS,
  TOPICS,
  matchState,
  cleanText,
  normalizePhone,
  normalizeEmail,
  validateCheckout,
  validateContact,
  isObj,
};
