const mongoose = require('mongoose');

function notFound(req, res) {
  res.status(404).json({ success: false, message: `Route ${req.method} ${req.originalUrl} was not found` });
}

function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);
  let status = error.status || 500;
  let message = error.message || 'Unexpected server error';
  let details = error.details;
  if (error instanceof mongoose.Error.ValidationError) {
    status = 400;
    message = 'Validation failed';
    details = Object.entries(error.errors).map(([field, item]) => ({ field, message: item.message }));
  } else if (error instanceof mongoose.Error.CastError) {
    status = 400;
    message = 'Invalid identifier';
    details = [{ field: error.path, message: 'Invalid value' }];
  } else if (error.code === 11000) {
    status = 409;
    message = 'A record with this value already exists';
    details = [{ field: Object.keys(error.keyPattern || {})[0], message }];
  }
  if (status >= 500) console.error(`[${req.method} ${req.originalUrl}]`, error);
  const body = {
    success: false,
    message: typeof error.publicMessage === 'string'
      ? error.publicMessage
      : status >= 500 ? 'Unexpected server error' : message,
  };
  if (details) body.errors = details;
  res.status(status).json(body);
}

module.exports = { notFound, errorHandler };
