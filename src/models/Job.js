const mongoose = require('mongoose');

const jobSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, maxlength: 180, index: true },
  companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
  description: { type: String, required: true, trim: true, maxlength: 30000 },
  responsibilities: [{ type: String, trim: true, maxlength: 1000 }],
  requiredSkills: [{ type: String, trim: true, maxlength: 80 }],
  employmentType: { type: String, enum: ['full_time', 'part_time', 'contract', 'internship', 'temporary'], required: true },
  experienceMin: { type: Number, min: 0, default: 0 },
  experienceMax: { type: Number, min: 0, default: 0, validate: { validator(value) { return value >= this.experienceMin; }, message: 'experienceMax must be greater than or equal to experienceMin' } },
  salaryMin: { type: Number, min: 0, default: null },
  salaryMax: { type: Number, min: 0, default: null, validate: { validator(value) { return value == null || this.salaryMin == null || value >= this.salaryMin; }, message: 'salaryMax must be greater than or equal to salaryMin' } },
  salaryCurrency: { type: String, uppercase: true, default: 'INR', maxlength: 3 },
  location: { type: String, required: true, trim: true, maxlength: 160, index: true },
  workMode: { type: String, enum: ['onsite', 'remote', 'hybrid'], default: 'onsite', index: true },
  isFeatured: { type: Boolean, default: false, index: true },
  categoryId: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', required: true, index: true },
  applicationUrl: { type: String, required: true, trim: true, maxlength: 2048 },
  imageUrl: { type: String, trim: true, maxlength: 2048, default: '' },
  sourceUrl: { type: String, required: true, trim: true, maxlength: 2048 },
  applicationDeadline: { type: Date, default: null, index: true },
  status: { type: String, enum: ['draft', 'published', 'archived', 'deleted', 'expired'], default: 'draft', index: true },
  publishedAt: { type: Date, default: null, index: true },
}, { timestamps: true, versionKey: false });
jobSchema.index({ status: 1, publishedAt: -1, _id: -1 });
jobSchema.index({ categoryId: 1, location: 1, workMode: 1, employmentType: 1, status: 1 });
jobSchema.index({ title: 'text', requiredSkills: 'text' });

module.exports = mongoose.models.Job || mongoose.model('Job', jobSchema);
