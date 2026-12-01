import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getMyListingStats } from '../api/listings.api';
import { SkList } from './Skeleton';

export default function SellerStats() {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    getMyListingStats()
      .then((res) => {
        if (!cancelled) setRows(res.data.listings || []);
      })
      .catch(() => {
        if (!cancelled) setError('Could not load your listing stats.');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (error) return <p style={{ color: 'var(--color-warning)', fontSize: 13 }}>{error}</p>;
  if (!rows) return <SkList count={2} photo={0} />;
  if (rows.length === 0) return null;

  return (
    <div style={{ margin: '0 0 18px' }}>
      <style>{`
        .ss-card { padding: 12px; margin-bottom: 10px; border: 1px solid var(--color-border); border-radius: 12px; background: var(--color-card); }
        .ss-top { display: flex; justify-content: space-between; gap: 8px; align-items: baseline; }
        .ss-title { font-weight: 600; font-size: 14px; color: var(--color-ink); word-break: break-word; }
        .ss-nums { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; margin-top: 10px; text-align: center; }
        .ss-n { font-size: 18px; font-weight: 700; color: var(--color-primary); }
        .ss-l { font-size: 11px; color: var(--color-muted); }
        .ss-hint { margin: 10px 0 0; padding: 7px 10px; border-radius: 8px; font-size: 12px; line-height: 1.5; background: var(--color-gold-bg); color: var(--color-ink); }
      `}</style>
      <h3 style={{ fontSize: 16, margin: '0 0 4px' }}>How your listings are doing</h3>
      <p style={{ margin: '0 0 10px', fontSize: 12, color: 'var(--color-muted)' }}>
        Views count each person once a day. Your own visits are not counted.
      </p>
      {rows.map((l) => (
        <div key={l._id} className="ss-card">
          <div className="ss-top">
            <Link to={`/listings/${l._id}`} className="ss-title">{l.title}</Link>
            <span style={{ fontSize: 12, color: 'var(--color-muted)', whiteSpace: 'nowrap' }}>
              KES {Number(l.price).toLocaleString()}
            </span>
          </div>
          <div className="ss-nums">
            <div><div className="ss-n">{l.views}</div><div className="ss-l">Views ({l.views7} this week)</div></div>
            <div><div className="ss-n">{l.favorites}</div><div className="ss-l">Saved</div></div>
            <div><div className="ss-n">{l.offers}</div><div className="ss-l">Offers</div></div>
          </div>
          {l.hint && <p className="ss-hint">{l.hint}</p>}
        </div>
      ))}
    </div>
  );
}