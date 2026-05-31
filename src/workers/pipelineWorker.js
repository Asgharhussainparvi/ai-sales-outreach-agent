// src/workers/pipelineWorker.js
const { queues } = require('../utils/queue');
const leadResearchAgent    = require('../agents/leadResearchAgent');
const outreachAgent        = require('../agents/outreachAgent');
const qualificationAgent   = require('../agents/qualificationAgent');
const schedulingAgent      = require('../agents/schedulingAgent');
const logger               = require('../utils/logger');

// ─── Research Worker ───────────────────────────────────
queues.research.process(async (job) => {
  logger.info('Worker [research]: Processing job', { jobId: job.id });
  const leads = await leadResearchAgent.run(job.data.filters || {});
  logger.info('Worker [research]: Done', { jobId: job.id, leadsFound: leads.length });
  return { leads };
});

// ─── Outreach Worker ───────────────────────────────────
queues.outreach.process(async (job) => {
  logger.info('Worker [outreach]: Processing job', { jobId: job.id });
  const results = await outreachAgent.run(job.data.leads || []);
  logger.info('Worker [outreach]: Done', { jobId: job.id, emailsSent: results.length });
  return { emailsSent: results.length };
});

// ─── Qualification Worker ──────────────────────────────
queues.qualification.process(async (job) => {
  logger.info('Worker [qualification]: Processing job', { jobId: job.id });
  const qualified = await qualificationAgent.run();
  logger.info('Worker [qualification]: Done', { jobId: job.id, qualified: qualified.length });
  return { qualified };
});

// ─── Scheduling Worker ─────────────────────────────────
queues.scheduling.process(async (job) => {
  logger.info('Worker [scheduling]: Processing job', { jobId: job.id });
  const bookings = await schedulingAgent.run(job.data.qualifiedProspects || []);
  logger.info('Worker [scheduling]: Done', { jobId: job.id, booked: bookings.length });
  return { bookings };
});

// ─── Follow-up Worker ──────────────────────────────────
queues.followup.process(async (job) => {
  logger.info('Worker [followup]: Processing job', { jobId: job.id });
  await outreachAgent.processFollowUps();
  logger.info('Worker [followup]: Done', { jobId: job.id });
  return { success: true };
});

logger.info('Pipeline workers started and listening');
