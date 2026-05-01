import { useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import Alert from '../components/common/Alert';
import { useAuth } from '../hooks/useAuth';
import { extractError } from '../services/api';
import authService from '../services/authService';

export default function LoginPage() {
  const { login }  = useAuth();
  const navigate   = useNavigate();
  const location   = useLocation();
  const from = location.state?.from?.pathname || '/';

  // step: 'identifier' | 'otp'
  const [step, setStep]           = useState('identifier');
  const [identifier, setIdentifier] = useState('');
  const [otp, setOtp]             = useState('');
  const [devOtp, setDevOtp]       = useState('');   // shown in dev mode
  const [timer, setTimer]         = useState(0);    // resend countdown
  const [error, setError]         = useState('');
  const [sending, setSending]     = useState(false);
  const [loading, setLoading]     = useState(false);
  const timerRef                  = useRef(null);

  const startTimer = () => {
    setTimer(30);
    clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setTimer((t) => { if (t <= 1) { clearInterval(timerRef.current); return 0; } return t - 1; });
    }, 1000);
  };

  const handleSendOTP = async (e) => {
    e?.preventDefault();
    if (!identifier.trim()) { setError('Enter your email or phone number.'); return; }
    setError(''); setSending(true);
    try {
      const res = await authService.sendOTP(identifier.trim());
      setDevOtp(res?.dev_otp || '');
      setStep('otp');
      startTimer();
    } catch (err) {
      setError(extractError(err));
    } finally { setSending(false); }
  };

  const handleVerifyOTP = async (e) => {
    e.preventDefault();
    if (otp.length !== 6) { setError('Enter the 6-digit OTP.'); return; }
    setError(''); setLoading(true);
    try {
      await login(identifier.trim(), otp.trim());
      navigate(from, { replace: true });
    } catch (err) {
      setError(extractError(err));
    } finally { setLoading(false); }
  };

  return (
    <div className="form-card">
      <h2>Sign In</h2>
      <Alert message={error} type="error" onClose={() => setError('')} />

      {step === 'identifier' && (
        <form onSubmit={handleSendOTP}>
          <div className="form-group">
            <label htmlFor="identifier">Email or Phone Number</label>
            <input id="identifier" className="form-control" type="text"
              value={identifier} onChange={(e) => setIdentifier(e.target.value)}
              placeholder="priya@example.com or 9876543210"
              required autoFocus autoComplete="username" />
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

          {/* Dev mode helper */}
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
            {loading ? 'Verifying…' : 'Verify & Sign In'}
          </button>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '1rem' }}>
            <button type="button" className="btn btn-ghost btn-sm"
              onClick={() => { setStep('identifier'); setOtp(''); setError(''); }}>
              ← Change number/email
            </button>
            <button type="button" className="btn btn-ghost btn-sm"
              onClick={handleSendOTP} disabled={timer > 0 || sending}>
              {timer > 0 ? `Resend in ${timer}s` : sending ? 'Sending…' : 'Resend OTP'}
            </button>
          </div>
        </form>
      )}

      <p className="text-center mt-2 text-muted">
        Don't have an account?{' '}
        <Link to="/signup" style={{ color: '#7c3d12' }}>Sign up</Link>
      </p>
    </div>
  );
}
