// src/agents/leadResearchAgent.js
const OpenAI = require('openai');
const apolloTool = require('../tools/apolloTool');
const hubspotTool = require('../tools/hubspotTool');
const config = require('../config');
const logger = require('../utils/logger');

const openai = new OpenAI({ apiKey: config.openai.apiKey });

class LeadResearchAgent {
  /**
   * Main entry: find, enrich, score, and register leads
   * @param {Object} filters - Optional ICP filter overrides
   * @returns {Array} Scored lead list
   */
  async run(filters = {}) {
    logger.info('LeadResearchAgent: Starting run');

    // Step 1 — Find prospects
    const rawProspects = await apolloTool.searchPeople(filters);

    // Step 2 — Enrich each prospect
    const enrichedLeads = [];
    for (const prospect of rawProspects) {
      try {
        const enriched = await apolloTool.enrichPerson(
          prospect.email,
          prospect.linkedin_url
        );
        enrichedLeads.push(enriched);
      } catch (err) {
        logger.warn('LeadResearchAgent: Enrichment failed, skipping', {
          email: prospect.email,
        });
      }
    }

    logger.info(`LeadResearchAgent: Enriched ${enrichedLeads.length} leads`);

    // Step 3 — Score each lead using OpenAI
    const scoredLeads = await this._scoreLeads(enrichedLeads);

    // Step 4 — Create contacts in HubSpot
    for (const lead of scoredLeads) {
      try {
        const contact = await hubspotTool.createContact(lead);
        lead.hubspotContactId = contact.id;
      } catch (err) {
        logger.warn('LeadResearchAgent: HubSpot contact creation failed', {
          email: lead.email,
        });
      }
    }

    logger.info(`LeadResearchAgent: Run complete. ${scoredLeads.length} leads ready.`);
    return scoredLeads;
  }

  /**
   * Score leads using OpenAI based on ICP match
   * @param {Array} leads
   * @returns {Array} Leads with score + scoreReason
   */
  async _scoreLeads(leads) {
    const scored = [];

    for (const lead of leads) {
      try {
        const prompt = `
You are a B2B sales lead scoring expert. Score this prospect based on ICP fit.

ICP Criteria:
- Industries: ${config.icp.industries.join(', ')}
- Job Titles: ${config.icp.jobTitles.join(', ')}
- Company size: ${config.icp.minCompanySize}–${config.icp.maxCompanySize} employees

Prospect:
- Name: ${lead.firstName} ${lead.lastName}
- Title: ${lead.title}
- Company: ${lead.company?.name}
- Industry: ${lead.company?.industry}
- Employees: ${lead.company?.employeeCount}
- Revenue: ${lead.company?.revenue}
- Tech Stack: ${lead.company?.technologies?.join(', ')}

Respond in JSON only:
{
  "score": "Hot" | "Warm" | "Cold",
  "scoreValue": 1-100,
  "reason": "brief reason",
  "painPoints": ["pain1", "pain2"],
  "recommendedAngle": "one-line personalization angle"
}
        `.trim();

        const res = await openai.chat.completions.create({
          model: config.openai.model,
          messages: [{ role: 'user', content: prompt }],
          response_format: { type: 'json_object' },
          temperature: 0.2,
        });

        const scoring = JSON.parse(res.choices[0].message.content);
        scored.push({ ...lead, ...scoring });
      } catch (err) {
        logger.error('LeadResearchAgent: Scoring failed', { error: err.message });
        scored.push({ ...lead, score: 'Cold', scoreValue: 0, reason: 'Scoring failed' });
      }
    }

    // Sort by score value descending
    scored.sort((a, b) => (b.scoreValue || 0) - (a.scoreValue || 0));
    return scored;
  }
}

module.exports = new LeadResearchAgent();
