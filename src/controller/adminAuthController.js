const AdminAccount = require('../models/AdminAccount');
const { send, httpError, objectId, parsePagination, paginationMeta } = require('../utils/http');
const { hashPassword, verifyPassword, signAdminToken } = require('../utils/adminAuth');
const { recordAudit } = require('../service/audit');

const publicAdmin = (admin) => ({ _id: admin._id, name: admin.name, email: admin.email, role: admin.role, status: admin.status, lastLoginAt: admin.lastLoginAt, createdAt: admin.createdAt });

async function login(req, res) {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = req.body?.password;
  if (!email || typeof password !== 'string' || !password) throw httpError(400, 'Email and password are required');
  const admin = await AdminAccount.findOne({ email }).select('+passwordHash +tokenVersion');
  if (!admin || admin.status !== 'active' || !verifyPassword(password, admin.passwordHash)) throw httpError(401, 'Email or password is incorrect');
  admin.lastLoginAt = new Date();
  await admin.save();
  return send(res, { token: signAdminToken(admin), user: publicAdmin(admin) }, { message: 'Admin signed in' });
}

async function me(req, res) { return send(res, { user: publicAdmin(req.user) }); }

async function changePassword(req, res) {
  const { currentPassword, newPassword, confirmPassword } = req.body || {};
  if ([currentPassword, newPassword, confirmPassword].some((value) => typeof value !== 'string' || !value)) {
    throw httpError(400, 'Current password, new password and confirmation are required');
  }
  if (newPassword.length < 12) throw httpError(400, 'New password must contain at least 12 characters');
  if (newPassword !== confirmPassword) throw httpError(400, 'New password and confirmation do not match');
  if (currentPassword === newPassword) throw httpError(400, 'New password must be different from the current password');
  const admin = await AdminAccount.findById(req.user._id).select('+passwordHash +tokenVersion');
  if (!admin || admin.status !== 'active' || !verifyPassword(currentPassword, admin.passwordHash)) throw httpError(400, 'Current password is incorrect');
  admin.passwordHash = hashPassword(newPassword);
  admin.tokenVersion = Number(admin.tokenVersion || 0) + 1;
  await admin.save();
  await recordAudit(req, 'admin.password.change', 'admin', admin._id, null, { passwordChanged: true });
  return send(res, { token: signAdminToken(admin), user: publicAdmin(admin) }, { message: 'Password changed successfully' });
}

async function list(req, res) {
  const { page, limit, skip } = parsePagination(req.query);
  const q = String(req.query.q || '').trim().slice(0, 120);
  const filter = q ? { $or: [{ name: { $regex: q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' } }, { email: { $regex: q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' } }] } : {};
  const [items, total] = await Promise.all([AdminAccount.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit), AdminAccount.countDocuments(filter)]);
  return send(res, items.map(publicAdmin), { pagination: paginationMeta(page, limit, total) });
}

async function create(req, res) {
  const { name, email, password, role = 'admin' } = req.body || {};
  if (!String(name || '').trim() || !String(email || '').trim() || typeof password !== 'string' || password.length < 12) throw httpError(400, 'Name, email and a password of at least 12 characters are required');
  if (!['admin', 'super_admin'].includes(role)) throw httpError(400, 'Invalid admin role');
  const admin = await AdminAccount.create({ name: String(name).trim(), email: String(email).trim().toLowerCase(), passwordHash: hashPassword(password), role });
  await recordAudit(req, 'admin.create', 'admin', admin._id, null, { name: admin.name, email: admin.email, role: admin.role });
  return send(res, publicAdmin(admin), { status: 201, message: 'Admin account created' });
}

async function update(req, res) {
  const admin = await AdminAccount.findById(objectId(req.params.id)).select('+tokenVersion');
  if (!admin) throw httpError(404, 'Admin account not found');
  const before = { name: admin.name, email: admin.email, role: admin.role, status: admin.status };
  const { name, email, role, status, password } = req.body || {};
  if (name !== undefined) admin.name = String(name).trim();
  if (email !== undefined) admin.email = String(email).trim().toLowerCase();
  if (role !== undefined) { if (!['admin', 'super_admin'].includes(role)) throw httpError(400, 'Invalid admin role'); admin.role = role; }
  if (status !== undefined) { if (!['active', 'blocked'].includes(status)) throw httpError(400, 'Invalid admin status'); if (String(admin._id) === String(req.user._id) && status !== 'active') throw httpError(400, 'You cannot block your own admin account'); admin.status = status; }
  if (password !== undefined) { if (typeof password !== 'string' || password.length < 12) throw httpError(400, 'Password must contain at least 12 characters'); admin.passwordHash = hashPassword(password); admin.tokenVersion = Number(admin.tokenVersion || 0) + 1; }
  await admin.save();
  await recordAudit(req, 'admin.update', 'admin', admin._id, before, { name: admin.name, email: admin.email, role: admin.role, status: admin.status });
  return send(res, publicAdmin(admin), { message: 'Admin account updated' });
}

module.exports = { login, me, changePassword, list, create, update };
