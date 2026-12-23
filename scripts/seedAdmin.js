require('dotenv').config();
const mongoose = require('mongoose');
const AdminAccount = require('../src/models/AdminAccount');
const { hashPassword } = require('../src/utils/adminAuth');

async function run() {
  const { MONGODB_URI, ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_NAME = 'Platform Super Admin' } = process.env;
  if (!MONGODB_URI || !ADMIN_EMAIL || !ADMIN_PASSWORD || ADMIN_PASSWORD.length < 12) throw new Error('Set MONGODB_URI, ADMIN_EMAIL and ADMIN_PASSWORD (at least 12 characters)');
  await mongoose.connect(MONGODB_URI);
  const email = ADMIN_EMAIL.trim().toLowerCase();
  const existing = await AdminAccount.findOne({ email });
  if (existing) throw new Error(`Admin account ${email} already exists; use the panel to update it`);
  await AdminAccount.create({ name: ADMIN_NAME, email, passwordHash: hashPassword(ADMIN_PASSWORD), role: 'super_admin' });
  console.log(`Initial super admin created for ${email}`);
}

run().catch((error) => { console.error(error.message); process.exitCode = 1; }).finally(async () => { if (mongoose.connection.readyState) await mongoose.disconnect(); });
