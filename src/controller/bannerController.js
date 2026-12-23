const Banner = require('../models/Banner');
const { send, parsePagination, paginationMeta, escapeRegex, objectId, httpError, validUrl } = require('../utils/http');
const { recordAudit } = require('../service/audit');

const fields = ['name', 'imageUrl', 'description', 'clickUrl', 'sortOrder'];
function validate(body, required = []) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw httpError(400, 'A JSON object is required');
  const unknown = Object.keys(body).filter((key) => !fields.includes(key));
  if (unknown.length) throw httpError(400, 'Unsupported fields', unknown.map((field) => ({ field, message: 'Field is not allowed' })));
  for (const field of required) if (body[field] === undefined || body[field] === '') throw httpError(400, 'Validation failed', [{ field, message: 'This field is required' }]);
  const data = { ...body };
  if (data.name !== undefined && (typeof data.name !== 'string' || !data.name.trim() || data.name.trim().length > 160)) throw httpError(400, 'Name must be between 1 and 160 characters');
  if (data.imageUrl !== undefined) data.imageUrl = validUrl(data.imageUrl, 'imageUrl');
  if (data.clickUrl !== undefined) data.clickUrl = data.clickUrl ? validUrl(data.clickUrl, 'clickUrl') : '';
  if (data.description !== undefined && (typeof data.description !== 'string' || data.description.length > 1000)) throw httpError(400, 'Description must be 1000 characters or fewer');
  if (data.sortOrder !== undefined) { data.sortOrder = Number(data.sortOrder); if (!Number.isInteger(data.sortOrder) || data.sortOrder < 0 || data.sortOrder > 100000) throw httpError(400, 'Sort order must be a whole number from 0 to 100000'); }
  return data;
}

async function listPublic(req, res) {
  const items = await Banner.find({ status: 'published' }).sort({ sortOrder: 1, createdAt: -1, _id: -1 }).select('name imageUrl description clickUrl sortOrder');
  return send(res, items);
}
async function listAdmin(req, res) {
  const { page, limit, skip } = parsePagination(req.query); const filter = {};
  if (req.query.status) { if (!['draft', 'published', 'archived', 'deleted'].includes(req.query.status)) throw httpError(400, 'Invalid banner status'); filter.status = req.query.status; }
  if (req.query.q) filter.name = { $regex: escapeRegex(String(req.query.q).trim().slice(0, 100)), $options: 'i' };
  const [items, total] = await Promise.all([Banner.find(filter).sort({ sortOrder: 1, updatedAt: -1, _id: -1 }).skip(skip).limit(limit), Banner.countDocuments(filter)]);
  return send(res, items, { pagination: paginationMeta(page, limit, total) });
}
async function create(req, res) {
  const data = validate(req.body, ['name', 'imageUrl']);
  const banner = await Banner.create(data);
  await recordAudit(req, 'banner.create', 'banner', banner._id, null, banner);
  return send(res, { banner }, { status: 201, message: 'Banner created' });
}
async function update(req, res) {
  const banner = await Banner.findById(objectId(req.params.id));
  if (!banner || banner.status === 'deleted') throw httpError(404, 'Banner not found');
  const before = banner.toObject(); Object.assign(banner, validate(req.body)); await banner.save();
  await recordAudit(req, 'banner.update', 'banner', banner._id, before, banner);
  return send(res, { banner }, { message: 'Banner updated' });
}
async function setStatus(req, res) {
  const status = req.body?.status;
  if (!['draft', 'published', 'archived'].includes(status)) throw httpError(400, 'status must be draft, published, or archived');
  const banner = await Banner.findById(objectId(req.params.id));
  if (!banner || banner.status === 'deleted') throw httpError(404, 'Banner not found');
  const before = banner.toObject(); banner.status = status; await banner.save();
  await recordAudit(req, `banner.${status}`, 'banner', banner._id, before, banner);
  return send(res, { banner }, { message: `Banner ${status}` });
}
async function remove(req, res) {
  const banner = await Banner.findById(objectId(req.params.id));
  if (!banner || banner.status === 'deleted') throw httpError(404, 'Banner not found');
  const before = banner.toObject(); banner.status = 'deleted'; await banner.save();
  await recordAudit(req, 'banner.delete', 'banner', banner._id, before, banner);
  return send(res, null, { message: 'Banner deleted' });
}

module.exports = { listPublic, listAdmin, create, update, setStatus, remove };
