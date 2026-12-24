import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, ShieldCheck } from 'lucide-react';
import SiteHeader from '../components/SiteHeader.jsx';

const copy = {
  privacy: {
    title: 'Privacy policy', intro: 'How NOOR collects, uses, and protects information when you browse or place an order.',
    sections: [
      ['Information we collect', 'We may collect your name, mobile number, email address, delivery address, order details, support messages, and technical information required to operate and secure the website. Payment card and UPI credentials are handled by the payment provider; NOOR does not ask customers to share payment passwords with store staff.'],
      ['How information is used', 'Information is used to process orders, contact customers about fulfilment, arrange delivery, provide customer support, prevent fraud, maintain records, and meet applicable legal obligations. Marketing messages should be sent only where a valid consent or other lawful basis exists.'],
      ['Service providers', 'We may share the minimum information needed with payment processors, cloud hosting, image storage, analytics providers, and shipping partners such as the selected courier. Each provider processes information under its own terms and applicable data-protection obligations.'],
      ['Retention and security', 'We retain order and transaction records for operational, accounting, dispute, and legal purposes. We use reasonable technical and organisational safeguards, but no internet system can guarantee absolute security.'],
      ['Your choices and contact', 'For access, correction, deletion requests where legally available, or privacy questions, contact the store using the contact page and include enough information for us to identify the relevant request. Do not send passwords or card details.'],
    ],
  },
  refund: {
    title: 'Returns, refunds & cancellations', intro: 'Please review these terms before ordering. The final policy must be completed and approved by the business before live sales.',
    sections: [
      ['Before you order', 'Review product descriptions, colour photographs, measurements, size information, and delivery details before placing an order. Colours can appear slightly different across screens and lighting.'],
      ['Return eligibility — business configuration required', 'The store owner must publish the actual return window, whether unused and tagged items are eligible, exclusions for customised or hygiene-sensitive goods, the return shipping responsibility, and the process for reporting damaged, incorrect, or missing items. Do not treat this placeholder as an approved return authorisation.'],
      ['How to request help', 'Contact the store through the Contact page with your order number, the item concerned, and clear photographs where relevant. Wait for written return instructions before sending an item back.'],
      ['Refunds', 'Approved refunds should be issued to the original payment method where supported, subject to payment-provider settlement and bank processing times. The business must publish its actual processing timeline and the process for COD refunds before accepting live orders.'],
      ['Order cancellation', 'A request to cancel is not guaranteed once an order has been packed, handed to a courier, or shipped. Contact the store as soon as possible with your order reference.'],
    ],
  },
  terms: {
    title: 'Terms & conditions', intro: 'These terms describe the basic rules for browsing and purchasing from the NOOR online store.',
    sections: [
      ['Products and availability', 'Product images, colour, size, descriptions, prices, and stock are displayed in good faith. Availability can change before an order is accepted. The store may correct obvious listing or pricing errors and will contact affected customers where an order needs to be cancelled or adjusted.'],
      ['Orders and payments', 'An order request is subject to stock availability, successful payment where online payment is selected, and confirmation by the store. Online payment is processed by the configured payment provider. Never share a payment PIN or password with anyone claiming to represent the store.'],
      ['Offers and referral codes', 'Promotional codes are subject to their stated validity, minimum order, usage limits, and other conditions. Only one offer code may be applied to an order. Referral commissions are commercial arrangements between NOOR and the creator and do not create a customer entitlement beyond the discount presented at checkout.'],
      ['Delivery', 'Delivery availability, charges, and estimated timelines depend on destination, courier coverage, and operational conditions. A tracking update is not a guarantee of delivery at a specific time.'],
      ['Acceptable use and contact', 'Do not misuse the website, attempt unauthorised access, submit false orders, or interfere with checkout or payment systems. For questions, use the Contact page.'],
    ],
  },
};

export default function LegalPage({ page = 'privacy' }) {
  const content = copy[page] || copy.privacy;
  return <div className="storefront"><SiteHeader/><main className="legal-page section-pad"><div className="detail-breadcrumb"><Link to="/"><ArrowLeft size={13}/> Home</Link><span>/</span><strong>{content.title}</strong></div><header className="legal-heading"><span className="legal-mark"><ShieldCheck size={22}/></span><p className="eyebrow">NOOR · CUSTOMER INFORMATION</p><h1>{content.title}</h1><p>{content.intro}</p><small>Last reviewed: 2 November 2026 · Replace business-specific placeholders and have the final policy reviewed before launch.</small></header><div className="legal-content">{content.sections.map(([heading, body], index) => <section key={heading}><span>{String(index + 1).padStart(2, '0')}</span><div><h2>{heading}</h2><p>{body}</p></div></section>)}</div><div className="legal-links"><Link to="/privacy-policy">Privacy policy</Link><Link to="/refund-policy">Returns & refunds</Link><Link to="/terms">Terms & conditions</Link><Link to="/contact">Contact the store <ArrowRight size={14}/></Link></div></main><Footer/></div>;
}
function Footer() { return <footer className="new-site-footer compact-footer"><div className="footer-top"><div><Link className="wordmark" to="/">NOOR<span>®</span></Link><p>Modesty, made personal.</p></div><div className="footer-links"><div><strong>EXPLORE</strong><Link to="/shop">Shop all</Link><Link to="/wishlist">Wishlist</Link><Link to="/cart">Your bag</Link><Link to="/track-order">Track an order</Link></div><div><strong>THE HOUSE</strong><Link to="/about">Our story</Link><Link to="/contact">Contact</Link></div><div><strong>LEGAL & HELP</strong><Link to="/privacy-policy">Privacy</Link><Link to="/refund-policy">Refunds</Link><Link to="/terms">Terms</Link></div></div></div><div className="footer-bottom"><small>© {new Date().getFullYear()} NOOR. All rights reserved.</small><small>BHIWANDI, INDIA</small></div></footer>; }
