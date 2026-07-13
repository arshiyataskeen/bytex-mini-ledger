import axios from 'axios';

const client = axios.create({ baseURL: '/api' });

// Every call here surfaces the backend's own { error: "..." } message when
// present, instead of a generic Axios "Request failed with status code 400" -
// that message is what the TransactionForm shows the user.
function unwrap(promise) {
  return promise
    .then((res) => res.data)
    .catch((err) => {
      const message = err.response?.data?.error || err.message || 'Unknown error';
      throw new Error(message);
    });
}

export function fetchTransactions(filters = {}) {
  return unwrap(client.get('/transactions', { params: filters }));
}

export function createTransaction(payload) {
  return unwrap(client.post('/transactions', payload));
}

export function deleteTransaction(id) {
  return unwrap(client.delete(`/transactions/${id}`));
}

export function fetchSummary() {
  return unwrap(client.get('/summary'));
}