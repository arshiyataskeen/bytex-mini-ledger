import { useCallback, useEffect, useState } from 'react';
import { fetchTransactions, fetchSummary } from './api/ledger';
import TransactionForm from './components/TransactionForm';
import TransactionList from './components/TransactionList';
import SummaryCards from './components/SummaryCards';
import CategoryChart from './components/CategoryChart';
import AnomalyBanner from './components/AnomalyBanner';

export default function App() {
  const [transactions, setTransactions] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);

  const refresh = useCallback(async () => {
    try {
      const [txns, summaryData] = await Promise.all([fetchTransactions(), fetchSummary()]);
      setTransactions(txns);
      setSummary(summaryData);
      setLoadError(null);
    } catch (err) {
      setLoadError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return (
    <div className="app-shell">
      <header>
        <h1>Mini-Ledger</h1>
        <p className="tagline">A small, smart ledger &mdash; every entry is screened for duplicates and unusual amounts.</p>
      </header>

      {loadError && (
        <div className="card load-error">
          Couldn't reach the API: {loadError}. Is the backend running on port 4000?
        </div>
      )}

      {!loading && !loadError && (
        <>
          <AnomalyBanner flagged={summary?.flagged} />
          <SummaryCards summary={summary} />
          <div className="grid-two">
            <TransactionForm onCreated={refresh} />
            <CategoryChart byCategory={summary?.byCategory} />
          </div>
          <TransactionList transactions={transactions} onChanged={refresh} />
        </>
      )}
    </div>
  );
}