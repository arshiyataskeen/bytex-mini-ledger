// The "unique twist" for the Bytex challenge: every new transaction is
// screened against recent history for (a) likely accidental duplicates and
// (b) statistically unusual amounts for that category, before it's saved.
// Flagged transactions trigger an email notification (see mailer.js).
//
// Kept as pure functions (no DB access) so the detection logic itself is
// unit-testable in isolation - see tests/anomalyDetector.test.js.

const DEFAULT_DUPLICATE_WINDOW_MINUTES = 10;
const DEFAULT_Z_THRESHOLD = 2.5;
const DEFAULT_MIN_SAMPLES = 3;
const DEFAULT_MIN_MULTIPLIER = 1.5;

function minutesBetween(a, b) {
  return Math.abs(new Date(a).getTime() - new Date(b).getTime()) / 60000;
}

/**
 * Flags an exact-amount, same-category repeat within a short time window
 * (classic "double-clicked submit" bug) as high confidence, and a same-day
 * repeat outside that window as a lower-confidence possible duplicate.
 */
function detectDuplicate(newTxn, recentSameCategoryTxns, options = {}) {
  const windowMinutes = options.windowMinutes ?? DEFAULT_DUPLICATE_WINDOW_MINUTES;
  const now = options.now ?? new Date();

  for (const existing of recentSameCategoryTxns) {
    if (existing.amountCents !== newTxn.amountCents) continue;
    if (existing.type !== newTxn.type) continue;

    if (minutesBetween(existing.createdAt, now) <= windowMinutes) {
      return { isDuplicate: true, reason: 'Same amount and category submitted within the last few minutes - likely an accidental double entry.' };
    }
  }

  for (const existing of recentSameCategoryTxns) {
    if (existing.amountCents !== newTxn.amountCents) continue;
    if (existing.type !== newTxn.type) continue;
    if (existing.occurredOn !== newTxn.occurredOn) continue;

    return { isDuplicate: true, reason: 'Same amount and category already logged for this date - possible duplicate.' };
  }

  return { isDuplicate: false, reason: null };
}

function mean(values) {
  return values.reduce((sum, v) => sum + v, 0) / values.length;
}

function sampleStdDev(values, avg) {
  if (values.length < 2) return 0;
  const variance = values.reduce((sum, v) => sum + (v - avg) ** 2, 0) / (values.length - 1);
  return Math.sqrt(variance);
}

/**
 * Flags amounts that are a statistical outlier for that category, e.g. a
 * "Groceries" expense of $4,000 when history for that category averages $80.
 * Requires both a z-score beyond the threshold AND a minimum multiplier over
 * the mean, so a tight cluster of near-identical amounts (stddev ~ 0) doesn't
 * flag on trivial noise.
 */
function detectAmountAnomaly(newTxn, categoryHistoryCents, options = {}) {
  const minSamples = options.minSamples ?? DEFAULT_MIN_SAMPLES;
  const zThreshold = options.zThreshold ?? DEFAULT_Z_THRESHOLD;
  const minMultiplier = options.minMultiplier ?? DEFAULT_MIN_MULTIPLIER;

  if (categoryHistoryCents.length < minSamples) {
    return { isAnomaly: false, reason: null };
  }

  const avg = mean(categoryHistoryCents);
  const stdDev = sampleStdDev(categoryHistoryCents, avg);
  const exceedsMultiplier = newTxn.amountCents > avg * minMultiplier;

  if (stdDev === 0) {
    if (exceedsMultiplier) {
      return {
        isAnomaly: true,
        reason: `Unusually large for "${newTxn.category}" - every past entry in this category was the same amount, and this one is over ${minMultiplier}x that.`,
      };
    }
    return { isAnomaly: false, reason: null };
  }

  const z = (newTxn.amountCents - avg) / stdDev;
  if (z > zThreshold && exceedsMultiplier) {
    return {
      isAnomaly: true,
      reason: `Unusually large for "${newTxn.category}" - about ${z.toFixed(1)} standard deviations above your typical spend in this category.`,
    };
  }

  return { isAnomaly: false, reason: null };
}

/**
 * Combines both checks into the single verdict the API layer needs.
 */
function evaluateTransaction(newTxn, context) {
  const duplicate = detectDuplicate(newTxn, context.recentSameCategoryTxns, context.duplicateOptions);
  const anomaly = detectAmountAnomaly(newTxn, context.categoryHistoryCents, context.anomalyOptions);

  const reasons = [duplicate.reason, anomaly.reason].filter(Boolean);

  return {
    isDuplicate: duplicate.isDuplicate,
    isAnomaly: anomaly.isAnomaly,
    flagReason: reasons.length ? reasons.join(' ') : null,
  };
}

module.exports = {
  detectDuplicate,
  detectAmountAnomaly,
  evaluateTransaction,
  mean,
  sampleStdDev,
};