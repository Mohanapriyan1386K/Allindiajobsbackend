const { env } = require('./env');

let auth;
function getFirebaseAuth() {
  if (auth) return auth;
  const { initializeApp, cert, applicationDefault, getApps } = require('firebase-admin/app');
  const { getAuth } = require('firebase-admin/auth');
  const projectId = env.firebaseProjectId;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n');
  const hasServiceAccount = Boolean(clientEmail && privateKey);
  const hasApplicationCredentials = Boolean(process.env.GOOGLE_APPLICATION_CREDENTIALS || process.env.GOOGLE_CLOUD_PROJECT || projectId);
  if (!hasServiceAccount && !hasApplicationCredentials) {
    const error = new Error('Firebase Admin is not configured');
    error.status = 503;
    error.publicMessage = 'Google sign-in sync is not configured on the server. Add Firebase Admin credentials and restart the backend.';
    throw error;
  }
  const credential = hasServiceAccount
    ? cert({ projectId, clientEmail, privateKey })
    : applicationDefault();
  const app = getApps()[0] || initializeApp({ credential, ...(projectId ? { projectId } : {}) });
  auth = getAuth(app);
  return auth;
}

module.exports = { getFirebaseAuth };
