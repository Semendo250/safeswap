import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { forgotPassword } from '../api/auth.api';
import BackButton from '../components/BackButton';

export default function ForgotPassword() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    try {
      setSubmitting(true);
      const res = await forgotPassword({ email, phone });
      // The token is passed to the next page in memory only (never stored or put in the address)
      navigate('/reset-password', { state: { email, token: res.data.token } });
    } catch (err) {
      setError(
        !err.response ? 'Network error. Check your connection.' : err.response?.data?.error || 'Something went wrong'
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="container">
      <BackButton />
      <h2>Forgot password</h2>
      <p style={{ color: 'var(--color-muted)' }}>
        Enter the email and phone number registered on your account. We will give you a reset token to set a new
        password.
      </p>
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
        <input type="email" placeholder="Registered email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <input
          type="tel"
          placeholder="Registered phone, e.g. 0712 345 678"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          required
        />
        {error && <p style={{ color: 'var(--color-warning)', fontSize: '13px' }}>{error}</p>}
        <button type="submit" disabled={submitting}>
          {submitting ? 'Checking...' : 'Continue'}
        </button>
      </form>
    </div>
  );
}