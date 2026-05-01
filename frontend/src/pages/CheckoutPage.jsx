import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Alert from '../components/common/Alert';
import Spinner from '../components/common/Spinner';
import { useAuth } from '../hooks/useAuth';
import { useCart } from '../hooks/useCart';
import { extractError } from '../services/api';
import authService from '../services/authService';
import orderService from '../services/orderService';

const PAYMENT_METHODS = [
  { value: 'cod',      label: '💵 Cash on Delivery',  description: 'Pay when your order arrives.' },
  { value: 'razorpay', label: '💳 Razorpay (Online)',  description: 'Coming soon — not yet available.', disabled: true },
];

async function reverseGeocode(lat, lon) {
  const res = await fetch(
    `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}`,
    { headers: { 'Accept-Language': 'en' } }
  );
  const json = await res.json();
  return json.display_name ?? '';
}

// ── Address section shown when user has no saved address ─────────────────────

function AddressGate({ onSaved }) {
  const [address, setAddress]   = useState('');
  const [locating, setLocating] = useState(false);
  const [locErr, setLocErr]     = useState('');
  const [saving, setSaving]     = useState(false);
  const [saveErr, setSaveErr]   = useState('');

  const handleUseLocation = () => {
    if (!navigator.geolocation) { setLocErr('Geolocation not supported.'); return; }
    setLocating(true); setLocErr('');
    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        try {
          const addr = await reverseGeocode(coords.latitude, coords.longitude);
          setAddress(addr);
        } catch { setLocErr('Could not fetch address. Please type manually.'); }
        finally { setLocating(false); }
      },
      () => { setLocErr('Location access denied. Type manually.'); setLocating(false); },
      { timeout: 10000 }
    );
  };

  const handleSave = async () => {
    if (!address.trim()) return;
    setSaving(true); setSaveErr('');
    try {
      const updated = await authService.updateProfile({ address: address.trim() });
      onSaved(updated);
    } catch (err) { setSaveErr(extractError(err)); }
    finally { setSaving(false); }
  };

  return (
    <div className="summary-card" style={{ marginBottom: '1.5rem', borderLeft: '4px solid #7c3d12' }}>
      <h2 style={{ fontSize: '1rem', fontWeight: 700, marginBottom: '0.4rem' }}>
        Delivery Address Required
      </h2>
      <p className="text-muted" style={{ fontSize: '0.85rem', marginBottom: '1rem' }}>
        We need your delivery address before placing the order.
      </p>

      <Alert message={saveErr} type="error" onClose={() => setSaveErr('')} />

      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '0.35rem' }}>
        <button type="button" className="btn btn-ghost btn-sm"
          style={{ fontSize: '0.78rem' }} onClick={handleUseLocation} disabled={locating}>
          {locating ? '📍 Detecting…' : '📍 Use My Location'}
        </button>
      </div>
      {locErr && <p style={{ fontSize: '0.78rem', color: '#c0392b', marginBottom: '0.35rem' }}>{locErr}</p>}

      <textarea className="form-control" rows={3} value={address}
        onChange={(e) => setAddress(e.target.value)}
        placeholder="House / flat no., street, city, state, pincode"
        style={{ marginBottom: '0.75rem' }} />

      <button className="btn btn-primary btn-sm" onClick={handleSave}
        disabled={saving || !address.trim()}>
        {saving ? 'Saving…' : 'Save & Continue'}
      </button>
    </div>
  );
}

// ── Main checkout page ────────────────────────────────────────────────────────

export default function CheckoutPage() {
  const { cart, loading: cartLoading, fetchCart } = useCart();
  const { user, setUser } = useAuth();
  const navigate = useNavigate();

  const [paymentMethod, setPaymentMethod] = useState('cod');
  const [placing, setPlacing] = useState(false);
  const [error, setError]     = useState('');
  const [success, setSuccess] = useState(null);

  if (cartLoading) return <Spinner />;

  const items = cart?.items ?? [];
  const total = cart?.total_price ?? 0;

  if (items.length === 0 && !success) {
    return (
      <div className="text-center" style={{ padding: '4rem 0' }}>
        <p style={{ fontSize: '2.5rem', marginBottom: '0.75rem' }}>🛒</p>
        <p className="text-muted" style={{ marginBottom: '1rem' }}>Your cart is empty.</p>
        <Link to="/"><button className="btn btn-primary">Shop Now</button></Link>
      </div>
    );
  }

  const handlePlaceOrder = async () => {
    setError(''); setPlacing(true);
    try {
      const order = await orderService.create();
      await orderService.initiatePayment(order.id, paymentMethod);
      await fetchCart();
      setSuccess({ orderId: order.id, total: order.total_amount });
    } catch (err) {
      setError(extractError(err));
    } finally {
      setPlacing(false);
    }
  };

  // ── Success screen ──────────────────────────────────────────────────────────
  if (success) {
    return (
      <div className="form-card" style={{ textAlign: 'center' }}>
        <p style={{ fontSize: '3rem', marginBottom: '0.5rem' }}>🎉</p>
        <h2 style={{ color: '#27643f', marginBottom: '0.5rem' }}>Order Placed!</h2>
        <p className="text-muted" style={{ marginBottom: '0.25rem' }}>
          Thank you for shopping at Lokaa Collections.
        </p>
        <p style={{ fontWeight: 600, marginBottom: '0.5rem' }}>
          Total: ₹{Number(success.total).toLocaleString('en-IN')}
        </p>
        {user?.address && (
          <p className="text-muted" style={{ fontSize: '0.82rem', marginBottom: '1.25rem' }}>
            Delivering to: {user.address}
          </p>
        )}
        <p className="text-muted" style={{ fontSize: '0.8rem', marginBottom: '1.5rem', wordBreak: 'break-all' }}>
          Order ID: {success.orderId}
        </p>
        {paymentMethod === 'cod' && (
          <Alert message="Cash on Delivery selected. Please keep the exact amount ready at delivery." type="info" />
        )}
        <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', marginTop: '1rem' }}>
          <button className="btn btn-outline" onClick={() => navigate('/')}>Continue Shopping</button>
        </div>
      </div>
    );
  }

  const hasAddress = !!user?.address?.trim();

  // ── Checkout form ───────────────────────────────────────────────────────────
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 320px', gap: '2rem', alignItems: 'flex-start' }}>
      {/* Left */}
      <div>
        <h1 className="page-title">Checkout</h1>
        <Alert message={error} type="error" onClose={() => setError('')} />

        {/* Address gate — shown when no address saved */}
        {!hasAddress && (
          <AddressGate onSaved={(updatedUser) => setUser(updatedUser)} />
        )}

        {/* Address confirmation when address is present */}
        {hasAddress && (
          <div className="summary-card" style={{ marginBottom: '1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1rem' }}>
            <div>
              <p style={{ fontWeight: 700, fontSize: '0.9rem', marginBottom: '0.3rem' }}>
                Delivering to
              </p>
              <p style={{ fontSize: '0.88rem', color: '#555', lineHeight: 1.5 }}>{user.address}</p>
            </div>
            <button className="btn btn-ghost btn-sm" style={{ whiteSpace: 'nowrap', flexShrink: 0 }}
              onClick={() => setUser({ ...user, address: '' })}>
              Change
            </button>
          </div>
        )}

        {/* Payment method */}
        <section className="summary-card" style={{ marginBottom: '1.5rem' }}>
          <h2 style={{ fontSize: '1rem', fontWeight: 700, marginBottom: '1rem' }}>Payment Method</h2>
          {PAYMENT_METHODS.map((m) => (
            <label key={m.value} style={{
              display: 'flex', alignItems: 'flex-start', gap: '0.75rem',
              padding: '0.85rem', borderRadius: '8px', marginBottom: '0.75rem',
              border: `1.5px solid ${paymentMethod === m.value ? '#7c3d12' : '#e8e0d5'}`,
              cursor: m.disabled ? 'not-allowed' : 'pointer',
              opacity: m.disabled ? 0.5 : 1,
              background: paymentMethod === m.value ? '#fdf8f4' : '#fff',
            }}>
              <input type="radio" name="payment" value={m.value}
                checked={paymentMethod === m.value}
                onChange={() => !m.disabled && setPaymentMethod(m.value)}
                disabled={m.disabled} style={{ marginTop: '2px' }} />
              <div>
                <p style={{ fontWeight: 600, fontSize: '0.95rem' }}>{m.label}</p>
                <p className="text-muted" style={{ fontSize: '0.82rem' }}>{m.description}</p>
              </div>
            </label>
          ))}
        </section>
      </div>

      {/* Right: order summary */}
      <div style={{ position: 'sticky', top: '80px' }}>
        <div className="summary-card">
          <h2 style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: '1rem' }}>
            Order Summary ({items.length} item{items.length !== 1 ? 's' : ''})
          </h2>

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
            onClick={handlePlaceOrder}
            disabled={placing || !hasAddress}
            title={!hasAddress ? 'Please add a delivery address first' : ''}
          >
            {placing ? 'Placing Order…' : 'Place Order'}
          </button>

          {!hasAddress && (
            <p style={{ fontSize: '0.78rem', color: '#c0392b', textAlign: 'center', marginTop: '0.5rem' }}>
              Add a delivery address to continue
            </p>
          )}

          <p className="text-muted text-center mt-1" style={{ fontSize: '0.8rem' }}>
            By placing the order you agree to our terms.
          </p>
        </div>
      </div>
    </div>
  );
}
