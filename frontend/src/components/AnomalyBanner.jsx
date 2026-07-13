const currency = (n) => n.toLocaleString('en-US', { style: 'currency', currency: 'USD' });

export default function AnomalyBanner({ flagged }) {
  if (!flagged || !flagged.length) return null;

  return (
    <div className="card anomaly-banner">
      <h2>⚠ Flagged transactions</h2>
      <ul>
        {flagged.map((t) => (
          <li key={t.id}>
            <span className="anomaly-desc">
              {t.description} &mdash; {currency(t.amount)} ({t.category})
            </span>
            <span className="anomaly-reason">{t.flagReason}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}