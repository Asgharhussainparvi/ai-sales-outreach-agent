// src/utils/retry.js
const logger = require('./logger');

/**
 * Retry an async function with exponential backoff
 * @param {Function} fn - Async function to retry
 * @param {Object} options
 * @param {number} options.maxAttempts - Max number of attempts (default 3)
 * @param {number} options.baseDelayMs - Base delay in ms (default 1000)
 * @param {number} options.maxDelayMs - Max delay cap in ms (default 30000)
 * @param {string} options.label - Label for logging
 * @returns {*} Result of fn
 */
async function withRetry(fn, options = {}) {
  const {
    maxAttempts = 3,
    baseDelayMs = 1000,
    maxDelayMs = 30000,
    label = 'operation',
  } = options;

  let lastError;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;

      if (attempt === maxAttempts) break;

      const delay = Math.min(baseDelayMs * Math.pow(2, attempt - 1), maxDelayMs);
      logger.warn(`Retry [${label}]: attempt ${attempt}/${maxAttempts} failed. Retrying in ${delay}ms`, {
        error: error.message,
      });

      await sleep(delay);
    }
  }

  logger.error(`Retry [${label}]: all ${maxAttempts} attempts failed`, {
    error: lastError.message,
  });
  throw lastError;
}

/**
 * Sleep for a given number of milliseconds
 * @param {number} ms
 */
function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Rate limiter — enforces minimum ms between calls
 * @param {number} minIntervalMs
 * @returns {Function} Throttled wrapper
 */
function createRateLimiter(minIntervalMs) {
  let lastCallAt = 0;
  return async function throttle(fn) {
    const now = Date.now();
    const timeSinceLast = now - lastCallAt;
    if (timeSinceLast < minIntervalMs) {
      await sleep(minIntervalMs - timeSinceLast);
    }
    lastCallAt = Date.now();
    return fn();
  };
}

module.exports = { withRetry, sleep, createRateLimiter };
