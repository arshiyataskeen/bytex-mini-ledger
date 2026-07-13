// Centralized so every route can just call next(err) instead of duplicating
// try/catch response formatting, and so unexpected errors never leak raw
// stack traces or DB error text to the client.
function errorHandler(err, req, res, next) { // eslint-disable-line no-unused-vars
  console.error(err);

  if (err.code === '23505') {
    return res.status(409).json({ error: 'That record already exists.' });
  }
  if (err.code === '23514') {
    return res.status(400).json({ error: 'That value violates a data constraint (e.g. amount must be positive).' });
  }

  res.status(500).json({ error: 'Something went wrong on our end. Please try again.' });
}

module.exports = errorHandler;