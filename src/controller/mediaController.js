const crypto = require('node:crypto');
const { env } = require('../config/env');
const { send, httpError } = require('../utils/http');

function signUpload(req, res) {
  if (!env.cloudinaryCloudName || !env.cloudinaryApiKey || !env.cloudinaryApiSecret) {
    throw httpError(503, 'Image uploads are not configured on the backend');
  }
  const resourceType = req.body?.resourceType;
  if (!['company-logo', 'job-image', 'banner-image'].includes(resourceType)) throw httpError(400, 'Unsupported image upload type');
  const timestamp = Math.floor(Date.now() / 1000);
  const folderName = { 'company-logo': 'companies', 'job-image': 'jobs', 'banner-image': 'banners' }[resourceType];
  const folder = `all-india-jobs/${folderName}`;
  const parameters = { folder, timestamp };
  const canonical = Object.keys(parameters).sort().map((key) => `${key}=${parameters[key]}`).join('&');
  const signature = crypto.createHash('sha1').update(`${canonical}${env.cloudinaryApiSecret}`).digest('hex');
  return send(res, { cloudName: env.cloudinaryCloudName, apiKey: env.cloudinaryApiKey, timestamp, folder, signature });
}

module.exports = { signUpload };
