import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Banknote, Gift, Link2, RefreshCw, Save, Tag } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { apiRequest } from '../services/api.js';
import { formatCurrency } from '../utils/currency.js';

const blankCoupon = () => ({ code: '', description: '', discountType: 'percentage', discountValue: '10', maxDiscount: '', minOrderValue: '0', usageLimit: '', perCustomerLimit: '1', startsAt: '', endsAt: '', active: true });
const blankPartner = () => ({ code: '', name: '', email: '', customerDiscountType: 'percentage', customerDiscountValue: '10', customerMaxDiscount: '', customerMinOrderValue: '0', commissionType: 'percentage', commissionValue: '10', active: true, notes: '' });
const toLocalDate = (value) => { if (!value) return ''; const date = new Date(value); return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16); };

export default function AdminPromotionsPage() {
  const [coupons, setCoupons] = useState([]);
  const [partners, setPartners] = useState([]);
  const [couponForm, setCouponForm] = useState(blankCoupon);
  const [partnerForm, setPartnerForm] = useState(blankPartner);
  const [couponEditingId, setCouponEditingId] = useState('');
  const [partnerEditingId, setPartnerEditingId] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [payingPartnerId, setPayingPartnerId] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const navigate = useNavigate();

  const refresh = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const [couponResult, partnerResult] = await Promise.all([apiRequest('/admin/promotions/coupons'), apiRequest('/admin/promotions/referrals')]);
      setCoupons(couponResult.coupons || []); setPartners(partnerResult.partners || []);
    } catch (requestError) { setError(requestError.message || 'Promotions could not be loaded.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { refresh(); }, [refresh]);

  async function logout() { try { await apiRequest('/auth/logout', { method: 'POST' }); } finally { navigate('/admin'); } }

  async function saveCoupon(event) {
    event.preventDefault(); setSaving(true); setError(''); setMessage('');
    const payload = {
      ...couponForm,
      discountValue: Number(couponForm.discountValue),
      maxDiscount: couponForm.maxDiscount === '' ? null : Number(couponForm.maxDiscount),
      minOrderValue: Number(couponForm.minOrderValue || 0),
      usageLimit: couponForm.usageLimit === '' ? null : Number(couponForm.usageLimit),
      perCustomerLimit: Number(couponForm.perCustomerLimit || 1),
      startsAt: couponForm.startsAt ? new Date(couponForm.startsAt).toISOString() : null,
      endsAt: couponForm.endsAt ? new Date(couponForm.endsAt).toISOString() : null,
    };
    try {
      await apiRequest(couponEditingId ? `/admin/promotions/coupons/${couponEditingId}` : '/admin/promotions/coupons', { method: couponEditingId ? 'PUT' : 'POST', body: JSON.stringify(payload) });
      setMessage(couponEditingId ? 'Coupon updated.' : 'Coupon created and available for checkout.'); setCouponForm(blankCoupon()); setCouponEditingId(''); await refresh();
    } catch (saveError) { setError(saveError.message || 'Coupon could not be saved.'); }
    finally { setSaving(false); }
  }

  async function savePartner(event) {
    event.preventDefault(); setSaving(true); setError(''); setMessage('');
    const payload = { ...partnerForm, customerDiscountValue: Number(partnerForm.customerDiscountValue || 0), customerMaxDiscount: partnerForm.customerMaxDiscount === '' ? null : Number(partnerForm.customerMaxDiscount), customerMinOrderValue: Number(partnerForm.customerMinOrderValue || 0), commissionValue: Number(partnerForm.commissionValue) };
    try {
      await apiRequest(partnerEditingId ? `/admin/promotions/referrals/${partnerEditingId}` : '/admin/promotions/referrals', { method: partnerEditingId ? 'PUT' : 'POST', body: JSON.stringify(payload) });
      setMessage(partnerEditingId ? 'Referral partner updated.' : 'Referral partner created. Share this unique code with the creator.'); setPartnerForm(blankPartner()); setPartnerEditingId(''); await refresh();
    } catch (saveError) { setError(saveError.message || 'Referral partner could not be saved.'); }
    finally { setSaving(false); }
  }

  function editCoupon(coupon) {
    setCouponEditingId(coupon._id);
    setCouponForm({ code: coupon.code, description: coupon.description || '', discountType: coupon.discountType, discountValue: String(coupon.discountValue), maxDiscount: coupon.maxDiscount == null ? '' : String(coupon.maxDiscount), minOrderValue: String(coupon.minOrderValue || 0), usageLimit: coupon.usageLimit == null ? '' : String(coupon.usageLimit), perCustomerLimit: String(coupon.perCustomerLimit || 1), startsAt: toLocalDate(coupon.startsAt), endsAt: toLocalDate(coupon.endsAt), active: Boolean(coupon.active) });
  }
  function editPartner(partner) {
    setPartnerEditingId(partner._id);
    setPartnerForm({ code: partner.code, name: partner.name, email: partner.email || '', customerDiscountType: partner.customerDiscountType || 'percentage', customerDiscountValue: String(partner.customerDiscountValue || 0), customerMaxDiscount: partner.customerMaxDiscount == null ? '' : String(partner.customerMaxDiscount), customerMinOrderValue: String(partner.customerMinOrderValue || 0), commissionType: partner.commissionType, commissionValue: String(partner.commissionValue), active: Boolean(partner.active), notes: partner.notes || '' });
  }

  async function markPartnerPaid(partner) {
    const amount = Number(partner.payableCommission || 0);
    if (amount <= 0) return;
    const confirmed = window.confirm(`Confirm that you have transferred ${formatCurrency(amount)} to ${partner.name}? Only mark it paid after the actual bank/UPI transfer is complete.`);
    if (!confirmed) return;
    const payoutReference = window.prompt('Enter the bank / UPI transfer reference (optional):', '');
    if (payoutReference === null) return;
    setPayingPartnerId(partner._id); setError(''); setMessage('');
    try {
      const result = await apiRequest(`/admin/promotions/referrals/${partner._id}/mark-paid`, { method: 'POST', body: JSON.stringify({ payoutReference }) });
      setMessage(result.message || 'Referral commissions marked as paid.');
      await refresh();
    } catch (requestError) { setError(requestError.message || 'Commission payout could not be recorded.'); }
    finally { setPayingPartnerId(''); }
  }

  return <div className="admin-shell"><aside className="admin-sidebar"><Link to="/" className="wordmark">NOOR<span>®</span></Link><p className="admin-side-label">WORKSPACE</p><Link className="admin-nav-item" to="/admin/dashboard">Overview</Link><Link className="admin-nav-item" to="/admin/products">Products & media</Link><Link className="admin-nav-item" to="/admin/orders">Orders</Link><Link className="admin-nav-item active" to="/admin/promotions"><Gift size={17}/> Offers & referrals</Link><Link className="admin-nav-item" to="/admin/storefront">Storefront & checkout</Link><Link className="admin-nav-item" to="/admin/messages">Contact inbox</Link><Link className="admin-nav-item" to="/admin/products#categories">Categories</Link><Link className="admin-nav-item" to="/admin/cart-activity">Cart activity</Link><button className="admin-nav-item logout-button" type="button" onClick={logout}>Sign out</button></aside>
    <main className="admin-main"><header className="admin-topbar"><div><p className="eyebrow">MARKETING & PARTNERSHIPS</p><h1>Offers & referrals</h1></div><div className="admin-topbar-actions"><button className="export-button" type="button" onClick={refresh} disabled={loading}><RefreshCw size={14}/> Refresh</button><Link to="/admin/dashboard" className="admin-back-link"><ArrowLeft size={14}/> Overview</Link></div></header>
      <div className="admin-catalog-intro"><div><p className="eyebrow">CUSTOMER PROMOTIONS</p><h2>Thoughtful offers, <em>tracked properly.</em></h2><p>Customers see one offer-code field at checkout. The system identifies whether a code belongs to a store coupon or a creator referral; the two programmes remain separately managed here.</p></div><div className="admin-catalog-count"><strong>{coupons.length + partners.length}</strong><small>ACTIVE & INACTIVE RECORDS</small></div></div>
      {error && <div className="admin-inline-alert error">{error}</div>}{message && <div className="admin-inline-alert success">{message}</div>}
      <div className="admin-promotion-grid">
        <section className="admin-promotion-panel"><p className="eyebrow">STORE-WIDE DISCOUNT</p><h3>{couponEditingId ? 'Edit coupon' : 'Create a coupon'}</h3>
          <form className="admin-promotion-form" onSubmit={saveCoupon}>
            <AdminInput label="Coupon code" value={couponForm.code} onChange={(value) => setCouponForm((current) => ({ ...current, code: value.toUpperCase().replace(/\s/g, '') }))} placeholder="NOOR10" required/>
            <AdminInput label="Description" value={couponForm.description} onChange={(value) => setCouponForm((current) => ({ ...current, description: value }))} placeholder="Festival launch offer"/>
            <AdminSelect label="Discount type" value={couponForm.discountType} onChange={(value) => setCouponForm((current) => ({ ...current, discountType: value }))} options={[['percentage', 'Percentage'], ['fixed', 'Fixed amount']]} />
            <AdminInput label="Discount value" type="number" min="0.01" step="0.01" value={couponForm.discountValue} onChange={(value) => setCouponForm((current) => ({ ...current, discountValue: value }))} required/>
            <AdminInput label="Maximum discount (optional)" type="number" min="0" value={couponForm.maxDiscount} onChange={(value) => setCouponForm((current) => ({ ...current, maxDiscount: value }))}/>
            <AdminInput label="Minimum order value" type="number" min="0" value={couponForm.minOrderValue} onChange={(value) => setCouponForm((current) => ({ ...current, minOrderValue: value }))}/>
            <AdminInput label="Total usage limit (blank = unlimited)" type="number" min="1" value={couponForm.usageLimit} onChange={(value) => setCouponForm((current) => ({ ...current, usageLimit: value }))}/>
            <AdminInput label="Uses per customer" type="number" min="1" max="100" value={couponForm.perCustomerLimit} onChange={(value) => setCouponForm((current) => ({ ...current, perCustomerLimit: value }))}/>
            <AdminInput label="Starts at (optional)" type="datetime-local" value={couponForm.startsAt} onChange={(value) => setCouponForm((current) => ({ ...current, startsAt: value }))}/>
            <AdminInput label="Ends at (optional)" type="datetime-local" value={couponForm.endsAt} onChange={(value) => setCouponForm((current) => ({ ...current, endsAt: value }))}/>
            <label className="admin-form-checks wide"><span><input type="checkbox" checked={couponForm.active} onChange={(event) => setCouponForm((current) => ({ ...current, active: event.target.checked }))}/> Coupon is active</span></label>
            <div className="admin-form-actions wide"><button className="admin-secondary-button" type="button" onClick={() => { setCouponForm(blankCoupon()); setCouponEditingId(''); }}>Clear</button><button className="admin-primary-button" type="submit" disabled={saving}><Save size={14}/>{saving ? 'Saving…' : couponEditingId ? 'Save coupon' : 'Create coupon'}</button></div>
          </form>
          <div className="admin-promotion-list">{coupons.map((coupon) => <article className="admin-promotion-card" key={coupon._id}><div><strong><Tag size={12} style={{ display: 'inline', marginRight: 5 }}/>{coupon.code} · {coupon.discountType === 'percentage' ? `${coupon.discountValue}%` : formatCurrency(coupon.discountValue)} {coupon.demoData && <em className="admin-demo-pill">DEMO</em>}</strong><small>{coupon.description || 'No description'} · {coupon.active ? 'Active' : 'Inactive'}</small><div className="admin-promotion-metrics"><span>Used <strong>{coupon.usedCount}{coupon.usageLimit ? ` / ${coupon.usageLimit}` : ''}</strong></span><span>Min order <strong>{formatCurrency(coupon.minOrderValue)}</strong></span></div></div><button type="button" onClick={() => editCoupon(coupon)}>Edit</button></article>)}</div>
        </section>
        <section className="admin-promotion-panel"><p className="eyebrow">CREATOR PARTNERSHIPS</p><h3>{partnerEditingId ? 'Edit referral partner' : 'Add a creator / influencer'}</h3>
          <form className="admin-promotion-form" onSubmit={savePartner}>
            <AdminInput label="Referral code" value={partnerForm.code} onChange={(value) => setPartnerForm((current) => ({ ...current, code: value.toUpperCase().replace(/\s/g, '') }))} placeholder="AYESHA10" required/>
            <AdminInput label="Creator name" value={partnerForm.name} onChange={(value) => setPartnerForm((current) => ({ ...current, name: value }))} placeholder="Creator or influencer name" required/>
            <AdminInput label="Creator email (optional)" type="email" value={partnerForm.email} onChange={(value) => setPartnerForm((current) => ({ ...current, email: value }))}/><div className="admin-promotion-subheading wide">CUSTOMER DISCOUNT</div><AdminSelect label="Discount type given to customer" value={partnerForm.customerDiscountType} onChange={(value) => setPartnerForm((current) => ({ ...current, customerDiscountType: value }))} options={[['percentage', 'Percentage'], ['fixed', 'Fixed amount']]}/><AdminInput label="Customer discount value" type="number" min="0" step="0.01" value={partnerForm.customerDiscountValue} onChange={(value) => setPartnerForm((current) => ({ ...current, customerDiscountValue: value }))}/><AdminInput label="Customer maximum discount (optional)" type="number" min="0" value={partnerForm.customerMaxDiscount} onChange={(value) => setPartnerForm((current) => ({ ...current, customerMaxDiscount: value }))}/><AdminInput label="Customer minimum order value" type="number" min="0" value={partnerForm.customerMinOrderValue} onChange={(value) => setPartnerForm((current) => ({ ...current, customerMinOrderValue: value }))}/><div className="admin-promotion-subheading wide">CREATOR COMMISSION</div>
            <AdminSelect label="Commission type" value={partnerForm.commissionType} onChange={(value) => setPartnerForm((current) => ({ ...current, commissionType: value }))} options={[['percentage', 'Percentage of net item value'], ['fixed', 'Fixed amount per order']]}/>
            <AdminInput label="Commission value" type="number" min="0" step="0.01" value={partnerForm.commissionValue} onChange={(value) => setPartnerForm((current) => ({ ...current, commissionValue: value }))} required/>
            <AdminInput label="Internal notes" value={partnerForm.notes} onChange={(value) => setPartnerForm((current) => ({ ...current, notes: value }))} placeholder="Campaign / agreed terms"/>
            <label className="admin-form-checks wide"><span><input type="checkbox" checked={partnerForm.active} onChange={(event) => setPartnerForm((current) => ({ ...current, active: event.target.checked }))}/> Referral code is active</span></label>
            <div className="admin-form-actions wide"><button className="admin-secondary-button" type="button" onClick={() => { setPartnerForm(blankPartner()); setPartnerEditingId(''); }}>Clear</button><button className="admin-primary-button" type="submit" disabled={saving}><Save size={14}/>{saving ? 'Saving…' : partnerEditingId ? 'Save partner' : 'Create partner'}</button></div>
          </form>
          <div className="admin-promotion-list">{partners.map((partner) => <article className="admin-promotion-card" key={partner._id}><div><strong><Link2 size={12} style={{ display: 'inline', marginRight: 5 }}/>{partner.code} · {partner.name} {partner.demoData && <em className="admin-demo-pill">DEMO</em>}</strong><small>{partner.email || 'No email added'} · {partner.active ? 'Active' : 'Inactive'} · Customer gets {partner.customerDiscountValue || 0}{partner.customerDiscountType === 'percentage' ? '%' : ' INR'} off · creator earns {partner.commissionValue}{partner.commissionType === 'percentage' ? '%' : ' INR'} per order</small><div className="admin-promotion-metrics"><span>Orders <strong>{partner.attributedOrders || 0}</strong></span><span>Sales <strong>{formatCurrency(partner.attributedRevenue || 0)}</strong></span><span>Customer savings <strong>{formatCurrency(partner.customerDiscounts || 0)}</strong></span><span>Pending <strong>{formatCurrency(partner.pendingCommission || 0)}</strong></span><span>Payable <strong>{formatCurrency(partner.payableCommission || 0)}</strong></span><span>Paid <strong>{formatCurrency(partner.paidCommission || 0)}</strong></span></div></div><div className="admin-promotion-card-actions"><button type="button" onClick={() => editPartner(partner)}>Edit</button><button type="button" onClick={() => markPartnerPaid(partner)} disabled={partner.demoData || payingPartnerId === partner._id || Number(partner.payableCommission || 0) <= 0}><Banknote size={12}/>{partner.demoData ? 'Demo · payout disabled' : payingPartnerId === partner._id ? 'Saving…' : 'Mark payable paid'}</button></div></article>)}</div>
        </section>
      </div>
      {loading && <p className="admin-loading">Loading promotion records…</p>}
      <p className="admin-disclaimer">Commission is calculated on merchandise value after coupon discounts and becomes payable only after an order is marked delivered. Transfer the amount outside this app, then use Mark payable paid to record the transfer reference. The app does not initiate bank or UPI payouts.</p>
    </main></div>;
}

function AdminInput({ label, value, onChange, type = 'text', ...props }) { return <label className="admin-field"><span>{label}</span><input type={type} value={value} onChange={(event) => onChange(event.target.value)} {...props}/></label>; }
function AdminSelect({ label, value, onChange, options }) { return <label className="admin-field"><span>{label}</span><select value={value} onChange={(event) => onChange(event.target.value)}>{options.map(([key, text]) => <option value={key} key={key}>{text}</option>)}</select></label>; }
