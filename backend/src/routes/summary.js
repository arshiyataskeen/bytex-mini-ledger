const express = require('express');
const db = require('../db');

const router = express.Router();

router.get('/', async (req, res, next) => {
  try {
    const totalsResult = await db.query(
      `SELECT type, COALESCE(SUM(amount_cents), 0)::bigint AS total_cents
       FROM transactions
       GROUP BY type`
    );

    let totalIncome = 0;
    let totalExpense = 0;
    for (const row of totalsResult.rows) {
      if (row.type === 'income') totalIncome = Number(row.total_cents) / 100;
      if (row.type === 'expense') totalExpense = Number(row.total_cents) / 100;
    }

    const byCategoryResult = await db.query(
      `SELECT category, type, COALESCE(SUM(amount_cents), 0)::bigint AS total_cents, COUNT(*)::int AS count
       FROM transactions
       GROUP BY category, type
       ORDER BY total_cents DESC`
    );

    const byCategory = byCategoryResult.rows.map((r) => ({
      category: r.category,
      type: r.type,
      total: Number(r.total_cents) / 100,
      count: r.count,
    }));

    const flaggedResult = await db.query(
      `SELECT * FROM transactions
       WHERE is_duplicate = true OR is_anomaly = true
       ORDER BY created_at DESC
       LIMIT 10`
    );

    const flagged = flaggedResult.rows.map((r) => ({
      id: r.id,
      description: r.description,
      amount: Number(r.amount_cents) / 100,
      category: r.category,
      type: r.type,
      occurredOn: r.occurred_on,
      isDuplicate: r.is_duplicate,
      isAnomaly: r.is_anomaly,
      flagReason: r.flag_reason,
    }));

    res.json({
      totalIncome,
      totalExpense,
      balance: totalIncome - totalExpense,
      byCategory,
      flagged,
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;