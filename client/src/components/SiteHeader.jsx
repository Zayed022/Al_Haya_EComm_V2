import { useState } from 'react';
import { ArrowUpRight, Heart, Menu, Search, ShoppingBag, X } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useCart } from '../context/CartContext.jsx';

export default function SiteHeader() {
  const { itemCount, wishlistItems } = useCart();
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [search, setSearch] = useState('');
  const navigate = useNavigate();

  const closeMenu = () => setMenuOpen(false);

  function submitSearch(event) {
    event.preventDefault();
    const term = search.trim();
    navigate(`/shop${term ? `?search=${encodeURIComponent(term)}` : ''}`);
    setSearchOpen(false);
    closeMenu();
  }

  return (
    <>
      <div className="announcement" role="status">
        A softer kind of statement. Complimentary shipping on orders over ₹2,499.
      </div>

      <header className="site-header new-site-header">
        <button
          className="icon-button mobile-menu"
          type="button"
          aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={menuOpen}
          aria-controls="noor-site-drawer"
          onClick={() => setMenuOpen((open) => !open)}
        >
          {menuOpen ? <X size={21} strokeWidth={1.7} /> : <Menu size={21} strokeWidth={1.7} />}
        </button>

        <Link to="/" className="brand-lockup" aria-label="NOOR — Abaya and Crochet home">
          <span className="wordmark">NOOR<span>®</span></span>
          <small>ABAYA &amp; CROCHET</small>
        </Link>

        <nav className={`main-nav ${menuOpen ? 'is-open' : ''}`} aria-label="Main navigation">
          <Link to="/shop" onClick={closeMenu}>Shop all</Link>
          <Link to="/shop?category=abaya" onClick={closeMenu}>Abayas</Link>
          <Link to="/shop?category=crochet" onClick={closeMenu}>Crochet</Link>
          <a href="/#story" onClick={closeMenu}>Our story</a>
          <a href="/#the-edit" onClick={closeMenu}>The edit</a>
        </nav>

        <div className="header-actions" aria-label="Shopping tools">
          <button
            className="icon-button"
            type="button"
            aria-label={searchOpen ? 'Close product search' : 'Search products'}
            aria-expanded={searchOpen}
            onClick={() => setSearchOpen((open) => !open)}
          >
            {searchOpen ? <X size={20} /> : <Search size={20} />}
          </button>
          <Link
            to="/wishlist"
            className="icon-button wishlist-button"
            aria-label={`Wishlist, ${wishlistItems.length} items`}
          >
            <Heart size={20} />
            {wishlistItems.length > 0 && <span className="cart-count">{wishlistItems.length}</span>}
          </Link>
          <Link to="/cart" className="icon-button bag-button" aria-label={`Shopping bag, ${itemCount} items`}>
            <ShoppingBag size={20} />
            <span className="cart-count">{itemCount}</span>
          </Link>
        </div>
      </header>

      {menuOpen && (
        <div className="site-drawer-backdrop" role="presentation" onClick={closeMenu}>
          <aside
            id="noor-site-drawer"
            className="site-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="NOOR navigation menu"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="site-drawer-head">
              <Link to="/" className="brand-lockup" onClick={closeMenu} aria-label="NOOR home">
                <span className="wordmark">NOOR<span>®</span></span>
                <small>ABAYA &amp; CROCHET</small>
              </Link>
              <button type="button" className="icon-button" onClick={closeMenu} aria-label="Close menu">
                <X size={20} />
              </button>
            </div>
            <p className="eyebrow">EXPLORE NOOR</p>
            <nav aria-label="Explore NOOR">
              <Link to="/shop" onClick={closeMenu}>Shop all <ArrowUpRight size={15} /></Link>
              <Link to="/shop?category=abaya" onClick={closeMenu}>Abayas <ArrowUpRight size={15} /></Link>
              <Link to="/shop?category=crochet" onClick={closeMenu}>Crochet <ArrowUpRight size={15} /></Link>
              <Link to="/wishlist" onClick={closeMenu}>Wishlist <ArrowUpRight size={15} /></Link>
              <Link to="/about" onClick={closeMenu}>Our story <ArrowUpRight size={15} /></Link>
              <Link to="/gallery" onClick={closeMenu}>The edit <ArrowUpRight size={15} /></Link>
              <Link to="/track-order" onClick={closeMenu}>Track order <ArrowUpRight size={15} /></Link>
              <Link to="/contact" onClick={closeMenu}>Contact <ArrowUpRight size={15} /></Link>
            </nav>
            <div className="site-drawer-footer">
              <span>NOOR · BHIWANDI, INDIA</span>
              <Link to="/privacy-policy" onClick={closeMenu}>Privacy</Link>
              <Link to="/refund-policy" onClick={closeMenu}>Returns</Link>
              <Link to="/terms" onClick={closeMenu}>Terms</Link>
            </div>
          </aside>
        </div>
      )}

      {searchOpen && (
        <form className="header-search-panel" onSubmit={submitSearch} role="search">
          <Search size={17} aria-hidden="true" />
          <input
            autoFocus
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search your next favourite…"
            aria-label="Search products"
          />
          <button type="submit">Search <ArrowUpRight size={14} /></button>
        </form>
      )}
    </>
  );
}
