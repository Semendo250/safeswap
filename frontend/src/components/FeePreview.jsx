import { useEffect, useState } from 'react';
import { getFeeTable } from '../api/fees.api';
import { feeQuote } from '../utils/fees';
import { useT } from '../i18n/LanguageContext';

let cache = null;
let cachedAt = 0;
let inflight = null;

function loadTable() {
  if (cache && Date.now() - cachedAt < 60 * 1000) return Promise.resolve(cache);
  if (!inflight) {
    inflight = getFeeTable()
      .then((res) => {
        cache = res.data;
        cachedAt = Date.now();
        return cache;
      })
      .finally(() => {
        inflight = null;
      });
  }
  return inflight;
}

// Puts the bold amount where {amount} sits in a translated sentence
function withAmount(text, amount, style) {
  const [a, b] = text.split('{amount}');
  return (
    <>
      {a}
      <strong style={style}>{amount}</strong>
      {b}
    </>
  );
}

export default function FeePreview({
  category,
  amount,
  approximate = false,
  compact = false,
  lead: leadOverride,
  style,
}) {
  const { t } = useT();
  const [table, setTable] = useState(cache);

  useEffect(() => {
    let cancelled = false;
    loadTable()
      .then((tb) => {
        if (!cancelled) setTable(tb);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const q = feeQuote(table, category, amount);
  if (!q) return null;

  const money = (n) => `KES ${Number(n).toLocaleString()}`;
  const strong = { color: 'var(--color-success)' };

  if (compact) {
    return (
      <p style={{ margin: '2px 0 0', fontSize: 12, color: 'var(--color-muted)', lineHeight: 1.4, ...style }}>
        {q.fee > 0
          ? withAmount(t("You'd receive about {amount} after fees"), money(q.net), strong)
          : withAmount(t("No fee: you'd receive {amount}"), money(q.net), strong)}
      </p>
    );
  }

  const lead = t(leadOverride || (approximate ? "You'll receive about" : "You'll receive"));

  return (
    <p style={{ margin: '6px 0 0', fontSize: 12, color: 'var(--color-muted)', lineHeight: 1.5, ...style }}>
      {q.fee > 0
        ? withAmount(
            t('{lead} {amount} after the {percent}% SafeSwap fee ({fee}).', {
              lead,
              percent: q.percent,
              fee: money(q.fee),
            }),
            money(q.net),
            strong
          )
        : withAmount(t('No SafeSwap fee at this price. {lead} the full {amount}.', { lead }), money(q.net), strong)}
    </p>
  );
}