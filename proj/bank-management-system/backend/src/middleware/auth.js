const jwt = require('jsonwebtoken');
const env = require('../config/env');
const db = require('../config/database');
const { AppError } = require('../utils/errors');

async function authenticate(req, res, next) {
  try {
    const token = req.cookies?.token;
    if (!token) throw new AppError('Authentication required', 401, 'UNAUTHORIZED');

    const payload = jwt.verify(token, env.jwtSecret);
    const result = await db.query(
      'SELECT id, username, email, role, is_active FROM users WHERE id = $1',
      [payload.sub]
    );

    if (!result.rows.length || !result.rows[0].is_active) {
      throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
    }

    req.user = result.rows[0];
    next();
  } catch (error) {
    if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
      return next(new AppError('Invalid or expired session', 401, 'UNAUTHORIZED'));
    }
    next(error);
  }
}

function authorize(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return next(new AppError('Insufficient permissions', 403, 'FORBIDDEN'));
    }
    next();
  };
}

module.exports = { authenticate, authorize };
