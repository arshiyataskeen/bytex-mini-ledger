import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';

const currency = (n) => n.toLocaleString('en-US', { style: 'currency', currency: 'USD' });

export default function CategoryChart({ byCategory }) {
  const expenseData = (byCategory || [])
    .filter((c) => c.type === 'expense')
    .sort((a, b) => b.total - a.total)
    .slice(0, 8);

  if (!expenseData.length) {
    return (
      <div className="card">
        <h2>Spending by category</h2>
        <p className="empty-hint">Add a few expenses to see a breakdown here.</p>
      </div>
    );
  }

  return (
    <div className="card">
      <h2>Spending by category</h2>
      <ResponsiveContainer width="100%" height={260}>
        <BarChart data={expenseData} margin={{ top: 8, right: 16, bottom: 8, left: 0 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="category" tick={{ fontSize: 12 }} />
          <YAxis tick={{ fontSize: 12 }} tickFormatter={(v) => `$${v}`} />
          <Tooltip formatter={(value) => currency(value)} />
          <Bar dataKey="total" fill="#3457d5" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}