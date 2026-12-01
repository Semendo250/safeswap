import { useEffect, useState } from 'react';
import {
  getReferralSettings,
  updateReferralSettings,
  getReferralStats,
  getReferrals,
} from '../../api/admin.api';
import { SkList } from '../../components/Skeleton';
import { PageShell, Chip, Pager, Notice, btn, errText, fmtDate } from '../../components/admin/AdminUi';

export default function Referrals() {
  const [stats, setStats] = useState(null);
  const [form, setForm] = useState({ enabled: true, discountPercent: '50', maxCreditsPerUser: '10', reason: '' });
  const [saving, setSaving] = useState(false);
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ referrals: [], total: 0, pages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    getReferralSettings()
      .then((res) =>
        setForm((f) => ({
          ...f,
          enabled: res.data.enabled,
          discountPercent: String(res.data.discountPercent),
          maxCreditsPerUser: String(res.data.maxCreditsPerUser),
        }))
      )
      .catch((err) => setError(errText(err, 'Could not load settings.')));
    getReferralStats()
      .then((res) => setStats(res.data))
      .catch((err) => setError(errText(err, 'Could not load statistics.')));
  }, [reloadKey]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    getReferrals({ page })
      .then((res) => {
        if (!cancelled) setData(res.data);
      })
      .catch((err) => {
        if (!cancelled) setError(errText(err, 'Could not load referrals.'));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [page, reloadKey]);

  async function save(e) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const res = await updateReferralSettings({
        enabled: form.enabled,
        discountPercent: Number(form.discountPercent),
        maxCreditsPerUser: Number(form.maxCreditsPerUser),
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

  return (
    <PageShell title="Referrals" subtitle="Friends invited by students, and the fee discounts they earned.">
      <style>{`
        .rf-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 10px; }
        .rf-stat { padding: 12px 14px; border: 1px solid var(--color-border); border-radius: 12px; background: var(--color-card); }
        .rf-n { font-size: 22px; font-weight: 700; color: var(--color-primary); }
        .rf-l { font-size: 12px; color: var(--color-muted); }
        .rf-card { padding: 14px; margin-top: 14px; border: 1px solid var(--color-border); border-radius: 12px; background: var(--color-card); }
        .rf-card h3 { margin: 0 0 10px; font-size: 15px; }
        .rf-row { display: flex; justify-content: space-between; gap: 10px; padding: 6px 0; font-size: 13px; border-top: 1px solid var(--color-border); }
        .rf-row:first-of-type { border-top: none; }
        .rf-form-row { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; margin-bottom: 10px; font-size: 13px; }
        .rf-form-row input[type="number"] { width: 90px; }
        .rf-form-row input[type="checkbox"] { width: auto; min-width: 0; }
      `}</style>

      {notice && <Notice onClose={() => setNotice('')}>{notice}</Notice>}
      {error && <Notice tone="warning" onClose={() => setError('')}>{error}</Notice>}

      {stats && (
        <>
          <div className="rf-grid">
            <div className="rf-stat"><div className="rf-n">{stats.referred}</div><div className="rf-l">Friends invited</div></div>
            <div className="rf-stat"><div className="rf-n">{stats.rewarded}</div><div className="rf-l">Completed a first deal</div></div>
            <div className="rf-stat"><div className="rf-n">{stats.creditsOutstanding}</div><div className="rf-l">Discounts waiting</div></div>
            <div className="rf-stat"><div className="rf-n">{stats.creditsUsed}</div><div className="rf-l">Discounts used</div></div>
          </div>

          <div className="rf-card">
            <h3>Top referrers</h3>
            {stats.topReferrers.length === 0 && <p style={{ margin: 0, fontSize: 13, color: 'var(--color-muted)' }}>Nobody has invited anyone yet.</p>}
            {stats.topReferrers.map((r) => (
              <div key={String(r.userId)} className="rf-row">
                <span>{r.name}</span>
                <span>
                  <strong>{r.invited}</strong> invited · <strong>{r.rewarded}</strong> deals
                </span>
              </div>
            ))}
          </div>
        </>
      )}

      <form className="rf-card" onSubmit={save}>
        <h3>Settings</h3>
        <label className="rf-form-row">
          <input type="checkbox" checked={form.enabled} onChange={(e) => setForm((f) => ({ ...f, enabled: e.target.checked }))} />
          <span>Referral rewards are on</span>
        </label>
        <div className="rf-form-row">
          <label htmlFor="rf-pct">Fee discount per credit</label>
          <input id="rf-pct" type="number" min="10" max="100" value={form.discountPercent} onChange={(e) => setForm((f) => ({ ...f, discountPercent: e.target.value }))} />
          <span>% (10 to 100)</span>
        </div>
        <div className="rf-form-row">
          <label htmlFor="rf-max">Max credits per person</label>
          <input id="rf-max" type="number" min="1" max="50" value={form.maxCreditsPerUser} onChange={(e) => setForm((f) => ({ ...f, maxCreditsPerUser: e.target.value }))} />
        </div>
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

      <div className="rf-card">
        <h3>Recent referrals</h3>
        {loading && data.referrals.length === 0 && <SkList count={3} photo={0} />}
        {!loading && data.referrals.length === 0 && <p style={{ margin: 0, fontSize: 13, color: 'var(--color-muted)' }}>No referrals yet.</p>}
        {data.referrals.map((u) => (
          <div key={u._id} className="rf-row" style={{ flexWrap: 'wrap' }}>
            <span style={{ minWidth: 0 }}>
              <strong>{u.name}</strong> <span style={{ color: 'var(--color-muted)' }}>({u.email})</span>
              <br />
              <span style={{ fontSize: 12, color: 'var(--color-muted)' }}>
                Invited by {u.referrerName} · joined {fmtDate(u.joined)}
              </span>
            </span>
            <span style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
              <Chip tone={u.approved ? 'success' : 'gold'}>{u.approved ? 'Approved' : 'Waiting'}</Chip>
              <Chip tone={u.firstDealDone ? 'teal' : 'muted'}>{u.firstDealDone ? 'First deal done' : 'No deal yet'}</Chip>
            </span>
          </div>
        ))}
        <Pager page={page} pages={data.pages} onPage={setPage} />
      </div>
    </PageShell>
  );
}