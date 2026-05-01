import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { useCart } from '../../hooks/useCart';
import { extractError } from '../../services/api';

export default function ProductCard({ product }) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { addToCart } = useCart();
  const [adding, setAdding] = useState(false);
  const [feedback, setFeedback] = useState('');

  const primaryImage = product.images?.find((i) => i.is_primary) ?? product.images?.[0];
  const inStock = product.stock > 0;

  const handleAddToCart = async (e) => {
    e.stopPropagation(); // don't navigate to detail
    if (!user) { navigate('/login'); return; }
    if (!inStock) return;

    setAdding(true);
    try {
      await addToCart(product.id, 1);
      setFeedback('Added!');
      setTimeout(() => setFeedback(''), 1500);
    } catch (err) {
      setFeedback(extractError(err));
      setTimeout(() => setFeedback(''), 3000);
    } finally {
      setAdding(false);
    }
  };

  return (
    <div className="product-card" onClick={() => navigate(`/products/${product.id}`)}>
      {primaryImage ? (
        <img className="product-card-img" src={primaryImage.image_url} alt={product.name} />
      ) : (
        <div className="product-card-img-placeholder">🧣</div>
      )}

      <div className="product-card-body">
        {product.category && (
          <p className="product-card-category">{product.category.name}</p>
        )}
        <p className="product-card-name">{product.name}</p>
        <p className="product-card-price">₹{Number(product.price).toLocaleString('en-IN')}</p>
        <p className="product-card-stock">
          {inStock ? (
            <span className="badge badge-in-stock">In Stock ({product.stock})</span>
          ) : (
            <span className="badge badge-out-stock">Out of Stock</span>
          )}
        </p>

        {feedback ? (
          <p style={{ fontSize: '0.85rem', color: feedback === 'Added!' ? '#27643f' : '#c0392b' }}>
            {feedback}
          </p>
        ) : (
          <button
            className="btn btn-primary btn-sm btn-block"
            disabled={!inStock || adding}
            onClick={handleAddToCart}
          >
            {adding ? 'Adding…' : 'Add to Cart'}
          </button>
        )}
      </div>
    </div>
  );
}
