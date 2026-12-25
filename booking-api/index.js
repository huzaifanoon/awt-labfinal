// Entry for Vercel, which looks for a file that loads express and exports the app.
// Locally the API starts from server.js. Socket.IO only runs there.
const express = require('express');
const { createApp } = require('./server');

const app = express();
app.disable('x-powered-by');
app.use(createApp());

module.exports = app;
