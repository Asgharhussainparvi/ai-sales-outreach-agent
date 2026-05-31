// src/tools/openaiTool.js
const OpenAI = require('openai');
const config = require('../config');
const logger = require('../utils/logger');

class OpenAITool {
  constructor() {
    this.client = new OpenAI({ apiKey: config.openai.apiKey });
    this.model = config.openai.model;
  }

  /**
   * General-purpose chat completion
   * @param {string} systemPrompt
   * @param {string} userPrompt
   * @param {Object} options
   * @returns {string} Response text
   */
  async complete(systemPrompt, userPrompt, options = {}) {
    try {
      const res = await this.client.chat.completions.create({
        model: options.model || this.model,
        temperature: options.temperature ?? 0.5,
        max_tokens: options.maxTokens || 1000,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      });

      return res.choices[0].message.content;
    } catch (error) {
      logger.error('OpenAI complete failed', { error: error.message });
      throw error;
    }
  }

  /**
   * JSON-mode completion — always returns parsed object
   * @param {string} systemPrompt
   * @param {string} userPrompt
   * @param {Object} options
   * @returns {Object} Parsed JSON
   */
  async completeJSON(systemPrompt, userPrompt, options = {}) {
    try {
      const res = await this.client.chat.completions.create({
        model: options.model || this.model,
        temperature: options.temperature ?? 0.2,
        max_tokens: options.maxTokens || 1000,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: systemPrompt + '\nAlways respond with valid JSON only.' },
          { role: 'user', content: userPrompt },
        ],
      });

      const raw = res.choices[0].message.content;
      return JSON.parse(raw);
    } catch (error) {
      logger.error('OpenAI completeJSON failed', { error: error.message });
      throw error;
    }
  }

  /**
   * Score a lead against ICP criteria
   */
  async scoreLead(lead, icp) {
    return this.completeJSON(
      'You are a B2B sales lead scoring expert. Analyze ICP fit and respond in JSON.',
      `
ICP: industries=${icp.industries.join(',')}, titles=${icp.jobTitles.join(',')}, size=${icp.minCompanySize}-${icp.maxCompanySize}

Lead:
- Name: ${lead.firstName} ${lead.lastName}
- Title: ${lead.title}
- Company: ${lead.company?.name} (${lead.company?.industry}, ${lead.company?.employeeCount} employees)
- Revenue: ${lead.company?.revenue}
- Tech: ${lead.company?.technologies?.join(', ')}

Return: { "score": "Hot"|"Warm"|"Cold", "scoreValue": 1-100, "reason": "...", "painPoints": [...], "recommendedAngle": "..." }
      `.trim(),
      { temperature: 0.1 }
    );
  }

  /**
   * Generate a personalized sales email
   */
  async generateEmail(lead, step, stepInstructions) {
    return this.completeJSON(
      'You are an expert B2B sales copywriter. Write emails that are human, concise, and non-generic.',
      `
Step ${step}/3: ${stepInstructions}

Prospect:
- Name: ${lead.firstName} ${lead.lastName}
- Title: ${lead.title} at ${lead.company?.name}
- Industry: ${lead.company?.industry}
- Pain points: ${lead.painPoints?.join(', ')}
- Angle: ${lead.recommendedAngle}

Rules: subject ≤8 words, body ≤120 words, end with one soft CTA question, no clichés.

Return: { "subject": "...", "body": "..." }
      `.trim(),
      { temperature: 0.75 }
    );
  }

  /**
   * Classify reply intent
   */
  async classifyIntent(replyText, fromName) {
    return this.completeJSON(
      'You are a B2B sales qualification expert. Classify email reply intent accurately.',
      `
Reply from ${fromName}:
"""
${replyText}
"""

Classify as "Interested" | "NeedsMoreInfo" | "NotInterested".

Return: {
  "intent": "...",
  "confidence": 0-100,
  "objection": "...",
  "followUpQuestion": "...",
  "urgency": "High"|"Medium"|"Low",
  "summary": "one sentence"
}
      `.trim(),
      { temperature: 0.1 }
    );
  }

  /**
   * Select best calendar slot for a prospect
   */
  async selectBestSlot(slots, urgency) {
    return this.completeJSON(
      'You are a scheduling assistant. Pick the optimal meeting time.',
      `
Urgency: ${urgency}
Available slots:
${slots.slice(0, 5).map((s, i) => `${i}. ${s.label}`).join('\n')}

Prefer next 1-2 days for High urgency, 3-4 days for Medium/Low.
Return: { "slotIndex": 0 }
      `.trim(),
      { temperature: 0.1 }
    );
  }

  /**
   * Generate a follow-up question for NeedsMoreInfo prospects
   */
  async generateFollowUpQuestion(replyContext, companyContext) {
    return this.complete(
      'You are a helpful B2B sales assistant. Write a single short follow-up question.',
      `
Prospect replied with: "${replyContext}"
Company context: ${companyContext}

Write one natural follow-up question (max 20 words) to move the conversation forward.
      `.trim(),
      { temperature: 0.6, maxTokens: 60 }
    );
  }
}

module.exports = new OpenAITool();
