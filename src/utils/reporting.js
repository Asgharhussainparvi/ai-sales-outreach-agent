// src/utils/reporting.js
const hubspotTool = require('../tools/hubspotTool');
const logger = require('./logger');

class ReportingService {
  constructor() {
    // In-memory stats store (use DB/Redis in production)
    this.stats = {
      cycles: [],
      totals: {
        leadsFound:     0,
        emailsSent:     0,
        repliesReceived: 0,
        qualified:      0,
        meetingsBooked: 0,
      },
    };
  }

  /**
   * Record stats from a completed pipeline run
   * @param {Object} report
   */
  recordCycle(report) {
    this.stats.cycles.push({
      ...report,
      recordedAt: new Date().toISOString(),
    });

    this.stats.totals.leadsFound      += report.leadsFound     || 0;
    this.stats.totals.emailsSent      += report.emailsSent     || 0;
    this.stats.totals.repliesReceived += report.repliesReceived || 0;
    this.stats.totals.qualified       += report.qualified      || 0;
    this.stats.totals.meetingsBooked  += report.meetingsBooked || 0;

    logger.info('Reporting: Cycle recorded', report);
  }

  /**
   * Compute derived KPIs from totals
   * @returns {Object} KPI report
   */
  getKPIs() {
    const t = this.stats.totals;

    const replyRate      = t.emailsSent     > 0 ? ((t.repliesReceived / t.emailsSent)  * 100).toFixed(1) : 0;
    const meetingRate    = t.repliesReceived > 0 ? ((t.meetingsBooked / t.repliesReceived) * 100).toFixed(1) : 0;
    const qualifiedRate  = t.repliesReceived > 0 ? ((t.qualified / t.repliesReceived) * 100).toFixed(1) : 0;
    const conversionRate = t.leadsFound     > 0 ? ((t.meetingsBooked / t.leadsFound) * 100).toFixed(1) : 0;

    return {
      totals: t,
      rates: {
        replyRate:      `${replyRate}%`,
        meetingRate:    `${meetingRate}%`,
        qualifiedRate:  `${qualifiedRate}%`,
        conversionRate: `${conversionRate}%`,
      },
      cycleCount: this.stats.cycles.length,
      lastCycle:  this.stats.cycles[this.stats.cycles.length - 1] || null,
      generatedAt: new Date().toISOString(),
    };
  }

  /**
   * Get full cycle history
   */
  getCycleHistory() {
    return this.stats.cycles;
  }

  /**
   * Get live metrics from HubSpot and merge with local stats
   */
  async getLiveReport() {
    const local = this.getKPIs();

    let hubspotData = null;
    try {
      const pipeline = await hubspotTool.getPipelineMetrics();
      const deals = pipeline.results || [];

      hubspotData = {
        totalDeals: deals.length,
        byStage: deals.reduce((acc, d) => {
          const stage = d.properties?.dealstage || 'unknown';
          acc[stage] = (acc[stage] || 0) + 1;
          return acc;
        }, {}),
      };
    } catch (err) {
      logger.warn('Reporting: Could not fetch HubSpot metrics', { error: err.message });
    }

    return {
      local,
      hubspot: hubspotData,
      generatedAt: new Date().toISOString(),
    };
  }

  /**
   * Reset all stats (for testing)
   */
  reset() {
    this.stats = {
      cycles: [],
      totals: { leadsFound: 0, emailsSent: 0, repliesReceived: 0, qualified: 0, meetingsBooked: 0 },
    };
  }
}

module.exports = new ReportingService();
