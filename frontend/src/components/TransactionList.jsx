import { deleteTransaction } from '../api/ledger';

const currency = (n) => n.toLocaleString('en-US', { style: 'currency', currency: 'USD' });

export default function TransactionList({ transactions, onChanged }) {
  async function handleDelete(id) {
    try {
      await deleteTransaction(id);
      onChanged();
    } catch (err) {
      alert(`Could not delete: ${err.message}`);
    }
  }

  if (!transactions.length) {
    return (
      <div className="card">
        <h2>Transactions</h2>
        <p className="empty-hint">No transactions yet &mdash; add your first one above.</p>
      </div>
    );
  }

  return (
    <div className="card">
      <h2>Transactions</h2>
      <table className="txn-table">
        <thead>
          <tr>
            <th>Date</th>
            <th>Description</th>
            <th>Category</th>
            <th>Amount</th>
            <th></th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {transactions.map((t) => (
            <tr key={t.id} className={t.isDuplicate || t.isAnomaly ? 'flagged-row' : ''}>
              <td>{t.occurredOn}</td>
              <td>{t.description}</td>
              <td>
                <span className="category-pill">{t.category}</span>
              </td>
              <td className={t.type === 'income' ? 'income' : 'expense'}>
                {t.type === 'income' ? '+' : '-'}
                {currency(t.amount)}
              </td>
              <td>
                {(t.isDuplicate || t.isAnomaly) && (
                  <span className="flag-badge" title={t.flagReason}>
                    {t.isDuplicate ? 'Possible duplicate' : 'Unusual amount'}
                  </span>
                )}
              </td>
              <td>
                <button className="link-button" onClick={() => handleDelete(t.id)}>
                  Delete
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}