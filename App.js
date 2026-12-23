const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { env } = require('./src/config/env');
const { generalLimiter } = require('./src/Middleware/rateLimit');
const apiRouter = require('./src/routers');
const { notFound, errorHandler } = require('./src/Middleware/errorHandler');
const { connectDatabase } = require('./src/config/database');
const { ensureBootstrapAdmin } = require('./src/service/bootstrapAdmin');
const { validateEnv } = require('./src/config/env');

let initialization;

async function initializeBackend() {
  validateEnv();
  if (!initialization) {
    initialization = (async () => {
      await connectDatabase(env.mongoUri);
      await ensureBootstrapAdmin();
    })().catch((error) => {
      initialization = undefined;
      throw error;
    });
  }
  return initialization;
}

function createApp() {
  const app = express();
  app.disable('x-powered-by');
  if (env.nodeEnv === 'production') app.set('trust proxy', 1);
  app.use(helmet());
  app.use(cors({
    origin(origin, callback) {
      if (!origin || env.corsOrigins.includes(origin)) return callback(null, true);
      const error = new Error('Origin is not allowed by CORS');
      error.status = 403;
      return callback(error);
    },
    credentials: true,
  }));
  app.use(express.json({ limit: '1mb', strict: true, verify(req, res, buffer) {
    if (req.originalUrl?.startsWith('/api/v1/webhooks/razorpay')) req.rawBody = Buffer.from(buffer);
  } }));
  app.use((req, res, next) => {
    initializeBackend().then(() => next()).catch(next);
  });
  app.use(generalLimiter);
  app.get('/', (req, res) => {
    res.json({ success: true, message: 'All India Jobs API is running', health: '/api/v1/health' });
  });
  app.use('/api/v1', apiRouter);
  app.use(notFound);
  app.use(errorHandler);
  return app;
}

module.exports = { createApp };
