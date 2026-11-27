const service=require('../services/adminService');
async function dashboard(req,res,next){try{res.json({success:true,data:await service.dashboard(),error:null})}catch(e){next(e)}}
async function auditLogs(req,res,next){try{res.json({success:true,data:await service.auditLogs(req.query),error:null})}catch(e){next(e)}}
module.exports={dashboard,auditLogs};
