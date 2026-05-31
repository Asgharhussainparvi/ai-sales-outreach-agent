// src/index.js
require('dotenv').config();
const cron = require('node-cron');
const app = require('./api/server');
const salesPipeline = require('./workflows/salesPipeline');
const config = require('./config');
const logger = require('./utils/logger');

const PORT = config.app.port;

// ─── START HTTP SERVER ─────────────────────────────────────
app.listen(PORT, () => {
  logger.info(`🚀 AI Sales Agent server running on port ${PORT}`);
  logger.info(`📊 Environment: ${config.app.env}`);
});

// ─── CRON JOBS ─────────────────────────────────────────────

// Check for new replies and qualify every 15 minutes
cron.schedule('*/15 * * * *', async () => {
  logger.info('⏰ Cron: Running qualification cycle');
  try {
    await salesPipeline.runQualificationCycle();
  } catch (err) {
    logger.error('Cron: Qualification cycle failed', { error: err.message });
  }
});

// Process follow-up emails every day at 9 AM
cron.schedule('0 9 * * 1-5', async () => {
  logger.info('⏰ Cron: Running follow-up cycle');
  try {
    await salesPipeline.runFollowUpCycle();
  } catch (err) {
    logger.error('Cron: Follow-up cycle failed', { error: err.message });
  }
});

// Run full pipeline every Monday at 8 AM
cron.schedule('0 8 * * 1', async () => {
  logger.info('⏰ Cron: Running weekly full pipeline');
  try {
    await salesPipeline.runFullPipeline();
  } catch (err) {
    logger.error('Cron: Weekly pipeline failed', { error: err.message });
  }
});

// ─── GRACEFUL SHUTDOWN ─────────────────────────────────────
process.on('SIGTERM', () => {
  logger.info('SIGTERM received. Shutting down gracefully...');
  process.exit(0);
});

process.on('unhandledRejection', (reason) => {
  logger.error('Unhandled Promise Rejection', { reason });
});

process.on('uncaughtException', (err) => {
  logger.error('Uncaught Exception', { error: err.message, stack: err.stack });
  process.exit(1);
});
