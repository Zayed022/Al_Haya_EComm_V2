import Order from '../models/Order.js';
import { reserveAndCreateOrder, publicOrder } from '../services/orderService.js';
import { syncOrderToShiprocket } from '../services/shiprocketService.js';

export async function createCodOrder(req, res) {
  if (req.body?.paymentMethod && req.body.paymentMethod !== 'COD') return res.status(400).json({ message: 'Use the online payment endpoint for Razorpay orders.' });
  let { order } = await reserveAndCreateOrder(req.body, 'COD');
  if (process.env.SHIPROCKET_EMAIL && process.env.SHIPROCKET_PASSWORD && process.env.SHIPROCKET_PICKUP_LOCATION) {
    try { ({ order } = await syncOrderToShiprocket(order._id)); }
    catch (error) { console.error('Shiprocket sync deferred for order', order.orderNumber, error.message); }
  }
  return res.status(201).json({ order: publicOrder(order) });
}

export async function trackPublicOrder(req, res) {
  // Phone-only lookup is intentionally limited to recent, non-demo orders.
  // Never return delivery addresses, email addresses or full customer records.
  const phone = String(req.body?.phone || '').replace(/\D/g, '').slice(-10);
  if (!/^[6-9]\d{9}$/.test(phone)) {
    return res.status(400).json({ message: 'Enter the 10-digit mobile number used at checkout.' });
  }

  res.set('Cache-Control', 'no-store');
  const rows = await Order.find({ 'customer.phone': phone, demoData: { $ne: true } })
    .select('orderNumber status createdAt shiprocket')
    .sort({ createdAt: -1 })
    .limit(10)
    .lean();

  if (!rows.length) {
    return res.status(404).json({ message: 'No recent orders were found for this mobile number.' });
  }

  const orders = rows.map((order) => ({
    orderNumber: order.orderNumber,
    status: order.status,
    createdAt: order.createdAt,
    shipping: {
      awb: order.shiprocket?.awb || '',
      courierName: order.shiprocket?.courierName || '',
      trackingUrl: order.shiprocket?.trackingUrl || '',
      lastStatus: order.shiprocket?.lastStatus || '',
      pickupStatus: order.shiprocket?.pickupStatus || 'not_requested',
    },
  }));

  return res.json({ orders, count: orders.length });
}
