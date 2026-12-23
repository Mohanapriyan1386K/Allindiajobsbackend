const AdminAccount = require('../models/AdminAccount');
const { env } = require('../config/env');
const { hashPassword } = require('../utils/adminAuth');

async function ensureBootstrapAdmin() {
  const existing = await AdminAccount.exists({});
  if (existing) return false;
  if (!env.adminEmail || !env.adminPassword) {
    console.warn('No admin account exists. Set ADMIN_EMAIL and ADMIN_PASSWORD in Backend/.env to create the initial super admin automatically.');
    return false;
  }
  if (env.adminPassword.length < 12) throw new Error('ADMIN_PASSWORD must contain at least 12 characters');
  try {
    await AdminAccount.create({
      name: env.adminName,
      email: env.adminEmail.trim().toLowerCase(),
      passwordHash: hashPassword(env.adminPassword),
      role: 'super_admin',
      status: 'active',
    });
    console.log('Initial Super Admin account created from backend environment configuration.');
    return true;
  } catch (error) {
    if (error.code === 11000 && await AdminAccount.exists({})) return false;
    throw error;
  }
}

module.exports = { ensureBootstrapAdmin };
