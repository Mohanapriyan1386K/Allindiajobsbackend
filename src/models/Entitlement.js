const mongoose = require('mongoose');
const schema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  productCode: { type: String, required: true, default: 'premium-company-directory' },
  status: { type: String, enum: ['active', 'revoked'], default: 'active', index: true },
  paymentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Payment', required: true },
  grantedAt: { type: Date, default: Date.now },
  expiresAt: { type: Date, default: null },
}, { timestamps: true, versionKey: false });
schema.index({ userId: 1, productCode: 1 }, { unique: true });
module.exports = mongoose.models.Entitlement || mongoose.model('Entitlement', schema);
