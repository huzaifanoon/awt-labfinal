// Cache-aside for the most frequent read: browsing clinic slots (resource A).
// Lab version = in-memory Map. Production version = Redis with the same keys & TTL.
const TTL_MS = Number(process.env.CACHE_TTL_MS) || 30_000; // 30 seconds

const store = new Map(); // key -> { body, expires }

function get(key) {
  const entry = store.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expires) {
    store.delete(key);
    return null;
  }
  return entry.body;
}

function set(key, body) {
  store.set(key, { body, expires: Date.now() + TTL_MS });
}

// Called on every write that changes slots or their availability.
function invalidateSlots() {
  for (const key of store.keys()) {
    if (key.startsWith('slots:')) store.delete(key);
  }
}

// Express middleware for GET /api/slots and GET /api/slots/:id
function cacheSlots(req, res, next) {
  const key = 'slots:' + req.originalUrl; // e.g. slots:/api/slots?available=true

  // Browser: always re-check with server; Express adds an ETag so unchanged data = 304.
  res.set('Cache-Control', 'private, no-cache');

  const cached = get(key);
  if (cached) {
    res.set('X-Cache', 'HIT');
    return res.json(cached);
  }

  res.set('X-Cache', 'MISS');
  const originalJson = res.json.bind(res);
  res.json = (body) => {
    if (res.statusCode === 200) set(key, body); // only cache successful answers
    return originalJson(body);
  };
  next();
}

module.exports = { cacheSlots, invalidateSlots, TTL_MS };
