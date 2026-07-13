CREATE TABLE IF NOT EXISTS transactions (
  id            SERIAL PRIMARY KEY,
  description   TEXT NOT NULL,
  amount_cents  BIGINT NOT NULL CHECK (amount_cents > 0),
  type          VARCHAR(10) NOT NULL CHECK (type IN ('income', 'expense')),
  category      VARCHAR(50) NOT NULL,
  occurred_on   DATE NOT NULL DEFAULT CURRENT_DATE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  is_duplicate  BOOLEAN NOT NULL DEFAULT false,
  is_anomaly    BOOLEAN NOT NULL DEFAULT false,
  flag_reason   TEXT
);

-- Speeds up the anomaly detector's per-category stats lookup and the
-- recent-duplicate time-window scan, both of which run on every insert.
CREATE INDEX IF NOT EXISTS idx_transactions_category_type ON transactions (category, type);
CREATE INDEX IF NOT EXISTS idx_transactions_created_at ON transactions (created_at DESC);