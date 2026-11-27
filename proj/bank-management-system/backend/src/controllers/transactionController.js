const service = require('../services/transactionService');
const audit = require('../services/auditService');

function ip(req) { return req.ip; }
async function deposit(req,res,next){try{const tx=await service.deposit({...req.body,performedBy:req.user.id});await audit.record({userId:req.user.id,action:'DEPOSIT',entityType:'ACCOUNT',entityId:req.body.accountId,ipAddress:ip(req),details:{amount:req.body.amount}});res.status(201).json({success:true,data:tx,error:null});}catch(e){next(e);}}
async function withdraw(req,res,next){try{const tx=await service.withdraw({...req.body,performedBy:req.user.id});await audit.record({userId:req.user.id,action:'WITHDRAW',entityType:'ACCOUNT',entityId:req.body.accountId,ipAddress:ip(req),details:{amount:req.body.amount}});res.status(201).json({success:true,data:tx,error:null});}catch(e){next(e);}}
async function transfer(req,res,next){try{const tx=await service.transfer({...req.body,performedBy:req.user.id});await audit.record({userId:req.user.id,action:'TRANSFER',entityType:'ACCOUNT',entityId:req.body.fromAccountId,ipAddress:ip(req),details:{to:req.body.toAccountId,amount:req.body.amount}});res.status(201).json({success:true,data:tx,error:null});}catch(e){next(e);}}
async function statement(req,res,next){try{const data=await service.statement(req.params.id,req.query);res.json({success:true,data,error:null});}catch(e){next(e);}}
module.exports={deposit,withdraw,transfer,statement};
