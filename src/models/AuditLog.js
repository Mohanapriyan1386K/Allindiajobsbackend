const mongoose = require('mongoose');
const auditLogSchema = new mongoose.Schema({
  actorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
  actorAdminId: { type: mongoose.Schema.Types.ObjectId, ref: 'AdminAccount', default: null, index: true },
  action: { type: String, required: true, maxlength: 100, index: true },
  entityType: { type: String, required: true, maxlength: 60, index: true },
  entityId: { type: mongoose.Schema.Types.ObjectId, default: null, index: true },
  before: { type: mongoose.Schema.Types.Mixed, default: null },
  after: { type: mongoose.Schema.Types.Mixed, default: null },
  ipAddress: { type: String, maxlength: 80, default: '' },
}, { timestamps: { createdAt: true, updatedAt: false }, versionKey: false });
auditLogSchema.index({ createdAt: -1 });
module.exports = mongoose.models.AuditLog || mongoose.model('AuditLog', auditLogSchema);
