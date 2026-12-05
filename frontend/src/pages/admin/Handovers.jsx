import { useContext, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AuthContext } from '../../context/AuthContext';
import {
  getHandoverSettings,
  updateHandoverSettings,
  getHandoverStats,
  getHandovers,
} from '../../api/admin.api';
import { SkList } from '../../components/Skeleton';
import { PageShell, Chip, Pager, Notice, Tabs, btn, errText, fmtDate, money } from '../../components/admin/AdminUi';

const FILTERS = [
  ['all', 'All'],
  ['completed', 'Completed'],
  ['active', 'Waiting for scan'],
  ['expired', 'Expired'],
  ['issues', 'Issues'],
  ['comments', 'With comments'],
];
const STATUS_TONE = { completed: 'success', active: 'gold', expired: 'muted', replaced: 'muted' };
const STATUS_LABEL = { completed: 'Completed', active: 'Waiting for scan', expired: 'Expired', replaced: 'Replaced' };
const REASON_LABEL = {
  expired: 'Expired code',
  wrong_person: 'Wrong person scanned',
  already_used: 'Already used',
  replaced: 'Old code (replaced)',
  invalid: 'Invalid code',
  wrong_code: 'Wrong 6-digit code',
  locked: 'Too many wrong tries',
  payment_not_held: 'Payment not held',
  code_disabled: 'Code typing disabled',
  not_scanned: 'Confirm without scan',
  unknown: 'Other',
};

function Mood({ mood, text, who }) {
  if (!mood) return <span style={{ color: 'var(--color-muted)' }}>{who}: no comment</span>;
  return (
    <div style={{ minWidth: 0 }}>
      <Chip tone={mood === 'good' ? 'success' : 'warning'}>
        {who}: {mood === 'good' ? 'Went well' : 'Problem'}
      </Chip>
      {text && <div style={{ marginTop: 4, fontSize: 13, wordBreak: 'break-word' }}>{text}</div>}
    </div>
  );
}

export default function Handovers() {
  const { hasPermission } = useContext(AuthContext);
  // Only roles that may change settings see the settings form. The server checks this too.
  const canSettings = hasPermission('settings.manage');

  const [days, setDays] = useState('7');
  const [stats, setStats] = useState(null);
  const [settings, setSettings] = useState(null);
  const [form, setForm] = useState({ expiryMinutes: '15', codeFallback: true, requireQr: true, reason: '' });
  const [saving, setSaving] = useState(false);
  const [filter, setFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ handovers: [], total: 0, pages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!canSettings) return undefined;
    getHandoverSettings()
      .then((res) => {
        setSettings(res.data);
        setForm((f) => ({ ...f, expiryMinutes: String(res.data.expiryMinutes), codeFallback: res.data.codeFallback, requireQr: res.data.requireQr }));
      })
      .catch((err) => setError(errText(err, 'Could not load settings.')));
    return undefined;
  }, [reloadKey, canSettings]);

  useEffect(() => {
    let cancelled = false;
    getHandoverStats(Number(days))
      .then((res) => {
        if (!cancelled) setStats(res.data);
      })
      .catch((err) => {
        if (!cancelled) setError(errText(err, 'Could not load statistics.'));
      });
    return () => {
      cancelled = true;
    };
  }, [days, reloadKey]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    getHandovers({ filter, page })
      .then((res) => {
        if (!cancelled) setData(res.data);
      })
      .catch((err) => {
        if (!cancelled) setError(errText(err, 'Could not load handovers.'));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [filter, page, reloadKey]);

  async function save(e) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const res = await updateHandoverSettings({
        expiryMinutes: Number(form.expiryMinutes),
        codeFallback: form.codeFallback,
        requireQr: form.requireQr,
        reason: form.reason.trim(),
      });
      setNotice(res.data.message);
      setForm((f) => ({ ...f, reason: '' }));
      setReloadKey((k) => k + 1);
    } catch (err) {
      setError(errText(err, 'Could not save.'));
    } finally {
      setSaving(false);
    }
  }

  const successRate = stats && stats.completed + stats.failedTotal > 0
    ? Math.round((stats.completed / (stats.completed + stats.failedTotal)) * 100)
    : null;

  return (
    <PageShell title="Handovers" subtitle="QR confirmations: how many worked, how many failed, and what buyers and sellers said.">
      <style>{`
        .hd-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 10px; }
        .hd-stat { padding: 12px 14px; border: 1px solid var(--color-border); border-radius: 12px; background: var(--color-card); }
        .hd-n { font-size: 22px; font-weight: 700; color: var(--color-primary); }
        .hd-l { font-size: 12px; color: var(--color-muted); }
        .hd-card { padding: 14px; border: 1px solid var(--color-border); border-radius: 12px; background: var(--color-card); margin-top: 14px; }
        .hd-card h3 { margin: 0 0 10px; font-size: 15px; }
        .hd-row { display: flex; align-items: center; gap: 10px; margin-bottom: 8px; font-size: 13px; }
        .hd-row-l { flex: 1; min-width: 0; }
        .hd-form-row { display: flex; gap: 12px; flex-wrap: wrap; align-items: center; margin-bottom: 10px; font-size: 13px; }
        .hd-form-row input[type="number"] { width: 90px; }
        .hd-form-row input[type="checkbox"] { width: auto; min-width: 0; }
        .hd-item { padding: 14px; border: 1px solid var(--color-border); border-radius: 12px; background: var(--color-card); margin-bottom: 12px; }
        .hd-top { display: flex; justify-content: space-between; gap: 10px; flex-wrap: wrap; align-items: flex-start; }
        .hd-meta { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 8px 16px; margin-top: 10px; padding-top: 10px; border-top: 1px solid var(--color-border); font-size: 13px; }
        .hd-meta span.k { display: block; font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.04em; color: var(--color-muted); }
        .hd-comments { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 10px; margin-top: 10px; padding-top: 10px; border-top: 1px solid var(--color-border); font-size: 13px; }
      `}</style>

      <Tabs options={[['7', 'Last 7 days'], ['30', 'Last 30 days']]} value={days} onChange={setDays} />

      {notice && <Notice onClose={() => setNotice('')}>{notice}</Notice>}
      {error && <Notice tone="warning" onClose={() => setError('')}>{error}</Notice>}

      {stats && (
        <>
          <div className="hd-grid">
            <div className="hd-stat"><div className="hd-n">{stats.shown}</div><div className="hd-l">QR codes shown</div></div>
            <div className="hd-stat"><div className="hd-n">{stats.completed}</div><div className="hd-l">Successful scans</div></div>
            <div className="hd-stat"><div className="hd-n" style={stats.failedTotal ? { color: 'var(--color-warning)' } : undefined}>{stats.failedTotal}</div><div className="hd-l">Failed tries</div></div>
            <div className="hd-stat"><div className="hd-n">{stats.expired}</div><div className="hd-l">Expired, never used</div></div>
            <div className="hd-stat"><div className="hd-n">{stats.active}</div><div className="hd-l">Waiting for scan</div></div>
            <div className="hd-stat"><div className="hd-n">{successRate === null ? '-' : `${successRate}%`}</div><div className="hd-l">Success rate</div></div>
            <div className="hd-stat"><div className="hd-n">{stats.avgMinutesToScan === null ? '-' : `${stats.avgMinutesToScan} min`}</div><div className="hd-l">Avg. payment to scan</div></div>
            <div className="hd-stat"><div className="hd-n">{stats.methods.qr} / {stats.methods.code}</div><div className="hd-l">Scanned / typed code</div></div>
          </div>

          <div className="hd-card">
            <h3>Failed tries by reason</h3>
            {stats.failedByReason.length === 0 && <p style={{ margin: 0, fontSize: 13, color: 'var(--color-muted)' }}>No failed tries in this period.</p>}
            {stats.failedByReason.map((r) => (
              <div key={r.reason} className="hd-row">
                <span className="hd-row-l">{REASON_LABEL[r.reason] || r.reason}</span>
                <strong>{r.count}</strong>
              </div>
            ))}
          </div>

          <div className="hd-card">
            <h3>Comments</h3>
            <div className="hd-row"><span className="hd-row-l">Buyers: went well</span><strong>{stats.comments.buyerGood}</strong></div>
            <div className="hd-row"><span className="hd-row-l">Buyers: there was a problem</span><strong style={stats.comments.buyerBad ? { color: 'var(--color-warning)' } : undefined}>{stats.comments.buyerBad}</strong></div>
            <div className="hd-row"><span className="hd-row-l">Sellers: went well</span><strong>{stats.comments.sellerGood}</strong></div>
            <div className="hd-row"><span className="hd-row-l">Sellers: there was a problem</span><strong style={stats.comments.sellerBad ? { color: 'var(--color-warning)' } : undefined}>{stats.comments.sellerBad}</strong></div>
          </div>
        </>
      )}

      {canSettings && (
        <form className="hd-card" onSubmit={save}>
          <h3>Settings</h3>
          <div className="hd-form-row">
            <label htmlFor="hd-exp">QR expires after</label>
            <input
              id="hd-exp"
              type="number"
              min="2"
              max="60"
              value={form.expiryMinutes}
              onChange={(e) => setForm((f) => ({ ...f, expiryMinutes: e.target.value }))}
            />
            <span>minutes (2 to 60)</span>
          </div>
          <label className="hd-form-row">
            <input type="checkbox" checked={form.codeFallback} onChange={(e) => setForm((f) => ({ ...f, codeFallback: e.target.checked }))} />
            <span>Allow typing the 6-digit code when the camera does not work</span>
          </label>
          <label className="hd-form-row">
            <input type="checkbox" checked={form.requireQr} onChange={(e) => setForm((f) => ({ ...f, requireQr: e.target.checked }))} />
            <span>New payments must be released by scanning (turn off to bring back the manual confirm button)</span>
          </label>
          {settings && (
            <p style={{ margin: '0 0 8px', fontSize: 12, color: 'var(--color-muted)' }}>
              Payments made before {fmtDate(settings.launchedAt)} keep the manual confirm button.
            </p>
          )}
          <textarea
            rows={2}
            maxLength={300}
            placeholder="Reason (required, saved in the activity log)"
            value={form.reason}
            onChange={(e) => setForm((f) => ({ ...f, reason: e.target.value }))}
            style={{ marginBottom: 10 }}
          />
          <button type="submit" disabled={saving || form.reason.trim().length < 3} style={btn('primary', { padding: '9px 16px' })}>
            {saving ? 'Saving...' : 'Save settings'}
          </button>
        </form>
      )}

      <div className="hd-card" style={{ paddingBottom: 4 }}>
        <h3>Handovers</h3>
        <Tabs options={FILTERS} value={filter} onChange={(v) => { setFilter(v); setPage(1); }} />
      </div>

      <div style={{ marginTop: 12 }}>
        {loading && data.handovers.length === 0 && <SkList count={3} photo={0} />}
        {!loading && data.handovers.length === 0 && <p style={{ color: 'var(--color-muted)' }}>No handovers match.</p>}

        {data.handovers.map((h) => (
          <div key={h._id} className="hd-item">
            <div className="hd-top">
              <div style={{ minWidth: 0 }}>
                {h.listing ? (
                  <Link to={`/listings/${h.listing._id}`} style={{ fontWeight: 600 }}>{h.listing.title}</Link>
                ) : (
                  <strong>Deleted listing</strong>
                )}
                <div style={{ fontWeight: 700, color: 'var(--color-primary)', marginTop: 2 }}>{money(h.amount)}</div>
              </div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <Chip tone={STATUS_TONE[h.status] || 'muted'}>{STATUS_LABEL[h.status] || h.status}</Chip>
                {h.method && <Chip tone="teal">{h.method === 'qr' ? 'Scanned' : 'Typed code'}</Chip>}
                {h.failedAttempts > 0 && <Chip tone="warning">{h.failedAttempts} failed</Chip>}
              </div>
            </div>

            <div className="hd-meta">
              <div><span className="k">Buyer</span>{h.buyerName}</div>
              <div><span className="k">Seller</span>{h.sellerName}</div>
              <div><span className="k">QR shown</span>{fmtDate(h.shownAt)}</div>
              {h.completedAt ? <div><span className="k">Completed</span>{fmtDate(h.completedAt)}</div> : <div><span className="k">Expires</span>{fmtDate(h.expiresAt)}</div>}
            </div>

            {(h.buyerMood || h.sellerMood) && (
              <div className="hd-comments">
                <Mood who="Buyer" mood={h.buyerMood} text={h.buyerComment} />
                <Mood who="Seller" mood={h.sellerMood} text={h.sellerComment} />
              </div>
            )}
          </div>
        ))}

        <Pager page={page} pages={data.pages} onPage={setPage} />
      </div>
    </PageShell>
  );
}