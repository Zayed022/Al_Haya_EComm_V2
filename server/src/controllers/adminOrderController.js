import mongoose from 'mongoose';
import Order from '../models/Order.js';
import { cancelAndRestockOrder, countOrderSales } from '../services/orderService.js';
import { syncOrderToShiprocket, syncOrdersBatch, assignAwbToShiprocket, schedulePickupWithShiprocket, generateShiprocketManifest } from '../services/shiprocketService.js';

function escapeRegExp(value) { return String(value).slice(0, 100).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

function buildOrderFilter(query = {}) {
  const filter = {};
  const status = String(query.status || '').trim();
  const paymentStatus = String(query.paymentStatus || '').trim();
  const shiprocketStatus = String(query.shiprocketStatus || '').trim();
  if (['payment_pending', 'confirmed', 'processing', 'shipped', 'delivered', 'returned', 'cancelled', 'refunded'].includes(status)) filter.status = status;
  if (['pending', 'paid', 'failed', 'refunded'].includes(paymentStatus)) filter.paymentStatus = paymentStatus;
  if (['not_configured', 'pending', 'syncing', 'synced', 'failed'].includes(shiprocketStatus)) filter['shiprocket.status'] = shiprocketStatus;
  const search = String(query.search || '').trim();
  if (search) {
    const pattern = new RegExp(escapeRegExp(search), 'i');
    filter.$or = [{ orderNumber: pattern }, { 'customer.name': pattern }, { 'customer.email': pattern }, { 'customer.phone': pattern }, { 'shiprocket.awb': pattern }];
  }
  if (query.demo === 'exclude') filter.demoData = { $ne: true };
  if (query.demo === 'only') filter.demoData = true;
  return filter;
}

export async function listAdminOrders(req, res) {
  const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit || '50', 10) || 50));
  const page = Math.max(1, Number.parseInt(req.query.page || '1', 10) || 1);
  const filter = buildOrderFilter(req.query);
  const [orders, total] = await Promise.all([
    Order.find(filter).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    Order.countDocuments(filter),
  ]);
  return res.json({ orders, count: orders.length, total, page, limit, pages: Math.ceil(total / limit) });
}

function csvCell(value) {
  const raw = value == null ? '' : String(value);
  const protectedValue = /^[=+@-]/.test(raw) ? `'${raw}` : raw;
  return `"${protectedValue.replaceAll('"', '""')}"`;
}

export async function exportAdminOrdersCsv(req, res) {
  const filter = buildOrderFilter(req.query);
  const columns = [
    'Order number', 'Order date', 'Customer', 'Email', 'Phone', 'Address', 'Items',
    'Subtotal INR', 'Shipping INR', 'Charges INR', 'Coupon', 'Referral', 'Discount INR', 'Total INR',
    'Payment method', 'Payment status', 'Order status', 'Referral commission INR',
    'Referral commission status', 'Referral payout reference', 'Shiprocket status', 'Shiprocket order ID',
    'Shiprocket shipment ID', 'AWB', 'Courier', 'Tracking URL', 'Shiprocket status detail', 'Pickup status', 'Manifest URL', 'Manifest error', 'Demo record',
  ];
  res.status(200);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="noor-orders-${new Date().toISOString().slice(0, 10)}.csv"`);
  res.setHeader('Cache-Control', 'no-store');
  res.write('\uFEFF');
  res.write(`${columns.map(csvCell).join(',')}\r\n`);
  const cursor = Order.find(filter).sort({ createdAt: -1, _id: -1 }).lean().cursor({ batchSize: 100 });
  try {
    for await (const order of cursor) {
      const address = [order.customer?.address, order.customer?.landmark, order.customer?.city, order.customer?.state, order.customer?.postalCode].filter(Boolean).join(', ');
      const items = (order.items || []).map((item) => `${item.name} (${[item.color, item.bust ? `Bust ${item.bust} in` : '', item.length ? `Length ${item.length} in` : '', item.size].filter(Boolean).join(' / ')}) x${item.quantity}`).join('; ');
      const charges = (order.charges || []).map((line) => `${line.label}: ${Number(line.amount || 0).toFixed(2)}`).join('; ');
      const row = [
        order.orderNumber, order.createdAt?.toISOString?.() || '', order.customer?.name, order.customer?.email, order.customer?.phone,
        address, items, order.subtotal, order.shipping, charges, order.coupon?.code, order.referral?.code, order.discount, order.total,
        order.paymentMethod, order.paymentStatus, order.status, order.referral?.commissionAmount,
        order.referral?.commissionStatus, order.referral?.commissionPayoutReference, order.shiprocket?.status,
        order.shiprocket?.orderId, order.shiprocket?.shipmentId, order.shiprocket?.awb, order.shiprocket?.courierName,
        order.shiprocket?.trackingUrl, order.shiprocket?.lastStatus, order.shiprocket?.pickupStatus, order.shiprocket?.manifestUrl, order.shiprocket?.manifestError, order.demoData ? 'YES' : 'NO',
      ];
      if (!res.write(`${row.map(csvCell).join(',')}\r\n`)) await new Promise((resolve) => res.once('drain', resolve));
    }
    res.end();
  } catch (error) {
    cursor.close().catch(() => {});
    if (!res.headersSent) throw error;
    res.destroy(error);
  }
}

export async function updateAdminOrderStatus(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid order ID.' });
  const nextStatus = String(req.body?.status || '');
  if (!['confirmed', 'processing', 'shipped', 'delivered', 'returned', 'cancelled'].includes(nextStatus)) return res.status(400).json({ message: 'Choose a valid fulfilment status.' });
  let order;
  if (nextStatus === 'cancelled') {
    const current = await Order.findById(req.params.id).select('shiprocket status');
    if (!current) return res.status(404).json({ message: 'Order not found.' });
    const shiprocketAlreadyCancelled = /cancel/i.test(String(current.shiprocket?.lastStatus || ''));
    if (current.shiprocket?.status === 'synced' && current.shiprocket?.orderId && !shiprocketAlreadyCancelled) {
      return res.status(409).json({ message: 'This order already exists in Shiprocket. Cancel the order or shipment in Shiprocket first, wait for its cancellation status webhook, then mark it cancelled here. This prevents the courier panel and store records from drifting apart.' });
    }
    order = await cancelAndRestockOrder(req.params.id);
  } else {
    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        order = await Order.findById(req.params.id).session(session);
        if (!order) { const error = new Error('Order not found.'); error.status = 404; throw error; }
        const allowed = {
          confirmed: ['confirmed', 'processing'], processing: ['confirmed', 'processing', 'shipped'],
          shipped: ['confirmed', 'processing', 'shipped'], delivered: ['confirmed', 'processing', 'shipped', 'delivered'],
          returned: ['shipped', 'delivered', 'returned'],
        };
        if (!allowed[nextStatus].includes(order.status)) { const error = new Error(`Cannot move an order from ${order.status} to ${nextStatus}.`); error.status = 409; throw error; }
        order.status = nextStatus;
        if (nextStatus === 'delivered') {
          if (order.paymentMethod === 'COD') order.paymentStatus = 'paid';
          if (order.referral?.partnerId && order.referral.commissionStatus === 'pending') order.referral.commissionStatus = 'earned';
          await countOrderSales(order, session);
        }
        if (nextStatus === 'returned' && order.referral?.partnerId && order.referral.commissionStatus !== 'paid') order.referral.commissionStatus = 'void';
        await order.save({ session });
      });
    } finally { await session.endSession(); }
  }
  return res.json({ order });
}

export async function syncAdminOrderToShiprocket(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid order ID.' });
  const order = await Order.findById(req.params.id).select('demoData').lean();
  if (order?.demoData) return res.status(409).json({ message: 'This is a demo sample order. It must not be sent to Shiprocket.' });
  const result = await syncOrderToShiprocket(req.params.id);
  return res.json({ message: result.alreadySynced ? 'Order is already synced to Shiprocket.' : 'Order synced to Shiprocket.', order: result.order, shiprocket: result.shiprocket || null });
}

export async function assignAdminOrderAwb(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid order ID.' });
  const result = await assignAwbToShiprocket(req.params.id);
  return res.json({ message: result.alreadyAssigned ? 'An AWB is already assigned to this shipment.' : 'AWB assigned successfully.', order: result.order, shiprocket: result.shiprocket || null });
}

export async function scheduleAdminOrderPickup(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid order ID.' });
  const result = await schedulePickupWithShiprocket(req.params.id);
  const message = result.manifestGenerated
    ? (result.alreadyRequested ? 'Pickup is already requested and the manifest is available.' : 'Pickup requested and shipping manifest generated.')
    : result.manifestError
      ? `Pickup requested. Manifest still needs attention: ${result.manifestError}`
      : 'Pickup request sent to Shiprocket.';
  return res.json({ message, order: result.order, shiprocket: result.shiprocket || null, manifestError: result.manifestError || '' });
}

export async function generateAdminOrderManifest(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid order ID.' });
  const result = await generateShiprocketManifest(req.params.id);
  return res.json({ message: result.alreadyGenerated ? 'A shipping manifest is already available.' : 'Shipping manifest generated.', order: result.order, manifest: result.manifest || null });
}

export async function syncAdminOrdersBatch(req, res) {
  const result = await syncOrdersBatch({ date: String(req.body?.date || ''), limit: req.body?.limit || 25 });
  return res.json(result);
}
