const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../config/database');
const env = require('../config/env');
const { AppError } = require('../utils/errors');

async function register({ username, email, password, role = 'CUSTOMER' }) {
  if (!['CUSTOMER', 'TELLER', 'ADMIN'].includes(role)) {
    throw new AppError('Invalid role', 400, 'VALIDATION_ERROR');
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const result = await db.query(
    `INSERT INTO users (username, email, password_hash, role)
     VALUES ($1, $2, $3, $4)
     RETURNING id, username, email, role, created_at`,
    [username, email.toLowerCase(), passwordHash, role]
  );
  return result.rows[0];
}

async function login({ username, password }) {
  const result = await db.query(
    'SELECT id, username, email, password_hash, role, is_active FROM users WHERE username = $1 OR email = $1',
    [username]
  );
  const user = result.rows[0];
  if (!user || !user.is_active || !(await bcrypt.compare(password, user.password_hash))) {
    throw new AppError('Invalid username or password', 401, 'INVALID_CREDENTIALS');
  }

  const token = jwt.sign({ sub: user.id, role: user.role }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
    issuer: 'bank-management-system'
  });

  return {
    token,
    user: { id: user.id, username: user.username, email: user.email, role: user.role }
  };
}

module.exports = { register, login };
