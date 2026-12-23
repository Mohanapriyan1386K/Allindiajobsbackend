const mongoose = require('mongoose');
const schema = new mongoose.Schema({
  code: { type: String, unique: true, default: 'premium-company-directory' },
  title: { type: String, trim: true, maxlength: 120, default: 'Premium company directory' },
  amountPaise: { type: Number, min: 100, max: 100000000, default: 9900 },
  currency: { type: String, enum: ['INR'], default: 'INR' },
  active: { type: Boolean, default: true },
}, { timestamps: true, versionKey: false });
module.exports = mongoose.models.PremiumOffer || mongoose.model('PremiumOffer', schema);
