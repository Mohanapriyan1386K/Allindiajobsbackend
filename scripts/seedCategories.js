require('dotenv').config();
const mongoose = require('mongoose');
const Category = require('../src/models/Category');

const defaults = [
  ...['IT', 'Non-IT', 'Government', 'Banking', 'Sales', 'Marketing', 'HR', 'Finance', 'Customer Support', 'Internship'].map((name, sortOrder) => ({ name, sortOrder, type: 'job' })),
  ...['Information Technology', 'Banking', 'Finance', 'Government', 'Healthcare', 'Education', 'Manufacturing', 'Retail'].map((name, sortOrder) => ({ name, sortOrder, type: 'industry' })),
];

async function seed() {
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is required');
  await mongoose.connect(process.env.MONGODB_URI);
  for (const item of defaults) {
    const slug = `${item.type}-${item.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
    await Category.updateOne({ slug }, { $setOnInsert: { ...item, slug, status: 'active' } }, { upsert: true });
  }
  await mongoose.disconnect();
  console.log(`Ensured ${defaults.length} default categories and industries`);
}

seed().catch(async (error) => {
  console.error(error.message);
  await mongoose.disconnect();
  process.exitCode = 1;
});
