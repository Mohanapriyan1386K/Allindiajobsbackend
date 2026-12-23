const crypto = require('node:crypto');
const { env } = require('../config/env');

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt:${salt}:${hash}`;
}

function verifyPassword(password, stored) {
  const [scheme, salt, expectedHex] = String(stored || '').split(':');
  if (scheme !== 'scrypt' || !salt || !expectedHex) return false;
  const expected = Buffer.from(expectedHex, 'hex');
  const actual = crypto.scryptSync(password, salt, expected.length);
  return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
}

function secret() {
  if (!env.adminAuthSecret) throw new Error('ADMIN_AUTH_SECRET is required for admin authentication');
  return env.adminAuthSecret;
}

function signAdminToken(admin) {
  const payload = Buffer.from(JSON.stringify({ sub: String(admin._id), ver: Number(admin.tokenVersion || 0), exp: Date.now() + 8 * 60 * 60 * 1000, typ: 'admin' })).toString('base64url');
  const signature = crypto.createHmac('sha256', secret()).update(payload).digest('base64url');
  return `adm.${payload}.${signature}`;
}

function verifyAdminToken(token) {
  const parts = String(token || '').split('.');
  if (parts.length !== 3 || parts[0] !== 'adm') return null;
  const expected = crypto.createHmac('sha256', secret()).update(parts[1]).digest();
  let provided;
  try { provided = Buffer.from(parts[2], 'base64url'); } catch { return null; }
  if (provided.length !== expected.length || !crypto.timingSafeEqual(provided, expected)) return null;
  try {
    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString());
    return payload.typ === 'admin' && payload.exp > Date.now() ? payload : null;
  } catch { return null; }
}

module.exports = { hashPassword, verifyPassword, signAdminToken, verifyAdminToken };
