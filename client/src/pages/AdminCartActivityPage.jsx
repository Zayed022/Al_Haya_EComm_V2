import { useEffect, useState } from 'react';
import { ArrowLeft, Check, ExternalLink, Mail, Phone, RefreshCw, ShoppingBag, UserRound } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { apiRequest } from '../services/api.js';
import { formatCurrency } from '../utils/currency.js';

const dateTime = (value) => value ? new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value)) : '—';
const statuses = ['all', 'new', 'contacted', 'converted', 'dismissed'];

export default function AdminCartActivityPage() {
  const [activities, setActivities] = useState([]);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const navigate = useNavigate();

  async function refresh() {
    setLoading(true); setError('');
    try {
      const query = filter === 'all' ? '' : `?status=${encodeURIComponent(filter)}`;
      const result = await apiRequest(`/admin/cart-activity${query}`);
      setActivities(result.activities || []);
    } catch (requestError) { setError(requestError.message || 'Cart activity could not be loaded.'); }
    finally { setLoading(false); }
  }

  useEffect(() => { refresh(); }, [filter]);

  async function updateStatus(activity, status) {
    setBusyId(activity._id); setError(''); setMessage('');
    try {
      await apiRequest(`/admin/cart-activity/${activity._id}`, { method: 'PATCH', body: JSON.stringify({ status }) });
      setMessage(`Activity marked ${status}.`);
      await refresh();
    } catch (requestError) { setError(requestError.message || 'Could not update this activity.'); }
    finally { setBusyId(''); }
  }

  async function logout() {
    try { await apiRequest('/auth/logout', { method: 'POST' }); } catch { /* Session may already be expired. */ }
    navigate('/admin', { replace: true });
  }

  return <div className="admin-shell"><aside className="admin-sidebar"><Link to="/" className="wordmark">NOOR<span>®</span></Link><p className="admin-side-label">WORKSPACE</p><Link className="admin-nav-item" to="/admin/dashboard">Overview</Link><Link className="admin-nav-item" to="/admin/products">Products & media</Link><Link className="admin-nav-item" to="/admin/orders">Orders</Link><Link className="admin-nav-item" to="/admin/promotions">Offers & referrals</Link><Link className="admin-nav-item" to="/admin/storefront">Storefront & checkout</Link><Link className="admin-nav-item" to="/admin/messages">Contact inbox</Link><Link className="admin-nav-item active" to="/admin/cart-activity">Cart activity</Link><button className="admin-nav-item logout-button" type="button" onClick={logout}>Sign out</button><div className="admin-user"><span>SA</span><div><strong>Store admin</strong><small>Administrator</small></div></div></aside>
    <main className="admin-main"><header className="admin-topbar"><div><p className="eyebrow">CUSTOMER INTEREST</p><h1>Cart & checkout activity</h1></div><button className="export-button" type="button" onClick={refresh} disabled={loading}><RefreshCw size={14}/> Refresh</button></header>
      <div className="admin-demo-overview"><div><span className="admin-demo-pill">PRIVACY-AWARE LEADS</span><strong>See what customers considered buying.</strong><p>Cart contents are captured without personal details by default. Name, email and phone appear only when the customer explicitly agrees to be contacted about an unfinished checkout. DEMO SAMPLE records are fictional and cannot be marked as contacted.</p></div></div>
      <div className="admin-orders-toolbar cart-activity-filter"><label>Show activity<select value={filter} onChange={(event) => setFilter(event.target.value)}>{statuses.map((status) => <option key={status} value={status}>{status === 'all' ? 'All activity' : status[0].toUpperCase() + status.slice(1)}</option>)}</select></label></div>
      {error && <div className="admin-error">{error}</div>}{message && <div className="admin-inline-alert success">{message}</div>}
      {loading ? <div className="admin-loading">Loading cart activity…</div> : activities.length ? <section className="cart-activity-list">{activities.map((activity) => <article className="cart-activity-card" key={activity._id}>
        <div className="cart-activity-top"><div><span className={`admin-status-pill ${activity.followUpStatus === 'dismissed' ? 'archived' : 'live'}`}>{activity.followUpStatus}</span>{activity.demoData && <em className="admin-demo-pill">DEMO SAMPLE</em>}<small>{activity.stage === 'checkout' ? 'Reached checkout' : 'Added to bag'} · {dateTime(activity.lastActivityAt)}</small></div><strong>{formatCurrency(activity.estimatedValue || 0)}</strong></div>
        <div className="cart-activity-items">{(activity.items || []).map((item, index) => <div className="cart-activity-item" key={`${item.variantId}-${index}`}>{item.image && <img src={item.image} alt=""/>}<div><strong>{item.name}</strong><small>{[item.color, item.bust ? `Bust ${item.bust} in` : '', item.length ? `Length ${item.length} in` : '', item.sku].filter(Boolean).join(' · ')}</small></div><span>× {item.quantity}</span></div>)}</div>
        <div className="cart-activity-contact">{activity.contactConsent && (activity.customer?.name || activity.customer?.email || activity.customer?.phone) ? <><UserRound size={15}/><strong>{activity.customer?.name || 'Customer'}</strong>{activity.customer?.email && <a href={`mailto:${activity.customer.email}`}><Mail size={13}/>{activity.customer.email}</a>}{activity.customer?.phone && <a href={`tel:${activity.customer.phone}`}><Phone size={13}/>{activity.customer.phone}</a>}</> : <span className="cart-activity-no-consent">Personal contact details are not available: customer did not opt in to follow-up.</span>}</div>
        {activity.convertedOrderNumber && <p className="cart-activity-converted">Converted to order <strong>{activity.convertedOrderNumber}</strong></p>}
        <div className="cart-activity-actions">{!activity.demoData && activity.contactConsent && activity.followUpStatus !== 'contacted' && activity.followUpStatus !== 'converted' && <button type="button" disabled={busyId === activity._id} onClick={() => updateStatus(activity, 'contacted')}><Check size={13}/> Mark contacted</button>}{!activity.demoData && activity.followUpStatus !== 'dismissed' && activity.followUpStatus !== 'converted' && <button type="button" className="quiet" disabled={busyId === activity._id} onClick={() => updateStatus(activity, 'dismissed')}>Dismiss</button>}{!activity.demoData && activity.followUpStatus === 'contacted' && <button type="button" className="quiet" disabled={busyId === activity._id} onClick={() => updateStatus(activity, 'new')}>Reopen</button>}</div>
      </article>)}</section> : <div className="admin-message-empty"><ShoppingBag size={25}/><h2>No cart activity found.</h2><p>When a customer adds an item to their bag, a privacy-aware activity record will appear here.</p><Link className="view-store-link" to="/shop">View storefront <ExternalLink size={13}/></Link></div>}
      <Link className="admin-back-link" to="/admin/dashboard"><ArrowLeft size={14}/> Back to overview</Link>
    </main></div>;
}
