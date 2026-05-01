import { useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Spinner from '../components/common/Spinner';
import CartItem from '../components/cart/CartItem';
import { useCart } from '../hooks/useCart';

export default function CartPage() {
  const { cart, loading, fetchCart } = useCart();
  const navigate = useNavigate();

  useEffect(() => {
    fetchCart();
  }, []);

  if (loading) return <Spinner />;

  const items  = cart?.items ?? [];
  const total  = cart?.total_price ?? 0;
  const count  = cart?.total_items ?? 0;

  if (items.length === 0) {
    return (
      <div className="text-center" style={{ padding: '5rem 0' }}>
        <p style={{ fontSize: '3rem', marginBottom: '0.75rem' }}>🛒</p>
        <h2 style={{ marginBottom: '0.5rem' }}>Your cart is empty</h2>
        <p className="text-muted" style={{ marginBottom: '1.5rem' }}>
          Add some products to get started.
        </p>
        <Link to="/">
          <button className="btn btn-primary">Browse Products</button>
        </Link>
      </div>
    );
  }

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 320px', gap: '2rem', alignItems: 'flex-start' }}>
      {/* Items */}
      <div>
        <h1 className="page-title">Shopping Cart ({count} item{count !== 1 ? 's' : ''})</h1>
        <div>
          {items.map((item) => (
            <CartItem key={item.id} item={item} />
          ))}
        </div>
        <div style={{ marginTop: '1rem' }}>
          <Link to="/" className="text-muted" style={{ fontSize: '0.9rem' }}>
            ← Continue Shopping
          </Link>
        </div>
      </div>

      {/* Summary */}
      <div style={{ position: 'sticky', top: '80px' }}>
        <div className="summary-card">
          <h2 style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: '1rem' }}>Order Summary</h2>

          {items.map((item) => (
            <div key={item.id} className="summary-row">
              <span style={{ flex: 1, marginRight: '0.5rem', fontSize: '0.88rem', color: '#555' }}>
                {item.product?.name ?? 'Product'} × {item.quantity}
              </span>
              <span>₹{Number(item.subtotal ?? 0).toLocaleString('en-IN')}</span>
            </div>
          ))}

          <div className="summary-row" style={{ marginTop: '0.5rem', paddingTop: '0.5rem', borderTop: '2px solid #f0ebe3' }}>
            <span>Total</span>
            <span>₹{Number(total).toLocaleString('en-IN')}</span>
          </div>

          <button
            className="btn btn-primary btn-block btn-lg"
            style={{ marginTop: '1.25rem' }}
            onClick={() => navigate('/checkout')}
          >
            Proceed to Checkout
          </button>
        </div>
      </div>
    </div>
  );
}
