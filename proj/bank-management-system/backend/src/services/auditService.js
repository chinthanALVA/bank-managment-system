const db = require('../config/database');

async function record({ userId = null, action, entityType, entityId = null, ipAddress = null, details = {} }) {
  await db.query(
    `INSERT INTO audit_logs (user_id, action, entity_type, entity_id, ip_address, details)
     VALUES ($1, $2, $3, $4, $5, $6::jsonb)`,
    [userId, action, entityType, entityId, ipAddress, JSON.stringify(details)]
  );
}

module.exports = { record };
