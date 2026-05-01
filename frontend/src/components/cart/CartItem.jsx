import { useState } from 'react';
import { useCart } from '../../hooks/useCart';
import { extractError } from '../../services/api';

export default function CartItem({ item }) {
  const { updateItem, removeItem } = useCart();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const product = item.product;
  const primaryImage = product?.images?.find((i) => i.is_primary) ?? product?.images?.[0];

  const handleQtyChange = async (newQty) => {
    if (newQty < 1) return;
    setLoading(true);
    setError('');
    try {
      await updateItem(item.id, newQty);
    } catch (err) {
      setError(extractError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleRemove = async () => {
    setLoading(true);
    try {
      await removeItem(item.id);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="cart-item" style={{ opacity: loading ? 0.6 : 1 }}>
      {primaryImage ? (
        <img className="cart-item-img" src={primaryImage.image_url} alt={product?.name} />
      ) : (
        <div className="cart-item-img" style={{ background: '#f0ebe3', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.8rem' }}>
          🧣
        </div>
      )}

      <div className="cart-item-info">
        <p className="cart-item-name">{item.product?.name ?? 'Product'}</p>
        <p className="cart-item-price">₹{Number(item.product?.price ?? 0).toLocaleString('en-IN')} each</p>
        {error && <p style={{ color: '#c0392b', fontSize: '0.8rem', marginTop: '0.25rem' }}>{error}</p>}
      </div>

      <div className="qty-controls">
        <button className="qty-btn" onClick={() => handleQtyChange(item.quantity - 1)} disabled={loading}>−</button>
        <span className="qty-value">{item.quantity}</span>
        <button
          className="qty-btn"
          onClick={() => handleQtyChange(item.quantity + 1)}
          disabled={loading || item.quantity >= (item.product?.stock ?? 0)}
        >
          +
        </button>
      </div>

      <div style={{ textAlign: 'right', minWidth: '90px' }}>
        <p style={{ fontWeight: 700, color: '#7c3d12' }}>
          ₹{Number(item.subtotal ?? (item.product?.price ?? 0) * item.quantity).toLocaleString('en-IN')}
        </p>
        <button
          className="btn btn-danger btn-sm"
          style={{ marginTop: '0.4rem' }}
          onClick={handleRemove}
          disabled={loading}
        >
          Remove
        </button>
      </div>
    </div>
  );
}
