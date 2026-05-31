// src/agents/schedulingAgent.js
const OpenAI = require('openai');
const calendarTool = require('../tools/calendarTool');
const gmailTool = require('../tools/gmailTool');
const hubspotTool = require('../tools/hubspotTool');
const config = require('../config');
const logger = require('../utils/logger');

const openai = new OpenAI({ apiKey: config.openai.apiKey });

class SchedulingAgent {
  /**
   * Book meetings for all qualified prospects
   * @param {Array} qualifiedProspects - From QualificationAgent
   * @returns {Array} Booking results
   */
  async run(qualifiedProspects) {
    logger.info(`SchedulingAgent: Starting run for ${qualifiedProspects.length} prospects`);

    const bookings = [];

    for (const prospect of qualifiedProspects) {
      try {
        const result = await this._bookMeetingForProspect(prospect);
        bookings.push(result);
      } catch (err) {
        logger.error('SchedulingAgent: Booking failed', {
          from: prospect.from,
          error: err.message,
        });
      }
    }

    logger.info(`SchedulingAgent: Run complete. ${bookings.length} meetings booked.`);
    return bookings;
  }

  /**
   * Full meeting booking flow for one prospect
   */
  async _bookMeetingForProspect(prospect) {
    const prospectEmail = this._extractEmail(prospect.from);
    const prospectName = this._extractName(prospect.from);

    // Step 1 — Get available slots
    const slots = await calendarTool.getAvailableSlots(7, 30);
    if (slots.length === 0) throw new Error('No available slots found');

    // Step 2 — Pick best slot using AI
    const bestSlot = await this._selectBestSlot(slots, prospect);

    // Step 3 — Book the meeting
    const meeting = await calendarTool.bookMeeting({
      title: `Discovery Call — ${prospectName}`,
      startTime: bestSlot.start,
      endTime: bestSlot.end,
      attendeeEmail: prospectEmail,
      description: `AI-scheduled discovery call.\n\nContext: ${prospect.qualification?.summary}`,
    });

    // Step 4 — Send confirmation email
    await this._sendConfirmationEmail(prospectEmail, prospectName, meeting);

    // Step 5 — Update HubSpot
    await this._updateCRM(prospectEmail, meeting);

    logger.info('SchedulingAgent: Meeting booked successfully', {
      email: prospectEmail,
      meetLink: meeting.meetLink,
      startTime: meeting.startTime,
    });

    return {
      prospectEmail,
      prospectName,
      meeting,
      bookedAt: new Date().toISOString(),
    };
  }

  /**
   * Use AI to pick the most suitable slot
   */
  async _selectBestSlot(slots, prospect) {
    const prompt = `
You are a scheduling assistant. Pick the best meeting slot for this prospect.

Prospect context:
- Reply urgency: ${prospect.qualification?.urgency || 'Medium'}
- Summary: ${prospect.qualification?.summary}

Available slots (next 7 days):
${slots.slice(0, 5).map((s, i) => `${i + 1}. ${s.label}`).join('\n')}

Pick the most appropriate slot. Prefer slots within 2-3 business days for high urgency.

Respond in JSON only:
{ "slotIndex": 0 }
(0-based index from the list above)
    `.trim();

    const res = await openai.chat.completions.create({
      model: config.openai.model,
      messages: [{ role: 'user', content: prompt }],
      response_format: { type: 'json_object' },
      temperature: 0.1,
    });

    const { slotIndex } = JSON.parse(res.choices[0].message.content);
    return slots[slotIndex] || slots[0];
  }

  /**
   * Send a professional confirmation email to the prospect
   */
  async _sendConfirmationEmail(toEmail, toName, meeting) {
    const startDate = new Date(meeting.startTime).toLocaleString('en-US', {
      weekday: 'long', year: 'numeric', month: 'long',
      day: 'numeric', hour: '2-digit', minute: '2-digit', timeZoneName: 'short',
    });

    const body = `
<p>Hi ${toName},</p>

<p>Your discovery call has been confirmed! Here are the details:</p>

<table style="border-collapse:collapse;font-family:sans-serif;font-size:14px;">
  <tr><td style="padding:6px 12px;font-weight:bold;color:#555;">📅 Date & Time</td><td style="padding:6px 12px;">${startDate}</td></tr>
  <tr><td style="padding:6px 12px;font-weight:bold;color:#555;">⏱ Duration</td><td style="padding:6px 12px;">30 minutes</td></tr>
  <tr><td style="padding:6px 12px;font-weight:bold;color:#555;">🔗 Meeting Link</td><td style="padding:6px 12px;"><a href="${meeting.meetLink}">${meeting.meetLink}</a></td></tr>
  <tr><td style="padding:6px 12px;font-weight:bold;color:#555;">📆 Calendar</td><td style="padding:6px 12px;"><a href="${meeting.htmlLink}">Add to Calendar</a></td></tr>
</table>

<p>Looking forward to speaking with you. If you need to reschedule, simply reply to this email.</p>

<p>Best,<br/>The Sales Team</p>
    `.trim();

    await gmailTool.sendEmail({
      to: toEmail,
      subject: `✅ Meeting Confirmed — Discovery Call`,
      body,
    });

    logger.info('SchedulingAgent: Confirmation email sent', { to: toEmail });
  }

  /**
   * Update HubSpot with meeting details and advance deal stage
   */
  async _updateCRM(prospectEmail, meeting) {
    try {
      const contact = await hubspotTool.getContactByEmail(prospectEmail).catch(() => null);
      if (!contact) return;

      await hubspotTool.updateContact(contact.id, {
        lead_status: 'Meeting Booked',
        hs_lead_status: 'IN_PROGRESS',
      });

      await hubspotTool.logMeeting(contact.id, {
        title: `Discovery Call — ${prospectEmail}`,
        startTime: meeting.startTime,
        endTime: meeting.endTime,
        notes: `Google Meet: ${meeting.meetLink}`,
      });
    } catch (err) {
      logger.error('SchedulingAgent: CRM update failed', { error: err.message });
    }
  }

  _extractEmail(fromHeader) {
    const match = fromHeader?.match(/<(.+)>/);
    return match ? match[1] : fromHeader;
  }

  _extractName(fromHeader) {
    const match = fromHeader?.match(/^([^<]+)/);
    return match ? match[1].trim() : 'there';
  }
}

module.exports = new SchedulingAgent();
