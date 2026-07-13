import { useState } from 'react';
import { createTransaction } from '../api/ledger';

const SUGGESTED_CATEGORIES = [
  'Groceries', 'Rent', 'Utilities', 'Transport', 'Entertainment',
  'Dining', 'Health', 'Salary', 'Freelance', 'Other',
];

const today = () => new Date().toISOString().slice(0, 10);

export default function TransactionForm({ onCreated }) {
  const [form, setForm] = useState({
    description: '',
    amount: '',
    type: 'expense',
    category: '',
    occurredOn: today(),
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [flagNotice, setFlagNotice] = useState(null);

  function update(field, value) {
    setForm((f) => ({ ...f, [field]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);
    setFlagNotice(null);

    if (!form.description.trim() || !form.category.trim() || !form.amount) {
      setError('Description, category, and amount are all required.');
      return;
    }
    const amountNum = Number(form.amount);
    if (!Number.isFinite(amountNum) || amountNum <= 0) {
      setError('Amount must be a positive number.');
      return;
    }

    setSubmitting(true);
    try {
      const saved = await createTransaction(form);
      if (saved.isDuplicate || saved.isAnomaly) {
        setFlagNotice(saved.flagReason);
      }
      setForm({ description: '', amount: '', type: form.type, category: '', occurredOn: today() });
      onCreated();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form className="card txn-form" onSubmit={handleSubmit}>
      <h2>Add a transaction</h2>

      <div className="field-row">
        <label>
          Description
          <input
            type="text"
            value={form.description}
            onChange={(e) => update('description', e.target.value)}
            placeholder="e.g. Weekly groceries"
          />
        </label>

        <label>
          Amount
          <input
            type="number"
            step="0.01"
            min="0"
            value={form.amount}
            onChange={(e) => update('amount', e.target.value)}
            placeholder="0.00"
          />
        </label>
      </div>

      <div className="field-row">
        <label>
          Type
          <select value={form.type} onChange={(e) => update('type', e.target.value)}>
            <option value="expense">Expense</option>
            <option value="income">Income</option>
          </select>
        </label>

        <label>
          Category
          <input
            type="text"
            list="category-suggestions"
            value={form.category}
            onChange={(e) => update('category', e.target.value)}
            placeholder="e.g. Groceries"
          />
          <datalist id="category-suggestions">
            {SUGGESTED_CATEGORIES.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </label>

        <label>
          Date
          <input
            type="date"
            value={form.occurredOn}
            onChange={(e) => update('occurredOn', e.target.value)}
          />
        </label>
      </div>

      {error && <p className="form-error">{error}</p>}
      {flagNotice && (
        <p className="form-flag-notice">
          Heads up: this transaction was flagged and an email notification was sent &mdash; {flagNotice}
        </p>
      )}

      <button type="submit" disabled={submitting}>
        {submitting ? 'Adding…' : 'Add transaction'}
      </button>
    </form>
  );
}