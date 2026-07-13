# Mini-Ledger

A small full-stack financial ledger built for the Bytex "Smart Mini-Ledger" challenge. Users can log income/expense transactions, see a running summary and a spending-by-category chart, and the app automatically screens every new entry for likely duplicates and statistically unusual amounts &mdash; flagging them in the UI and sending an email notification.

## Features

- Add, view, and delete transactions (description, amount, type, category, date)
- Summary cards: total income, total expenses, balance
- Spending-by-category bar chart (Recharts)
- **The unique twist &mdash; automatic anomaly & duplicate detection:**
  - Flags a transaction as a likely **duplicate** if the same amount + category was logged again within a few minutes (classic accidental double-submit), or again later the same day (lower-confidence possible duplicate).
  - Flags a transaction as an **amount anomaly** if it's a statistical outlier (z-score) versus that category's own history &mdash; e.g. a $400 "Groceries" entry when your usual grocery spend is ~$80.
  - Any flagged transaction triggers an **email notification** and shows up in an "in progress" banner on the dashboard.

## Tech stack

- **Frontend:** React 18 + Vite, Axios, Recharts
- **Backend:** Node.js + Express, `pg` (PostgreSQL driver), Nodemailer
- **Database:** PostgreSQL
- **Containerization:** Docker + docker-compose

This mirrors the stack I already use day-to-day (React/Node/Express/PostgreSQL), rather than the exact Next.js/NestJS combination in the job listing, so I could focus my time on the detection logic and polish rather than learning a new framework under time pressure &mdash; happy to talk through how the same design maps onto NestJS/Next.js in an interview.

## Getting started

### Option A: Docker Compose (fastest)

```bash
docker compose up --build
```

- Frontend: http://localhost:8080
- Backend API: http://localhost:4000/api
- Postgres: localhost:5432 (`ledger_user` / `ledger_pass` / `ledger_db`)

The database schema is created automatically on first boot from `backend/src/db/init.sql`.

### Option B: Run locally without Docker

Requires a local PostgreSQL instance.

```bash
# 1. Backend
cd backend
cp .env.example .env        # edit DATABASE_URL if needed
npm install
npm run migrate             # creates the transactions table
npm run dev                 # http://localhost:4000

# 2. Frontend (in a second terminal)
cd frontend
npm install
npm run dev                 # http://localhost:5173
```

No SMTP credentials are required to try the notification feature &mdash; see the AI-usage notes below for why.

## Running the tests

The anomaly/duplicate detection logic is unit tested in isolation (no database required):

```bash
cd backend
npm test
```

## API reference (brief)

| Method | Endpoint                 | Description                                  |
|--------|---------------------------|-----------------------------------------------|
| GET    | `/api/transactions`       | List transactions (optional `?category=&type=`) |
| POST   | `/api/transactions`       | Create a transaction; runs duplicate/anomaly checks |
| DELETE | `/api/transactions/:id`   | Delete a transaction                          |
| GET    | `/api/summary`            | Totals, per-category breakdown, recent flags  |

## AI usage notes

I used **Claude** (Claude Code) as a pair-programming partner throughout this project, generating the initial scaffolding for the Express routes, React components, Dockerfiles, CSS, and SQL migration. That saved most of the boilerplate time and let me spend the bulk of my effort on the part that actually matters for a "smart" ledger: the detection logic in `backend/src/services/anomalyDetector.js`.

Where the AI's first-pass output needed correcting or hardening:

1. **Money stored as floating point.** The first draft represented amounts as plain JS numbers (dollars). For a financial ledger that's a real bug waiting to happen &mdash; float rounding can silently turn $19.99 + $0.01 into $20.000000000002. I changed the schema and API boundary to store `amount_cents` as an integer, converting to/from dollars only at the edges (`toCents()` in `routes/transactions.js`, `serialize()` for the response).

2. **Duplicate check that would false-positive on real recurring expenses.** An unbounded "same amount + category anywhere in history" check would flag your rent payment as a duplicate every single month. I split it into two tiers: a high-confidence flag only for the same amount/category appearing again within a short time window (an actual accidental double-submit), and a separate, lower-confidence "possible duplicate" for a same-day repeat &mdash; and scoped the whole comparison to a rolling 30-day lookback instead of the full table.

3. **Divide-by-zero in the anomaly z-score.** If every past transaction in a category happens to be identical (e.g., rent is always exactly $1,000), standard deviation is 0, and a naive `(amount - mean) / stdDev` produces `Infinity`/`NaN`, which either always fires or never does depending on how the comparison is written. I added an explicit zero-variance branch that instead compares the new amount against a simple multiplier of the mean (see `detectAmountAnomaly` and its dedicated unit tests).

4. **A mail failure could have taken down a successful save.** The initial shape had the notification `await`ed inline before responding, so a flaky SMTP connection would fail a request that had already written good data to the database. I decoupled it: the transaction is saved and returned first, and the notification is fired off after, with its own `.catch()` so a mail error only logs, it never surfaces as a 500 to the user.

5. **No SMTP credentials makes the feature undemonstrable.** A typical generated mailer just assumes `SMTP_HOST`/`SMTP_USER`/`SMTP_PASS` are already configured and throws otherwise &mdash; which would mean a reviewer running this locally could never actually see a notification fire without first setting up a real mail account. I added a fallback in `services/mailer.js` that spins up a free Ethereal test inbox when no SMTP env vars are present, and logs a preview URL to the console so the whole flow is demonstrable with zero setup.

6. **Naive category-history query.** The straightforward version recomputes anomaly stats by scanning every transaction ever recorded for that category on each insert &mdash; fine for a demo, but it degrades as the ledger grows. I bounded it to a 30-day lookback and added indexes on `(category, type)` and `created_at` to match the actual query pattern.

None of these are exotic &mdash; they're the kind of thing that's obvious once you're looking for it, but easy for a fast first pass (AI-written or otherwise) to skip. That review pass is where I spent most of my actual time on this project.

## What I'd do next with more time

- Auth/multi-user support (currently single-shared-ledger, no login)
- Recurring-transaction detection (e.g. auto-tag monthly rent/subscriptions instead of relying purely on the duplicate heuristic)
- Pagination on the transaction list once it grows large
- A CI pipeline (GitHub Actions) running `npm test` on every push