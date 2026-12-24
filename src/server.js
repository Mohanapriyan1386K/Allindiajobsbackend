// Vercel detects this file as the Express app entry point.
const express = require('express');
const { createApp } = require('../App');

const app = express();
app.use(createApp());

module.exports = app;
