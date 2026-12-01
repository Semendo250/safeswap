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
    <div className="rc-card">
      <style>{`
        .rc-card { margin: 0 0 18px; padding: 16px; border: 1px solid var(--color-border); border-radius: 14px; background: var(--color-card); }
        .rc-title { margin: 0 0 4px; font-size: 16px; }
        .rc-text { margin: 0 0 14px; font-size: 13px; line-height: 1.55; color: var(--color-muted); }
        .rc-codebox {
          display: flex; align-items: center; justify-content: space-between; gap: 10px;
          padding: 10px 12px; border: 1px dashed var(--color-teal); border-radius: 10px;
          background: color-mix(in srgb, var(--color-teal) 8%, var(--color-card));
        }
        .rc-label { display: block; font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.05em; color: var(--color-muted); }
        .rc-code { font-size: 24px; font-weight: 700; letter-spacing: 0.18em; color: var(--color-primary); line-height: 1.2; }
        .rc-actions { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 10px; }
        .rc-actions > * {
          display: flex; align-items: center; justify-content: center; min-width: 0; width: 100%;
          height: 42px; margin: 0; padding: 0 10px; box-sizing: border-box; align-self: stretch;
          font-size: 13.5px; font-weight: 600; border-radius: 10px; text-decoration: none; text-align: center;
        }
        button.rc-copy { min-width: 0; width: auto; height: 38px; padding: 0 14px; font-size: 13px; border-radius: 8px; align-self: auto; flex-shrink: 0; }
        a.rc-wa { background: #25d366; border: 1px solid #25d366; color: #0b2e1a; }
        a.rc-wa:hover { background: #1fb858; border-color: #1fb858; color: #0b2e1a; text-decoration: none; }
        .rc-stats { display: grid; grid-template-columns: repeat(4, 1fr); margin-top: 14px; border: 1px solid var(--color-border); border-radius: 10px; overflow: hidden; }
        .rc-stat { padding: 10px 4px; text-align: center; border-left: 1px solid var(--color-border); min-width: 0; }
        .rc-stat:first-child { border-left: none; }
        .rc-n { display: block; font-size: 18px; font-weight: 700; color: var(--color-ink); }
        .rc-l { display: block; font-size: 10.5px; color: var(--color-muted); line-height: 1.25; }
        @media (max-width: 420px) {
          .rc-stats { grid-template-columns: repeat(2, 1fr); }
          .rc-stat:nth-child(3) { border-left: none; }
          .rc-stat:nth-child(n + 3) { border-top: 1px solid var(--color-border); }
        }
      `}</style>

      <h3 className="rc-title">{t('Invite friends')}</h3>
      <p className="rc-text">
        You and your friend each get {d.discountPercent}% off the service fee on a sale. Your friend gets it when they
        join, and you get it after their first deal is completed.
      </p>

      <div className="rc-codebox">
        <div>
          <span className="rc-label">{t('Your code')}</span>
          <span className="rc-code">{d.code}</span>
        </div>
        <button type="button" className="rc-copy" onClick={() => copy(d.code, 'code')}>
          {copied === 'code' ? t('Copied') : t('Copy code')}
        </button>
      </div>

      <div className="rc-actions">
        <button type="button" className="btn-outline" onClick={() => copy(link, 'link')}>
          {copied === 'link' ? t('Copied') : t('Copy link')}
        </button>
        <a
          className="rc-wa"
          href={`https://wa.me/?text=${encodeURIComponent(text)}`}
          target="_blank"
          rel="noopener noreferrer"
        >
          {t('Share on WhatsApp')}
        </a>
      </div>

      <div className="rc-stats">
        <div className="rc-stat"><span className="rc-n">{d.invited}</span><span className="rc-l">Invited</span></div>
        <div className="rc-stat"><span className="rc-n">{d.rewarded}</span><span className="rc-l">Completed a deal</span></div>
        <div className="rc-stat"><span className="rc-n">{d.credits}</span><span className="rc-l">Discounts waiting</span></div>
        <div className="rc-stat"><span className="rc-n">{d.used}</span><span className="rc-l">Used</span></div>
      </div>
    </div>
  );
}