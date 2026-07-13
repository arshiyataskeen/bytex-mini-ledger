const express = require('express');
const db = require('../db');
const { evaluateTransaction } = require('../services/anomalyDetector');
const { sendNotification } = require('../services/mailer');

const router = express.Router();

const VALID_TYPES = new Set(['income', 'expense']);
const RECENT_LOOKBACK_DAYS = 30;

function toCents(amount) {
  const parsed = Number(amount);
  if (!Number.isFinite(parsed)) return null;
  // Round rather than truncate so e.g. 19.999999999 (a classic float
  // artifact) still lands on 2000 cents instead of 1999.
  return Math.round(parsed * 100);
}

function serialize(row) {
  return {
    id: row.id,
    description: row.description,
    amount: row.amount_cents / 100,
    type: row.type,
    category: row.category,
    occurredOn: row.occurred_on,
    createdAt: row.created_at,
    isDuplicate: row.is_duplicate,
    isAnomaly: row.is_anomaly,
    flagReason: row.flag_reason,
  };
}

router.get('/', async (req, res, next) => {
  try {
    const { category, type } = req.query;
    const clauses = [];
    const params = [];

    if (category) {
      params.push(category);
      clauses.push(`category = $${params.length}`);
    }
    if (type) {
      if (!VALID_TYPES.has(type)) {
        return res.status(400).json({ error: 'type must be "income" or "expense"' });
      }
      params.push(type);
      clauses.push(`type = $${params.length}`);
    }

    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const { rows } = await db.query(
      `SELECT * FROM transactions ${where} ORDER BY occurred_on DESC, created_at DESC`,
      params
    );
    res.json(rows.map(serialize));
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const { description, amount, type, category, occurredOn } = req.body;

    if (!description || typeof description !== 'string' || !description.trim()) {
      return res.status(400).json({ error: 'description is required' });
    }
    if (!type || !VALID_TYPES.has(type)) {
      return res.status(400).json({ error: 'type must be "income" or "expense"' });
    }
    if (!category || typeof category !== 'string' || !category.trim()) {
      return res.status(400).json({ error: 'category is required' });
    }
    const amountCents = toCents(amount);
    if (amountCents === null || amountCents <= 0) {
      return res.status(400).json({ error: 'amount must be a positive number' });
    }

    const occurredOnDate = occurredOn || new Date().toISOString().slice(0, 10);
    const trimmedCategory = category.trim();

    // Pull just enough recent history to run both checks - a fixed lookback
    // window keeps this query cheap even once the ledger has years of data.
    const { rows: history } = await db.query(
      `SELECT amount_cents, type, category, occurred_on, created_at
       FROM transactions
       WHERE category = $1 AND occurred_on >= (CURRENT_DATE - $2::int)
       ORDER BY created_at DESC`,
      [trimmedCategory, RECENT_LOOKBACK_DAYS]
    );

    const recentSameCategoryTxns = history.map((r) => ({
      amountCents: Number(r.amount_cents),
      type: r.type,
      occurredOn: r.occurred_on.toISOString().slice(0, 10),
      createdAt: r.created_at,
    }));

    const categoryHistoryCents = history
      .filter((r) => r.type === type)
      .map((r) => Number(r.amount_cents));

    const verdict = evaluateTransaction(
      { amountCents, category: trimmedCategory, type, occurredOn: occurredOnDate },
      { recentSameCategoryTxns, categoryHistoryCents }
    );

    const { rows } = await db.query(
      `INSERT INTO transactions
        (description, amount_cents, type, category, occurred_on, is_duplicate, is_anomaly, flag_reason)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING *`,
      [
        description.trim(),
        amountCents,
        type,
        trimmedCategory,
        occurredOnDate,
        verdict.isDuplicate,
        verdict.isAnomaly,
        verdict.flagReason,
      ]
    );

    const saved = rows[0];
    res.status(201).json(serialize(saved));

    if (verdict.isDuplicate || verdict.isAnomaly) {
      // Fire-and-forget: a flaky mail server should never fail the request
      // that already succeeded in saving the transaction.
      sendNotification({
        subject: `Ledger flag: ${saved.description}`,
        text: `${verdict.flagReason}\n\nAmount: $${(amountCents / 100).toFixed(2)}\nCategory: ${trimmedCategory}\nDate: ${occurredOnDate}`,
      }).catch((err) => console.error('[mailer] Failed to send notification:', err.message));
    }
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const { rowCount } = await db.query('DELETE FROM transactions WHERE id = $1', [req.params.id]);
    if (rowCount === 0) {
      return res.status(404).json({ error: 'Transaction not found' });
    }
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

module.exports = router;