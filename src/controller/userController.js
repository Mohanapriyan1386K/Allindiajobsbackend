const User = require('../models/User');
const Job = require('../models/Job');
const SavedJob = require('../models/SavedJob');
const Category = require('../models/Category');
const { getFirebaseAuth } = require('../config/firebase');
const { send, parsePagination, paginationMeta, objectId, httpError } = require('../utils/http');

async function me(req, res) {
  const user = await User.findById(req.user._id).populate('preferredCategories', 'name');
  return send(res, { user });
}

async function updateMe(req, res) {
  const allowed = ['name', 'phoneNumber', 'location', 'preferredCategories'];
  const unknown = Object.keys(req.body || {}).filter((key) => !allowed.includes(key));
  if (unknown.length) throw httpError(400, 'Unsupported profile fields', unknown.map((field) => ({ field, message: 'Field cannot be updated' })));
  if (req.body.name !== undefined && (typeof req.body.name !== 'string' || !req.body.name.trim() || req.body.name.trim().length > 120)) throw httpError(400, 'Invalid name', [{ field: 'name', message: 'Must be a non-empty string up to 120 characters' }]);
  if (req.body.phoneNumber !== undefined && (typeof req.body.phoneNumber !== 'string' || req.body.phoneNumber.length > 32)) throw httpError(400, 'Invalid phone number', [{ field: 'phoneNumber', message: 'Must be a string up to 32 characters' }]);
  if (req.body.location !== undefined && (typeof req.body.location !== 'string' || req.body.location.length > 160)) throw httpError(400, 'Invalid location', [{ field: 'location', message: 'Must be a string up to 160 characters' }]);
  if (req.body.preferredCategories !== undefined && (!Array.isArray(req.body.preferredCategories) || req.body.preferredCategories.length > 30)) throw httpError(400, 'Invalid preferred categories', [{ field: 'preferredCategories', message: 'Must be an array of at most 30 IDs' }]);
  if (req.body.preferredCategories !== undefined) {
    const ids = req.body.preferredCategories.map((id) => objectId(id, 'preferredCategories'));
    const count = await Category.countDocuments({ _id: { $in: ids }, type: 'job', status: 'active' });
    if (count !== new Set(ids.map(String)).size) throw httpError(400, 'All preferred categories must be active job categories');
    req.body.preferredCategories = ids;
  }
  if (req.body.name !== undefined) req.body.name = req.body.name.trim();
  if (req.body.phoneNumber !== undefined) req.body.phoneNumber = req.body.phoneNumber.trim();
  if (req.body.location !== undefined) req.body.location = req.body.location.trim();
  const user = await User.findByIdAndUpdate(req.user._id, { $set: req.body }, { new: true, runValidators: true }).populate('preferredCategories', 'name');
  return send(res, { user }, { message: 'Profile updated' });
}

async function deleteMe(req, res) {
  try { await getFirebaseAuth().deleteUser(req.user.firebaseUid); }
  catch (error) { if (error.code !== 'auth/user-not-found') throw error; }
  await User.updateOne({ _id: req.user._id }, { $set: { firebaseUid: `deleted-${req.user._id}`, status: 'deleted', email: '', name: '', photoUrl: '', phoneNumber: '', preferredCategories: [] } });
  await SavedJob.deleteMany({ userId: req.user._id });
  return send(res, null, { message: 'Account data deletion completed' });
}

async function saveJob(req, res) {
  const jobId = objectId(req.params.jobId, 'jobId');
  const job = await Job.findOne({ _id: jobId, status: 'published', $or: [{ applicationDeadline: null }, { applicationDeadline: { $gte: new Date() } }] });
  if (!job) throw httpError(404, 'Job not found');
  await SavedJob.updateOne({ userId: req.user._id, jobId }, { $setOnInsert: { userId: req.user._id, jobId } }, { upsert: true });
  return send(res, { jobId }, { status: 201, message: 'Job saved' });
}

async function unsaveJob(req, res) {
  const jobId = objectId(req.params.jobId, 'jobId');
  await SavedJob.deleteOne({ userId: req.user._id, jobId });
  return send(res, null, { message: 'Job removed from saved jobs' });
}

async function savedJobs(req, res) {
  const { page, limit, skip } = parsePagination(req.query);
  const filter = { userId: req.user._id };
  const [items, total] = await Promise.all([
    SavedJob.find(filter).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(limit).populate({ path: 'jobId', populate: [{ path: 'companyId', select: 'name slug logoUrl' }, { path: 'categoryId', select: 'name slug' }] }),
    SavedJob.countDocuments(filter),
  ]);
  return send(res, items.filter((item) => item.jobId && item.jobId.status === 'published'), { pagination: paginationMeta(page, limit, total) });
}

module.exports = { me, updateMe, deleteMe, saveJob, unsaveJob, savedJobs };
