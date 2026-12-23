const mongoose = require('mongoose');

const categorySchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  slug: { type: String, required: true, trim: true, lowercase: true, unique: true },
  type: { type: String, enum: ['job', 'industry'], required: true, index: true },
  sortOrder: { type: Number, default: 0 },
  status: { type: String, enum: ['active', 'inactive'], default: 'active', index: true },
}, { timestamps: true, versionKey: false });
categorySchema.index({ type: 1, status: 1, sortOrder: 1, name: 1 });

module.exports = mongoose.models.Category || mongoose.model('Category', categorySchema);
