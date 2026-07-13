const test = require('node:test');
const assert = require('node:assert/strict');

const {
  detectDuplicate,
  detectAmountAnomaly,
  evaluateTransaction,
} = require('../src/services/anomalyDetector');

test('detectDuplicate: flags an exact same-amount/category entry made minutes ago', () => {
  const now = new Date('2024-01-15T12:10:00Z');
  const newTxn = { amountCents: 2500, type: 'expense', category: 'Coffee', occurredOn: '2024-01-15' };
  const recent = [
    { amountCents: 2500, type: 'expense', occurredOn: '2024-01-15', createdAt: '2024-01-15T12:03:00Z' },
  ];

  const result = detectDuplicate(newTxn, recent, { now });
  assert.equal(result.isDuplicate, true);
  assert.match(result.reason, /within the last few minutes/);
});

test('detectDuplicate: flags a same-day repeat outside the short window as lower-confidence duplicate', () => {
  const now = new Date('2024-01-15T20:00:00Z');
  const newTxn = { amountCents: 2500, type: 'expense', category: 'Coffee', occurredOn: '2024-01-15' };
  const recent = [
    { amountCents: 2500, type: 'expense', occurredOn: '2024-01-15', createdAt: '2024-01-15T09:00:00Z' },
  ];

  const result = detectDuplicate(newTxn, recent, { now });
  assert.equal(result.isDuplicate, true);
  assert.match(result.reason, /already logged for this date/);
});

test('detectDuplicate: does not flag a different amount', () => {
  const now = new Date('2024-01-15T12:10:00Z');
  const newTxn = { amountCents: 2500, type: 'expense', category: 'Coffee', occurredOn: '2024-01-15' };
  const recent = [
    { amountCents: 3000, type: 'expense', occurredOn: '2024-01-15', createdAt: '2024-01-15T12:03:00Z' },
  ];

  const result = detectDuplicate(newTxn, recent, { now });
  assert.equal(result.isDuplicate, false);
});

test('detectDuplicate: does not confuse income and expense of the same amount', () => {
  const now = new Date('2024-01-15T12:10:00Z');
  const newTxn = { amountCents: 2500, type: 'expense', category: 'Refunds', occurredOn: '2024-01-15' };
  const recent = [
    { amountCents: 2500, type: 'income', occurredOn: '2024-01-15', createdAt: '2024-01-15T12:03:00Z' },
  ];

  const result = detectDuplicate(newTxn, recent, { now });
  assert.equal(result.isDuplicate, false);
});

test('detectAmountAnomaly: does nothing with fewer than the minimum sample size', () => {
  const newTxn = { amountCents: 100000, category: 'Groceries' };
  const result = detectAmountAnomaly(newTxn, [2000, 2500]);
  assert.equal(result.isAnomaly, false);
});

test('detectAmountAnomaly: flags a statistical outlier for the category', () => {
  const newTxn = { amountCents: 40000, category: 'Groceries' };
  const history = [8000, 8200, 7800, 8100, 7900]; // tight cluster around $80
  const result = detectAmountAnomaly(newTxn, history);
  assert.equal(result.isAnomaly, true);
  assert.match(result.reason, /Groceries/);
});

test('detectAmountAnomaly: does not flag an amount within normal variance', () => {
  const newTxn = { amountCents: 8500, category: 'Groceries' };
  const history = [8000, 8200, 7800, 8100, 7900];
  const result = detectAmountAnomaly(newTxn, history);
  assert.equal(result.isAnomaly, false);
});

test('detectAmountAnomaly: handles zero variance history (identical past amounts) without dividing by zero', () => {
  const newTxn = { amountCents: 500000, category: 'Rent' };
  const history = [100000, 100000, 100000, 100000];
  const result = detectAmountAnomaly(newTxn, history);
  assert.equal(result.isAnomaly, true);
});

test('detectAmountAnomaly: zero variance history does not flag a matching repeat amount', () => {
  const newTxn = { amountCents: 100000, category: 'Rent' };
  const history = [100000, 100000, 100000, 100000];
  const result = detectAmountAnomaly(newTxn, history);
  assert.equal(result.isAnomaly, false);
});

test('evaluateTransaction: combines duplicate and anomaly reasons when both fire', () => {
  const now = new Date('2024-01-15T12:10:00Z');
  const newTxn = { amountCents: 40000, type: 'expense', category: 'Groceries', occurredOn: '2024-01-15' };
  const context = {
    recentSameCategoryTxns: [
      { amountCents: 40000, type: 'expense', occurredOn: '2024-01-15', createdAt: '2024-01-15T12:05:00Z' },
    ],
    categoryHistoryCents: [8000, 8200, 7800, 8100, 7900],
    duplicateOptions: { now },
  };

  const result = evaluateTransaction(newTxn, context);
  assert.equal(result.isDuplicate, true);
  assert.equal(result.isAnomaly, true);
  assert.match(result.flagReason, /double entry/);
  assert.match(result.flagReason, /Groceries/);
});

test('evaluateTransaction: no flags for an unremarkable transaction', () => {
  const newTxn = { amountCents: 8000, type: 'expense', category: 'Groceries', occurredOn: '2024-01-16' };
  const context = {
    recentSameCategoryTxns: [],
    categoryHistoryCents: [8000, 8200, 7800, 8100, 7900],
  };

  const result = evaluateTransaction(newTxn, context);
  assert.equal(result.isDuplicate, false);
  assert.equal(result.isAnomaly, false);
  assert.equal(result.flagReason, null);
});