const User = require('../models/User');
const { send, httpError } = require('../utils/http');

async function syncProfile(req, res) {
  const token = req.firebaseToken;
  const provider = token.firebase?.sign_in_provider || 'firebase';
  if (provider !== 'google.com') throw httpError(403, 'Google sign-in is required');
  const user = await User.findOneAndUpdate(
    { firebaseUid: token.uid },
    { $set: { email: token.email || '', photoUrl: token.picture || '', provider: 'google', lastLoginAt: new Date() }, $setOnInsert: { name: token.name || '', role: 'user', status: 'active' } },
    { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
  );
  if (user.status !== 'active') throw httpError(user.status === 'blocked' ? 403 : 401, 'This account is not active');
  await user.populate('preferredCategories', 'name');
  return send(res, { user }, { message: 'Profile synchronized' });
}

module.exports = { syncProfile };
