const mongoose = require('mongoose');

const bannerSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 160 },
  imageUrl: { type: String, required: true, trim: true, maxlength: 2048 },
  description: { type: String, trim: true, maxlength: 1000, default: '' },
  clickUrl: { type: String, trim: true, maxlength: 2048, default: '' },
  sortOrder: { type: Number, min: 0, max: 100000, default: 0, index: true },
  status: { type: String, enum: ['draft', 'published', 'archived', 'deleted'], default: 'draft', index: true },
}, { timestamps: true, versionKey: false });

bannerSchema.index({ status: 1, sortOrder: 1, createdAt: -1 });
module.exports = mongoose.models.Banner || mongoose.model('Banner', bannerSchema);
