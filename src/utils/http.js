function send(res, data, options = {}) {
  const { status = 200, message = 'Success', pagination } = options;
  const body = { success: true, message, data };
  if (pagination) body.pagination = pagination;
  return res.status(status).json(body);
}

function parsePagination(query) {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(query.limit, 10) || 20));
  return { page, limit, skip: (page - 1) * limit };
}

function paginationMeta(page, limit, total) {
  return { page, limit, total, totalPages: Math.ceil(total / limit) };
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function objectId(value, field = 'id') {
  const mongoose = require('mongoose');
  if (!mongoose.isValidObjectId(value)) {
    const error = new Error(`${field} must be a valid identifier`);
    error.status = 400;
    error.details = [{ field, message: 'Invalid identifier' }];
    throw error;
  }
  return value;
}

function httpError(status, message, details) {
  const error = new Error(message);
  error.status = status;
  if (details) error.details = details;
  return error;
}

function validUrl(value, field, optional = false) {
  if (optional && !value) return '';
  try {
    const url = new URL(value);
    if (!['http:', 'https:'].includes(url.protocol)) throw new Error();
    return url.toString();
  } catch {
    throw httpError(400, 'Validation failed', [{ field, message: 'Must be an http or https URL' }]);
  }
}

module.exports = { send, parsePagination, paginationMeta, escapeRegex, objectId, httpError, validUrl };
