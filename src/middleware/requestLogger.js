// src/middleware/requestLogger.js
const logger = require('../utils/logger');

/**
 * HTTP request/response logger middleware
 */
function requestLogger(req, res, next) {
  const start = Date.now();

  // Skip health checks to reduce noise
  if (req.path === '/health') return next();

  res.on('finish', () => {
    const duration = Date.now() - start;
    const level = res.statusCode >= 500 ? 'error'
                : res.statusCode >= 400 ? 'warn'
                : 'info';

    logger[level](`${req.method} ${req.path} → ${res.statusCode} (${duration}ms)`, {
      method:     req.method,
      path:       req.path,
      status:     res.statusCode,
      durationMs: duration,
      ip:         req.ip,
    });
  });

  next();
}

module.exports = { requestLogger };
