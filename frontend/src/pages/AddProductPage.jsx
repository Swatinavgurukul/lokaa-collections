import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Alert from '../components/common/Alert';
import { extractError } from '../services/api';
import productService from '../services/productService';

// ─── Step 1: Product details ─────────────────────────────────────────────────

function ProductForm({ onCreated }) {
  const [form, setForm]             = useState({ name: '', description: '', price: '', stock: '', category_id: '' });
  const [error, setError]           = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [cats, setCats]             = useState([]);
  const [catsLoading, setCatsLoading] = useState(true);
  const [showNewCat, setShowNewCat] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [catLoading, setCatLoading] = useState(false);
  const [catError, setCatError]     = useState('');

  useEffect(() => {
    productService.getCategories()
      .then(setCats)
      .catch(() => {})
      .finally(() => setCatsLoading(false));
  }, []);

  const set = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.category_id) { setError('Please select a category.'); return; }
    setError(''); setSubmitting(true);
    try {
      const p = await productService.create({
        name: form.name.trim(),
        description: form.description.trim() || undefined,
        price: parseFloat(form.price),
        stock: parseInt(form.stock, 10),
        category_id: form.category_id,
      });
      onCreated(p);
    } catch (err) { setError(extractError(err)); }
    finally { setSubmitting(false); }
  };

  const handleNewCat = async (e) => {
    e?.preventDefault();
    if (newCatName.trim().length < 2) return;
    setCatError(''); setCatLoading(true);
    try {
      const cat = await productService.createCategory(newCatName.trim());
      setCats((p) => [...p, cat]);
      setForm((f) => ({ ...f, category_id: cat.id }));
      setNewCatName(''); setShowNewCat(false);
    } catch (err) { setCatError(extractError(err)); }
    finally { setCatLoading(false); }
  };

  return (
    <>
      <h1 className="page-title">Add New Product</h1>
      <div className="form-card">
        <Alert message={error} type="error" onClose={() => setError('')} />
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label>Product Name *</label>
            <input className="form-control" name="name" value={form.name} onChange={set}
              placeholder="Kanjivaram Silk Saree" required minLength={2} maxLength={255} />
          </div>
          <div className="form-group">
            <label>Description</label>
            <textarea className="form-control" name="description" rows={3}
              value={form.description} onChange={set}
              placeholder="Pure silk saree with gold zari border…" maxLength={5000} />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
            <div className="form-group">
              <label>Price (₹) *</label>
              <input className="form-control" name="price" type="number" min="0.01"
                step="0.01" value={form.price} onChange={set} placeholder="4999.00" required />
            </div>
            <div className="form-group">
              <label>Stock *</label>
              <input className="form-control" name="stock" type="number" min="0"
                step="1" value={form.stock} onChange={set} placeholder="25" required />
            </div>
          </div>
          <div className="form-group">
            <label>Category *</label>
            <select className="form-control" name="category_id" value={form.category_id} onChange={set}
              disabled={catsLoading}>
              <option value="">{catsLoading ? 'Loading categories…' : '— Select a category —'}</option>
              {cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <button type="button" className="btn btn-ghost btn-sm"
              style={{ marginTop: '0.4rem', fontSize: '0.8rem' }}
              onClick={() => setShowNewCat((v) => !v)}>
              {showNewCat ? '✕ Cancel' : '+ New category'}
            </button>
          </div>
          {showNewCat && (
            <div className="summary-card" style={{ marginBottom: '1rem', padding: '0.85rem' }}>
              <Alert message={catError} type="error" onClose={() => setCatError('')} />
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <input className="form-control" value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleNewCat(e); } }}
                  placeholder="e.g. Dupattas" style={{ flex: 1 }} />
                <button className="btn btn-primary btn-sm" type="button"
                  onClick={handleNewCat} disabled={catLoading || newCatName.trim().length < 2}>
                  {catLoading ? 'Creating…' : 'Create'}
                </button>
              </div>
            </div>
          )}
          <button className="btn btn-primary btn-block btn-lg"
            style={{ marginTop: '0.5rem' }} type="submit" disabled={submitting}>
            {submitting ? 'Creating…' : 'Create Product & Add Images →'}
          </button>
        </form>
      </div>
    </>
  );
}

// ─── Step 2: Image upload ────────────────────────────────────────────────────

const ALLOWED = ['image/jpeg', 'image/png', 'image/webp'];

function ImageUploadStep({ product, onDone }) {
  const fileInputRef = useRef(null);

  // uploaded = { id, image_url, is_primary }
  const [uploaded, setUploaded] = useState([]);
  // queue = { id, file, preview, status: 'pending'|'uploading'|'done'|'error', error }
  const [queue, setQueue] = useState([]);

  const addFiles = (files) => {
    const valid = files.filter((f) => ALLOWED.includes(f.type));
    if (!valid.length) return;
    const entries = valid.map((f) => ({
      id: crypto.randomUUID(),
      file: f,
      preview: URL.createObjectURL(f),
      status: 'pending',
      error: '',
    }));
    setQueue((q) => [...q, ...entries]);
  };

  const removeFromQueue = (id) => {
    setQueue((q) => {
      const item = q.find((x) => x.id === id);
      if (item) URL.revokeObjectURL(item.preview);
      return q.filter((x) => x.id !== id);
    });
  };

  const uploadAll = async () => {
    const pending = queue.filter((x) => x.status === 'pending');
    if (!pending.length) return;

    for (const item of pending) {
      setQueue((q) => q.map((x) => x.id === item.id ? { ...x, status: 'uploading' } : x));
      try {
        const img = await productService.uploadImage(product.id, item.file);
        setUploaded((u) => [...u, img]);
        setQueue((q) => q.map((x) => x.id === item.id ? { ...x, status: 'done' } : x));
      } catch (err) {
        setQueue((q) => q.map((x) =>
          x.id === item.id ? { ...x, status: 'error', error: extractError(err) } : x));
      }
    }
  };

  const deleteUploaded = async (img) => {
    try {
      await productService.deleteImage(product.id, img.id);
      setUploaded((u) => u.filter((x) => x.id !== img.id));
    } catch {/* silent */ }
  };

  const pendingCount = queue.filter((x) => x.status === 'pending').length;
  const uploadingNow = queue.some((x) => x.status === 'uploading');

  return (
    <>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1.5rem', gap: '1rem', flexWrap: 'wrap' }}>
        <div>
          <h1 className="page-title" style={{ margin: 0 }}>Add Product Images</h1>
          <p className="text-muted" style={{ margin: '0.2rem 0 0', fontSize: '0.88rem' }}>
            {product.name} — images are optional, you can skip
          </p>
        </div>
        <button className="btn btn-primary" onClick={onDone}>
          ✓ Done — View Product
        </button>
      </div>

      {/* ── Source buttons ── */}
      <div className="summary-card" style={{ marginBottom: '1.5rem', padding: '1.25rem' }}>
        <p style={{ fontWeight: 700, marginBottom: '1rem', fontSize: '0.95rem' }}>Select images from</p>

        <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>

          {/* Device / Files */}
          <button
            className="btn btn-primary"
            style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.6rem 1.2rem' }}
            onClick={() => fileInputRef.current?.click()}
          >
            <span style={{ fontSize: '1.1rem' }}>💻</span>
            Your Device
          </button>

          {/* Drag-and-drop hint */}
          <div
            style={{
              flex: 1, minWidth: '200px',
              border: '2px dashed #c5b4a0',
              borderRadius: '8px',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              padding: '0.6rem 1rem',
              color: '#999', fontSize: '0.88rem', cursor: 'default',
              background: '#fdf8f4',
            }}
            onDragOver={(e) => { e.preventDefault(); e.currentTarget.style.borderColor = '#7c3d12'; }}
            onDragLeave={(e) => { e.currentTarget.style.borderColor = '#c5b4a0'; }}
            onDrop={(e) => {
              e.preventDefault();
              e.currentTarget.style.borderColor = '#c5b4a0';
              addFiles(Array.from(e.dataTransfer.files));
            }}
          >
            📂 Or drag & drop here
          </div>
        </div>

        {/* Hidden multi-file input */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          style={{ display: 'none' }}
          onChange={(e) => { addFiles(Array.from(e.target.files)); e.target.value = ''; }}
        />

        <p className="text-muted" style={{ fontSize: '0.78rem', marginTop: '0.75rem', marginBottom: 0 }}>
          Accepted formats: JPEG · PNG · WebP &nbsp;|&nbsp; Max 5 MB per file &nbsp;|&nbsp; Multiple files supported
        </p>
      </div>

      {/* ── Queue (selected, not yet uploaded) ── */}
      {queue.length > 0 && (
        <div style={{ marginBottom: '1.5rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
            <p style={{ fontWeight: 700, margin: 0 }}>
              Selected files ({queue.length})
            </p>
            {pendingCount > 0 && (
              <button
                className="btn btn-primary"
                onClick={uploadAll}
                disabled={uploadingNow}
                style={{ minWidth: '160px' }}
              >
                {uploadingNow ? 'Uploading…' : `⬆ Upload ${pendingCount} image${pendingCount !== 1 ? 's' : ''}`}
              </button>
            )}
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.85rem' }}>
            {queue.map((item) => (
              <div key={item.id} style={{ position: 'relative', textAlign: 'center' }}>
                <div style={{ position: 'relative', width: '110px', height: '110px' }}>
                  <img
                    src={item.preview}
                    alt={item.file.name}
                    style={{
                      width: '110px', height: '110px', objectFit: 'cover', borderRadius: '8px',
                      border: `2.5px solid ${item.status === 'error' ? '#c0392b' : item.status === 'done' ? '#27643f' : '#c5b4a0'}`,
                      opacity: item.status === 'uploading' ? 0.6 : 1,
                    }}
                  />
                  {/* Status overlay */}
                  {item.status === 'uploading' && (
                    <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(255,255,255,0.55)', borderRadius: '8px' }}>
                      <span style={{ fontSize: '1.4rem' }}>⏳</span>
                    </div>
                  )}
                  {item.status === 'done' && (
                    <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(39,100,63,0.15)', borderRadius: '8px' }}>
                      <span style={{ fontSize: '1.4rem' }}>✅</span>
                    </div>
                  )}
                  {item.status === 'error' && (
                    <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(192,57,43,0.15)', borderRadius: '8px' }}>
                      <span style={{ fontSize: '1.4rem' }}>❌</span>
                    </div>
                  )}
                  {/* Remove button (only for pending / error) */}
                  {(item.status === 'pending' || item.status === 'error') && (
                    <button
                      onClick={() => removeFromQueue(item.id)}
                      style={{
                        position: 'absolute', top: '-8px', right: '-8px',
                        background: '#c0392b', color: '#fff', border: 'none',
                        borderRadius: '50%', width: '22px', height: '22px',
                        cursor: 'pointer', fontSize: '11px', fontWeight: 700,
                        lineHeight: '22px', textAlign: 'center',
                      }}
                    >✕</button>
                  )}
                </div>
                <p style={{ fontSize: '0.68rem', color: item.status === 'error' ? '#c0392b' : '#999', margin: '0.3rem 0 0', maxWidth: '110px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {item.status === 'error' ? item.error : item.file.name}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── Already uploaded images ── */}
      {uploaded.length > 0 && (
        <div>
          <p style={{ fontWeight: 700, marginBottom: '0.75rem' }}>
            Uploaded ({uploaded.length})
            <span style={{ marginLeft: '0.6rem', fontSize: '0.78rem', color: '#27643f', fontWeight: 400 }}>
              · First image is set as primary (shown on card)
            </span>
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.85rem' }}>
            {uploaded.map((img, idx) => (
              <div key={img.id} style={{ position: 'relative', textAlign: 'center' }}>
                <div style={{ position: 'relative', width: '110px', height: '110px' }}>
                  <img
                    src={img.image_url}
                    alt={`Image ${idx + 1}`}
                    style={{
                      width: '110px', height: '110px', objectFit: 'cover', borderRadius: '8px',
                      border: img.is_primary ? '2.5px solid #7c3d12' : '2px solid #e8e0d5',
                    }}
                  />
                  {img.is_primary && (
                    <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, background: '#7c3d12', color: '#fff', fontSize: '0.62rem', textAlign: 'center', padding: '2px 0', fontWeight: 700, borderRadius: '0 0 6px 6px' }}>
                      PRIMARY
                    </div>
                  )}
                  <button
                    onClick={() => deleteUploaded(img)}
                    style={{
                      position: 'absolute', top: '-8px', right: '-8px',
                      background: '#c0392b', color: '#fff', border: 'none',
                      borderRadius: '50%', width: '22px', height: '22px',
                      cursor: 'pointer', fontSize: '11px', fontWeight: 700,
                      lineHeight: '22px', textAlign: 'center',
                    }}
                  >✕</button>
                </div>
                <p style={{ fontSize: '0.7rem', color: '#999', margin: '0.3rem 0 0' }}>
                  Image {idx + 1}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {queue.length === 0 && uploaded.length === 0 && (
        <p className="text-muted text-center" style={{ marginTop: '1rem', fontSize: '0.88rem' }}>
          No images selected yet. Use the buttons above to pick files.
        </p>
      )}
    </>
  );
}

// ─── Step indicator ──────────────────────────────────────────────────────────

function StepBar({ step }) {
  const steps = ['Product Details', 'Upload Images'];
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 0, marginBottom: '1.75rem' }}>
      {steps.map((label, i) => {
        const num   = i + 1;
        const done  = step > num;
        const active = step === num;
        return (
          <div key={num} style={{ display: 'flex', alignItems: 'center', flex: i < steps.length - 1 ? 1 : 'none' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', whiteSpace: 'nowrap' }}>
              <div style={{
                width: '28px', height: '28px', borderRadius: '50%', flexShrink: 0,
                background: done ? '#27643f' : active ? '#7c3d12' : '#e8e0d5',
                color: done || active ? '#fff' : '#999',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: '0.8rem', fontWeight: 700,
              }}>
                {done ? '✓' : num}
              </div>
              <span style={{
                fontSize: '0.85rem', fontWeight: active ? 700 : 400,
                color: done ? '#27643f' : active ? '#7c3d12' : '#aaa',
              }}>{label}</span>
            </div>
            {i < steps.length - 1 && (
              <div style={{ flex: 1, height: '2px', background: done ? '#27643f' : '#e8e0d5', margin: '0 0.75rem' }} />
            )}
          </div>
        );
      })}
    </div>
  );
}

// ─── Main page ────────────────────────────────────────────────────────────────

export default function AddProductPage() {
  const navigate = useNavigate();
  const [product, setProduct] = useState(null);
  const step = product ? 2 : 1;

  return (
    <div style={{ maxWidth: '680px', margin: '0 auto' }}>
      <button className="btn btn-ghost btn-sm" style={{ marginBottom: '1.25rem' }} onClick={() => navigate(-1)}>
        ← Back
      </button>

      <StepBar step={step} />

      {!product
        ? <ProductForm onCreated={setProduct} />
        : <ImageUploadStep product={product} onDone={() => navigate(`/products/${product.id}`)} />
      }
    </div>
  );
}
