import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Alert from '../components/common/Alert';
import { useAuth } from '../hooks/useAuth';
import { extractError } from '../services/api';
import authService from '../services/authService';

async function reverseGeocode(lat, lon) {
  const res = await fetch(
    `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}`,
    { headers: { 'Accept-Language': 'en' } }
  );
  const json = await res.json();
  return json.display_name ?? '';
}

export default function SignupPage() {
  const { login } = useAuth();
  const navigate  = useNavigate();

  // step: 'details' | 'otp'
  const [step, setStep]   = useState('details');
  const [idMode, setIdMode] = useState('email'); // 'email' | 'phone'

  const [form, setForm] = useState({
    name: '', email: '', phone: '', role: 'customer', address: '',
  });
  const [otp, setOtp]         = useState('');
  const [devOtp, setDevOtp]   = useState('');
  const [timer, setTimer]     = useState(0);
  const [error, setError]     = useState('');
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(false);
  const [locating, setLocating] = useState(false);
  const [locError, setLocError] = useState('');
  const timerRef = useRef(null);

  const handleChange = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const switchMode = (mode) => {
    setIdMode(mode);
    setForm((f) => ({ ...f, email: '', phone: '' }));
  };

  const handleUseLocation = () => {
    if (!navigator.geolocation) { setLocError('Geolocation not supported.'); return; }
    setLocating(true); setLocError('');
    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        try {
          const address = await reverseGeocode(coords.latitude, coords.longitude);
          setForm((f) => ({ ...f, address }));
        } catch { setLocError('Could not fetch address. Please type manually.'); }
        finally { setLocating(false); }
      },
      () => { setLocError('Location access denied.'); setLocating(false); },
      { timeout: 10000 }
    );
  };

  const startTimer = () => {
    setTimer(30);
    clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setTimer((t) => { if (t <= 1) { clearInterval(timerRef.current); return 0; } return t - 1; });
    }, 1000);
  };

  const identifier = idMode === 'email' ? form.email.trim() : form.phone.trim();

  const handleSendOTP = async (e) => {
    e?.preventDefault();
    if (!form.name.trim()) { setError('Please enter your name.'); return; }
    if (!identifier)       { setError(`Please enter your ${idMode}.`); return; }
    setError(''); setSending(true);
    try {
      const res = await authService.sendOTP(identifier);
      setDevOtp(res?.dev_otp || '');
      setStep('otp');
      startTimer();
    } catch (err) {
      setError(extractError(err));
    } finally { setSending(false); }
  };

  const handleResend = async () => {
    setSending(true); setError('');
    try {
      const res = await authService.sendOTP(identifier);
      setDevOtp(res?.dev_otp || '');
      startTimer();
    } catch (err) { setError(extractError(err)); }
    finally { setSending(false); }
  };

  const handleVerifyOTP = async (e) => {
    e.preventDefault();
    if (otp.length !== 6) { setError('Enter the 6-digit OTP.'); return; }
    setError(''); setLoading(true);
    try {
      await authService.signup({
        name:    form.name.trim(),
        email:   idMode === 'email' ? form.email.trim() : null,
        phone:   idMode === 'phone' ? form.phone.trim() : null,
        otp:     otp.trim(),
        role:    form.role,
        address: form.address.trim() || null,
      });
      await login(identifier, otp.trim());
      navigate('/');
    } catch (err) {
      setError(extractError(err));
    } finally { setLoading(false); }
  };

  return (
    <div className="form-card">
      <h2>Create Account</h2>
      <Alert message={error} type="error" onClose={() => setError('')} />

      {step === 'details' && (
        <form onSubmit={handleSendOTP}>
          {/* Name */}
          <div className="form-group">
            <label htmlFor="name">Full Name</label>
            <input id="name" className="form-control" name="name" value={form.name}
              onChange={handleChange} placeholder="Priya Sharma" required minLength={2} />
          </div>

          {/* Email / Phone toggle */}
          <div className="form-group">
            <div style={{ display: 'flex', marginBottom: '0.5rem', borderRadius: '8px', overflow: 'hidden', border: '1.5px solid #c5b4a0' }}>
              {['email', 'phone'].map((mode) => (
                <button key={mode} type="button" onClick={() => switchMode(mode)}
                  style={{
                    flex: 1, padding: '0.45rem 0', border: 'none', cursor: 'pointer',
                    fontWeight: idMode === mode ? 700 : 400, fontSize: '0.88rem',
                    background: idMode === mode ? '#7c3d12' : '#fff',
                    color: idMode === mode ? '#fff' : '#555',
                  }}>
                  {mode === 'email' ? '✉ Email' : '📱 Phone'}
                </button>
              ))}
            </div>
            {idMode === 'email' ? (
              <input className="form-control" type="email" name="email"
                value={form.email} onChange={handleChange}
                placeholder="priya@example.com" required autoComplete="email" />
            ) : (
              <input className="form-control" type="tel" name="phone"
                value={form.phone} onChange={handleChange}
                placeholder="+91 98765 43210" required autoComplete="tel" />
            )}
          </div>

          {/* Role */}
          <div className="form-group">
            <label htmlFor="role">I am a</label>
            <select id="role" className="form-control" name="role"
              value={form.role} onChange={handleChange}>
              <option value="customer">Customer</option>
              <option value="seller">Seller</option>
            </select>
          </div>

          {/* Address */}
          <div className="form-group">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
              <label style={{ margin: 0 }}>Delivery Address</label>
              <button type="button" className="btn btn-ghost btn-sm"
                style={{ fontSize: '0.78rem', padding: '2px 8px' }}
                onClick={handleUseLocation} disabled={locating}>
                {locating ? '📍 Detecting…' : '📍 Use My Location'}
              </button>
            </div>
            {locError && <p style={{ fontSize: '0.78rem', color: '#c0392b', marginBottom: '0.3rem' }}>{locError}</p>}
            <textarea className="form-control" name="address" rows={2}
              value={form.address} onChange={handleChange}
              placeholder="House / flat no., street, city, state, pincode" />
            <p className="text-muted" style={{ fontSize: '0.75rem', marginTop: '0.25rem' }}>
              Optional — you can also add it at checkout.
            </p>
          </div>

          <button className="btn btn-primary btn-block mt-2" type="submit" disabled={sending}>
            {sending ? 'Sending OTP…' : 'Send OTP'}
          </button>
        </form>
      )}

      {step === 'otp' && (
        <form onSubmit={handleVerifyOTP}>
          <p className="text-muted" style={{ fontSize: '0.88rem', marginBottom: '1.25rem' }}>
            OTP sent to <strong>{identifier}</strong>. Enter it below.
          </p>

          {devOtp && (
            <div style={{ background: '#fef9c3', border: '1px solid #fcd34d', borderRadius: '8px', padding: '0.6rem 0.85rem', marginBottom: '1rem', fontSize: '0.85rem' }}>
              <strong>Dev mode — OTP:</strong>{' '}
              <span style={{ fontFamily: 'monospace', fontSize: '1.1rem', letterSpacing: '0.15em', color: '#7c3d12' }}>{devOtp}</span>
              <button type="button" className="btn btn-ghost btn-sm"
                style={{ marginLeft: '0.75rem', fontSize: '0.75rem', padding: '1px 8px' }}
                onClick={() => setOtp(devOtp)}>
                Auto-fill
              </button>
            </div>
          )}

          <div className="form-group">
            <label htmlFor="otp">6-Digit OTP</label>
            <input id="otp" className="form-control" type="text" inputMode="numeric"
              pattern="[0-9]{6}" maxLength={6} value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="••••••" required autoFocus
              style={{ fontSize: '1.4rem', letterSpacing: '0.3em', textAlign: 'center' }} />
          </div>

          <button className="btn btn-primary btn-block mt-2" type="submit"
            disabled={loading || otp.length !== 6}>
            {loading ? 'Creating account…' : 'Verify & Create Account'}
          </button>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '1rem' }}>
            <button type="button" className="btn btn-ghost btn-sm"
              onClick={() => { setStep('details'); setOtp(''); setError(''); }}>
              ← Edit details
            </button>
            <button type="button" className="btn btn-ghost btn-sm"
              onClick={handleResend} disabled={timer > 0 || sending}>
              {timer > 0 ? `Resend in ${timer}s` : sending ? 'Sending…' : 'Resend OTP'}
            </button>
          </div>
        </form>
      )}

      <p className="text-center mt-2 text-muted">
        Already have an account?{' '}
        <Link to="/login" style={{ color: '#7c3d12' }}>Sign in</Link>
      </p>
    </div>
  );
}
