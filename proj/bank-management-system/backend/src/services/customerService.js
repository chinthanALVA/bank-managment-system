const db = require('../config/database');
const { AppError } = require('../utils/errors');

async function createCustomer(data) {
  const result = await db.query(
    `INSERT INTO customers (user_id, full_name, dob, email, phone, address, id_type, id_number)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
     RETURNING *`,
    [data.userId || null, data.fullName, data.dob, data.email.toLowerCase(), data.phone, data.address, data.idType, data.idNumber]
  );
  return result.rows[0];
}

async function listCustomers() {
  const result = await db.query('SELECT * FROM customers ORDER BY created_at DESC');
  return result.rows;
}

async function getCustomer(id) {
  const result = await db.query('SELECT * FROM customers WHERE id = $1', [id]);
  if (!result.rows.length) throw new AppError('Customer not found', 404, 'NOT_FOUND');
  return result.rows[0];
}

async function updateCustomer(id, data) {
  const fields = { full_name: data.fullName, dob: data.dob, email: data.email?.toLowerCase(), phone: data.phone, address: data.address, id_type: data.idType, id_number: data.idNumber };
  const entries = Object.entries(fields).filter(([, value]) => value !== undefined);
  if (!entries.length) return getCustomer(id);
  const setClause = entries.map(([key], index) => `${key} = $${index + 1}`).join(', ');
  const values = entries.map(([, value]) => value);
  const result = await db.query(`UPDATE customers SET ${setClause} WHERE id = $${values.length + 1} RETURNING *`, [...values, id]);
  if (!result.rows.length) throw new AppError('Customer not found', 404, 'NOT_FOUND');
  return result.rows[0];
}

module.exports = { createCustomer, listCustomers, getCustomer, updateCustomer };
