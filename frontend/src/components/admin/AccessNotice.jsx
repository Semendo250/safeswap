import { Link } from 'react-router-dom';
import { btn } from './AdminUi';

const COPY = {
  revoked: {
    title: 'Admin access removed',
    text: 'Your admin access to SafeSwap has been removed, so you can no longer open the admin pages.',
    note: 'Your normal SafeSwap account is not affected. You can still browse, buy and sell.',
    help: 'If you think this is a mistake, please contact the owner.',
  },
  norole: {
    title: 'Admin role not set',
    text: 'This is an admin account, but no role has been assigned to it yet, so there is nothing for you to open.',
    note: '',
    help: 'Please ask the owner to assign you a role.',
  },
};

// Shown in place of an admin page when the person has no admin access
export default function AccessNotice({ variant = 'revoked' }) {
  const c = COPY[variant] || COPY.revoked;

  return (
    <div className="acn-wrap" role="alert">
      <style>{`
        .acn-wrap {
          min-height: calc(100dvh - 140px); display: flex; align-items: center; justify-content: center;
          padding: 24px 16px; box-sizing: border-box;
        }
        .acn-card {
          width: 100%; max-width: 460px; box-sizing: border-box; padding: 32px 24px; text-align: center;
          background: var(--color-card); border: 1px solid var(--color-warning); border-radius: 16px;
          box-shadow: 0 8px 32px rgba(0, 0, 0, 0.08);
        }
        .acn-icon {
          width: 76px; height: 76px; margin: 0 auto 16px; border-radius: 50%;
          display: flex; align-items: center; justify-content: center;
          background: var(--color-warning-bg); color: var(--color-warning);
        }
        .acn-title { margin: 0 0 10px; font-size: 22px; font-weight: 700; line-height: 1.25; color: var(--color-ink); }
        .acn-text { margin: 0 0 10px; font-size: 15px; line-height: 1.55; color: var(--color-ink); }
        .acn-note { margin: 0 0 14px; font-size: 13px; line-height: 1.5; color: var(--color-muted); }
        .acn-help {
          margin: 0 0 20px; padding: 10px 12px; border-radius: 10px; font-size: 13px; line-height: 1.5;
          background: var(--color-warning-bg); color: var(--color-warning); font-weight: 600;
        }
      `}</style>

      <div className="acn-card">
        <div className="acn-icon" aria-hidden="true">
          <svg width="38" height="38" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
            <path d="M12 9v4" />
            <path d="M12 17h.01" />
          </svg>
        </div>
        <h2 className="acn-title">{c.title}</h2>
        <p className="acn-text">{c.text}</p>
        {c.note && <p className="acn-note">{c.note}</p>}
        <p className="acn-help">{c.help}</p>
        <Link to="/" style={btn('primary', { padding: '10px 20px', textDecoration: 'none', display: 'inline-block' })}>
          Back to SafeSwap
        </Link>
      </div>
    </div>
  );
}