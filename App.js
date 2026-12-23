const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { env } = require('./src/config/env');
const { generalLimiter } = require('./src/Middleware/rateLimit');
const apiRouter = require('./src/routers');
const { notFound, errorHandler } = require('./src/Middleware/errorHandler');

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
  app.use(generalLimiter);
  app.use('/api/v1', apiRouter);
  app.use(notFound);
  app.use(errorHandler);
  return app;
}

module.exports = { createApp };
