import { useEffect, useState } from 'react';
import { getAssistantStats } from '../../api/admin.api';
import { PageShell, Notice, Tabs, errText, fmtDate } from '../../components/admin/AdminUi';

const SOURCE_LABEL = {
  ai: 'AI answers',
  kb: 'Built-in answers',
  fee: 'Fee calculator',
  smalltalk: 'Small talk',
};

function shortDay(iso) {
  return iso.slice(5).replace('-', '/');
}
function Skeleton() {
  return (
    <div className="as-stack" role="status" aria-label="Loading statistics">
      <div className="as-grid">
        {[0, 1, 2, 3].map((n) => (
          <div key={n} className="as-stat">
            <span className="as-sk" style={{ width: '45%', height: 22 }} />
            <span className="as-sk" style={{ width: '70%', height: 10, marginTop: 8 }} />
          </div>
        ))}
      </div>
      {[0, 1, 2].map((n) => (
        <div key={n} className="as-card">
          <span className="as-sk" style={{ width: '40%', height: 14, marginBottom: 14 }} />
          <span className="as-sk" style={{ width: '100%', height: 10, marginBottom: 10 }} />
          <span className="as-sk" style={{ width: '85%', height: 10, marginBottom: 10 }} />
          <span className="as-sk" style={{ width: '60%', height: 10 }} />
        </div>
      ))}
    </div>
  );
}

export default function Assistant() {
  const [days, setDays] = useState('7');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    getAssistantStats(Number(days))
      .then((res) => {
        if (!cancelled) setData(res.data);
      })
      .catch((err) => {
        if (!cancelled) setError(errText(err, 'Could not load assistant statistics.'));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [days]);

  const maxTopic = data ? Math.max(1, ...data.topics.map((t) => t.count)) : 1;
  const maxDay = data ? Math.max(1, ...data.perDay.map((d) => d.count)) : 1;

  return (
    <PageShell title="Assistant" subtitle="What people ask the SafeSwap Assistant. Anonymous: no names or user IDs are stored.">
      <style>{`
        .as-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 10px; }
        .as-stat { padding: 12px 14px; border: 1px solid var(--color-border); border-radius: 12px; background: var(--color-card); }
        .as-stat-n { font-size: 22px; font-weight: 700; color: var(--color-ink); }
        .as-stat-l { font-size: 12px; color: var(--color-muted); }
        .as-card { padding: 14px; border: 1px solid var(--color-border); border-radius: 12px; background: var(--color-card); }
        .as-card h3 { margin: 0 0 10px; font-size: 15px; }
        .as-hint { margin: -4px 0 10px; font-size: 12.5px; color: var(--color-muted); }
        .as-row { display: flex; align-items: center; gap: 10px; margin-bottom: 8px; font-size: 13px; }
        .as-row-label { width: 44%; min-width: 0; color: var(--color-ink); word-break: break-word; }
        .as-bar { flex: 1; height: 10px; border-radius: 999px; background: var(--color-surface); overflow: hidden; }
        .as-bar > span { display: block; height: 100%; border-radius: 999px; background: var(--color-primary); }
        .as-row-n { width: 34px; text-align: right; font-weight: 600; color: var(--color-ink); }
        .as-days { display: flex; align-items: flex-end; gap: 3px; height: 90px; }
        .as-day { flex: 1; min-width: 0; display: flex; flex-direction: column; justify-content: flex-end; height: 100%; }
        .as-day > span { display: block; border-radius: 4px 4px 0 0; background: var(--color-primary); min-height: 2px; }
        .as-day-axis { display: flex; justify-content: space-between; margin-top: 4px; font-size: 11px; color: var(--color-muted); }
        .as-q { padding: 10px 0; border-bottom: 1px solid var(--color-border); font-size: 13.5px; }
        .as-q:last-child { border-bottom: none; }
        .as-q-meta { margin-top: 2px; font-size: 12px; color: var(--color-muted); }
        .as-empty { margin: 0; font-size: 13px; color: var(--color-muted); }
        .as-stack { display: grid; gap: 14px; margin-top: 14px; }
                .as-sk {
          display: block; border-radius: 6px;
          background: linear-gradient(90deg, var(--color-border) 25%, var(--color-surface) 50%, var(--color-border) 75%);
          background-size: 200% 100%; animation: as-shimmer 1.3s infinite linear;
        }
        @keyframes as-shimmer { from { background-position: 200% 0; } to { background-position: -200% 0; } }
        @media (prefers-reduced-motion: reduce) { .as-sk { animation: none; } }
      `}</style>

      <Tabs
        options={[
          ['7', 'Last 7 days'],
          ['30', 'Last 30 days'],
        ]}
        value={days}
        onChange={setDays}
      />

      {error && <Notice tone="warning">{error}</Notice>}
      {loading && !data && <Skeleton />}

      {data && (
        <div className="as-stack">
          <div className="as-grid">
            <div className="as-stat">
              <div className="as-stat-n">{data.total}</div>
              <div className="as-stat-l">Messages</div>
            </div>
            <div className="as-stat">
              <div className="as-stat-n">{data.visitors}</div>
              <div className="as-stat-l">From visitors</div>
            </div>
            <div className="as-stat">
              <div className="as-stat-n">{data.loggedIn}</div>
              <div className="as-stat-l">From logged-in users</div>
            </div>
            <div className="as-stat">
              <div className="as-stat-n">{data.unansweredCount}</div>
              <div className="as-stat-l">Could not help</div>
            </div>
          </div>

          <div className="as-card">
            <h3>Messages per day</h3>
            <div className="as-days">
              {data.perDay.map((d) => (
                <div key={d.date} className="as-day" title={`${d.date}: ${d.count}`}>
                  <span style={{ height: `${Math.round((d.count / maxDay) * 100)}%` }} />
                </div>
              ))}
            </div>
            <div className="as-day-axis">
              <span>{shortDay(data.perDay[0].date)}</span>
              <span>{shortDay(data.perDay[data.perDay.length - 1].date)}</span>
            </div>
          </div>

          <div className="as-card">
            <h3>Most asked topics</h3>
            {data.topics.length === 0 && <p className="as-empty">No questions yet in this period.</p>}
            {data.topics.map((t) => (
              <div key={t.topic} className="as-row">
                <span className="as-row-label">{t.title}</span>
                <span className="as-bar">
                  <span style={{ width: `${Math.round((t.count / maxTopic) * 100)}%` }} />
                </span>
                <span className="as-row-n">{t.count}</span>
              </div>
            ))}
          </div>

          <div className="as-card">
            <h3>How questions were answered</h3>
            {Object.keys(SOURCE_LABEL).map((k) => (
              <div key={k} className="as-row">
                <span className="as-row-label">{SOURCE_LABEL[k]}</span>
                <span className="as-bar">
                  <span style={{ width: `${data.total ? Math.round(((data.bySource[k] || 0) / data.total) * 100) : 0}%` }} />
                </span>
                <span className="as-row-n">{data.bySource[k] || 0}</span>
              </div>
            ))}
          </div>

          <div className="as-card">
            <h3>Questions the assistant could not help with</h3>
            <p className="as-hint">
              Use these to improve the answers: add them to the knowledge base. Phone numbers, emails and IDs are removed.
            </p>
            {data.unanswered.length === 0 && <p className="as-empty">Nothing here. Every question was answered.</p>}
            {data.unanswered.map((q) => (
              <div key={q.text} className="as-q">
                {q.text}
                <div className="as-q-meta">
                  Asked {q.count} {q.count === 1 ? 'time' : 'times'} · last {fmtDate(q.last)}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </PageShell>
  );
}