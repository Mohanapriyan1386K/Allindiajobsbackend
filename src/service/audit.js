const AuditLog = require('../models/AuditLog');

function summarize(value) {
  if (!value) return null;
  const source = typeof value.toObject === 'function' ? value.toObject() : value;
  const safe = {};
  for (const [key, item] of Object.entries(source)) {
    if (['__v', 'updatedAt', 'createdAt', 'firebaseUid', 'email', 'phoneNumber', 'photoUrl'].includes(key)) continue;
    if (typeof item === 'string' && item.length > 500) safe[key] = `${item.slice(0, 500)}…`;
    else if (Array.isArray(item)) safe[key] = item.slice(0, 30);
    else safe[key] = item;
  }
  return safe;
}

async function recordAudit(req, action, entityType, entityId, before, after) {
  if (!req.user?._id) return;
  await AuditLog.create({ ...(req.adminAccount ? { actorAdminId: req.user._id } : { actorId: req.user._id }), action, entityType, entityId, before: summarize(before), after: summarize(after), ipAddress: req.ip });
}

module.exports = { recordAudit };
