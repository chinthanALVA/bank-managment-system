const express = require('express');
const { body, param } = require('express-validator');
const controller = require('../controllers/customerController');
const { authenticate, authorize } = require('../middleware/auth');
const { validationMiddleware } = require('../middleware/error');

const router = express.Router();
router.use(authenticate);
const validate = [
  body('fullName').trim().notEmpty().isLength({ max: 120 }),
  body('dob').isISO8601().toDate(),
  body('email').isEmail().normalizeEmail(),
  body('phone').trim().notEmpty().isLength({ max: 20 }),
  body('address').trim().notEmpty(),
  body('idType').isLength({ min: 2, max: 30 }),
  body('idNumber').trim().notEmpty().isLength({ max: 50 }),
  validationMiddleware
];
router.post('/', authorize('TELLER', 'ADMIN'), validate, controller.create);
router.get('/', authorize('TELLER', 'ADMIN'), controller.list);
router.get('/:id', authorize('TELLER', 'ADMIN'), param('id').isUUID(), validationMiddleware, controller.get);
router.put('/:id', authorize('TELLER', 'ADMIN'), param('id').isUUID(), validationMiddleware, controller.update);
module.exports = router;
