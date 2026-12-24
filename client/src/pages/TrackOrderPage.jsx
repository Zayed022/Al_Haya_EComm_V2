import { useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, ExternalLink, PackageCheck, Search, Truck } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import SiteHeader from '../components/SiteHeader.jsx';
import { apiRequest } from '../services/api.js';
import { formatCurrency } from '../utils/currency.js';

const formatDate = (value) => value ? new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value)) : '—';
const label = (value) => String(value || 'pending').replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());

export default function TrackOrderPage() {
  const [searchParams] = useSearchParams();
  const [orderNumber, setOrderNumber] = useState(() => searchParams.get('order') || '');
  const [phone, setPhone] = useState('');
  const [order, setOrder] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event) {
    event.preventDefault();
    setBusy(true); setError(''); setOrder(null);
    try {
      const result = await apiRequest('/orders/track', { method: 'POST', body: JSON.stringify({ orderNumber, phone }) });
      setOrder(result.order);
    } catch (requestError) {
      setError(requestError.message || 'We could not retrieve this order.');
    } finally { setBusy(false); }
  }

  return <div className="storefront"><SiteHeader/><main className="track-order-page section-pad">
    <div className="detail-breadcrumb"><Link to="/">Home</Link><span>/</span><strong>Track your order</strong></div>
    <header className="track-order-heading"><p className="eyebrow">YOUR NOOR ORDER</p><h1>Follow its <em>journey.</em></h1><p>Enter your order reference and the mobile number used at checkout.</p></header>
    <form className="track-order-form" onSubmit={submit}>
      <label className="checkout-field"><span>Order reference</span><input value={orderNumber} onChange={(event) => setOrderNumber(event.target.value.toUpperCase())} placeholder="NOOR-261224-AB12CD34" required autoComplete="off"/></label>
      <label className="checkout-field"><span>Mobile number</span><input value={phone} onChange={(event) => setPhone(event.target.value.replace(/\D/g, '').slice(0, 10))} placeholder="10-digit mobile number" inputMode="numeric" required/></label>
      <button className="button button-dark" type="submit" disabled={busy}>{busy ? 'Finding your order…' : 'Track order'} <Search size={15}/></button>
      {error && <p className="checkout-error" role="alert">{error}</p>}
    </form>
    {order && <section className="track-order-result">
      <div className="track-order-result-head"><div><p className="eyebrow">ORDER {order.orderNumber}</p><h2>{label(order.status)}</h2><p>Placed {formatDate(order.createdAt)}</p></div><span className="track-status-icon"><PackageCheck size={24}/></span></div>
      <div className="track-order-meta"><span>Payment <strong>{label(order.paymentStatus)}</strong></span><span>Method <strong>{order.paymentMethod === 'COD' ? 'Cash on Delivery' : 'Razorpay'}</strong></span><span>Total <strong>{formatCurrency(order.total)}</strong></span></div>
      {order.items?.map((item, index) => <div className="track-order-item" key={`${item.name}-${index}`}>{item.image && <img src={item.image} alt={item.name}/>}<div><strong>{item.name}</strong><small>{[item.color, item.bust ? `Bust ${item.bust} in` : '', item.length ? `Length ${item.length} in` : ''].filter(Boolean).join(' · ') || 'One size'} · Qty {item.quantity}</small></div></div>)}
      <div className="track-shipment-card"><div><Truck size={18}/><strong>Delivery updates</strong></div><p>{order.shipping?.lastStatus ? label(order.shipping.lastStatus) : order.status === 'delivered' ? 'Delivered' : 'Shipment information will appear here once the order is handed to the courier.'}</p>{order.shipping?.awb && <span>AWB <strong>{order.shipping.awb}</strong></span>}{order.shipping?.courierName && <span>Courier <strong>{order.shipping.courierName}</strong></span>}{order.shipping?.trackingUrl && <a href={order.shipping.trackingUrl} target="_blank" rel="noreferrer">View live courier tracking <ExternalLink size={13}/></a>}</div>
    </section>}
    <Link to="/shop" className="track-order-back"><ArrowLeft size={14}/> Continue shopping <ArrowRight size={14}/></Link>
  </main><footer className="new-site-footer compact-footer"><div className="footer-bottom"><small>© {new Date().getFullYear()} NOOR. Built with intention.</small><Link to="/contact">Need help?</Link></div></footer></div>;
}
