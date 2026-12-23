// Vercel detects this root Express entry point and serves it as a function.
// Render continues to use Server.js as its long-running process entry point.
const { createApp } = require('./App');

module.exports = createApp();
