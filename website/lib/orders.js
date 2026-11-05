'use strict';
/* Order lifecycle helpers shared by the public and admin APIs. Pure functions on order objects. */
const { csvCell } = require('./http');
const { fmtIst } = require('./ids');

const ORDER_STATUSES = [
  'pending_payment', 'payment_failed', 'confirmed', 'paid', 'packed', 'shipped', 'delivered', 'cancelled', 'refunded',
];

const DEFAULT_STATUS_NOTES = {
  pending_payment: 'Waiting for payment',
  payment_failed: 'Payment failed',
  confirmed: 'Order confirmed',
  paid: 'Payment received',
  packed: 'Packed and ready to ship',
  shipped: 'Shipped',
  delivered: 'Delivered',
  cancelled: 'Order cancelled',
  refunded: 'Refund issued',
};

function publicTimeline(timeline) {
  return (Array.isArray(timeline) ? timeline : [])
    .filter((e) => e && !e.internal)
    .map((e) => ({ status: e.status, at: e.at, note: e.note || '' }));
}

function trackingNote(o) {
  const bits = [o.courier, o.trackingId ? `tracking ID ${o.trackingId}` : ''].filter(Boolean);
  return bits.length ? `Shipping details: ${bits.join(', ')}` : 'Shipping details updated';
}

/** Marks an order paid (idempotent). Returns false when nothing changed. */
function markPaid(o, { provider, razorpayPaymentId, via, note, at }) {
  o.payment = o.payment && typeof o.payment === 'object' ? o.payment : {};
  if (o.payment.paidAt) {
    if (razorpayPaymentId && !o.payment.razorpayPaymentId) {
      o.payment.razorpayPaymentId = razorpayPaymentId;
      o.updatedAt = at;
      return true;
    }
    return false;
  }
  o.payment.provider = provider;
  o.payment.status = 'paid';
  o.payment.paidAt = at;
  o.payment.via = via;
  if (razorpayPaymentId) o.payment.razorpayPaymentId = razorpayPaymentId;
  delete o.payment.error;
  o.updatedAt = at;
  if (o.status === 'pending_payment' || o.status === 'payment_failed') {
    o.status = 'paid';
    o.timeline.push({ status: 'paid', at, note: note || 'Payment received', by: via });
  } else {
    o.timeline.push({
      status: o.status,
      at,
      note: `Payment received while the order was ${o.status}. Check whether a refund is needed.`,
      internal: true,
      by: via,
    });
  }
  return true;
}

/**
 * Applies an admin update { status?, courier?, trackingId?, note?, internal? } in place.
 * Returns false when nothing changed.
 */
function applyAdminUpdate(o, { status, courier, trackingId, note, internal }, { at, by }) {
  o.payment = o.payment && typeof o.payment === 'object' ? o.payment : {};
  let shippingChanged = false;
  if (courier !== undefined && courier !== (o.courier || '')) {
    o.courier = courier || null;
    shippingChanged = true;
  }
  if (trackingId !== undefined && trackingId !== (o.trackingId || '')) {
    o.trackingId = trackingId || null;
    shippingChanged = true;
  }
  const from = o.status;
  const statusChanged = Boolean(status) && status !== o.status;
  if (statusChanged) {
    o.status = status;
    if (status === 'paid' && !o.payment.paidAt) Object.assign(o.payment, { status: 'paid', paidAt: at, via: 'admin' });
    if (status === 'delivered' && o.paymentMethod === 'cod' && !o.payment.paidAt) {
      Object.assign(o.payment, { status: 'paid', paidAt: at, via: 'cod' });
    }
    if (status === 'refunded') Object.assign(o.payment, { status: 'refunded', refundedAt: at });
  }
  const publicNote = note && !internal ? note : '';
  const entries = [];
  if (statusChanged) {
    let def = DEFAULT_STATUS_NOTES[status] || '';
    if (status === 'shipped' && (o.courier || o.trackingId)) def = `Shipped. ${trackingNote(o)}`;
    entries.push({ status: o.status, at, note: publicNote || def, by });
  } else if (shippingChanged) {
    entries.push({ status: o.status, at, note: publicNote || trackingNote(o), by });
  } else if (publicNote) {
    entries.push({ status: o.status, at, note: publicNote, by });
  }
  if (note && internal) entries.push({ status: o.status, at, note, internal: true, by });
  if (!entries.length) return false;
  o.timeline.push(...entries);
  o.updatedAt = at;
  return { from, to: o.status, statusChanged, shippingChanged };
}

const CSV_COLUMNS = [
  ['Order ID', (o) => o.id],
  ['Created (IST)', (o) => fmtIst(o.createdAt)],
  ['Status', (o) => o.status],
  ['Payment method', (o) => o.paymentMethod],
  ['Payment provider', (o) => o.payment && o.payment.provider],
  ['Payment status', (o) => o.payment && o.payment.status],
  ['Paid at (IST)', (o) => fmtIst(o.payment && o.payment.paidAt)],
  ['Razorpay order ID', (o) => o.payment && o.payment.razorpayOrderId],
  ['Razorpay payment ID', (o) => o.payment && o.payment.razorpayPaymentId],
  ['Customer name', (o) => o.customer && o.customer.name],
  ['Phone', (o) => o.customer && o.customer.phone],
  ['Email', (o) => o.customer && o.customer.email],
  ['Address line 1', (o) => o.address && o.address.line1],
  ['Address line 2', (o) => o.address && o.address.line2],
  ['Landmark', (o) => o.address && o.address.landmark],
  ['City', (o) => o.address && o.address.city],
  ['State', (o) => o.address && o.address.state],
  ['Pincode', (o) => o.address && o.address.pincode],
  ['Items', (o) => (o.lines || []).map((l) => `${l.qty} x ${l.name} (${l.label})`).join('; ')],
  ['Packs', (o) => (o.lines || []).reduce((n, l) => n + (l.packs || 0), 0)],
  ['Subtotal', (o) => o.totals && o.totals.subtotal],
  ['Coupon', (o) => o.coupon && o.coupon.code],
  ['Discount', (o) => o.totals && o.totals.discount],
  ['Shipping', (o) => o.totals && o.totals.shipping],
  ['COD fee', (o) => o.totals && o.totals.codFee],
  ['Total', (o) => o.totals && o.totals.total],
  ['Courier', (o) => o.courier],
  ['Tracking ID', (o) => o.trackingId],
  ['Customer notes', (o) => o.notes],
];

function ordersCsv(orders) {
  const rows = [CSV_COLUMNS.map(([h]) => csvCell(h)).join(',')];
  for (const o of orders) rows.push(CSV_COLUMNS.map(([, get]) => csvCell(get(o))).join(','));
  return '﻿' + rows.join('\r\n') + '\r\n';
}

module.exports = { ORDER_STATUSES, DEFAULT_STATUS_NOTES, publicTimeline, trackingNote, markPaid, applyAdminUpdate, ordersCsv };
