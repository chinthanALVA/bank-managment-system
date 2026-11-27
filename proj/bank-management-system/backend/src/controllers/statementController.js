const db = require('../config/database');

async function exportCsv(req, res, next) {
  try {
    const result = await db.query(
      'SELECT id, type, amount, balance_after, description, created_at FROM transactions WHERE account_id=$1 ORDER BY created_at DESC',
      [req.params.id]
    );
    const escape = value => `"${String(value ?? '').replaceAll('"', '""')}"`;
    const header = ['ID','Type','Amount','Balance After','Description','Created At'];
    const rows = result.rows.map(row => [row.id,row.type,row.amount,row.balance_after,row.description,row.created_at]);
    const csv = [header, ...rows].map(row => row.map(escape).join(',')).join('\r\n');
    res.setHeader('Content-Type','text/csv; charset=utf-8');
    res.setHeader('Content-Disposition','attachment; filename="statement.csv"');
    res.send(csv);
  } catch (error) { next(error); }
}

module.exports = { exportCsv };
