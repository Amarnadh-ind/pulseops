// The four headline numbers from GET /api/dashboard/summary.
// (The payload also has `unknown`, but the dashboard asks for these four.)
export default function SummaryCards({ summary }) {
  if (!summary) return null;

  const cards = [
    { label: 'Total services', value: summary.total },
    { label: 'Up', value: summary.up },
    { label: 'Down', value: summary.down },
    { label: 'Open incidents', value: summary.openIncidents },
  ];

  return (
    <section className="summary-cards" aria-label="Service summary">
      {cards.map((card) => (
        <div className="summary-card" key={card.label}>
          <span className="summary-value">{card.value}</span>
          <span className="summary-label">{card.label}</span>
        </div>
      ))}
    </section>
  );
}
