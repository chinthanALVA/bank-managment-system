const service = require('../services/accountService');
const audit = require('../services/auditService');

async function open(req, res, next) { try { const account = await service.openAccount(req.body); await audit.record({ userId:req.user.id, action:'OPEN_ACCOUNT', entityType:'ACCOUNT', entityId:account.id, ipAddress:req.ip }); res.status(201).json({ success:true, data:account, error:null }); } catch(e){next(e);} }
async function list(req, res, next) { try { res.json({ success:true, data:await service.listAccounts(), error:null }); } catch(e){next(e);} }
async function get(req, res, next) { try { const account=await service.getAccount(req.params.id); res.json({ success:true, data:account, error:null }); } catch(e){next(e);} }
async function changeStatus(req, res, next) { try { const status=req.params.status === 'close' ? 'CLOSED' : 'FROZEN'; const account=await service.setStatus(req.params.id,status); await audit.record({ userId:req.user.id, action:`${status}_ACCOUNT`, entityType:'ACCOUNT', entityId:account.id, ipAddress:req.ip }); res.json({ success:true, data:account, error:null }); } catch(e){next(e);} }
module.exports={open,list,get,changeStatus};
