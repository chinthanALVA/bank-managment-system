const express=require('express');const {body,param}=require('express-validator');
const controller=require('../controllers/loanController');const {authenticate,authorize}=require('../middleware/auth');const {validationMiddleware}=require('../middleware/error');
const router=express.Router();router.use(authenticate);
router.post('/',[body('customerId').isUUID(),body('principal').isFloat({gt:0}).toFloat(),body('interestRate').isFloat({min:0}).toFloat(),body('tenureMonths').isInt({gt:0}).toInt(),validationMiddleware],controller.apply);
router.get('/',controller.list);
router.post('/:id/:decision(approve|reject)',authorize('ADMIN'),param('id').isUUID(),validationMiddleware,controller.decide);
router.post('/:id/payments',authorize('TELLER','ADMIN'),param('id').isUUID(),body('amount').isFloat({gt:0}).toFloat(),validationMiddleware,controller.repay);
module.exports=router;
