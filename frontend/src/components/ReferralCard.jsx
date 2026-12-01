import { useEffect, useState } from 'react';
import { getMyReferral } from '../api/referrals.api';
import { useT } from '../i18n/LanguageContext';

export default function ReferralCard() {
  const { t } = useT();
  const [d, setD] = useState(null);
  const [copied, setCopied] = useState('');

  useEffect(() => {
    let cancelled = false;
    getMyReferral()
      .then((res) => {
        if (!cancelled) setD(res.data);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  if (!d || !d.enabled || !d.code) return null;

  const link = `${window.location.origin}/signup?ref=${d.code}`;
  const text = `Join me on SafeSwap, the safe way to buy and sell on campus. Use my code ${d.code}: ${link}`;

  async function copy(value, which) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(which);
      setTimeout(() => setCopied(''), 1500);
    } catch (e) {
      // clipboard blocked
    }
  }

  return (
    <div
      style={{
        margin: '0 0 18px',
        padding: 14,
        border: '1px solid var(--color-border)',
        borderRadius: 12,
        background: 'var(--color-card)',
      }}
    >
      <h3 style={{ fontSize: 16, margin: '0 0 4px' }}>{t('Invite friends')}</h3>
      <p style={{ margin: '0 0 10px', fontSize: 13, color: 'var(--color-muted)', lineHeight: 1.5 }}>
        You and your friend each get {d.discountPercent}% off the service fee on a sale. Your friend gets it when they join,
        and you get it after their first deal is completed.
      </p>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <span style={{ fontSize: 12, color: 'var(--color-muted)' }}>{t('Your code')}</span>
        <strong style={{ fontSize: 22, letterSpacing: '0.18em', color: 'var(--color-primary)' }}>{d.code}</strong>
      </div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
        <button type="button" style={{ minWidth: 0, padding: '7px 12px', fontSize: 13 }} onClick={() => copy(d.code, 'code')}>
          {copied === 'code' ? t('Copied') : t('Copy code')}
        </button>
        <button type="button" className="btn-outline" onClick={() => copy(link, 'link')}>
          {copied === 'link' ? t('Copied') : t('Copy link')}
        </button>
        <a
          className="btn-outline"
          style={{ display: 'inline-flex', alignItems: 'center', textDecoration: 'none' }}
          href={`https://wa.me/?text=${encodeURIComponent(text)}`}
          target="_blank"
          rel="noopener noreferrer"
        >
          {t('Share on WhatsApp')}
        </a>
      </div>
      <p style={{ margin: '10px 0 0', fontSize: 12, color: 'var(--color-muted)' }}>
        Invited: <strong>{d.invited}</strong> · Completed a deal: <strong>{d.rewarded}</strong> · Discounts waiting:{' '}
        <strong>{d.credits}</strong> · Used: <strong>{d.used}</strong>
      </p>
    </div>
  );
}