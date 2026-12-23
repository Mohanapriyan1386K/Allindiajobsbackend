const mongoose = require('mongoose');

const adminAccountSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 120 },
  email: { type: String, required: true, trim: true, lowercase: true, unique: true, maxlength: 254 },
  passwordHash: { type: String, required: true, select: false },
  tokenVersion: { type: Number, default: 0, select: false },
  role: { type: String, enum: ['admin', 'super_admin'], default: 'admin', index: true },
  status: { type: String, enum: ['active', 'blocked'], default: 'active', index: true },
  lastLoginAt: { type: Date, default: null },
}, { timestamps: true, versionKey: false });

module.exports = mongoose.models.AdminAccount || mongoose.model('AdminAccount', adminAccountSchema);
