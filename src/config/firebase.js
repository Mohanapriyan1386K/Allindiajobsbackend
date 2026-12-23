const { env } = require('./env');

let auth;
function getFirebaseAuth() {
  if (auth) return auth;
  const { initializeApp, cert, getApps } = require('firebase-admin/app');
  const { getAuth } = require('firebase-admin/auth');
  const projectId = env.firebaseProjectId;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n');
  if (!projectId || !clientEmail || !privateKey) {
    const error = new Error('Firebase Admin is not configured');
    error.status = 503;
    throw error;
  }
  const app = getApps()[0] || initializeApp({ credential: cert({ projectId, clientEmail, privateKey }) });
  auth = getAuth(app);
  return auth;
}

module.exports = { getFirebaseAuth };
