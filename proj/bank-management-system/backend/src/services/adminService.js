const db=require('../config/database');
async function dashboard(){
 const [customers,accounts,deposits,recent]=await Promise.all([
  db.query('SELECT COUNT(*)::int AS count FROM customers'),
  db.query('SELECT COUNT(*)::int AS count FROM accounts'),
  db.query("SELECT COALESCE(SUM(amount),0) AS total FROM transactions WHERE type='DEPOSIT'"),
  db.query('SELECT * FROM transactions ORDER BY created_at DESC LIMIT 10')
 ]);
 return {customers:customers.rows[0].count,accounts:accounts.rows[0].count,totalDeposits:deposits.rows[0].total,recentTransactions:recent.rows};
}
async function auditLogs({page=1,pageSize=20}){
 const offset=(Number(page)-1)*Number(pageSize);
 const count=await db.query('SELECT COUNT(*)::int AS total FROM audit_logs');
 const r=await db.query('SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT $1 OFFSET $2',[Number(pageSize),offset]);
 return {logs:r.rows,pagination:{page:Number(page),pageSize:Number(pageSize),total:count.rows[0].total}};
}
module.exports={dashboard,auditLogs};
