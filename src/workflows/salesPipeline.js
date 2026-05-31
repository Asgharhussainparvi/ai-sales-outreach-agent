// src/workflows/salesPipeline.js
const leadResearchAgent = require('../agents/leadResearchAgent');
const outreachAgent = require('../agents/outreachAgent');
const qualificationAgent = require('../agents/qualificationAgent');
const schedulingAgent = require('../agents/schedulingAgent');
const hubspotTool = require('../tools/hubspotTool');
const logger = require('../utils/logger');

class SalesPipeline {
  /**
   * Run the full pipeline: Research → Outreach → Qualify → Schedule → Report
   * @param {Object} options
   */
  async runFullPipeline(options = {}) {
    const startTime = Date.now();
    logger.info('SalesPipeline: ▶ Full pipeline started');

    const report = {
      startedAt: new Date().toISOString(),
      leadsFound: 0,
      emailsSent: 0,
      repliesReceived: 0,
      qualified: 0,
      meetingsBooked: 0,
      errors: [],
    };

    try {
      // ── STAGE 1: Lead Research ──────────────────────────
      logger.info('SalesPipeline: Stage 1 — Lead Research');
      const leads = await leadResearchAgent.run(options.filters || {});
      report.leadsFound = leads.length;
      logger.info(`SalesPipeline: ${leads.length} leads found and scored`);

      // ── STAGE 2: Outreach ───────────────────────────────
      logger.info('SalesPipeline: Stage 2 — Outreach');
      const outreachResults = await outreachAgent.run(leads);
      report.emailsSent = outreachResults.length;
      logger.info(`SalesPipeline: ${outreachResults.length} emails sent`);

    } catch (err) {
      logger.error('SalesPipeline: Fatal error in research/outreach', { error: err.message });
      report.errors.push({ stage: 'Research/Outreach', error: err.message });
    }

    // ── STAGE 3: Qualification (runs on next cycle / replies) ──
    // This runs separately via cron — see index.js
    // But can be triggered manually:
    if (options.runQualification) {
      try {
        logger.info('SalesPipeline: Stage 3 — Qualification');
        const qualified = await qualificationAgent.run();
        report.qualified = qualified.length;
        report.repliesReceived = qualified.length;

        // ── STAGE 4: Scheduling ────────────────────────────
        if (qualified.length > 0) {
          logger.info('SalesPipeline: Stage 4 — Scheduling');
          const bookings = await schedulingAgent.run(qualified);
          report.meetingsBooked = bookings.length;
        }
      } catch (err) {
        logger.error('SalesPipeline: Error in qualify/schedule', { error: err.message });
        report.errors.push({ stage: 'Qualify/Schedule', error: err.message });
      }
    }

    // ── STAGE 5: Reporting ─────────────────────────────────
    const durationSecs = ((Date.now() - startTime) / 1000).toFixed(1);
    report.completedAt = new Date().toISOString();
    report.durationSeconds = durationSecs;

    logger.info('SalesPipeline: ✅ Pipeline complete', report);
    return report;
  }

  /**
   * Run only the qualification + scheduling cycle
   * (called by cron every N minutes)
   */
  async runQualificationCycle() {
    logger.info('SalesPipeline: Running qualification cycle');

    const qualified = await qualificationAgent.run();

    if (qualified.length > 0) {
      const bookings = await schedulingAgent.run(qualified);
      logger.info(`SalesPipeline: Qualification cycle complete`, {
        qualified: qualified.length,
        booked: bookings.length,
      });
      return bookings;
    }

    return [];
  }

  /**
   * Run only the follow-up cycle
   * (called by cron daily)
   */
  async runFollowUpCycle() {
    logger.info('SalesPipeline: Running follow-up cycle');
    await outreachAgent.processFollowUps();
  }
}

module.exports = new SalesPipeline();
