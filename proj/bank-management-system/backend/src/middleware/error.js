const { validationResult } = require('express-validator');

function validationMiddleware(req, res, next) {
  const result = validationResult(req);
  if (!result.isEmpty()) {
    return res.status(400).json({
      success: false,
      data: null,
      error: { code: 'VALIDATION_ERROR', message: 'Invalid request', details: result.array() }
    });
  }
  next();
}

function notFound(req, res) {
  res.status(404).json({ success: false, data: null, error: { code: 'NOT_FOUND', message: 'Route not found' } });
}

function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);
  const status = err.statusCode || 500;
  if (status >= 500) console.error(err.message);
  res.status(status).json({
    success: false,
    data: null,
    error: {
      code: err.code || 'INTERNAL_ERROR',
      message: status >= 500 && process.env.NODE_ENV === 'production' ? 'An unexpected error occurred' : err.message,
      details: err.details || null
    }
  });
}

module.exports = { validationMiddleware, notFound, errorHandler };
