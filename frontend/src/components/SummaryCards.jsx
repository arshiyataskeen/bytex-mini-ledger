const currency = (n) => n.toLocaleString('en-US', { style: 'currency', currency: 'USD' });

export default function SummaryCards({ summary }) {
  if (!summary) return null;

  const balancePositive = summary.balance >= 0;

  return (
    <div className="summary-cards">
      <div className="card summary-card">
        <span className="summary-label">Total Income</span>
        <span className="summary-value income">{currency(summary.totalIncome)}</span>
      </div>
      <div className="card summary-card">
        <span className="summary-label">Total Expenses</span>
        <span className="summary-value expense">{currency(summary.totalExpense)}</span>
      </div>
      <div className="card summary-card">
        <span className="summary-label">Balance</span>
        <span className={`summary-value ${balancePositive ? 'income' : 'expense'}`}>
          {currency(summary.balance)}
        </span>
      </div>
    </div>
  );
}