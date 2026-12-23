// Vercel's file-system function route handles /api/v1/* requests.
const express = require('express');
const { createApp } = require('../Server');

const app = express();
app.use(createApp());

module.exports = app;
