const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  firebaseUid: { type: String, required: true, unique: true, index: true },
  name: { type: String, trim: true, maxlength: 120, default: '' },
  email: { type: String, trim: true, lowercase: true, maxlength: 254, default: '' },
  photoUrl: { type: String, trim: true, maxlength: 2048, default: '' },
  provider: { type: String, default: 'google' },
  phoneNumber: { type: String, trim: true, maxlength: 32, default: '' },
  location: { type: String, trim: true, maxlength: 160, default: '' },
  preferredCategories: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Category' }],
  role: { type: String, enum: ['user', 'admin', 'super_admin'], default: 'user', index: true },
  status: { type: String, enum: ['active', 'blocked', 'deleted'], default: 'active', index: true },
  lastLoginAt: { type: Date, default: Date.now },
}, { timestamps: true, versionKey: false });

module.exports = mongoose.models.User || mongoose.model('User', userSchema);
