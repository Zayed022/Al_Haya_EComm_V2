import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Download, ExternalLink, FileText, PackageCheck, Printer, RefreshCw, Search, ShoppingBag, Truck } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { apiRequest } from '../services/api.js';
import { formatCurrency } from '../utils/currency.js';
import { downloadInvoicePdf, downloadOrdersReportPdf } from '../utils/invoicePdf.js';

const statuses = ['all', 'payment_pending', 'confirmed', 'processing', 'shipped', 'delivered', 'returned', 'cancelled', 'refunded'];
const paymentStatuses = ['all', 'pending', 'paid', 'failed', 'refunded'];
const shiprocketStatuses = ['all', 'not_configured', 'pending', 'syncing', 'synced', 'failed'];
const money = (value) => formatCurrency(Number(value) || 0);
const dateTime = (value) => value ? new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value)) : '—';
const todayIndia = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
function escapeCsv(value) { const text = String(value ?? ''); const safe = /^[=+@\-\t\r]/.test(text) ? `'${text}` : text; return `"${safe.replaceAll('"', '""')}"`; }

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [paymentStatus, setPaymentStatus] = useState('all');
  const [shiprocketStatus, setShiprocketStatus] = useState('all');
  const [expandedId, setExpandedId] = useState('');
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [batchDate, setBatchDate] = useState(todayIndia());
  const [workingId, setWorkingId] = useState('');
  const [statusDraft, setStatusDraft] = useState({});
  const [batchBusy, setBatchBusy] = useState(false);
  const [exportBusy, setExportBusy] = useState(false);
  const [pdfExportBusy, setPdfExportBusy] = useState(false);
  const navigate = useNavigate();

  async function refresh() {
    setLoading(true); setError(''); setMessage('');
    try {
      const query = new URLSearchParams({ limit: '50', page: String(page) });
      if (search.trim()) query.set('search', search.trim());
      if (status !== 'all') query.set('status', status);
      if (paymentStatus !== 'all') query.set('paymentStatus', paymentStatus);
      if (shiprocketStatus !== 'all') query.set('shiprocketStatus', shiprocketStatus);
      const result = await apiRequest(`/admin/orders?${query}`);
      setOrders(result.orders || []); setPages(result.pages || 1); setTotal(result.total || 0);
    } catch (requestError) { setError(requestError.message || 'Orders could not be loaded.'); }
    finally { setLoading(false); }
  }

  useEffect(() => { refresh(); }, [status, paymentStatus, shiprocketStatus, page]);

  async function logout() {
    try { await apiRequest('/auth/logout', { method: 'POST' }); } catch { /* The session cookie can already be expired. */ }
    navigate('/admin', { replace: true });
  }

  const totals = useMemo(() => ({
    value: orders.reduce((sum, order) => sum + Number(order.total || 0), 0),
    pending: orders.filter((order) => order.paymentStatus === 'pending').length,
    shiprocketPending: orders.filter((order) => ['pending', 'failed', 'not_configured'].includes(order.shiprocket?.status)).length,
  }), [orders]);

  function downloadCsv() {
    const columns = ['Order number', 'Order date', 'Customer', 'Email', 'Phone', 'Address', 'Items', 'Subtotal INR', 'Shipping INR', 'Coupon', 'Referral', 'Discount INR', 'Total INR', 'Payment method', 'Payment status', 'Order status', 'Referral commission INR', 'Referral commission status', 'Referral payout reference', 'Shiprocket status', 'Shiprocket AWB', 'Shiprocket tracking URL', 'Shiprocket last error', 'Pickup status', 'Manifest URL', 'Manifest error', 'Demo record'];
    const rows = orders.map((order) => [order.orderNumber, dateTime(order.createdAt), order.customer?.name, order.customer?.email, order.customer?.phone, [order.customer?.address, order.customer?.landmark, order.customer?.city, order.customer?.state, order.customer?.postalCode].filter(Boolean).join(', '), order.items?.map((item) => `${item.name} (${[item.color, item.bust ? `Bust ${item.bust} in` : '', item.length ? `Length ${item.length} in` : '', item.size].filter(Boolean).join(' / ')}) x${item.quantity}`).join('; '), order.subtotal, order.shipping, order.coupon?.code, order.referral?.code, order.discount, order.total, order.paymentMethod, order.paymentStatus, order.status, order.referral?.commissionAmount, order.referral?.commissionStatus, order.referral?.commissionPayoutReference, order.shiprocket?.status, order.shiprocket?.awb, order.shiprocket?.trackingUrl, order.shiprocket?.lastError, order.shiprocket?.pickupStatus, order.shiprocket?.manifestUrl, order.shiprocket?.manifestError, order.demoData ? 'YES' : 'NO']);
    const content = '\uFEFF' + [columns, ...rows].map((row) => row.map(escapeCsv).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8;' }));
    const anchor = document.createElement('a'); anchor.href = url; anchor.download = `noor-orders-page-${page}-${todayIndia()}.csv`; anchor.click(); URL.revokeObjectURL(url);
  }

  async function exportAllOrders() {
    setExportBusy(true); setError('');
    try {
      const query = new URLSearchParams();
      if (search.trim()) query.set('search', search.trim());
      if (status !== 'all') query.set('status', status);
      if (paymentStatus !== 'all') query.set('paymentStatus', paymentStatus);
      if (shiprocketStatus !== 'all') query.set('shiprocketStatus', shiprocketStatus);
      const localApi = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
      const base = localApi ? (import.meta.env.VITE_API_URL || 'http://localhost:4000/api').replace(/\/$/, '') : '/api';
      const response = await fetch(`${base}/admin/orders/export.csv?${query.toString()}`, { credentials: 'include' });
      if (!response.ok) {
        const failure = await response.json().catch(() => ({}));
        throw new Error(failure.message || `Export failed (${response.status}).`);
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a'); anchor.href = url; anchor.download = `noor-orders-${todayIndia()}.csv`;
      document.body.appendChild(anchor); anchor.click(); anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (exportError) { setError(exportError.message || 'Orders could not be exported.'); }
    finally { setExportBusy(false); }
  }

  async function exportAllOrdersPdf() {
    setPdfExportBusy(true); setError(''); setMessage('');
    try {
      const query = new URLSearchParams({ limit: '100', page: '1' });
      if (search.trim()) query.set('search', search.trim());
      if (status !== 'all') query.set('status', status);
      if (paymentStatus !== 'all') query.set('paymentStatus', paymentStatus);
      if (shiprocketStatus !== 'all') query.set('shiprocketStatus', shiprocketStatus);
      const first = await apiRequest(`/admin/orders?${query}`);
      const count = Number(first.total) || 0;
      if (!count) throw new Error('There are no matching orders to export.');
      if (count > 5000) throw new Error('PDF report export is limited to 5,000 matching orders to protect browser memory. Use Export all matching CSV for larger order histories.');
      const allOrders = [...(first.orders || [])];
      const pagesToFetch = Number(first.pages) || 1;
      for (let currentPage = 2; currentPage <= pagesToFetch; currentPage += 1) {
        const pageQuery = new URLSearchParams(query);
        pageQuery.set('page', String(currentPage));
        const result = await apiRequest(`/admin/orders?${pageQuery}`);
        allOrders.push(...(result.orders || []));
      }
      downloadOrdersReportPdf(allOrders, {
        filters: [search.trim() ? `Search: ${search.trim()}` : '', status !== 'all' ? `Status: ${status}` : '', paymentStatus !== 'all' ? `Payment: ${paymentStatus}` : '', shiprocketStatus !== 'all' ? `Shiprocket: ${shiprocketStatus}` : ''].filter(Boolean).join(' | ') || 'All matching orders',
      });
      setMessage(`PDF report downloaded with ${allOrders.length} matching orders.`);
    } catch (exportError) { setError(exportError.message || 'Order PDF report could not be generated.'); }
    finally { setPdfExportBusy(false); }
  }

  function downloadInvoice(order) {
    try { downloadInvoicePdf(order); }
    catch (invoiceError) { setError(invoiceError.message || 'Invoice could not be generated.'); }
  }

  async function assignAwb(order) {
    setWorkingId(order._id); setError(''); setMessage('');
    try {
      const result = await apiRequest(`/admin/orders/${order._id}/shiprocket/assign-awb`, { method: 'POST', body: JSON.stringify({}) });
      setMessage(result.message || `AWB assigned to ${order.orderNumber}.`); await refresh();
    } catch (requestError) { setError(`${order.orderNumber}: ${requestError.message || 'AWB assignment failed.'}`); await refresh(); }
    finally { setWorkingId(''); }
  }

  async function schedulePickup(order) {
    setWorkingId(order._id); setError(''); setMessage('');
    try {
      const result = await apiRequest(`/admin/orders/${order._id}/shiprocket/schedule-pickup`, { method: 'POST', body: JSON.stringify({}) });
      setMessage(result.message || `Pickup requested for ${order.orderNumber}.`); await refresh();
    } catch (requestError) { setError(`${order.orderNumber}: ${requestError.message || 'Pickup request failed.'}`); await refresh(); }
    finally { setWorkingId(''); }
  }


  async function generateManifest(order) {
    setWorkingId(order._id); setError(''); setMessage('');
    try {
      const result = await apiRequest(`/admin/orders/${order._id}/shiprocket/generate-manifest`, { method: 'POST', body: JSON.stringify({}) });
      setMessage(result.message || `Manifest generated for ${order.orderNumber}.`); await refresh();
    } catch (requestError) { setError(`${order.orderNumber}: ${requestError.message || 'Manifest generation failed.'}`); await refresh(); }
    finally { setWorkingId(''); }
  }

  async function updateStatus(order, nextStatus) {
    setWorkingId(order._id); setError(''); setMessage('');
    try {
      await apiRequest(`/admin/orders/${order._id}/status`, { method: 'PATCH', body: JSON.stringify({ status: nextStatus }) });
      setMessage(`${order.orderNumber} updated to ${nextStatus.replaceAll('_', ' ')}.`); await refresh();
    } catch (requestError) { setError(requestError.message || 'Order status could not be updated.'); }
    finally { setWorkingId(''); }
  }

  async function syncOne(order) {
    setWorkingId(order._id); setError(''); setMessage('');
    try {
      const result = await apiRequest(`/admin/orders/${order._id}/shiprocket`, { method: 'POST', body: JSON.stringify({}) });
      setMessage(result.message || `${order.orderNumber} synced to Shiprocket.`); await refresh();
    } catch (requestError) { setError(`${order.orderNumber}: ${requestError.message || 'Shiprocket sync failed.'}`); await refresh(); }
    finally { setWorkingId(''); }
  }

  async function syncBatch() {
    setBatchBusy(true); setError(''); setMessage('');
    try {
      const result = await apiRequest('/admin/orders/shiprocket/sync-batch', { method: 'POST', body: JSON.stringify({ date: batchDate, limit: 5 }) });
      setMessage(`Shiprocket batch complete: ${result.synced} synced, ${result.failed} failed, ${result.attempted} attempted.${result.moreMayRemain ? ' Run it again to continue.' : ''}`);
      await refresh();
    } catch (requestError) { setError(requestError.message || 'Shiprocket batch sync failed.'); }
    finally { setBatchBusy(false); }
  }

  return <div className="admin-shell"><aside className="admin-sidebar"><Link to="/" className="wordmark">NOOR<span>®</span></Link><p className="admin-side-label">WORKSPACE</p><Link className="admin-nav-item" to="/admin/dashboard"><ShoppingBag size={17}/> Overview</Link><Link className="admin-nav-item" to="/admin/products">Products & media</Link><Link className="admin-nav-item active" to="/admin/orders"><PackageCheck size={17}/> Orders</Link><Link className="admin-nav-item" to="/admin/promotions">Offers & referrals</Link><Link className="admin-nav-item" to="/admin/storefront">Storefront & checkout</Link><Link className="admin-nav-item" to="/admin/messages">Contact inbox</Link><Link className="admin-nav-item" to="/admin/cart-activity">Cart activity</Link><button className="admin-nav-item logout-button" type="button" onClick={logout}>Sign out</button><div className="admin-user"><span>SA</span><div><strong>Store admin</strong><small>Administrator</small></div></div></aside>
    <main className="admin-main"><header className="admin-topbar"><div><p className="eyebrow">COMMERCE OPERATIONS</p><h1>Orders & fulfilment</h1></div><div className="admin-topbar-actions"><button className="export-button" type="button" onClick={refresh} disabled={loading}><RefreshCw size={14}/> Refresh</button><button className="export-button" type="button" onClick={() => window.print()}><Printer size={14}/> Print / PDF</button><button className="export-button" type="button" onClick={downloadCsv}><Download size={14}/> Export page CSV</button><button className="export-button" type="button" onClick={exportAllOrdersPdf} disabled={pdfExportBusy}><FileText size={14}/>{pdfExportBusy ? 'Preparing PDF…' : 'Export all matching PDF'}</button><button className="admin-primary-button" type="button" onClick={exportAllOrders} disabled={exportBusy}><Download size={14}/>{exportBusy ? 'Preparing export…' : 'Export all matching CSV'}</button></div></header>
    <section className="admin-order-stats"><article><span>Total matching orders</span><strong>{total}</strong></article><article><span>Value on this page{orders.some((order) => order.demoData) ? ' · demo included' : ''}</span><strong>{money(totals.value)}</strong></article><article><span>Payment pending</span><strong>{totals.pending}</strong></article><article><span>Shiprocket follow-up</span><strong>{totals.shiprocketPending}</strong></article></section>
    <section className="admin-orders-panel"><div className="admin-orders-toolbar"><form onSubmit={(event) => { event.preventDefault(); setPage(1); refresh(); }}><Search size={16}/><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Order number, customer, email or phone"/><button type="submit">Search</button></form><label>Order status<select value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}>{statuses.map((value) => <option key={value} value={value}>{value === 'all' ? 'All statuses' : value.replaceAll('_', ' ')}</option>)}</select></label><label>Payment<select value={paymentStatus} onChange={(event) => { setPaymentStatus(event.target.value); setPage(1); }}>{paymentStatuses.map((value) => <option key={value} value={value}>{value === 'all' ? 'All payments' : value}</option>)}</select></label><label>Shiprocket<select value={shiprocketStatus} onChange={(event) => { setShiprocketStatus(event.target.value); setPage(1); }}>{shiprocketStatuses.map((value) => <option key={value} value={value}>{value === 'all' ? 'All shipping states' : value.replaceAll('_', ' ')}</option>)}</select></label></div>
      <div className="admin-order-operations"><label className="admin-field"><span>Sync eligible orders created on</span><input type="date" value={batchDate} onChange={(event) => setBatchDate(event.target.value)}/></label><button type="button" onClick={syncBatch} disabled={batchBusy}><Truck size={14}/>{batchBusy ? 'Syncing batch…' : 'Sync day to Shiprocket (up to 5)'}</button></div>
      {error && <div className="admin-error">{error}</div>}{message && <div className="admin-inline-alert success">{message}</div>}{orders.some((order) => order.demoData) && <div className="admin-demo-overview admin-orders-demo-note"><div><span className="admin-demo-pill">DEMO SAMPLE ORDERS</span><strong>These records are illustrative only.</strong><p>They are included to demonstrate order statuses and creator commission reporting. No payment was collected and no courier shipment was created. They are excluded from revenue KPIs and Shiprocket batch sync.</p></div><div className="admin-demo-counts"><span><b>{orders.filter((order) => order.demoData).length}</b> demo orders on this page</span></div></div>}{loading ? <div className="admin-loading">Loading order records…</div> : orders.length ? <div className="admin-order-list">{orders.map((order) => <article className="admin-order-card" key={order._id}><button className="admin-order-summary" type="button" onClick={() => setExpandedId(expandedId === order._id ? '' : order._id)} aria-expanded={expandedId === order._id}><span className="admin-order-number"><strong>{order.orderNumber}</strong><small>{dateTime(order.createdAt)}</small>{order.demoData && <em className="admin-demo-pill">DEMO SAMPLE</em>}</span><span className="admin-order-customer"><strong>{order.customer?.name || 'Customer'}</strong><small>{order.customer?.phone || order.customer?.email}</small></span><span className="admin-order-price"><strong>{money(order.total)}</strong><small>{order.paymentMethod === 'COD' ? 'COD' : 'Razorpay'} · {order.paymentStatus}</small></span><span className={`admin-status-pill ${['cancelled', 'refunded', 'returned'].includes(order.status) ? 'archived' : 'live'}`}>{order.status?.replaceAll('_', ' ')}</span><span className="admin-order-expand">{expandedId === order._id ? '−' : '+'}</span></button>{expandedId === order._id && <div className="admin-order-details"><div className="admin-order-address"><p className="eyebrow">DELIVERY ADDRESS</p><strong>{order.customer?.name}</strong><span>{order.customer?.address}</span>{order.customer?.landmark && <span>{order.customer.landmark}</span>}<span>{[order.customer?.city, order.customer?.state, order.customer?.postalCode].filter(Boolean).join(', ')}</span><a href={`mailto:${order.customer?.email}`}>{order.customer?.email}</a><span>{order.customer?.phone}</span></div><div className="admin-order-lines"><p className="eyebrow">ITEMS IN ORDER</p>{order.items?.map((item, index) => <div className="admin-order-line" key={`${item.variantId}-${index}`}><img src={item.image} alt=""/><div><strong>{item.name}</strong><small>{[item.color, item.bust ? `Bust ${item.bust} in` : '', item.length ? `Length ${item.length} in` : '', item.size].filter(Boolean).join(' · ') || 'One size'} · Qty {item.quantity} · SKU {item.sku || '—'}</small></div><strong>{money(item.unitPrice * item.quantity)}</strong></div>)}<div className="admin-order-totals"><span>Subtotal <strong>{money(order.subtotal)}</strong></span>{(order.charges || []).length ? order.charges.map((charge, chargeIndex) => <span key={`${charge.key || charge.label}-${chargeIndex}`}>{charge.label || charge.key || 'Charge'} <strong>{money(charge.amount)}</strong></span>) : <span>Shipping <strong>{money(order.shipping)}</strong></span>}{Number(order.discount) > 0 && <span>{order.referral?.code ? `Creator offer · ${order.referral.code}` : `Coupon · ${order.coupon?.code || 'Offer'}`} <strong>−{money(order.discount)}</strong></span>}<span>Total <strong>{money(order.total)}</strong></span></div>
        {order.referral?.code && <div className="admin-promotion-metrics"><span>Referral <strong>{order.referral.code}</strong></span><span>Commission <strong>{money(order.referral.commissionAmount)}</strong></span><span>Commission status <strong>{order.referral.commissionStatus}</strong></span>{order.referral.commissionPaidAt && <span>Paid at <strong>{dateTime(order.referral.commissionPaidAt)}</strong></span>}{order.referral.commissionPayoutReference && <span>Payout ref <strong>{order.referral.commissionPayoutReference}</strong></span>}</div>}
        <div className="admin-order-operations"><span className="admin-shiprocket-status"><Truck size={13}/> Shiprocket: <strong>{order.shiprocket?.status || 'not_configured'}</strong>{order.shiprocket?.awb ? ` · AWB ${order.shiprocket.awb}` : ''}</span>{order.shiprocket?.courierName && <small>Courier: {order.shiprocket.courierName}</small>}{order.shiprocket?.trackingUrl && <a href={order.shiprocket.trackingUrl} target="_blank" rel="noreferrer"><ExternalLink size={13}/> Track</a>}{order.shiprocket?.manifestUrl && <a href={order.shiprocket.manifestUrl} target="_blank" rel="noreferrer"><FileText size={13}/> Manifest PDF</a>}{order.demoData ? <small className="admin-demo-pill">Demo only · shipment disabled</small> : <>{order.shiprocket?.status !== 'synced' && <button type="button" disabled={workingId === order._id} onClick={() => syncOne(order)}><Truck size={13}/>{workingId === order._id ? 'Working…' : 'Send to Shiprocket'}</button>}{order.shiprocket?.status === 'synced' && !order.shiprocket?.awb && <button type="button" disabled={workingId === order._id} onClick={() => assignAwb(order)}><PackageCheck size={13}/>{workingId === order._id ? 'Assigning…' : 'Assign AWB'}</button>}{order.shiprocket?.awb && !['requested', 'requesting'].includes(order.shiprocket?.pickupStatus) && <button type="button" disabled={workingId === order._id} onClick={() => schedulePickup(order)}><Truck size={13}/>{workingId === order._id ? 'Requesting…' : order.shiprocket?.pickupStatus === 'failed' ? 'Retry pickup' : 'Request pickup'}</button>}{order.shiprocket?.pickupStatus === 'requesting' && <small className="admin-demo-pill">Pickup request processing</small>}{order.shiprocket?.pickupStatus === 'requested' && <small className="admin-demo-pill">Pickup requested</small>}{order.shiprocket?.pickupStatus === 'requested' && !order.shiprocket?.manifestUrl && <button type="button" disabled={workingId === order._id} onClick={() => generateManifest(order)}><FileText size={13}/>{workingId === order._id ? 'Generating…' : 'Generate manifest'}</button>}</>}{order.shiprocket?.lastError && <small className="admin-shiprocket-error">Last sync error: {order.shiprocket.lastError}</small>}{order.shiprocket?.pickupError && <small className="admin-shiprocket-error">Pickup error: {order.shiprocket.pickupError}</small>}{order.shiprocket?.manifestError && <small className="admin-shiprocket-error">Manifest error: {order.shiprocket.manifestError}</small>}</div>
        <div className="admin-order-operations"><button type="button" className="export-button" onClick={() => downloadInvoice(order)}><FileText size={14}/> Download invoice PDF</button></div>
        <div className="admin-order-operations"><label className="admin-field"><span>Fulfilment status</span><select value={statusDraft[order._id] || order.status} onChange={(event) => setStatusDraft((current) => ({ ...current, [order._id]: event.target.value }))}><option value="confirmed">Confirmed</option><option value="processing">Processing</option><option value="shipped">Shipped</option><option value="delivered">Delivered</option><option value="returned">Returned / RTO</option><option value="cancelled">Cancelled</option></select></label><button type="button" disabled={workingId === order._id || (statusDraft[order._id] || order.status) === order.status} onClick={() => updateStatus(order, statusDraft[order._id] || order.status)}>Update status</button></div>
      </div></div>}</article>)}</div> : <div className="admin-message-empty"><PackageCheck size={25}/><h2>No orders found.</h2><p>Try changing the search or status filters.</p></div>}
      <div className="admin-order-operations"><span>Page {page} of {pages} · {total} matching orders</span><button type="button" disabled={page <= 1 || loading} onClick={() => setPage((value) => Math.max(1, value - 1))}>Previous</button><button type="button" disabled={page >= pages || loading} onClick={() => setPage((value) => Math.min(pages, value + 1))}>Next</button></div>
    </section><p className="admin-disclaimer">Order list is paginated. Razorpay refunds must be processed through the Razorpay dashboard or a separately approved server-side refund workflow before changing the order to refunded. Shiprocket creation is retryable from this page; check the Shiprocket panel before manually recreating an order after an ambiguous network timeout.</p><Link className="admin-back-link" to="/admin/dashboard"><ArrowLeft size={14}/> Back to overview</Link></main></div>;
}
