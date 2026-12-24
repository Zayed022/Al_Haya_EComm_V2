import { apiRequest } from './api.js';

const VISITOR_KEY = 'noor-cart-visitor-v1';
let memoryVisitorId = '';

function createId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const bytes = new Uint8Array(16);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) crypto.getRandomValues(bytes);
  else for (let index = 0; index < bytes.length; index += 1) bytes[index] = Math.floor(Math.random() * 256);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function getCartSessionId() {
  if (memoryVisitorId) return memoryVisitorId;
  try {
    const stored = localStorage.getItem(VISITOR_KEY);
    if (stored && /^[0-9a-f-]{36}$/i.test(stored)) {
      memoryVisitorId = stored;
      return stored;
    }
    memoryVisitorId = createId();
    localStorage.setItem(VISITOR_KEY, memoryVisitorId);
    return memoryVisitorId;
  } catch {
    memoryVisitorId = createId();
    return memoryVisitorId;
  }
}

export async function trackCartActivity({ items, stage = 'cart', customer = {}, contactConsent = false } = {}) {
  if (!Array.isArray(items)) return { saved: false };
  if (stage !== 'cleared' && !items.length) return { saved: false };
  const payload = {
    visitorId: getCartSessionId(),
    stage,
    items: items.map((item) => ({
      productId: String(item.productId || ''),
      variantId: String(item.variantId || ''),
      quantity: Math.max(1, Math.min(20, Math.floor(Number(item.quantity) || 1))),
    })),
    contactConsent: Boolean(contactConsent),
    customer: contactConsent ? {
      name: String(customer.name || '').trim(),
      email: String(customer.email || '').trim(),
      phone: String(customer.phone || '').replace(/\D/g, '').slice(-10),
    } : {},
  };
  try {
    return await apiRequest('/cart-activity', { method: 'POST', body: JSON.stringify(payload) });
  } catch {
    // Cart and checkout must never be blocked by best-effort activity capture.
    return { saved: false };
  }
}
