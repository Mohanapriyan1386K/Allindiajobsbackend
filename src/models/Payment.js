const mongoose = require('mongoose');
const schema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  offerCode: { type: String, required: true, default: 'premium-company-directory' },
  provider: { type: String, default: 'razorpay' },
  amountPaise: { type: Number, required: true, min: 1 },
  currency: { type: String, required: true, default: 'INR' },
  status: { type: String, enum: ['created', 'paid', 'failed', 'refunded'], default: 'created', index: true },
  razorpayOrderId: { type: String, required: true, unique: true },
  razorpayPaymentId: { type: String, sparse: true, unique: true },
  method: { type: String, default: '' },
  failureReason: { type: String, maxlength: 500, default: '' },
  paidAt: { type: Date, default: null },
}, { timestamps: true, versionKey: false });
module.exports = mongoose.models.Payment || mongoose.model('Payment', schema);
