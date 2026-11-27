const service = require('../services/customerService');
const audit = require('../services/auditService');

async function create(req, res, next) {
  try {
    const customer = await service.createCustomer(req.body);
    await audit.record({ userId: req.user.id, action: 'CREATE_CUSTOMER', entityType: 'CUSTOMER', entityId: customer.id, ipAddress: req.ip, details: { idNumber: customer.id_number } });
    res.status(201).json({ success: true, data: customer, error: null });
  } catch (error) {
    if (error.code === '23505') { error.statusCode = 409; error.code = 'DUPLICATE_RECORD'; }
    next(error);
  }
}
async function list(req, res, next) { try { res.json({ success: true, data: await service.listCustomers(), error: null }); } catch (e) { next(e); } }
async function get(req, res, next) { try { res.json({ success: true, data: await service.getCustomer(req.params.id), error: null }); } catch (e) { next(e); } }
async function update(req, res, next) {
  try {
    const customer = await service.updateCustomer(req.params.id, req.body);
    await audit.record({ userId: req.user.id, action: 'UPDATE_CUSTOMER', entityType: 'CUSTOMER', entityId: customer.id, ipAddress: req.ip });
    res.json({ success: true, data: customer, error: null });
  } catch (e) { next(e); }
}
module.exports = { create, list, get, update };
