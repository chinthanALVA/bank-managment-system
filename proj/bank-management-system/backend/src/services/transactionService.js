const db = require('../config/database');
const { AppError } = require('../utils/errors');

function decimal(value) { return BigInt(Math.round(Number(value) * 100)); }

async function ensureNotDuplicate(client, idempotencyKey) {
  if (!idempotencyKey) return null;
  const existing = await client.query(
    'SELECT * FROM transactions WHERE idempotency_key = $1', [idempotencyKey]
  );
  return existing.rows[0] || null;
}

async function checkDailyLimit(client, accountId, amount, accountLimit) {
  const result = await client.query(
    `SELECT COALESCE(SUM(amount),0) AS total
     FROM transactions
     WHERE account_id=$1
       AND type IN ('WITHDRAWAL','TRANSFER_OUT')
       AND created_at >= date_trunc('day', CURRENT_TIMESTAMP)`,
    [accountId]
  );
  const spent = Number(result.rows[0].total);
  if (spent + Number(amount) > Number(accountLimit)) {
    throw new AppError('Daily transaction limit exceeded', 409, 'DAILY_LIMIT_EXCEEDED');
  }
}

async function deposit({ accountId, amount, idempotencyKey, performedBy, description }) {
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    const duplicate = await ensureNotDuplicate(client, idempotencyKey);
    if (duplicate) { await client.query('COMMIT'); return duplicate; }

    const account = await client.query('SELECT * FROM accounts WHERE id=$1 FOR UPDATE', [accountId]);
    if (!account.rows.length) throw new AppError('Account not found', 404, 'NOT_FOUND');
    if (account.rows[0].status !== 'ACTIVE') throw new AppError('Account is not active', 409, 'INACTIVE_ACCOUNT');

    const balance = decimal(account.rows[0].balance) + decimal(amount);
    await client.query('UPDATE accounts SET balance=$1, version=version+1 WHERE id=$2', [Number(balance) / 100, accountId]);
    const transaction = await client.query(
      `INSERT INTO transactions (account_id,type,amount,balance_after,idempotency_key,description,performed_by)
       VALUES ($1,'DEPOSIT',$2,$3,$4,$5,$6) RETURNING *`,
      [accountId, amount, Number(balance) / 100, idempotencyKey || null, description || 'Deposit', performedBy]
    );
    await client.query('COMMIT');
    return transaction.rows[0];
  } catch (error) { await client.query('ROLLBACK'); throw error; }
  finally { client.release(); }
}

async function withdraw({ accountId, amount, idempotencyKey, performedBy, description }) {
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    const duplicate = await ensureNotDuplicate(client, idempotencyKey);
    if (duplicate) { await client.query('COMMIT'); return duplicate; }

    const account = await client.query('SELECT * FROM accounts WHERE id=$1 FOR UPDATE', [accountId]);
    if (!account.rows.length) throw new AppError('Account not found', 404, 'NOT_FOUND');
    if (account.rows[0].status !== 'ACTIVE') throw new AppError('Account is not active', 409, 'INACTIVE_ACCOUNT');
    await checkDailyLimit(client, accountId, amount, account.rows[0].daily_limit);

    const balance = decimal(account.rows[0].balance) - decimal(amount);
    if (balance < decimal(account.rows[0].minimum_balance)) {
      throw new AppError('Withdrawal would violate the minimum balance', 409, 'OVERDRAFT_PREVENTED');
    }

    await client.query('UPDATE accounts SET balance=$1, version=version+1 WHERE id=$2', [Number(balance) / 100, accountId]);
    const transaction = await client.query(
      `INSERT INTO transactions (account_id,type,amount,balance_after,idempotency_key,description,performed_by)
       VALUES ($1,'WITHDRAWAL',$2,$3,$4,$5,$6) RETURNING *`,
      [accountId, amount, Number(balance) / 100, idempotencyKey || null, description || 'Withdrawal', performedBy]
    );
    await client.query('COMMIT');
    return transaction.rows[0];
  } catch (error) { await client.query('ROLLBACK'); throw error; }
  finally { client.release(); }
}

async function transfer({ fromAccountId, toAccountId, amount, idempotencyKey, performedBy, description }) {
  if (fromAccountId === toAccountId) throw new AppError('Source and destination accounts must differ', 400, 'VALIDATION_ERROR');
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    const duplicate = await ensureNotDuplicate(client, idempotencyKey);
    if (duplicate) { await client.query('COMMIT'); return duplicate; }

    const firstId = fromAccountId < toAccountId ? fromAccountId : toAccountId;
    const secondId = firstId === fromAccountId ? toAccountId : fromAccountId;
    const accountResult = await client.query('SELECT * FROM accounts WHERE id=$1 OR id=$2 ORDER BY id FOR UPDATE', [firstId, secondId]);
    const accounts = new Map(accountResult.rows.map(row => [row.id, row]));
    const source = accounts.get(fromAccountId);
    const destination = accounts.get(toAccountId);

    if (!source || !destination) throw new AppError('Account not found', 404, 'NOT_FOUND');
    if (source.status !== 'ACTIVE' || destination.status !== 'ACTIVE') throw new AppError('Both accounts must be active', 409, 'INACTIVE_ACCOUNT');
    await checkDailyLimit(client, fromAccountId, amount, source.daily_limit);

    const sourceBalance = decimal(source.balance) - decimal(amount);
    if (sourceBalance < decimal(source.minimum_balance)) {
      throw new AppError('Transfer would violate the minimum balance', 409, 'OVERDRAFT_PREVENTED');
    }
    const destinationBalance = decimal(destination.balance) + decimal(amount);

    await client.query('UPDATE accounts SET balance=$1, version=version+1 WHERE id=$2', [Number(sourceBalance) / 100, fromAccountId]);
    await client.query('UPDATE accounts SET balance=$1, version=version+1 WHERE id=$2', [Number(destinationBalance) / 100, toAccountId]);

    const outgoing = await client.query(
      `INSERT INTO transactions (account_id,related_account_id,type,amount,balance_after,idempotency_key,description,performed_by)
       VALUES ($1,$2,'TRANSFER_OUT',$3,$4,$5,$6,$7) RETURNING *`,
      [fromAccountId, toAccountId, amount, Number(sourceBalance) / 100, idempotencyKey || null, description || 'Transfer', performedBy]
    );
    await client.query(
      `INSERT INTO transactions (account_id,related_account_id,type,amount,balance_after,description,performed_by)
       VALUES ($1,$2,'TRANSFER_IN',$3,$4,$5,$6)`,
      [toAccountId, fromAccountId, amount, Number(destinationBalance) / 100, description || 'Transfer', performedBy]
    );
    await client.query('COMMIT');
    return outgoing.rows[0];
  } catch (error) { await client.query('ROLLBACK'); throw error; }
  finally { client.release(); }
}

async function statement(accountId, { from, to, type, page = 1, pageSize = 20 }) {
  const values = [accountId]; const conditions = ['account_id=$1'];
  if (from) { values.push(from); conditions.push(`created_at >= $${values.length}::timestamptz`); }
  if (to) { values.push(to); conditions.push(`created_at <= $${values.length}::timestamptz`); }
  if (type) { values.push(type); conditions.push(`type=$${values.length}`); }
  const offset = (Number(page) - 1) * Number(pageSize);
  values.push(Number(pageSize), offset);
  const where = conditions.join(' AND ');
  const count = await db.query(`SELECT COUNT(*)::int AS total FROM transactions WHERE ${where}`, values.slice(0, -2));
  const result = await db.query(
    `SELECT * FROM transactions WHERE ${where} ORDER BY created_at DESC LIMIT $${values.length - 1} OFFSET $${values.length}`,
    values
  );
  return { transactions: result.rows, pagination: { page:Number(page), pageSize:Number(pageSize), total:count.rows[0].total } };
}

module.exports = { deposit, withdraw, transfer, statement };
