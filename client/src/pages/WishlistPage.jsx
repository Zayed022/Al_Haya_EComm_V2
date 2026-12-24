import { Heart, ShoppingBag, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import SiteHeader from '../components/SiteHeader.jsx';
import ProductCard from '../components/ProductCard.jsx';
import { useCart } from '../context/CartContext.jsx';

export default function WishlistPage() {
  const { wishlistItems, clearWishlist, removeFromWishlist } = useCart();
  return <div className="storefront"><SiteHeader/><main className="wishlist-page section-pad">
    <div className="detail-breadcrumb"><Link to="/">Home</Link><span>/</span><strong>Your wishlist</strong></div>
    <header className="wishlist-heading"><p className="eyebrow">SAVED FOR A LITTLE LATER</p><h1>Your <em>favourites.</em></h1><p>{wishlistItems.length ? `${wishlistItems.length} piece${wishlistItems.length === 1 ? '' : 's'} saved for when you're ready.` : 'Keep the pieces you love close, even when you are not ready to buy.'}</p>{wishlistItems.length > 0 && <button className="wishlist-clear" type="button" onClick={clearWishlist}><Trash2 size={14}/> Clear wishlist</button>}</header>
    {wishlistItems.length ? <div className="new-product-grid">{wishlistItems.map((product, index) => <div className="wishlist-item" key={product._id || product.slug}><ProductCard product={product} index={index}/><button type="button" className="wishlist-remove" onClick={() => removeFromWishlist(product._id || product.slug)}>Remove from wishlist <Trash2 size={13}/></button></div>)}</div> : <div className="wishlist-empty"><Heart size={29}/><h2>Nothing saved just yet.</h2><p>Tap the heart on a product to keep it here.</p><Link to="/shop" className="button button-dark">Explore the collection <ShoppingBag size={15}/></Link></div>}
  </main></div>;
}
