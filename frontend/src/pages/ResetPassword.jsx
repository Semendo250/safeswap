import { useState } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { resetPassword } from '../api/auth.api';
import PasswordInput from '../components/PasswordInput';
import PasswordRequirements from '../components/PasswordRequirements';
import { isPasswordValid } from '../utils/password';
import BackButton from '../components/BackButton';

export default function ResetPassword() {
  const navigate = useNavigate();
  const location = useLocation();
  const email = location.state?.email || '';
  const token = location.state?.token || '';
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordFocused, setPasswordFocused] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [copied, setCopied] = useState(false);

  async function copyToken() {
    try {
      await navigator.clipboard.writeText(token);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch (err) {
      // clipboard blocked: the token is still visible on screen
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    if (!isPasswordValid(newPassword)) {
      setError('Password does not meet all requirements');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('The two passwords do not match');
      return;
    }
    try {
      setSubmitting(true);
      await resetPassword({ email, token, newPassword });
      setSuccess(true);
      setTimeout(() => navigate('/login'), 1800);
    } catch (err) {
      setError(
        !err.response ? 'Network error. Check your connection.' : err.response?.data?.error || 'Reset failed'
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (success) {
    return (
      <div style={{ minHeight: '60vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center' }}>
        <div style={{ width: '64px', height: '64px', borderRadius: '50%', background: 'var(--color-success-bg)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '16px' }}>
          <span style={{ fontSize: '30px', color: 'var(--color-success)' }}>&#10003;</span>
        </div>
        <h2>Password reset</h2>
        <p style={{ color: 'var(--color-muted)' }}>Taking you to log in...</p>
      </div>
    );
  }

  // Opened directly (or the page was refreshed): there is no token, so start again
  if (!email || !token) {
    return (
      <div className="container">
        <BackButton />
        <h2>Reset password</h2>
        <p style={{ color: 'var(--color-muted)' }}>
          This reset session has ended. Please <Link to="/forgot-password">start again</Link>.
        </p>
      </div>
    );
  }

  return (
    <div className="container">
      <BackButton />
      <h2>Reset password</h2>
      <p style={{ color: 'var(--color-muted)' }}>
        Your details matched. Here is your reset token. It works once and expires in 15 minutes. It is filled in
        for you, so just choose a new password below.
      </p>

      <div
        style={{
          margin: '0 0 14px',
          padding: '10px 12px',
          border: '1px dashed var(--color-border)',
          borderRadius: '8px',
          background: 'var(--color-surface)',
        }}
      >
        <div style={{ fontSize: '12px', color: 'var(--color-muted)', marginBottom: '4px' }}>Reset token</div>
        <div style={{ fontFamily: 'monospace', fontSize: '12.5px', wordBreak: 'break-all', userSelect: 'text' }}>
          {token}
        </div>
        <button
          type="button"
          onClick={copyToken}
          style={{ marginTop: '8px', minWidth: 0, padding: '5px 12px', fontSize: '12.5px' }}
        >
          {copied ? 'Copied' : 'Copy token'}
        </button>
      </div>

      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <div>
          <PasswordInput
            name="newPassword"
            placeholder="New password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            onFocus={() => setPasswordFocused(true)}
            onBlur={() => setPasswordFocused(false)}
          />
          <div className={`password-requirements ${passwordFocused ? 'open' : ''}`}>
            <PasswordRequirements password={newPassword} />
          </div>
        </div>
        <PasswordInput
          name="confirmPassword"
          placeholder="Confirm new password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
        />
        {error && <p style={{ color: 'var(--color-warning)' }}>{error}</p>}
        <button type="submit" disabled={submitting}>
          {submitting ? 'Resetting...' : 'Reset password'}
        </button>
      </form>
    </div>
  );
}