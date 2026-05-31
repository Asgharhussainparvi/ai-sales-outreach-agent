// src/middleware/errorHandler.js
const logger = require('../utils/logger');

/**
 * Global Express error handler
 * Must be registered LAST with app.use()
 */
function errorHandler(err, req, res, next) {
  const status = err.status || err.statusCode || 500;

  logger.error('Unhandled API error', {
    status,
    method: req.method,
    path: req.path,
    message: err.message,
    stack: process.env.NODE_ENV === 'development' ? err.stack : undefined,
  });

  res.status(status).json({
    success: false,
    error: {
      message: err.message || 'Internal server error',
      ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
    },
  });
}

/**
 * 404 handler — register before errorHandler
 */
function notFound(req, res, next) {
  const err = new Error(`Route not found: ${req.method} ${req.path}`);
  err.status = 404;
  next(err);
}

module.exports = { errorHandler, notFound };
