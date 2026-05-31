// src/middleware/auth.js
const logger = require('../utils/logger');

/**
 * Simple API key authentication middleware
 * Attach ?api_key=... or header X-API-Key: ...
 */
function requireApiKey(req, res, next) {
  const key =
    req.headers['x-api-key'] ||
    req.query.api_key;

  const validKey = process.env.INTERNAL_API_KEY;

  if (!validKey) {
    // No key configured — skip auth in development
    if (process.env.NODE_ENV === 'development') return next();
    return res.status(500).json({ error: 'API key not configured on server' });
  }

  if (!key || key !== validKey) {
    logger.warn('Auth: Unauthorized request', {
      ip: req.ip,
      path: req.path,
    });
    return res.status(401).json({ error: 'Unauthorized — invalid or missing API key' });
  }

  next();
}

module.exports = { requireApiKey };
