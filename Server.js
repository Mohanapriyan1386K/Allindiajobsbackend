const { createApp } = require('./App');
const { env, validateEnv } = require('./src/config/env');
const { connectDatabase } = require('./src/config/database');
const { ensureBootstrapAdmin } = require('./src/service/bootstrapAdmin');

async function start() {
  validateEnv();
  await connectDatabase(env.mongoUri);
  await ensureBootstrapAdmin();
  const app = createApp();
  const server = app.listen(env.port, () => console.log(`All India Jobs API listening on port ${env.port}`));
  const shutdown = async (signal) => {
    console.log(`${signal} received; shutting down`);
    server.close(async () => {
      const mongoose = require('mongoose');
      await mongoose.disconnect();
      process.exit(0);
    });
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

if (require.main === module) {
  start().catch((error) => {
    console.error('Backend startup failed:', error.message);
    process.exit(1);
  });
}

module.exports = { start, createApp };
