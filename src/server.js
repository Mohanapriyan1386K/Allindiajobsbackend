// Vercel detects this file as the Express app entry point.
// Keep the Express import here so Vercel's framework detection recognizes it.
require('express');
const { createApp } = require('../App');

module.exports = createApp();
