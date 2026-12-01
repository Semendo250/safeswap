import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getListingStatsAdmin } from '../../api/admin.api';
import { SkList } from '../../components/Skeleton';
import { PageShell, Chip, Pager, Notice, Tabs, errText, fmtDate, money } from '../../components/admin/AdminUi';

const FILTERS = [
  ['top', 'Most viewed'],
  ['nooffers', 'Viewed, no offers'],
  ['noviews', 'No views'],
];

export default function ListingStats() {
  const [days, setDays] = useState('7');
  const [filter, setFilter] = useState('top');
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    getListingStatsAdmin({ days, filter, page })
      .then((res) => {
        if (!cancelled) setData(res.data);
      })
      .catch((err) => {
        if (!cancelled) setError(errText(err, 'Could not load listing statistics.'));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [days, filter, page]);

  const t = data && data.totals;

  return (
    <PageShell title="Listing stats" subtitle="How live listings are performing: views, saves and offers. Use it to spot listings that need help.">
      <style>{`
        .ls-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 10px; margin-bottom: 8px; }
        .ls-stat { padding: 12px 14px; border: 1px solid var(--color-border); border-radius: 12px; background: var(--color-card); }
        .ls-n { font-size: 22px; font-weight: 700; color: var(--color-primary); }
        .ls-l { font-size: 12px; color: var(--color-muted); }
        .ls-item { padding: 14px; margin-bottom: 12px; border: 1px solid var(--color-border); border-radius: 12px; background: var(--color-card); }
        .ls-top { display: flex; justify-content: space-between; gap: 10px; flex-wrap: wrap; align-items: flex-start; }
        .ls-nums { display: flex; gap: 6px; flex-wrap: wrap; }
        .ls-meta { margin-top: 8px; font-size: 12px; color: var(--color-muted); }
      `}</style>

      <Tabs options={[['7', 'Last 7 days'], ['30', 'Last 30 days']]} value={days} onChange={(v) => { setDays(v); setPage(1); }} />

      {error && <Notice tone="warning">{error}</Notice>}

      {t && (
        <div className="ls-grid">
          <div className="ls-stat"><div className="ls-n">{t.activeListings}</div><div className="ls-l">Live listings</div></div>
          <div className="ls-stat"><div className="ls-n">{t.views}</div><div className="ls-l">Views</div></div>
          <div className="ls-stat"><div className="ls-n">{t.favorites}</div><div className="ls-l">Saves (all time)</div></div>
          <div className="ls-stat"><div className="ls-n">{t.offers}</div><div className="ls-l">Offers</div></div>
          <div className="ls-stat"><div className="ls-n" style={t.lookedAtNoOffers ? { color: 'var(--color-warning)' } : undefined}>{t.lookedAtNoOffers}</div><div className="ls-l">Viewed 5+, no offers</div></div>
          <div className="ls-stat"><div className="ls-n">{t.noViews}</div><div className="ls-l">No views</div></div>
        </div>
      )}

      <Tabs options={FILTERS} value={filter} onChange={(v) => { setFilter(v); setPage(1); }} />

      {loading && !data && <SkList count={3} photo={0} />}
      {data && !loading && data.listings.length === 0 && <p style={{ color: 'var(--color-muted)' }}>Nothing to show for this filter.</p>}

      {data &&
        data.listings.map((l) => (
          <div key={l._id} className="ls-item">
            <div className="ls-top">
              <div style={{ minWidth: 0 }}>
                <Link to={`/listings/${l._id}`} style={{ fontWeight: 600, wordBreak: 'break-word' }}>{l.title}</Link>
                <div style={{ fontWeight: 700, color: 'var(--color-primary)', marginTop: 2 }}>{money(l.price)}</div>
              </div>
              <div className="ls-nums">
                <Chip tone="teal">{l.views} views</Chip>
                <Chip tone="gold">{l.favorites} saved</Chip>
                <Chip tone={l.offers ? 'success' : 'muted'}>{l.offers} offers</Chip>
                {l.conversion !== null && <Chip tone="muted">{l.conversion}% offer rate</Chip>}
              </div>
            </div>
            <div className="ls-meta">
              {l.sellerName} · {l.category === 'phone' ? 'Phone' : 'Other item'} · listed {fmtDate(l.createdAt)}
            </div>
          </div>
        ))}

      {data && <Pager page={page} pages={data.pages} onPage={setPage} />}
    </PageShell>
  );
}