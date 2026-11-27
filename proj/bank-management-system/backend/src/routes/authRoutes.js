const express = require('express');
const rateLimit = require('express-rate-limit');
const { body } = require('express-validator');
const controller = require('../controllers/authController');
const { authenticate } = require('../middleware/auth');
const { validationMiddleware } = require('../middleware/error');

const router = express.Router();
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { success: false, data: null, error: { code: 'RATE_LIMITED', message: 'Too many login attempts' } }
});

router.post('/register', [
  body('username').trim().isLength({ min: 3, max: 50 }).matches(/^[A-Za-z0-9_.-]+$/),
  body('email').isEmail().normalizeEmail(),
  body('password').isStrongPassword({ minLength: 10, minLowercase: 1, minUppercase: 1, minNumbers: 1, minSymbols: 1 }),
  body('role').not().exists().withMessage('Role is assigned automatically'),
  validationMiddleware
], controller.register);

router.post('/login', loginLimiter, [
  body('username').trim().notEmpty(),
  body('password').notEmpty(),
  validationMiddleware
], controller.login);
router.post('/logout', authenticate, controller.logout);
router.get('/me', authenticate, controller.me);

module.exports = router;
