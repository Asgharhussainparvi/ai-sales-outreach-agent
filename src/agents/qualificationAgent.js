// src/agents/qualificationAgent.js
const OpenAI = require('openai');
const gmailTool = require('../tools/gmailTool');
const hubspotTool = require('../tools/hubspotTool');
const outreachAgent = require('./outreachAgent');
const config = require('../config');
const logger = require('../utils/logger');

const openai = new OpenAI({ apiKey: config.openai.apiKey });

// Intent categories
const INTENT = {
  INTERESTED: 'Interested',
  NEEDS_INFO: 'NeedsMoreInfo',
  NOT_INTERESTED: 'NotInterested',
};

class QualificationAgent {
  /**
   * Fetch all unread replies and qualify them
   * @returns {Array} Qualified prospects (Interested only)
   */
  async run() {
    logger.info('QualificationAgent: Starting run');

    const replies = await gmailTool.fetchReplies();
    const qualifiedProspects = [];

    for (const reply of replies) {
      try {
        const result = await this._qualifyReply(reply);

        // Mark as read
        await gmailTool.markAsRead(reply.messageId);

        if (result.intent === INTENT.INTERESTED) {
          qualifiedProspects.push({ ...reply, qualification: result });
        } else if (result.intent === INTENT.NEEDS_INFO) {
          await this._sendFollowUpQuestion(reply, result);
        } else {
          // Not interested — stop sequence, update CRM
          outreachAgent.stopSequence(this._extractEmail(reply.from));
          await this._updateCRMNotInterested(reply, result);
        }
      } catch (err) {
        logger.error('QualificationAgent: Failed to qualify reply', {
          messageId: reply.messageId,
          error: err.message,
        });
      }
    }

    logger.info(
      `QualificationAgent: Run complete. ${qualifiedProspects.length} qualified.`
    );
    return qualifiedProspects;
  }

  /**
   * Classify a reply using OpenAI
   * @param {Object} reply - Email reply object
   * @returns {Object} Classification result
   */
  async _qualifyReply(reply) {
    const prompt = `
You are a B2B sales qualification expert. Analyze this email reply and classify the prospect's intent.

Email Reply:
From: ${reply.from}
Subject: ${reply.subject}
Body:
"""
${reply.body || reply.snippet}
"""

Classify intent as one of:
- "Interested" — they want to learn more, open to a meeting, or asking clarifying questions with positive tone
- "NeedsMoreInfo" — they're neutral or curious but need more context before deciding
- "NotInterested" — they declined, unsubscribed, asked not to be contacted, or showed clear disinterest

Also identify:
- Key objection or concern (if any)
- Suggested follow-up question (only for NeedsMoreInfo)
- Urgency level: High / Medium / Low

Respond in JSON only:
{
  "intent": "Interested" | "NeedsMoreInfo" | "NotInterested",
  "confidence": 0-100,
  "objection": "...",
  "followUpQuestion": "...",
  "urgency": "High" | "Medium" | "Low",
  "summary": "one sentence summary"
}
    `.trim();

    const res = await openai.chat.completions.create({
      model: config.openai.model,
      messages: [{ role: 'user', content: prompt }],
      response_format: { type: 'json_object' },
      temperature: 0.1,
    });

    const result = JSON.parse(res.choices[0].message.content);
    logger.info('QualificationAgent: Reply classified', {
      from: reply.from,
      intent: result.intent,
      confidence: result.confidence,
    });

    return result;
  }

  /**
   * Send a contextual follow-up question for NeedsMoreInfo
   */
  async _sendFollowUpQuestion(reply, qualification) {
    if (!qualification.followUpQuestion) return;

    try {
      await gmailTool.sendEmail({
        to: this._extractEmail(reply.from),
        subject: `Re: ${reply.subject}`,
        body: `<p>${qualification.followUpQuestion}</p>`,
        threadId: reply.threadId,
      });

      logger.info('QualificationAgent: Follow-up question sent', { to: reply.from });
    } catch (err) {
      logger.error('QualificationAgent: Failed to send follow-up', { error: err.message });
    }
  }

  /**
   * Update HubSpot when prospect is not interested
   */
  async _updateCRMNotInterested(reply, qualification) {
    try {
      const email = this._extractEmail(reply.from);
      const contact = await hubspotTool.getContactByEmail(email).catch(() => null);

      if (contact) {
        await hubspotTool.updateContact(contact.id, {
          lead_status: 'Unqualified',
          hs_lead_status: 'UNQUALIFIED',
          qualification_note: qualification.objection || 'Not interested',
        });
      }
    } catch (err) {
      logger.error('QualificationAgent: CRM update failed', { error: err.message });
    }
  }

  _extractEmail(fromHeader) {
    const match = fromHeader?.match(/<(.+)>/);
    return match ? match[1] : fromHeader;
  }
}

module.exports = new QualificationAgent();
