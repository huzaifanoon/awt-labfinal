// Authentication (who are you?) = JWT
// Authorization (what can you do?) = role check (RBAC)
const jwt = require('jsonwebtoken');

const SECRET = process.env.JWT_SECRET || 'dev-only-secret-change-me';
if (process.env.VERCEL && !process.env.JWT_SECRET) {
  throw new Error('JWT_SECRET must be set on Vercel'); // the fallback is public in the repository
}

function signToken(user) {
  return jwt.sign({ id: user.id, name: user.name, role: user.role }, SECRET, { expiresIn: '2h' });
}

function verifyToken(token) {
  return jwt.verify(token, SECRET);
}

// Step 1: every protected route needs "Authorization: Bearer <token>"
function authenticate(req, res, next) {
  const [type, token] = (req.headers.authorization || '').split(' ');
  if (type !== 'Bearer' || !token) {
    return res.status(401).json({ error: 'Login required' });
  }
  try {
    const p = verifyToken(token);
    req.user = { id: p.id, name: p.name, role: p.role };
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

// Step 2: only allow listed roles. Usage: authorize('staff', 'admin')
function authorize(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'You do not have permission for this action' });
    }
    next();
  };
}

module.exports = { signToken, verifyToken, authenticate, authorize };
