// src/api/server.js
const express = require('express');
const salesPipeline  = require('../workflows/salesPipeline');
const reporting      = require('../utils/reporting');
const { getQueueStats } = require('../utils/queue');
const { requireApiKey }  = require('../middleware/auth');
const { errorHandler, notFound } = require('../middleware/errorHandler');
const { requestLogger } = require('../middleware/requestLogger');
const logger = require('../utils/logger');

const app = express();

// ─── Global Middleware ─────────────────────────────────
app.use(express.json());
app.use(requestLogger);
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Headers', 'Content-Type, X-API-Key');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
  if (req.method === 'OPTIONS') return res.sendStatus(200);
  next();
});

// ─── Public Routes ─────────────────────────────────────
app.get('/health', (req, res) => {
  res.json({ status: 'ok', env: process.env.NODE_ENV, timestamp: new Date().toISOString() });
});

// ─── Protected Routes ──────────────────────────────────
app.use('/api', requireApiKey);

// Pipeline
app.post('/api/pipeline/run', async (req, res, next) => {
  try {
    logger.info('API: Full pipeline triggered');
    const report = await salesPipeline.runFullPipeline(req.body || {});
    reporting.recordCycle(report);
    res.json({ success: true, report });
  } catch (err) { next(err); }
});

app.post('/api/pipeline/qualify', async (req, res, next) => {
  try {
    const bookings = await salesPipeline.runQualificationCycle();
    res.json({ success: true, meetingsBooked: bookings.length, bookings });
  } catch (err) { next(err); }
});

app.post('/api/pipeline/followups', async (req, res, next) => {
  try {
    await salesPipeline.runFollowUpCycle();
    res.json({ success: true, message: 'Follow-ups processed' });
  } catch (err) { next(err); }
});

// Metrics
app.get('/api/metrics', async (req, res, next) => {
  try {
    const report = await reporting.getLiveReport();
    res.json({ success: true, ...report });
  } catch (err) { next(err); }
});

app.get('/api/metrics/kpis', (req, res) => {
  res.json({ success: true, kpis: reporting.getKPIs() });
});

app.get('/api/metrics/history', (req, res) => {
  res.json({ success: true, cycles: reporting.getCycleHistory() });
});

// Queue stats
app.get('/api/queues', async (req, res, next) => {
  try {
    const stats = await getQueueStats();
    res.json({ success: true, queues: stats });
  } catch (err) { next(err); }
});

// Webhook: Gmail push notification
app.post('/api/webhook/gmail', async (req, res, next) => {
  try {
    logger.info('API: Gmail webhook received');
    await salesPipeline.runQualificationCycle();
    res.json({ success: true });
  } catch (err) { next(err); }
});

// ─── 404 + Error Handler ───────────────────────────────
app.use(notFound);
app.use(errorHandler);

module.exports = app;
