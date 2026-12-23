const User = require('../models/User');
const Job = require('../models/Job');
const Company = require('../models/Company');
const Category = require('../models/Category');
const AuditLog = require('../models/AuditLog');
const { send, parsePagination, paginationMeta, objectId, escapeRegex, httpError, validUrl } = require('../utils/http');
const { recordAudit } = require('../service/audit');

const companyFields = ['name', 'slug', 'logoUrl', 'shortDescription', 'industryId', 'websiteUrl', 'careerPageUrl', 'country', 'locations', 'sourceUrl', 'verificationStatus', 'lastVerifiedAt', 'isFeatured'];
const jobFields = ['title', 'companyId', 'description', 'responsibilities', 'requiredSkills', 'employmentType', 'experienceMin', 'experienceMax', 'salaryMin', 'salaryMax', 'salaryCurrency', 'location', 'workMode', 'categoryId', 'applicationUrl', 'sourceUrl', 'applicationDeadline', 'imageUrl', 'isFeatured'];

function input(body, fields, required = []) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw httpError(400, 'A JSON object is required');
  const unknown = Object.keys(body).filter((key) => !fields.includes(key));
  if (unknown.length) throw httpError(400, 'Unsupported fields', unknown.map((field) => ({ field, message: 'Field is not allowed' })));
  for (const field of required) if (body[field] === undefined || body[field] === '') throw httpError(400, 'Validation failed', [{ field, message: 'This field is required' }]);
  const result = { ...body };
  if (result.name !== undefined && typeof result.name !== 'string') throw httpError(400, 'name must be a string');
  if (result.title !== undefined && typeof result.title !== 'string') throw httpError(400, 'title must be a string');
  if (result.slug !== undefined) result.slug = String(result.slug).trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  for (const field of ['logoUrl', 'imageUrl', 'websiteUrl', 'careerPageUrl', 'sourceUrl', 'applicationUrl']) {
    if (result[field] !== undefined && result[field]) result[field] = validUrl(result[field], field);
  }
  for (const field of ['companyId', 'categoryId', 'industryId']) if (result[field]) objectId(result[field], field);
  if (result.lastVerifiedAt) result.lastVerifiedAt = new Date(result.lastVerifiedAt);
  if (result.applicationDeadline) result.applicationDeadline = new Date(result.applicationDeadline);
  return result;
}

async function createCompany(req, res) {
  const data = input(req.body, companyFields, ['name', 'careerPageUrl', 'sourceUrl']);
  data.slug ||= data.name.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const company = await Company.create(data);
  await recordAudit(req, 'company.create', 'company', company._id, null, company);
  return send(res, { company }, { status: 201, message: 'Company created' });
}

async function updateCompany(req, res) {
  const company = await Company.findById(objectId(req.params.id));
  if (!company || company.status === 'deleted') throw httpError(404, 'Company not found');
  const before = company.toObject();
  const data = input(req.body, companyFields);
  if (data.verificationStatus === 'verified' && data.lastVerifiedAt === undefined) data.lastVerifiedAt = new Date();
  Object.assign(company, data);
  await company.save();
  await recordAudit(req, 'company.update', 'company', company._id, before, company);
  return send(res, { company }, { message: 'Company updated' });
}

async function companyStatus(req, res) {
  const status = req.body?.status;
  if (!['draft', 'published', 'archived'].includes(status)) throw httpError(400, 'status must be draft, published, or archived');
  const company = await Company.findById(objectId(req.params.id));
  if (!company || company.status === 'deleted') throw httpError(404, 'Company not found');
  const before = company.toObject();
  company.status = status;
  await company.save();
  if (status !== 'published') await Job.updateMany({ companyId: company._id, status: 'published' }, { $set: { status: 'archived' } });
  await recordAudit(req, `company.${status}`, 'company', company._id, before, company);
  return send(res, { company }, { message: `Company ${status}` });
}

async function deleteCompany(req, res) {
  const company = await Company.findById(objectId(req.params.id));
  if (!company || company.status === 'deleted') throw httpError(404, 'Company not found');
  const before = company.toObject();
  company.status = 'deleted';
  await company.save();
  await Job.updateMany({ companyId: company._id, status: 'published' }, { $set: { status: 'archived' } });
  await recordAudit(req, 'company.delete', 'company', company._id, before, company);
  return send(res, null, { message: 'Company soft-deleted' });
}

async function createJob(req, res) {
  const data = input(req.body, jobFields, ['title', 'companyId', 'description', 'employmentType', 'location', 'categoryId', 'applicationUrl', 'sourceUrl']);
  const [company, category] = await Promise.all([Company.findOne({ _id: data.companyId, status: 'published' }), Category.findOne({ _id: data.categoryId, type: 'job', status: 'active' })]);
  if (!company) throw httpError(400, 'A published company is required');
  if (!category) throw httpError(400, 'An active job category is required');
  const job = await Job.create(data);
  await recordAudit(req, 'job.create', 'job', job._id, null, job);
  return send(res, { job }, { status: 201, message: 'Job created' });
}

async function updateJob(req, res) {
  const job = await Job.findById(objectId(req.params.id));
  if (!job || job.status === 'deleted') throw httpError(404, 'Job not found');
  const before = job.toObject();
  const data = input(req.body, jobFields);
  if (data.companyId && !await Company.exists({ _id: data.companyId, status: 'published' })) throw httpError(400, 'A published company is required');
  if (data.categoryId && !await Category.exists({ _id: data.categoryId, type: 'job', status: 'active' })) throw httpError(400, 'An active job category is required');
  Object.assign(job, data);
  await job.save();
  await recordAudit(req, 'job.update', 'job', job._id, before, job);
  return send(res, { job }, { message: 'Job updated' });
}

async function jobStatus(req, res) {
  const status = req.body?.status;
  if (!['draft', 'published', 'archived'].includes(status)) throw httpError(400, 'status must be draft, published, or archived');
  const job = await Job.findById(objectId(req.params.id));
  if (!job || job.status === 'deleted') throw httpError(404, 'Job not found');
  if (status === 'published') {
    if (!await Company.exists({ _id: job.companyId, status: 'published' })) throw httpError(400, 'Publish the company before publishing this job');
    if (job.applicationDeadline && job.applicationDeadline < new Date()) throw httpError(400, 'An expired job cannot be published');
    if (!job.publishedAt) job.publishedAt = new Date();
  }
  const before = job.toObject();
  job.status = status;
  await job.save();
  await recordAudit(req, `job.${status}`, 'job', job._id, before, job);
  return send(res, { job }, { message: `Job ${status}` });
}

async function deleteJob(req, res) {
  const job = await Job.findById(objectId(req.params.id));
  if (!job || job.status === 'deleted') throw httpError(404, 'Job not found');
  const before = job.toObject();
  job.status = 'deleted';
  await job.save();
  await recordAudit(req, 'job.delete', 'job', job._id, before, job);
  return send(res, null, { message: 'Job soft-deleted' });
}

async function listAdminJobs(req, res) {
  const { page, limit, skip } = parsePagination(req.query);
  const filter = {};
  if (req.query.status) {
    if (!['draft', 'published', 'archived', 'deleted', 'expired'].includes(req.query.status)) throw httpError(400, 'Invalid job status');
    filter.status = req.query.status;
  }
  if (req.query.q) {
    const q = escapeRegex(String(req.query.q).trim().slice(0, 100));
    filter.title = { $regex: q, $options: 'i' };
  }
  const [items, total] = await Promise.all([Job.find(filter).sort({ updatedAt: -1, _id: -1 }).skip(skip).limit(limit).populate('companyId', 'name slug').populate('categoryId', 'name slug'), Job.countDocuments(filter)]);
  return send(res, items, { pagination: paginationMeta(page, limit, total) });
}

async function listAdminCompanies(req, res) {
  const { page, limit, skip } = parsePagination(req.query);
  const filter = {};
  if (req.query.status) {
    if (!['draft', 'published', 'archived', 'deleted'].includes(req.query.status)) throw httpError(400, 'Invalid company status');
    filter.status = req.query.status;
  }
  if (req.query.q) filter.name = { $regex: escapeRegex(String(req.query.q).trim().slice(0, 100)), $options: 'i' };
  const [items, total] = await Promise.all([Company.find(filter).sort({ updatedAt: -1, _id: -1 }).skip(skip).limit(limit).populate('industryId', 'name slug'), Company.countDocuments(filter)]);
  return send(res, items, { pagination: paginationMeta(page, limit, total) });
}

async function listAdminUsers(req, res) {
  const { page, limit, skip } = parsePagination(req.query);
  const filter = {};
  if (req.query.status && ['active', 'blocked', 'deleted'].includes(req.query.status)) filter.status = req.query.status;
  if (req.query.q) filter.$or = [{ name: { $regex: escapeRegex(String(req.query.q).slice(0, 80)), $options: 'i' } }, { email: { $regex: escapeRegex(String(req.query.q).slice(0, 120)), $options: 'i' } }];
  const [items, total] = await Promise.all([User.find(filter).select('-firebaseUid').sort({ createdAt: -1, _id: -1 }).skip(skip).limit(limit), User.countDocuments(filter)]);
  return send(res, items, { pagination: paginationMeta(page, limit, total) });
}

async function setUserStatus(req, res) {
  const status = req.body?.status;
  if (!['active', 'blocked', 'deleted'].includes(status)) throw httpError(400, 'Invalid account status');
  const user = await User.findById(objectId(req.params.id));
  if (!user) throw httpError(404, 'User not found');
  if (String(user._id) === String(req.user._id)) throw httpError(400, 'You cannot change your own account status');
  if (user.role === 'super_admin' && req.user.role !== 'super_admin') throw httpError(403, 'Only a super admin can manage a super admin');
  const before = user.toObject();
  user.status = status;
  await user.save();
  await recordAudit(req, `user.${status}`, 'user', user._id, before, user);
  return send(res, { user }, { message: 'User status updated' });
}

async function setUserRole(req, res) {
  const role = req.body?.role;
  if (!['user', 'admin', 'super_admin'].includes(role)) throw httpError(400, 'role must be user, admin, or super_admin');
  const user = await User.findById(objectId(req.params.id));
  if (!user) throw httpError(404, 'User not found');
  const before = user.toObject();
  user.role = role;
  await user.save();
  await recordAudit(req, `user.role.${role}`, 'user', user._id, before, user);
  return send(res, { user }, { message: 'User role updated' });
}

async function createCategory(req, res) {
  const { name, type, sortOrder = 0, status = 'active' } = req.body || {};
  if (typeof name !== 'string' || !name.trim() || !['job', 'industry'].includes(type)) throw httpError(400, 'name and a valid type (job or industry) are required');
  const slug = String(req.body.slug || name).toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const category = await Category.create({ name: name.trim(), slug, type, sortOrder: Number(sortOrder), status });
  await recordAudit(req, 'category.create', 'category', category._id, null, category);
  return send(res, { category }, { status: 201, message: 'Category created' });
}

async function updateCategory(req, res) {
  const allowed = ['name', 'slug', 'sortOrder', 'status'];
  const data = input(req.body, allowed);
  if (data.slug) data.slug = String(data.slug).toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  if (data.status && !['active', 'inactive'].includes(data.status)) throw httpError(400, 'Invalid category status');
  const category = await Category.findById(objectId(req.params.id));
  if (!category) throw httpError(404, 'Category not found');
  const before = category.toObject();
  Object.assign(category, data);
  await category.save();
  await recordAudit(req, 'category.update', 'category', category._id, before, category);
  return send(res, { category }, { message: 'Category updated' });
}

async function listAdminCategories(req, res) {
  const filter = {};
  if (req.query.type) {
    if (!['job', 'industry'].includes(req.query.type)) throw httpError(400, 'type must be job or industry');
    filter.type = req.query.type;
  }
  if (req.query.status) {
    if (!['active', 'inactive'].includes(req.query.status)) throw httpError(400, 'status must be active or inactive');
    filter.status = req.query.status;
  }
  return send(res, await Category.find(filter).sort({ type: 1, sortOrder: 1, name: 1 }));
}

async function deleteCategory(req, res) {
  const category = await Category.findById(objectId(req.params.id));
  if (!category) throw httpError(404, 'Category not found');
  const used = category.type === 'job' ? await Job.exists({ categoryId: category._id }) : await Company.exists({ industryId: category._id });
  if (used) throw httpError(409, 'This category is in use; deactivate it instead');
  const before = category.toObject();
  await category.deleteOne();
  await recordAudit(req, 'category.delete', 'category', category._id, before, null);
  return send(res, null, { message: 'Category deleted' });
}

async function dashboard(req, res) {
  const [users, activeUsers, jobs, publishedJobs, draftJobs, expiredJobs, companies, publishedCompanies, verifiedCompanies, categories, recentAudit] = await Promise.all([
    User.countDocuments(), User.countDocuments({ status: 'active' }), Job.countDocuments({ status: { $ne: 'deleted' } }), Job.countDocuments({ status: 'published' }), Job.countDocuments({ status: 'draft' }), Job.countDocuments({ status: 'expired' }), Company.countDocuments({ status: { $ne: 'deleted' } }), Company.countDocuments({ status: 'published' }), Company.countDocuments({ verificationStatus: 'verified', status: { $ne: 'deleted' } }), Category.countDocuments({ status: 'active' }), AuditLog.find().sort({ createdAt: -1 }).limit(10).populate('actorId', 'name email').populate('actorAdminId', 'name email'),
  ]);
  return send(res, { users, activeUsers, jobs, publishedJobs, draftJobs, expiredJobs, companies, publishedCompanies, verifiedCompanies, activeCategories: categories, recentAudit });
}

async function auditLogs(req, res) {
  const { page, limit, skip } = parsePagination(req.query);
  const filter = {};
  if (req.query.entityType) filter.entityType = String(req.query.entityType).slice(0, 60);
  if (req.query.action) filter.action = String(req.query.action).slice(0, 100);
  const [items, total] = await Promise.all([AuditLog.find(filter).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(limit).populate('actorId', 'name email role').populate('actorAdminId', 'name email role'), AuditLog.countDocuments(filter)]);
  return send(res, items, { pagination: paginationMeta(page, limit, total) });
}

module.exports = { createCompany, updateCompany, companyStatus, deleteCompany, createJob, updateJob, jobStatus, deleteJob, listAdminJobs, listAdminCompanies, listAdminUsers, setUserStatus, setUserRole, createCategory, listAdminCategories, updateCategory, deleteCategory, dashboard, auditLogs };
