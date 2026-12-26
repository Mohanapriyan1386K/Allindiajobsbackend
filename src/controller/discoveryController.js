const Job = require('../models/Job');
const Company = require('../models/Company');
const Entitlement = require('../models/Entitlement');
const Category = require('../models/Category');
const Banner = require('../models/Banner');
const { send, parsePagination, paginationMeta, objectId, escapeRegex, httpError } = require('../utils/http');

function publicJobFilter(query) {
  const filter = { status: 'published', $and: [{ $or: [{ applicationDeadline: null }, { applicationDeadline: { $gte: new Date() } }] }] };
  if (query.categoryId) filter.categoryId = objectId(query.categoryId, 'categoryId');
  if (query.workMode) filter.workMode = query.workMode;
  if (query.employmentType) filter.employmentType = query.employmentType;
  if (query.location) filter.location = { $regex: escapeRegex(String(query.location).slice(0, 100)), $options: 'i' };
  if (query.companyId) filter.companyId = objectId(query.companyId, 'companyId');
  if (query.experienceMin !== undefined) {
    const minimum = Number(query.experienceMin);
    if (!Number.isFinite(minimum) || minimum < 0) throw httpError(400, 'Invalid experienceMin');
    filter.experienceMax = { $gte: minimum };
  }
  if (query.experienceMax !== undefined) {
    const maximum = Number(query.experienceMax);
    if (!Number.isFinite(maximum) || maximum < 0) throw httpError(400, 'Invalid experienceMax');
    filter.experienceMin = { $lte: maximum };
  }
  if (query.experienceMin !== undefined && query.experienceMax !== undefined && Number(query.experienceMin) > Number(query.experienceMax)) {
    throw httpError(400, 'experienceMin cannot exceed experienceMax');
  }
  return filter;
}

async function listJobs(req, res) {
  const { page, limit, skip } = parsePagination(req.query);
  const filter = publicJobFilter(req.query);
  if (req.query.q) {
    const q = String(req.query.q).trim().slice(0, 100);
    const companyMatches = await Company.find({ status: 'published', name: { $regex: escapeRegex(q), $options: 'i' } }).distinct('_id');
    filter.$and.push({ $or: [{ title: new RegExp(escapeRegex(q), 'i') }, { requiredSkills: new RegExp(escapeRegex(q), 'i') }, { companyId: { $in: companyMatches } }] });
  }
  const [items, total] = await Promise.all([
    Job.find(filter).sort({ publishedAt: -1, _id: -1 }).skip(skip).limit(limit).populate('companyId', 'name slug logoUrl verificationStatus').populate('categoryId', 'name slug'),
    Job.countDocuments(filter),
  ]);
  return send(res, items, { pagination: paginationMeta(page, limit, total) });
}

async function getJob(req, res) {
  const id = objectId(req.params.id);
  const job = await Job.findOne(publicJobFilter({})).where({ _id: id }).populate('companyId', 'name slug logoUrl careerPageUrl verificationStatus lastVerifiedAt').populate('categoryId', 'name slug');
  if (!job) throw httpError(404, 'Job not found');
  return send(res, { job });
}

async function listCompanies(req, res) {
  const { page, limit, skip } = parsePagination(req.query);
  const filter = { status: 'published' };
  if (req.query.industryId) filter.industryId = objectId(req.query.industryId, 'industryId');
  if (req.query.country) filter.country = String(req.query.country).slice(0, 80);
  if (req.query.featured !== undefined) filter.isFeatured = req.query.featured === 'true';
  if (req.query.q) filter.name = { $regex: escapeRegex(String(req.query.q).trim().slice(0, 100)), $options: 'i' };
  const sort = req.query.sort === 'name' ? { name: 1, _id: 1 } : { isFeatured: -1, name: 1, _id: 1 };
  const [items, total] = await Promise.all([
    Company.find(filter).sort(sort).skip(skip).limit(limit).populate('industryId', 'name slug'),
    Company.countDocuments(filter),
  ]);
  return send(res, items, { pagination: paginationMeta(page, limit, total) });
}

async function getCompany(req, res) {
  const company = await Company.findOne({ _id: objectId(req.params.id), status: 'published' }).populate('industryId', 'name slug');
  if (!company) throw httpError(404, 'Company not found');
  return send(res, { company });
}

async function listCategories(req, res) {
  const filter = { status: 'active' };
  if (req.query.type) {
    if (!['job', 'industry'].includes(req.query.type)) throw httpError(400, 'type must be job or industry');
    filter.type = req.query.type;
  }
  const items = await Category.find(filter).sort({ sortOrder: 1, name: 1 }).lean();
  const [jobCounts, companyCounts] = await Promise.all([
    Job.aggregate([{ $match: publicJobFilter({}) }, { $group: { _id: '$categoryId', count: { $sum: 1 } } }]),
    Company.aggregate([{ $match: { status: 'published' } }, { $group: { _id: '$industryId', count: { $sum: 1 } } }]),
  ]);
  const jobs = new Map(jobCounts.map((row) => [String(row._id), row.count]));
  const companies = new Map(companyCounts.map((row) => [String(row._id), row.count]));
  return send(res, items.map((item) => ({ ...item, count: item.type === 'job' ? (jobs.get(String(item._id)) || 0) : (companies.get(String(item._id)) || 0) })));
}

async function home(req, res) {
  const now = new Date();
  const jobFilter = { status: 'published', $or: [{ applicationDeadline: null }, { applicationDeadline: { $gte: now } }] };
  const hasDirectoryAccess = req.user && await Entitlement.exists({ userId: req.user._id, productCode: 'premium-company-directory', status: 'active', $or: [{ expiresAt: null }, { expiresAt: { $gt: now } }] });
  const [latestJobs, featuredJobs, featuredCompanies, categories, banners] = await Promise.all([
    Job.find(jobFilter).sort({ publishedAt: -1, _id: -1 }).limit(10).populate('companyId', 'name slug logoUrl'),
    Job.find({ ...jobFilter, isFeatured: true }).sort({ publishedAt: -1, _id: -1 }).limit(8).populate('companyId', 'name slug logoUrl'),
    hasDirectoryAccess ? Company.find({ status: 'published', isFeatured: true }).sort({ name: 1 }).limit(8) : [],
    Category.aggregate([
      { $match: { type: 'job', status: 'active' } },
      { $lookup: { from: 'jobs', let: { categoryId: '$_id' }, pipeline: [{ $match: { $expr: { $eq: ['$categoryId', '$$categoryId'] }, status: 'published', $or: [{ applicationDeadline: null }, { applicationDeadline: { $gte: now } }] } }, { $count: 'count' }], as: 'jobCount' } },
      { $addFields: { count: { $ifNull: [{ $arrayElemAt: ['$jobCount.count', 0] }, 0] } } },
      { $project: { jobCount: 0 } }, { $sort: { sortOrder: 1, name: 1 } },
    ]),
    Banner.find({ status: 'published' }).sort({ sortOrder: 1, createdAt: -1, _id: -1 }).select('name imageUrl description clickUrl sortOrder'),
  ]);
  return send(res, { latestJobs, featuredJobs, featuredCompanies, categories, banners });
}

module.exports = { listJobs, getJob, listCompanies, getCompany, listCategories, home };
