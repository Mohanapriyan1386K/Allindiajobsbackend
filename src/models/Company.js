const mongoose = require('mongoose');

const companySchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 160 },
  slug: { type: String, required: true, trim: true, lowercase: true, unique: true },
  logoUrl: { type: String, trim: true, maxlength: 2048, default: '' },
  shortDescription: { type: String, trim: true, maxlength: 1000, default: '' },
  industryId: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', default: null, index: true },
  websiteUrl: { type: String, trim: true, maxlength: 2048, default: '' },
  careerPageUrl: { type: String, trim: true, maxlength: 2048, default: '' },
  country: { type: String, trim: true, maxlength: 80, default: 'India', index: true },
  locations: [{ type: String, trim: true, maxlength: 120 }],
  sourceUrl: { type: String, trim: true, maxlength: 2048, default: '' },
  verificationStatus: { type: String, enum: ['unverified', 'verified', 'needs_review'], default: 'unverified', index: true },
  lastVerifiedAt: { type: Date, default: null },
  isFeatured: { type: Boolean, default: false, index: true },
  status: { type: String, enum: ['draft', 'published', 'archived', 'deleted'], default: 'draft', index: true },
}, { timestamps: true, versionKey: false });
companySchema.index({ name: 'text', shortDescription: 'text' });
companySchema.index({ status: 1, isFeatured: -1, name: 1 });

module.exports = mongoose.models.Company || mongoose.model('Company', companySchema);
