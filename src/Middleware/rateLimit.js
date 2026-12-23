const { rateLimit } = require('express-rate-limit');
const { env } = require('../config/env');

const generalLimiter = rateLimit({ windowMs: env.rateLimitWindowMs, limit: env.rateLimitMax, standardHeaders: 'draft-7', legacyHeaders: false, message: { success: false, message: 'Too many requests; try again later' } });
const authLimiter = rateLimit({ windowMs: env.rateLimitWindowMs, limit: env.authRateLimitMax, standardHeaders: 'draft-7', legacyHeaders: false, message: { success: false, message: 'Too many authentication requests; try again later' } });

module.exports = { generalLimiter, authLimiter };
