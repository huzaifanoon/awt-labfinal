// CUI Campus Resource Booking Service - Variant 3 (Clinic Slot / Appointment)
// FA23-BCS-113
const http = require('http');
const express = require('express');
const { ready } = require('./src/db');
const { logger, requestLogger } = require('./src/logger');
const { initRealtime } = require('./src/realtime');

function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use(requestLogger);
  app.use(express.json({ limit: '10kb' }));

  app.get('/api/health', (req, res) => res.json({ status: 'ok' }));
  // Everything below needs the database.
  app.use(async (req, res, next) => {
    await ready();
    next();
  });
  app.use('/api/v1', require('./src/routes/v1')); // lab final contract
  app.use('/api/auth', require('./src/routes/auth'));
  app.use('/api/slots', require('./src/routes/slots'));
  app.use('/api/appointments', require('./src/routes/appointments'));
  app.use('/api/users', require('./src/routes/users'));

  app.use((req, res) => res.status(404).json({ error: 'Route not found' }));

  // One place for unexpected errors (and bad JSON bodies)
  app.use((err, req, res, next) => {
    if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON body' });
    if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Request body is too large' });
    if (String(err.message).includes('UNIQUE constraint failed: clinic_slots')) {
      return res.status(409).json({ error: 'This doctor already has a slot at this time' });
    }
    req.log.error({ err }, 'unhandled error');
    res.status(500).json({ error: 'Something went wrong' });
  });
  return app;
}

function start(port = process.env.PORT || 4000) {
  const server = http.createServer(createApp());
  initRealtime(server);
  return new Promise((resolve) => server.listen(port, () => resolve(server)));
}

if (require.main === module) {
  start().then((s) => logger.info({ port: s.address().port }, 'booking api listening'));
}

module.exports = { createApp, start };
