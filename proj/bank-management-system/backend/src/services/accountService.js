const db = require('../config/database');
const { AppError } = require('../utils/errors');

async function generateAccountNumber() {
  return `ACC${Date.now().toString().slice(-10)}${Math.floor(1000 + Math.random() * 9000)}`;
}

async function openAccount({ customerId, accountType, minimumBalance = 0, dailyLimit = 50000 }) {
  const customer = await db.query('SELECT id FROM customers WHERE id = $1', [customerId]);
  if (!customer.rows.length) throw new AppError('Customer not found', 404, 'NOT_FOUND');
  let accountNumber;
  for (let attempt = 0; attempt < 5; attempt++) {
    accountNumber = await generateAccountNumber();
    try {
      const result = await db.query(
        `INSERT INTO accounts (customer_id, account_number, account_type, minimum_balance, daily_limit)
         VALUES ($1,$2,$3,$4,$5) RETURNING *`,
        [customerId, accountNumber, accountType, minimumBalance, dailyLimit]
      );
      return result.rows[0];
    } catch (error) {
      if (error.code !== '23505') throw error;
    }
  }
  throw new AppError('Could not generate a unique account number', 500, 'ACCOUNT_NUMBER_CONFLICT');
}

async function listAccounts() { const result = await db.query('SELECT * FROM accounts ORDER BY opened_at DESC'); return result.rows; }
async function getAccount(id) { const result = await db.query('SELECT * FROM accounts WHERE id = $1', [id]); if (!result.rows.length) throw new AppError('Account not found', 404, 'NOT_FOUND'); return result.rows[0]; }

async function setStatus(id, status) {
  const account = await getAccount(id);
  if (status === 'CLOSED') {
    if (Number(account.balance) !== 0) throw new AppError('Account balance must be zero before closure', 409, 'ACCOUNT_NOT_ZERO');
    const result = await db.query("UPDATE accounts SET status = 'CLOSED', closed_at = CURRENT_TIMESTAMP WHERE id = $1 RETURNING *", [id]);
    return result.rows[0];
  }
  if (status === 'FROZEN' && account.status === 'CLOSED') throw new AppError('Closed accounts cannot be frozen', 409, 'INVALID_ACCOUNT_STATUS');
  const result = await db.query('UPDATE accounts SET status = $1, closed_at = NULL WHERE id = $2 RETURNING *', [status, id]);
  return result.rows[0];
}

module.exports = { openAccount, listAccounts, getAccount, setStatus };
