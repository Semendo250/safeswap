import { useState } from 'react';
import FeePreview from './FeePreview';
import { useT } from '../i18n/LanguageContext';

const fmt = (n) => `KES ${Number(n).toLocaleString()}`;

function timeLeft(date, t) {
  const ms = new Date(date) - Date.now();
  if (ms <= 0) return t('expired');
  const h = Math.floor(ms / 3600000);
  if (h >= 1) return t('{n}h left', { n: h });
  return t('{n}m left', { n: Math.max(1, Math.floor(ms / 60000)) });
}

export default function OfferCard({ message, userId, onAccept, onDecline, onCounter, isSeller = false, category }) {
  const { t } = useT();
  const offer = message.offer;
  const [busy, setBusy] = useState(false);

  const mine = String(offer.proposedBy) === String(userId);
  const proposer = mine
    ? t('You offered')
    : t('{name} offered', { name: message.sender?.fullName || t('They') });
  const pending = offer.status === 'pending';
  const faded = !['pending', 'accepted', 'paid'].includes(offer.status);
  const sentByMe = String(message.sender?._id) === String(userId);

  async function run(fn) {
    setBusy(true);
    try {
      await fn(offer._id);
    } finally {
      setBusy(false);
    }
  }

  let statusLine = null;
  if (pending && mine) statusLine = t('Waiting for reply · {time}', { time: timeLeft(offer.expiresAt, t) });
  else if (pending) statusLine = t('Expires: {time}', { time: timeLeft(offer.expiresAt, t) });
  else if (offer.status === 'accepted')
    statusLine = t('Agreed: {amount} · {time} to pay', { amount: fmt(offer.amount), time: timeLeft(offer.expiresAt, t) });
  else if (offer.status === 'paid') statusLine = t('Paid');
  else if (offer.status === 'declined') statusLine = t('Declined');
  else if (offer.status === 'replaced') statusLine = t('Replaced');
  else if (offer.status === 'expired') statusLine = t('Expired');
  else if (offer.status === 'closed') statusLine = t('Item no longer available');

  const accent =
    offer.status === 'accepted' || offer.status === 'paid' ? 'var(--color-success)' : 'var(--color-ink)';

  return (
    <div style={{ display: 'flex', justifyContent: sentByMe ? 'flex-end' : 'flex-start', flexShrink: 0 }}>
      <div style={{ ...s.card, opacity: faded ? 0.6 : 1 }}>
        <p style={s.label}>{proposer}</p>
        <p style={{ ...s.amount, color: accent }}>{fmt(offer.amount)}</p>
        <p style={s.asking}>{t('Asking {amount}', { amount: fmt(offer.askingPrice) })}</p>
        {isSeller && ['pending', 'accepted', 'paid'].includes(offer.status) && (
          <FeePreview
            category={category}
            amount={offer.amount}
            lead={offer.status === 'pending' ? "If accepted, you'll receive" : undefined}
            style={{ margin: '6px 0 0' }}
          />
        )}
        {statusLine && <p style={{ ...s.status, color: accent }}>{statusLine}</p>}

        {pending && !mine && (
          <div style={s.actions}>
            <button type="button" disabled={busy} onClick={() => run(onAccept)} style={{ ...s.btn, ...s.accept }}>
              {t('Accept')}
            </button>
            <button type="button" disabled={busy} onClick={() => onCounter(offer)} style={{ ...s.btn, ...s.counter }}>
              {t('Counter')}
            </button>
            <button type="button" disabled={busy} onClick={() => run(onDecline)} style={{ ...s.btn, ...s.decline }}>
              {t('Decline')}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

const s = {
  card: {
    width: 250,
    maxWidth: '85%',
    padding: '12px 14px',
    borderRadius: 14,
    background: 'var(--color-card)',
    border: '1px solid var(--color-border)',
    boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
    boxSizing: 'border-box',
  },
  label: { margin: 0, fontSize: 12, color: 'var(--color-muted)' },
  amount: { margin: '2px 0', fontSize: 22, fontWeight: 700 },
  asking: { margin: 0, fontSize: 12, color: 'var(--color-muted)' },
  status: { margin: '8px 0 0', fontSize: 12, fontWeight: 600 },
  actions: { display: 'flex', gap: 6, marginTop: 10 },
  btn: {
    flex: 1,
    minWidth: 0,
    padding: '8px 4px',
    fontSize: 13,
    fontWeight: 600,
    borderRadius: 8,
    cursor: 'pointer',
    border: '1px solid var(--color-border)',
  },
  accept: { background: 'var(--color-primary)', color: '#fff', border: '1px solid var(--color-primary)' },
  counter: { background: 'var(--color-card)', color: 'var(--color-ink)' },
  decline: { background: 'var(--color-card)', color: 'var(--color-warning)' },
};