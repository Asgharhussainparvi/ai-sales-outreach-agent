// src/utils/queue.js
const Bull = require('bull');
const config = require('../config');
const logger = require('../utils/logger');

// ─── Queue Definitions ─────────────────────────────────
const queues = {
  research:     new Bull('lead-research',     config.redis.url),
  outreach:     new Bull('outreach',          config.redis.url),
  qualification:new Bull('qualification',     config.redis.url),
  scheduling:   new Bull('scheduling',        config.redis.url),
  followup:     new Bull('followup',          config.redis.url),
};

// ─── Queue Options ─────────────────────────────────────
const defaultJobOptions = {
  attempts: 3,
  backoff: { type: 'exponential', delay: 5000 },
  removeOnComplete: 100,
  removeOnFail: 50,
};

// ─── Add Jobs ──────────────────────────────────────────

async function addResearchJob(filters = {}) {
  const job = await queues.research.add({ filters }, defaultJobOptions);
  logger.info('Queue: Research job added', { jobId: job.id });
  return job;
}

async function addOutreachJob(leads) {
  const job = await queues.outreach.add({ leads }, defaultJobOptions);
  logger.info('Queue: Outreach job added', { jobId: job.id, leadCount: leads.length });
  return job;
}

async function addQualificationJob() {
  const job = await queues.qualification.add({}, defaultJobOptions);
  logger.info('Queue: Qualification job added', { jobId: job.id });
  return job;
}

async function addSchedulingJob(qualifiedProspects) {
  const job = await queues.scheduling.add(
    { qualifiedProspects },
    defaultJobOptions
  );
  logger.info('Queue: Scheduling job added', { jobId: job.id });
  return job;
}

async function addFollowUpJob(delayMs = 0) {
  const job = await queues.followup.add(
    {},
    { ...defaultJobOptions, delay: delayMs }
  );
  logger.info('Queue: Follow-up job added', { jobId: job.id, delayMs });
  return job;
}

// ─── Queue Stats ───────────────────────────────────────

async function getQueueStats() {
  const stats = {};
  for (const [name, queue] of Object.entries(queues)) {
    const [waiting, active, completed, failed] = await Promise.all([
      queue.getWaitingCount(),
      queue.getActiveCount(),
      queue.getCompletedCount(),
      queue.getFailedCount(),
    ]);
    stats[name] = { waiting, active, completed, failed };
  }
  return stats;
}

// ─── Error Logging ─────────────────────────────────────
for (const [name, queue] of Object.entries(queues)) {
  queue.on('failed', (job, err) => {
    logger.error(`Queue [${name}] job failed`, {
      jobId: job.id,
      attempt: job.attemptsMade,
      error: err.message,
    });
  });

  queue.on('completed', (job) => {
    logger.info(`Queue [${name}] job completed`, { jobId: job.id });
  });
}

module.exports = {
  queues,
  addResearchJob,
  addOutreachJob,
  addQualificationJob,
  addSchedulingJob,
  addFollowUpJob,
  getQueueStats,
};
