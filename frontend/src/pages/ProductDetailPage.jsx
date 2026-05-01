import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import Alert from '../components/common/Alert';
import Spinner from '../components/common/Spinner';
import { useAuth } from '../hooks/useAuth';
import { useCart } from '../hooks/useCart';
import { extractError } from '../services/api';
import productService from '../services/productService';
import reviewService from '../services/reviewService';

// ─── Image manager (admin / seller only) ────────────────────────────────────

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

function ImageManager({ productId, initialImages, onImagesChanged }) {
  const fileInputRef = useRef(null);
  const [images, setImages]   = useState(initialImages ?? []);
  const [queue, setQueue]     = useState([]);
  const [uploading, setUploading] = useState(false);

  const addFiles = (files) => {
    const valid = files.filter((f) => ALLOWED_TYPES.includes(f.type));
    if (!valid.length) return;
    setQueue((q) => [
      ...q,
      ...valid.map((f) => ({
        id: crypto.randomUUID(), file: f,
        preview: URL.createObjectURL(f), status: 'pending', error: '',
      })),
    ]);
  };

  const removeQueued = (id) => {
    setQueue((q) => {
      const item = q.find((x) => x.id === id);
      if (item) URL.revokeObjectURL(item.preview);
      return q.filter((x) => x.id !== id);
    });
  };

  const uploadAll = async () => {
    const pending = queue.filter((x) => x.status === 'pending');
    if (!pending.length) return;
    setUploading(true);
    for (const item of pending) {
      setQueue((q) => q.map((x) => x.id === item.id ? { ...x, status: 'uploading' } : x));
      try {
        const img = await productService.uploadImage(productId, item.file);
        setImages((prev) => {
          const next = [...prev, img];
          onImagesChanged?.(next);
          return next;
        });
        setQueue((q) => q.map((x) => x.id === item.id ? { ...x, status: 'done' } : x));
      } catch (err) {
        setQueue((q) => q.map((x) => x.id === item.id ? { ...x, status: 'error', error: extractError(err) } : x));
      }
    }
    setUploading(false);
  };

  const deleteImage = async (img) => {
    try {
      await productService.deleteImage(productId, img.id);
      setImages((prev) => {
        const next = prev.filter((x) => x.id !== img.id);
        onImagesChanged?.(next);
        return next;
      });
    } catch { /* silent */ }
  };

  const pendingCount = queue.filter((x) => x.status === 'pending').length;

  return (
    <div className="summary-card" style={{ marginTop: '2rem', padding: '1.25rem' }}>
      <h3 style={{ fontWeight: 700, fontSize: '1rem', marginBottom: '1rem' }}>Manage Product Images</h3>

      {/* Current images */}
      {images.length > 0 && (
        <div style={{ marginBottom: '1rem' }}>
          <p style={{ fontSize: '0.82rem', color: '#888', marginBottom: '0.5rem' }}>Uploaded images</p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem' }}>
            {images.map((img, idx) => (
              <div key={img.id} style={{ position: 'relative' }}>
                <img src={img.image_url} alt={`img-${idx}`}
                  style={{ width: '90px', height: '90px', objectFit: 'cover', borderRadius: '8px',
                    border: img.is_primary ? '2.5px solid #7c3d12' : '2px solid #e8e0d5' }} />
                {img.is_primary && (
                  <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, background: '#7c3d12', color: '#fff', fontSize: '0.58rem', textAlign: 'center', padding: '2px 0', fontWeight: 700, borderRadius: '0 0 6px 6px' }}>PRIMARY</div>
                )}
                <button onClick={() => deleteImage(img)} style={{
                  position: 'absolute', top: '-7px', right: '-7px',
                  background: '#c0392b', color: '#fff', border: 'none',
                  borderRadius: '50%', width: '20px', height: '20px',
                  cursor: 'pointer', fontSize: '10px', fontWeight: 700,
                  lineHeight: '20px', textAlign: 'center',
                }}>✕</button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* File picker + drag-drop */}
      <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'stretch', flexWrap: 'wrap', marginBottom: '0.5rem' }}>
        <button className="btn btn-primary btn-sm"
          style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}
          onClick={() => fileInputRef.current?.click()}>
          <span>💻</span> Your Device
        </button>
        <div style={{
          flex: 1, minWidth: '180px', border: '2px dashed #c5b4a0', borderRadius: '8px',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          padding: '0.4rem 0.75rem', color: '#aaa', fontSize: '0.82rem',
          background: '#fdf8f4', cursor: 'default',
        }}
          onDragOver={(e) => { e.preventDefault(); e.currentTarget.style.borderColor = '#7c3d12'; }}
          onDragLeave={(e) => { e.currentTarget.style.borderColor = '#c5b4a0'; }}
          onDrop={(e) => { e.preventDefault(); e.currentTarget.style.borderColor = '#c5b4a0'; addFiles(Array.from(e.dataTransfer.files)); }}>
          📂 Drag & drop here
        </div>
      </div>
      <input ref={fileInputRef} type="file" accept="image/jpeg,image/png,image/webp" multiple
        style={{ display: 'none' }}
        onChange={(e) => { addFiles(Array.from(e.target.files)); e.target.value = ''; }} />

      {/* Queue */}
      {queue.length > 0 && (
        <div style={{ marginTop: '0.75rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
            <span style={{ fontSize: '0.82rem', color: '#888' }}>Selected ({queue.length})</span>
            {pendingCount > 0 && (
              <button className="btn btn-primary btn-sm" onClick={uploadAll} disabled={uploading}>
                {uploading ? 'Uploading…' : `⬆ Upload ${pendingCount}`}
              </button>
            )}
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem' }}>
            {queue.map((item) => (
              <div key={item.id} style={{ position: 'relative' }}>
                <img src={item.preview} alt={item.file.name}
                  style={{ width: '80px', height: '80px', objectFit: 'cover', borderRadius: '7px',
                    border: `2px solid ${item.status === 'error' ? '#c0392b' : item.status === 'done' ? '#27643f' : '#c5b4a0'}`,
                    opacity: item.status === 'uploading' ? 0.5 : 1 }} />
                {item.status === 'uploading' && (
                  <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(255,255,255,0.5)', borderRadius: '7px' }}>
                    <span style={{ fontSize: '1.2rem' }}>⏳</span>
                  </div>
                )}
                {item.status === 'done' && (
                  <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(39,100,63,0.12)', borderRadius: '7px' }}>
                    <span style={{ fontSize: '1.2rem' }}>✅</span>
                  </div>
                )}
                {(item.status === 'pending' || item.status === 'error') && (
                  <button onClick={() => removeQueued(item.id)} style={{
                    position: 'absolute', top: '-7px', right: '-7px',
                    background: '#c0392b', color: '#fff', border: 'none',
                    borderRadius: '50%', width: '20px', height: '20px',
                    cursor: 'pointer', fontSize: '10px', lineHeight: '20px', textAlign: 'center',
                  }}>✕</button>
                )}
                {item.status === 'error' && (
                  <p style={{ fontSize: '0.6rem', color: '#c0392b', margin: '2px 0 0', maxWidth: '80px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.error}</p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      <p className="text-muted" style={{ fontSize: '0.75rem', marginTop: '0.75rem', marginBottom: 0 }}>
        JPEG · PNG · WebP &nbsp;|&nbsp; Max 5 MB per file &nbsp;|&nbsp; First image is primary
      </p>
    </div>
  );
}

// ─── Product detail page ──────────────────────────────────────────────────────

export default function ProductDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { addToCart } = useCart();

  const [product, setProduct]   = useState(null);
  const [loading, setLoading]   = useState(true);
  const [error, setError]       = useState('');

  const [quantity, setQuantity] = useState(1);
  const [adding, setAdding]     = useState(false);
  const [cartMsg, setCartMsg]   = useState('');

  const [reviews, setReviews]       = useState(null); // ProductReviewSummary
  const [reviewForm, setReviewForm] = useState({ rating: 5, comment: '' });
  const [reviewError, setReviewError]   = useState('');
  const [reviewSuccess, setReviewSuccess] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [activeImage, setActiveImage] = useState(null);

  useEffect(() => {
    setLoading(true);
    productService
      .get(id)
      .then((p) => {
        setProduct(p);
        const primary = p.images?.find((i) => i.is_primary) ?? p.images?.[0];
        setActiveImage(primary?.image_url ?? null);
      })
      .catch(() => setError('Product not found.'))
      .finally(() => setLoading(false));

    reviewService
      .getProductReviews(id)
      .then(setReviews)
      .catch(() => {}); // non-critical
  }, [id]);

  const handleAddToCart = async () => {
    if (!user) { navigate('/login'); return; }
    setAdding(true);
    setCartMsg('');
    try {
      await addToCart(product.id, quantity);
      setCartMsg('Added to cart!');
    } catch (err) {
      setCartMsg(extractError(err));
    } finally {
      setAdding(false);
    }
  };

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    setReviewError('');
    setSubmitting(true);
    try {
      await reviewService.addReview(id, reviewForm.rating, reviewForm.comment);
      setReviewSuccess('Review submitted!');
      setReviewForm({ rating: 5, comment: '' });
      // Refresh review list
      const updated = await reviewService.getProductReviews(id);
      setReviews(updated);
    } catch (err) {
      setReviewError(extractError(err));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <Spinner />;
  if (error)   return <Alert message={error} type="error" />;
  if (!product) return null;

  const inStock = product.stock > 0;
  const stars = (n) => '★'.repeat(n) + '☆'.repeat(5 - n);

  return (
    <div>
      {/* Back link */}
      <button className="btn btn-ghost btn-sm" style={{ marginBottom: '1.25rem' }} onClick={() => navigate(-1)}>
        ← Back
      </button>

      {/* Product section */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2.5rem', marginBottom: '3rem' }}>
        {/* Images */}
        <div>
          <div style={{ background: '#f0ebe3', borderRadius: '10px', overflow: 'hidden', marginBottom: '0.75rem', height: '360px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            {activeImage
              ? <img src={activeImage} alt={product.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              : <span style={{ fontSize: '5rem' }}>🧣</span>
            }
          </div>
          {product.images?.length > 1 && (
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              {product.images.map((img) => (
                <img
                  key={img.id}
                  src={img.image_url}
                  alt=""
                  onClick={() => setActiveImage(img.image_url)}
                  style={{ width: '60px', height: '60px', objectFit: 'cover', borderRadius: '6px', cursor: 'pointer', border: activeImage === img.image_url ? '2px solid #7c3d12' : '2px solid transparent' }}
                />
              ))}
            </div>
          )}
        </div>

        {/* Info */}
        <div>
          {product.category && (
            <p style={{ color: '#999', fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '0.4rem' }}>
              {product.category.name}
            </p>
          )}
          <h1 style={{ fontSize: '1.6rem', fontWeight: 700, marginBottom: '0.75rem' }}>{product.name}</h1>
          <p style={{ fontSize: '2rem', fontWeight: 700, color: '#7c3d12', marginBottom: '1rem' }}>
            ₹{Number(product.price).toLocaleString('en-IN')}
          </p>

          {reviews && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
              <span className="stars">{stars(Math.round(reviews.avg_rating ?? 0))}</span>
              <span className="text-muted">
                {reviews.avg_rating ? `${reviews.avg_rating} / 5` : 'No ratings yet'} ({reviews.total_reviews})
              </span>
            </div>
          )}

          {product.description && (
            <p style={{ color: '#555', lineHeight: 1.7, marginBottom: '1.25rem' }}>{product.description}</p>
          )}

          <p style={{ marginBottom: '1.25rem' }}>
            {inStock ? (
              <span className="badge badge-in-stock">In Stock — {product.stock} available</span>
            ) : (
              <span className="badge badge-out-stock">Out of Stock</span>
            )}
          </p>

          {inStock && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1rem' }}>
              <div className="qty-controls">
                <button className="qty-btn" onClick={() => setQuantity((q) => Math.max(1, q - 1))}>−</button>
                <span className="qty-value">{quantity}</span>
                <button className="qty-btn" onClick={() => setQuantity((q) => Math.min(product.stock, q + 1))}>+</button>
              </div>
              <button
                className="btn btn-primary btn-lg"
                onClick={handleAddToCart}
                disabled={adding}
              >
                {adding ? 'Adding…' : 'Add to Cart'}
              </button>
            </div>
          )}

          {cartMsg && (
            <p style={{ fontSize: '0.9rem', color: cartMsg.includes('!') ? '#27643f' : '#c0392b' }}>
              {cartMsg}
            </p>
          )}
        </div>
      </div>

      {/* Reviews */}
      <section>
        <h2 style={{ fontSize: '1.3rem', fontWeight: 700, marginBottom: '1.25rem' }}>Customer Reviews</h2>

        {/* Write review */}
        {user && (
          <div className="summary-card" style={{ marginBottom: '1.5rem' }}>
            <h3 style={{ fontSize: '1rem', marginBottom: '0.75rem' }}>Write a Review</h3>
            <Alert message={reviewError}   type="error"   onClose={() => setReviewError('')} />
            <Alert message={reviewSuccess} type="success" onClose={() => setReviewSuccess('')} />
            <form onSubmit={handleReviewSubmit}>
              <div className="form-group">
                <label>Rating</label>
                <select className="form-control" value={reviewForm.rating} onChange={(e) => setReviewForm((f) => ({ ...f, rating: Number(e.target.value) }))}>
                  {[5, 4, 3, 2, 1].map((r) => (
                    <option key={r} value={r}>{stars(r)} ({r}/5)</option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label>Comment (optional)</label>
                <textarea
                  className="form-control"
                  rows={3}
                  value={reviewForm.comment}
                  onChange={(e) => setReviewForm((f) => ({ ...f, comment: e.target.value }))}
                  placeholder="Share your experience…"
                />
              </div>
              <button className="btn btn-primary btn-sm" type="submit" disabled={submitting}>
                {submitting ? 'Submitting…' : 'Submit Review'}
              </button>
            </form>
          </div>
        )}

        {/* Review list */}
        {reviews?.reviews?.length === 0 && (
          <p className="text-muted">No reviews yet. Be the first to review this product!</p>
        )}
        {reviews?.reviews?.map((r) => (
          <div key={r.id} className="review-card">
            <div className="flex-between" style={{ marginBottom: '0.3rem' }}>
              <div>
                <span className="stars-sm">{stars(r.rating)}</span>
                {r.reviewer && <span style={{ marginLeft: '0.5rem', fontWeight: 600, fontSize: '0.9rem' }}>{r.reviewer.name}</span>}
              </div>
              <span className="text-muted" style={{ fontSize: '0.8rem' }}>
                {new Date(r.created_at).toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric' })}
              </span>
            </div>
            {r.comment && <p style={{ fontSize: '0.92rem', color: '#444' }}>{r.comment}</p>}
          </div>
        ))}
      </section>

      {/* Image manager — admin / seller only */}
      {(user?.role === 'admin' || user?.role === 'seller') && (
        <ImageManager
          productId={product.id}
          initialImages={product.images ?? []}
          onImagesChanged={(imgs) => {
            const primary = imgs.find((i) => i.is_primary) ?? imgs[0];
            setActiveImage(primary?.image_url ?? null);
          }}
        />
      )}
    </div>
  );
}
