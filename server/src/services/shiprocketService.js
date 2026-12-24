import mongoose from 'mongoose';
import Order from '../models/Order.js';
import { countOrderSales } from './orderService.js';

const API_BASE = 'https://apiv2.shiprocket.in/v1/external';
let tokenCache = { value: '', expiresAt: 0 };
let tokenRequest = null;
const configured = () => Boolean(process.env.SHIPROCKET_EMAIL && process.env.SHIPROCKET_PASSWORD && process.env.SHIPROCKET_PICKUP_LOCATION);

async function requestJson(url, { method = 'GET', token, body } = {}) {
  const response = await fetch(url, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(12000),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detail = payload.message || payload.errors && JSON.stringify(payload.errors) || payload.error || `Shiprocket returned HTTP ${response.status}.`;
    const error = new Error(String(detail).slice(0, 450)); error.status = response.status; throw error;
  }
  return payload;
}

async function getToken() {
  if (tokenCache.value && tokenCache.expiresAt > Date.now() + 60_000) return tokenCache.value;
  if (!tokenRequest) {
    tokenRequest = requestJson(`${API_BASE}/auth/login`, {
      method: 'POST',
      body: { email: process.env.SHIPROCKET_EMAIL, password: process.env.SHIPROCKET_PASSWORD },
    }).then((payload) => {
      if (!payload.token) throw new Error('Shiprocket authentication succeeded without returning an API token. Check the API user permissions.');
      tokenCache = { value: payload.token, expiresAt: Date.now() + 9 * 24 * 60 * 60 * 1000 };
      return tokenCache.value;
    }).finally(() => { tokenRequest = null; });
  }
  return tokenRequest;
}

function splitName(fullName = '') {
  const parts = String(fullName).trim().split(/\s+/).filter(Boolean);
  return { first: parts.shift() || 'Customer', last: parts.join(' ') };
}

function extractOrderRows(payload) {
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.data?.data)) return payload.data.data;
  if (Array.isArray(payload?.orders)) return payload.orders;
  return [];
}

async function findExistingShiprocketOrder(token, orderNumber) {
  const url = new URL(`${API_BASE}/orders`);
  url.searchParams.set('filter_by', 'channel_order_id');
  url.searchParams.set('filter', orderNumber);
  url.searchParams.set('page', '1');
  url.searchParams.set('per_page', '20');
  const payload = await requestJson(url.toString(), { token });
  const existing = extractOrderRows(payload).find((row) => String(row?.channel_order_id || '') === String(orderNumber));
  if (!existing) return null;
  const shipment = Array.isArray(existing.shipments) ? existing.shipments[0] : null;
  return {
    order_id: existing.id || existing.order_id,
    shipment_id: shipment?.id || existing.shipment_id || null,
    awb_code: shipment?.awb || shipment?.awb_code || existing.awb_code || '',
    courier_name: shipment?.courier_name || existing.courier_name || '',
    tracking_url: shipment?.tracking_url || existing.tracking_url || '',
    status: existing.status || shipment?.status || 'EXISTS IN SHIPROCKET',
  };
}

function toShiprocketPayload(order) {
  const { first, last } = splitName(order.customer?.name);
  const pickupLocation = String(process.env.SHIPROCKET_PICKUP_LOCATION || '').trim();
  const orderDate = new Date(order.createdAt || Date.now()).toISOString().slice(0, 10);
  const items = order.items.map((item) => ({
    name: item.name.slice(0, 120),
    sku: (item.sku || `NOOR-${item.variantId}`).slice(0, 80),
    units: item.quantity,
    selling_price: Number(item.unitPrice),
    discount: 0,
  }));
  return {
    order_id: order.orderNumber,
    order_date: orderDate,
    pickup_location: pickupLocation,
    comment: `NOOR website order ${order.orderNumber}`,
    billing_customer_name: first,
    billing_last_name: last,
    billing_address: order.customer.address,
    billing_address_2: order.customer.landmark || '',
    billing_city: order.customer.city,
    billing_pincode: Number(order.customer.postalCode),
    billing_state: order.customer.state,
    billing_country: 'India',
    billing_email: order.customer.email,
    billing_phone: order.customer.phone,
    shipping_is_billing: true,
    order_items: items,
    payment_method: order.paymentMethod === 'COD' ? 'COD' : 'Prepaid',
    shipping_charges: Number(order.shipping || 0),
    // Shiprocket exposes transaction_charges for additional checkout fees.
    // Keep the courier order's payable total aligned with the snapshot in NOOR.
    transaction_charges: (order.charges || []).filter((line) => String(line.key).toLowerCase() !== 'shipping').reduce((sum, line) => sum + Number(line.amount || 0), 0),
    total_discount: Number(order.discount || 0),
    sub_total: Math.max(0, Number(order.subtotal || 0) - Number(order.discount || 0)),
    length: Number(process.env.SHIPROCKET_LENGTH_CM || 25),
    breadth: Number(process.env.SHIPROCKET_BREADTH_CM || 20),
    height: Number(process.env.SHIPROCKET_HEIGHT_CM || 8),
    weight: Number(process.env.SHIPROCKET_WEIGHT_KG || 0.6),
    ...(order.paymentMethod === 'COD' ? { cod_amount: Number(order.total) } : { cod_amount: 0 }),
  };
}

export async function syncOrderToShiprocket(orderId) {
  if (!configured()) {
    const error = new Error('Shiprocket is not configured. Add SHIPROCKET_EMAIL, SHIPROCKET_PASSWORD and SHIPROCKET_PICKUP_LOCATION in Vercel environment variables.');
    error.status = 503; throw error;
  }

  const initial = await Order.findById(orderId);
  if (!initial) { const error = new Error('Order not found.'); error.status = 404; throw error; }
  if (initial.demoData) { const error = new Error('Demo sample orders are never sent to Shiprocket.'); error.status = 409; throw error; }
  if (initial.shiprocket?.status === 'synced') return { order: initial, alreadySynced: true };
  const eligible = initial.paymentMethod === 'COD'
    ? ['confirmed', 'processing', 'shipped', 'delivered'].includes(initial.status)
    : initial.paymentStatus === 'paid';
  if (!eligible) { const error = new Error('Only confirmed COD orders or successfully paid online orders can be sent to Shiprocket.'); error.status = 409; throw error; }

  const staleBefore = new Date(Date.now() - 10 * 60 * 1000);
  const locked = await Order.findOneAndUpdate({
    _id: orderId,
    'shiprocket.status': { $ne: 'synced' },
    $or: [
      { 'shiprocket.status': { $ne: 'syncing' } },
      { 'shiprocket.syncLockedAt': { $lt: staleBefore } },
      { 'shiprocket.syncLockedAt': null },
    ],
  }, { $set: { 'shiprocket.status': 'syncing', 'shiprocket.syncLockedAt': new Date(), 'shiprocket.lastError': '' } }, { new: true });

  if (!locked) {
    const latest = await Order.findById(orderId);
    if (latest?.shiprocket?.status === 'synced') return { order: latest, alreadySynced: true };
    const error = new Error('This order is already being synced to Shiprocket. Refresh in a moment.'); error.status = 409; throw error;
  }

  try {
    const token = await getToken();
    // Reconcile before creating. A timeout can happen after Shiprocket accepted the
    // request but before this function received the response; searching by our
    // channel order ID prevents a retry from creating a duplicate external order.
    const existing = await findExistingShiprocketOrder(token, locked.orderNumber);
    const result = existing || await requestJson(`${API_BASE}/orders/create/adhoc`, { method: 'POST', token, body: toShiprocketPayload(locked) });
    if (!result.order_id) throw new Error(`Shiprocket did not confirm an order ID. Response: ${JSON.stringify(result).slice(0, 300)}`);
    const shipmentId = Number(result.shipment_id) || null;
    const order = await Order.findByIdAndUpdate(orderId, {
      $set: {
        'shiprocket.status': 'synced', 'shiprocket.orderId': Number(result.order_id),
        'shiprocket.shipmentId': shipmentId, 'shiprocket.awb': result.awb_code || '',
        'shiprocket.courierName': result.courier_name || '', 'shiprocket.trackingUrl': result.tracking_url || '',
        'shiprocket.lastStatus': result.status || (existing ? 'EXISTS IN SHIPROCKET' : 'NEW'), 'shiprocket.lastError': '',
        'shiprocket.syncedAt': new Date(), 'shiprocket.syncLockedAt': null,
      },
    }, { new: true });
    return { order, shiprocket: result, alreadySynced: Boolean(existing) };
  } catch (error) {
    await Order.updateOne({ _id: orderId }, { $set: { 'shiprocket.status': 'failed', 'shiprocket.lastError': String(error.message || 'Shiprocket sync failed').slice(0, 500), 'shiprocket.syncLockedAt': null } });
    throw error;
  }
}


function unwrapShiprocketData(payload) {
  return payload?.response?.data || payload?.data || payload?.response || payload || {};
}

export async function assignAwbToShiprocket(orderId) {
  if (!configured()) {
    const error = new Error('Shiprocket is not configured. Add the API user credentials and pickup location in the server environment.');
    error.status = 503; throw error;
  }
  const initial = await Order.findById(orderId);
  if (!initial) { const error = new Error('Order not found.'); error.status = 404; throw error; }
  if (initial.demoData) { const error = new Error('Demo sample orders cannot be assigned a real AWB.'); error.status = 409; throw error; }
  if (initial.shiprocket?.awb) return { order: initial, alreadyAssigned: true };
  if (initial.shiprocket?.status !== 'synced' || !initial.shiprocket?.shipmentId) {
    const error = new Error('Send the order to Shiprocket first. A Shiprocket shipment ID is required before AWB assignment.'); error.status = 409; throw error;
  }

  const staleBefore = new Date(Date.now() - 5 * 60 * 1000);
  const locked = await Order.findOneAndUpdate({
    _id: orderId,
    'shiprocket.status': 'synced',
    $or: [
      { 'shiprocket.awb': '' }, { 'shiprocket.awb': { $exists: false } },
    ],
    $and: [{ $or: [{ 'shiprocket.awbAssignLockedAt': null }, { 'shiprocket.awbAssignLockedAt': { $lt: staleBefore } }] }],
  }, { $set: { 'shiprocket.awbAssignLockedAt': new Date() } }, { new: true });

  if (!locked) {
    const latest = await Order.findById(orderId);
    if (latest?.shiprocket?.awb) return { order: latest, alreadyAssigned: true };
    const error = new Error('AWB assignment is already in progress. Refresh this order in a moment.'); error.status = 409; throw error;
  }

  try {
    const token = await getToken();
    const body = { shipment_id: Number(locked.shiprocket.shipmentId) };
    if (process.env.SHIPROCKET_COURIER_ID && /^\d+$/.test(process.env.SHIPROCKET_COURIER_ID)) body.courier_id = Number(process.env.SHIPROCKET_COURIER_ID);
    const raw = await requestJson(`${API_BASE}/courier/assign/awb`, { method: 'POST', token, body });
    const data = unwrapShiprocketData(raw);
    const awb = String(data.awb_code || data.awb || raw.awb_code || raw.awb || '').trim();
    const courierName = String(data.courier_name || data.courier_company || raw.courier_name || '').trim();
    if (!awb) throw new Error(`Shiprocket did not return an AWB number. ${String(raw.message || data.message || '').slice(0, 240)}`);
    let trackingUrl = String(data.tracking_url || data.awb_track_url || raw.tracking_url || '').trim();
    if (!trackingUrl) {
      try {
        const tracking = await requestJson(`${API_BASE}/courier/track/shipment/${encodeURIComponent(locked.shiprocket.shipmentId)}`, { token });
        const trackingData = tracking?.tracking_data || tracking?.data?.tracking_data || tracking?.data || {};
        trackingUrl = String(trackingData.track_url || trackingData.tracking_url || '').trim();
      } catch { /* Tracking URL is optional; the public order lookup will still show AWB and status. */ }
    }
    const order = await Order.findByIdAndUpdate(orderId, { $set: {
      'shiprocket.awb': awb,
      'shiprocket.courierName': courierName,
      'shiprocket.trackingUrl': trackingUrl,
      'shiprocket.awbAssignedAt': new Date(),
      'shiprocket.lastStatus': String(data.status || raw.message || 'AWB ASSIGNED').slice(0, 100),
      'shiprocket.lastError': '',
      'shiprocket.awbAssignLockedAt': null,
    } }, { new: true });
    return { order, alreadyAssigned: false, shiprocket: raw };
  } catch (error) {
    await Order.updateOne({ _id: orderId }, { $set: { 'shiprocket.lastError': String(error.message || 'AWB assignment failed').slice(0, 500), 'shiprocket.awbAssignLockedAt': null } });
    throw error;
  }
}

export async function generateShiprocketManifest(orderId) {
  if (!configured()) {
    const error = new Error('Shiprocket is not configured. Add API user credentials and pickup location in the server environment.');
    error.status = 503; throw error;
  }
  const initial = await Order.findById(orderId);
  if (!initial) { const error = new Error('Order not found.'); error.status = 404; throw error; }
  if (initial.demoData) { const error = new Error('Demo sample orders cannot generate a real shipping manifest.'); error.status = 409; throw error; }
  if (initial.shiprocket?.manifestUrl) return { order: initial, alreadyGenerated: true };
  if (initial.shiprocket?.pickupStatus !== 'requested' || !initial.shiprocket?.shipmentId || !initial.shiprocket?.awb) {
    const error = new Error('An AWB and confirmed pickup request are required before generating a manifest.'); error.status = 409; throw error;
  }

  const staleBefore = new Date(Date.now() - 5 * 60 * 1000);
  const locked = await Order.findOneAndUpdate({
    _id: orderId,
    'shiprocket.pickupStatus': 'requested',
    $or: [{ 'shiprocket.manifestUrl': '' }, { 'shiprocket.manifestUrl': { $exists: false } }],
    $and: [{ $or: [{ 'shiprocket.manifestLockedAt': null }, { 'shiprocket.manifestLockedAt': { $lt: staleBefore } }] }],
  }, { $set: { 'shiprocket.manifestLockedAt': new Date(), 'shiprocket.manifestError': '' } }, { new: true });
  if (!locked) {
    const latest = await Order.findById(orderId);
    if (latest?.shiprocket?.manifestUrl) return { order: latest, alreadyGenerated: true };
    const error = new Error('Manifest generation is already in progress. Refresh this order in a moment.'); error.status = 409; throw error;
  }

  try {
    const token = await getToken();
    const raw = await requestJson(`${API_BASE}/manifests/generate`, {
      method: 'POST', token, body: { shipment_id: [Number(locked.shiprocket.shipmentId)] },
    });
    const data = unwrapShiprocketData(raw);
    const manifestUrl = String(data.manifest_url || raw.manifest_url || '').trim();
    const accepted = Number(data.status ?? raw.status) === 1 && Boolean(manifestUrl);
    if (!accepted) throw new Error(String(raw.message || data.message || 'Shiprocket did not return a confirmed manifest URL.').slice(0, 350));
    const updated = await Order.findByIdAndUpdate(orderId, { $set: {
      'shiprocket.manifestUrl': manifestUrl,
      'shiprocket.manifestGeneratedAt': new Date(),
      'shiprocket.manifestLockedAt': null,
      'shiprocket.manifestError': '',
    } }, { new: true });
    return { order: updated, manifest: raw, alreadyGenerated: false };
  } catch (error) {
    await Order.updateOne({ _id: orderId }, { $set: {
      'shiprocket.manifestLockedAt': null,
      'shiprocket.manifestError': String(error.message || 'Manifest generation failed').slice(0, 500),
    } });
    throw error;
  }
}

export async function schedulePickupWithShiprocket(orderId) {
  if (!configured()) {
    const error = new Error('Shiprocket is not configured. Add API user credentials and pickup location in the server environment.');
    error.status = 503; throw error;
  }
  const initial = await Order.findById(orderId);
  if (!initial) { const error = new Error('Order not found.'); error.status = 404; throw error; }
  if (initial.demoData) { const error = new Error('Demo sample orders cannot request courier pickup.'); error.status = 409; throw error; }
  if (initial.shiprocket?.status !== 'synced' || !initial.shiprocket?.shipmentId || !initial.shiprocket?.awb) {
    const error = new Error('Assign an AWB to this shipment before requesting pickup.'); error.status = 409; throw error;
  }
  if (initial.shiprocket.pickupStatus === 'requested') {
    if (!initial.shiprocket.manifestUrl) {
      try {
        const manifest = await generateShiprocketManifest(orderId);
        return { order: manifest.order, alreadyRequested: true, manifestGenerated: true };
      } catch (error) {
        return { order: await Order.findById(orderId), alreadyRequested: true, manifestGenerated: false, manifestError: error.message };
      }
    }
    return { order: initial, alreadyRequested: true, manifestGenerated: true };
  }
  if (initial.shiprocket.pickupStatus === 'requesting') {
    const error = new Error('Pickup request is already in progress. Check the Shiprocket panel before retrying if this message remains.'); error.status = 409; throw error;
  }

  const locked = await Order.findOneAndUpdate({
    _id: orderId,
    'shiprocket.status': 'synced',
    $or: [{ 'shiprocket.pickupStatus': { $in: ['not_requested', 'failed'] } }, { 'shiprocket.pickupStatus': { $exists: false } }],
    'shiprocket.awb': { $ne: '' },
    'shiprocket.shipmentId': { $ne: null },
  }, { $set: { 'shiprocket.pickupStatus': 'requesting', 'shiprocket.pickupLockedAt': new Date(), 'shiprocket.pickupError': '' } }, { new: true });
  if (!locked) {
    const latest = await Order.findById(orderId);
    if (latest?.shiprocket?.pickupStatus === 'requested') return { order: latest, alreadyRequested: true, manifestGenerated: Boolean(latest.shiprocket.manifestUrl) };
    const error = new Error('Pickup request is already being processed. Refresh this order in a moment.'); error.status = 409; throw error;
  }

  const body = { shipment_id: [Number(locked.shiprocket.shipmentId)] };
  if (initial.shiprocket.pickupStatus === 'failed') body.status = 'retry';
  try {
    const token = await getToken();
    const result = await requestJson(`${API_BASE}/courier/generate/pickup`, { method: 'POST', token, body });
    const data = unwrapShiprocketData(result);
    const responseText = String(result?.message || data?.message || data?.status || '').toLowerCase();
    const explicitlyRejected = /\b(fail|failed|error|unable|rejected|not successful)\b/.test(responseText);
    const accepted = !explicitlyRejected && (Number(result?.pickup_status ?? data?.pickup_status ?? result?.status_code ?? data?.status_code) === 1 || /successfully|scheduled successfully|pickup request (created|generated|accepted)/.test(responseText));
    if (!accepted) throw new Error(String(result?.message || data?.message || 'Shiprocket did not confirm the pickup request.').slice(0, 300));
    await Order.updateOne({ _id: orderId }, { $set: {
      'shiprocket.pickupStatus': 'requested', 'shiprocket.pickupRequestedAt': new Date(), 'shiprocket.pickupLockedAt': null, 'shiprocket.pickupError': '',
      'shiprocket.lastStatus': String(data.status || result.message || 'PICKUP REQUESTED').slice(0, 100),
    } });
    try {
      const manifest = await generateShiprocketManifest(orderId);
      return { order: manifest.order, shiprocket: result, alreadyRequested: false, manifestGenerated: true };
    } catch (manifestError) {
      const updated = await Order.findById(orderId);
      return { order: updated, shiprocket: result, alreadyRequested: false, manifestGenerated: false, manifestError: manifestError.message };
    }
  } catch (error) {
    await Order.updateOne({ _id: orderId }, { $set: {
      'shiprocket.pickupStatus': 'failed', 'shiprocket.pickupLockedAt': null,
      'shiprocket.pickupError': String(error.message || 'Pickup request failed').slice(0, 500),
    } });
    throw error;
  }
}

export async function syncOrdersBatch({ date, limit = 25 } = {}) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(date || ''));
  const utcMidnight = match ? Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])) : NaN;
  if (!match || Number.isNaN(utcMidnight) || new Date(utcMidnight).toISOString().slice(0, 10) !== date) {
    const error = new Error('Provide a valid date in YYYY-MM-DD format.'); error.status = 400; throw error;
  }
  // Admin date filters are business dates in India (UTC+05:30), not UTC dates.
  const start = new Date(utcMidnight - (5 * 60 + 30) * 60 * 1000);
  const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);
  const orders = await Order.find({
    demoData: { $ne: true },
    createdAt: { $gte: start, $lt: end },
    'shiprocket.status': { $ne: 'synced' },
    $or: [{ paymentMethod: 'COD', status: { $in: ['confirmed', 'processing', 'shipped', 'delivered'] } }, { paymentMethod: 'RAZORPAY', paymentStatus: 'paid' }],
  }).sort({ createdAt: 1 }).limit(Math.min(5, Math.max(1, Number(limit) || 5))).select('_id').lean();
  // Keep external requests bounded; admins can repeat the batch until no eligible
  // orders remain. A small parallel group fits safely within a single Vercel call.
  const results = await Promise.all(orders.map(async (order) => {
    try { const result = await syncOrderToShiprocket(order._id); return { orderId: String(order._id), status: 'synced', orderNumber: result.order?.orderNumber }; }
    catch (error) { return { orderId: String(order._id), status: 'failed', error: error.message }; }
  }));
  return { attempted: results.length, synced: results.filter((item) => item.status === 'synced').length, failed: results.filter((item) => item.status === 'failed').length, results, moreMayRemain: results.length === 5 };
}

export async function processShiprocketWebhook(payload) {
  const orderNumber = String(payload?.channel_order_id || payload?.order_reference || payload?.order_id || '');
  const orderId = Number(payload?.order_id);
  const filter = { $or: [{ orderNumber }, ...(Number.isFinite(orderId) ? [{ 'shiprocket.orderId': orderId }] : [])] };
  const update = {
    $set: {
      ...((payload?.awb || payload?.awb_code) ? { 'shiprocket.awb': String(payload.awb || payload.awb_code) } : {}),
      ...(payload?.courier_name ? { 'shiprocket.courierName': String(payload.courier_name) } : {}),
      ...(payload?.tracking_url ? { 'shiprocket.trackingUrl': String(payload.tracking_url) } : {}),
      'shiprocket.lastStatus': String(payload?.current_status || payload?.shipment_status || 'UPDATED').slice(0, 100),
    },
  };
  const session = await mongoose.startSession();
  let order;
  try {
    await session.withTransaction(async () => {
      order = await Order.findOne(filter).session(session);
      if (!order) return;
      Object.assign(order.shiprocket, {
        ...(payload?.awb || payload?.awb_code ? { awb: String(payload.awb || payload.awb_code) } : {}),
        ...(payload?.courier_name ? { courierName: String(payload.courier_name) } : {}),
        ...(payload?.tracking_url ? { trackingUrl: String(payload.tracking_url) } : {}),
        lastStatus: String(payload?.current_status || payload?.shipment_status || 'UPDATED').slice(0, 100),
        ...(/pickup scheduled|pickup generated/i.test(String(payload?.current_status || payload?.shipment_status || '')) ? { pickupStatus: 'requested', pickupRequestedAt: order.shiprocket?.pickupRequestedAt || new Date(), pickupLockedAt: null, pickupError: '' } : {}),
      });
      const text = String(payload?.current_status || payload?.shipment_status || '').toLowerCase();
      const isReturn = /\brto\b|return to origin|returned|return initiated/.test(text);
      if (isReturn && !['cancelled', 'refunded'].includes(order.status)) {
        order.status = 'returned';
        if (order.referral?.partnerId && order.referral.commissionStatus !== 'paid') order.referral.commissionStatus = 'void';
      } else if (text.includes('delivered') && order.status !== 'cancelled' && order.status !== 'returned') {
        order.status = 'delivered';
        if (order.paymentMethod === 'COD') order.paymentStatus = 'paid';
        if (order.referral?.partnerId && order.referral.commissionStatus === 'pending') order.referral.commissionStatus = 'earned';
        await countOrderSales(order, session);
      } else if ((text.includes('shipped') || text.includes('transit') || text.includes('out for delivery')) && ['confirmed', 'processing'].includes(order.status)) {
        order.status = 'shipped';
      }
      await order.save({ session });
    });
  } finally { await session.endSession(); }
  return order;
}
