const express=require('express');const {query}=require('express-validator');
const controller=require('../controllers/adminController');const {authenticate,authorize}=require('../middleware/auth');const {validationMiddleware}=require('../middleware/error');
const router=express.Router();router.use(authenticate,authorize('ADMIN'));
router.get('/dashboard',controller.dashboard);
router.get('/audit-logs',[query('page').optional().isInt({min:1}).toInt(),query('pageSize').optional().isInt({min:1,max:100}).toInt(),validationMiddleware],controller.auditLogs);
module.exports=router;
