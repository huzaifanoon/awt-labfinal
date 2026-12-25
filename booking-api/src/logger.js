// One JSON line per event. Every line of a request carries its correlation id.
const { randomUUID } = require('node:crypto');
const pino = require('pino');

const SAFE_ID = /^[\w.-]{1,64}$/;

const logger = pino({
  level: process.env.LOG_LEVEL || (process.env.NODE_TEST_CONTEXT ? 'silent' : 'info'),
  base: { service: 'booking-api' },
  timestamp: pino.stdTimeFunctions.isoTime,
});

function requestLogger(req, res, next) {
  const incoming = req.get('x-correlation-id');
  const correlationId = incoming && SAFE_ID.test(incoming) ? incoming : randomUUID();
  res.set('x-correlation-id', correlationId);
  req.log = logger.child({ correlationId });
  const started = Date.now();
  const path = req.originalUrl.split('?')[0];
  res.on('finish', () =>
    req.log.info(
      { method: req.method, path, status: res.statusCode, durationMs: Date.now() - started },
      'request completed'
    )
  );
  next();
}

module.exports = { logger, requestLogger };
