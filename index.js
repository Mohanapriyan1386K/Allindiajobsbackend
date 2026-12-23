// Vercel detects this root Express entry point and serves it as a function.
// Render continues to use Server.js as its long-running process entry point.
const express = require('express');
const { createApp } = require('./App');

const app = express();
app.use(createApp());

module.exports = app;
