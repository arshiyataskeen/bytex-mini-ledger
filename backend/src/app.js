require('dotenv').config();
const express = require('express');
const cors = require('cors');

const transactionsRouter = require('./routes/transactions');
const summaryRouter = require('./routes/summary');
const errorHandler = require('./middleware/errorHandler');

const app = express();

app.use(cors());
app.use(express.json());

app.get('/api/health', (req, res) => res.json({ status: 'ok' }));
app.use('/api/transactions', transactionsRouter);
app.use('/api/summary', summaryRouter);

app.use((req, res) => res.status(404).json({ error: 'Not found' }));
app.use(errorHandler);

const PORT = process.env.PORT || 4000;

if (require.main === module) {
  app.listen(PORT, () => console.log(`Mini-Ledger API listening on port ${PORT}`));
}

module.exports = app;