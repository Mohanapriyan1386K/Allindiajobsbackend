const User = require('../models/User');
const AdminAccount = require('../models/AdminAccount');
const { getFirebaseAuth } = require('../config/firebase');
const { httpError } = require('../utils/http');
const { verifyAdminToken } = require('../utils/adminAuth');

async function readFirebaseToken(req) {
  const header = req.get('authorization') || '';
  const match = header.match(/^Bearer\s+(.+)$/i);
  if (!match) throw httpError(401, 'A Firebase bearer token is required');
  return getFirebaseAuth().verifyIdToken(match[1], true);
}

async function verifyFirebaseToken(req, res, next) {
  try {
    req.firebaseToken = await readFirebaseToken(req);
    next();
  } catch (error) {
    if (error.status) return next(error);
    if (['auth/id-token-expired', 'auth/argument-error', 'auth/invalid-id-token', 'auth/id-token-revoked', 'auth/user-disabled'].includes(error.code)) {
      return next(httpError(401, 'Invalid or expired Firebase ID token'));
    }
    return next(error);
  }
}

async function authenticate(req, res, next) {
  try {
    const bearer = (req.get('authorization') || '').match(/^Bearer\s+(.+)$/i)?.[1];
    if (bearer?.startsWith('adm.')) {
      const payload = verifyAdminToken(bearer);
      if (!payload) throw httpError(401, 'Admin session is invalid or expired');
      const admin = await AdminAccount.findById(payload.sub).select('+tokenVersion');
      if (!admin || admin.status !== 'active' || (payload.ver ?? 0) !== Number(admin.tokenVersion || 0)) throw httpError(401, 'Admin account is unavailable or its session has expired');
      req.user = admin;
      req.adminAccount = true;
      return next();
    }
    const decoded = await readFirebaseToken(req);
    req.firebaseToken = decoded;
    const user = await User.findOne({ firebaseUid: decoded.uid });
    if (!user || user.status === 'deleted') throw httpError(401, 'Account is not synchronized');
    if (user.status !== 'active') throw httpError(403, 'This account is blocked');
    req.user = user;
    req.firebaseToken = decoded;
    next();
  } catch (error) {
    if (error.status) return next(error);
    if (['auth/id-token-expired', 'auth/argument-error', 'auth/invalid-id-token', 'auth/id-token-revoked', 'auth/user-disabled'].includes(error.code)) {
      return next(httpError(401, 'Invalid or expired Firebase ID token'));
    }
    return next(error);
  }
}

async function optionalAuthenticate(req, res, next) {
  try {
    const bearer = (req.get('authorization') || '').match(/^Bearer\s+(.+)$/i)?.[1];
    if (bearer && !bearer.startsWith('adm.')) {
      const decoded = await readFirebaseToken(req);
      const user = await User.findOne({ firebaseUid: decoded.uid, status: 'active' });
      if (user) { req.user = user; req.firebaseToken = decoded; }
    }
  } catch { /* Home remains available to signed-out or stale-token visitors. */ }
  return next();
}

function allowRoles(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) return next(httpError(403, 'Insufficient permissions'));
    next();
  };
}

async function authenticateAdmin(req, res, next) {
  try {
    const token = (req.get('authorization') || '').match(/^Bearer\s+(.+)$/i)?.[1];
    const payload = token?.startsWith('adm.') ? verifyAdminToken(token) : null;
    if (!payload) throw httpError(401, 'A valid email/password admin session is required');
    const admin = await AdminAccount.findById(payload.sub).select('+tokenVersion');
    if (!admin || admin.status !== 'active' || (payload.ver ?? 0) !== Number(admin.tokenVersion || 0)) throw httpError(401, 'Admin account is unavailable or its session has expired');
    req.user = admin;
    req.adminAccount = true;
    return next();
  } catch (error) {
    return next(error);
  }
}

module.exports = { verifyFirebaseToken, authenticate, optionalAuthenticate, authenticateAdmin, allowRoles };
