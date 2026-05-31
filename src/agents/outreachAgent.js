// src/agents/outreachAgent.js
const OpenAI = require('openai');
const gmailTool = require('../tools/gmailTool');
const hubspotTool = require('../tools/hubspotTool');
const config = require('../config');
const logger = require('../utils/logger');

const openai = new OpenAI({ apiKey: config.openai.apiKey });

// In-memory sequence tracker (use Redis/DB in production)
const sequenceTracker = new Map();

class OutreachAgent {
  /**
   * Launch outreach sequence for a list of scored leads
   * @param {Array} leads - Scored leads from LeadResearchAgent
   * @returns {Array} Outreach results
   */
  async run(leads) {
    logger.info(`OutreachAgent: Starting run for ${leads.length} leads`);

    const results = [];

    for (const lead of leads) {
      if (lead.score === 'Cold') {
        logger.info(`OutreachAgent: Skipping cold lead`, { email: lead.email });
        continue;
      }

      try {
        const result = await this._sendSequenceStep(lead, 1);
        results.push(result);
        sequenceTracker.set(lead.email, { lead, step: 1, lastSentAt: new Date() });
      } catch (err) {
        logger.error('OutreachAgent: Failed to send to lead', {
          email: lead.email,
          error: err.message,
        });
      }
    }

    logger.info(`OutreachAgent: Run complete. Sent ${results.length} emails.`);
    return results;
  }

  /**
   * Process follow-ups for leads that haven't replied
   */
  async processFollowUps() {
    logger.info('OutreachAgent: Processing follow-ups');
    const now = new Date();

    for (const [email, tracker] of sequenceTracker.entries()) {
      const daysSinceLastSent =
        (now - new Date(tracker.lastSentAt)) / (1000 * 60 * 60 * 24);

      const delays = [
        config.sequence.step1DelayDays,
        config.sequence.step2DelayDays,
        config.sequence.step3DelayDays,
      ];

      const nextStep = tracker.step + 1;
      if (nextStep > 3) continue;

      const requiredDelay = delays[nextStep - 1];
      if (daysSinceLastSent >= requiredDelay) {
        try {
          await this._sendSequenceStep(tracker.lead, nextStep);
          tracker.step = nextStep;
          tracker.lastSentAt = new Date();
          logger.info(`OutreachAgent: Follow-up step ${nextStep} sent`, { email });
        } catch (err) {
          logger.error('OutreachAgent: Follow-up failed', { email, error: err.message });
        }
      }
    }
  }

  /**
   * Generate and send a specific sequence step email
   */
  async _sendSequenceStep(lead, step) {
    const emailContent = await this._generateEmail(lead, step);

    const sent = await gmailTool.sendEmail({
      to: lead.email,
      subject: emailContent.subject,
      body: emailContent.body,
      threadId: lead.threadId || null,
    });

    // Log to HubSpot
    if (lead.hubspotContactId) {
      await hubspotTool.logEmailActivity(lead.hubspotContactId, {
        subject: emailContent.subject,
        body: emailContent.body,
        outcome: 'SENT',
      });
    }

    return {
      email: lead.email,
      step,
      messageId: sent.messageId,
      threadId: sent.threadId,
      subject: emailContent.subject,
      sentAt: sent.sentAt,
    };
  }

  /**
   * Generate personalized email using OpenAI
   * @param {Object} lead
   * @param {number} step - 1, 2, or 3
   * @returns {Object} { subject, body }
   */
  async _generateEmail(lead, step) {
    const stepInstructions = {
      1: 'This is the first cold outreach email. Be warm, brief, and curious. Focus on their pain point.',
      2: 'This is the first follow-up. Reference the previous email. Add a new insight or social proof.',
      3: 'This is the final follow-up (breakup email). Keep it very short, low pressure, leave the door open.',
    };

    const prompt = `
You are an expert B2B sales copywriter. Write a personalized outreach email.

Prospect Details:
- Name: ${lead.firstName} ${lead.lastName}
- Title: ${lead.title}
- Company: ${lead.company?.name}
- Industry: ${lead.company?.industry}
- Company Size: ${lead.company?.employeeCount} employees
- Likely Pain Points: ${lead.painPoints?.join(', ')}
- Personalization Angle: ${lead.recommendedAngle}

Email Step: ${step} of 3
Instructions: ${stepInstructions[step]}

Rules:
- Subject line max 8 words, no spammy words
- Email body max 120 words
- No attachments or links in step 1
- End with a single clear soft CTA (question)
- Write in plain conversational tone, not corporate
- Do NOT use "I hope this finds you well" or similar clichés

Respond in JSON only:
{
  "subject": "...",
  "body": "..."
}
    `.trim();

    const res = await openai.chat.completions.create({
      model: config.openai.model,
      messages: [{ role: 'user', content: prompt }],
      response_format: { type: 'json_object' },
      temperature: 0.7,
    });

    return JSON.parse(res.choices[0].message.content);
  }

  /**
   * Stop sequence for a specific lead (e.g. on reply)
   * @param {string} email
   */
  stopSequence(email) {
    if (sequenceTracker.has(email)) {
      sequenceTracker.delete(email);
      logger.info('OutreachAgent: Sequence stopped for replied lead', { email });
    }
  }
}

module.exports = new OutreachAgent();
