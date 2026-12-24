import { quoteCheckout } from '../services/orderService.js';

export async function quotePromotions(req, res) {
  const quote = await quoteCheckout(req.body || {});
  return res.json({ quote });
}
