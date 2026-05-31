// src/tools/hubspotTool.js
const axios = require('axios');
const config = require('../config');
const logger = require('../utils/logger');

class HubSpotTool {
  constructor() {
    this.client = axios.create({
      baseURL: config.hubspot.baseUrl,
      headers: {
        Authorization: `Bearer ${config.hubspot.apiKey}`,
        'Content-Type': 'application/json',
      },
    });
  }

  // ─── CONTACTS ──────────────────────────────────────────

  async createContact(lead) {
    try {
      logger.info('HubSpot: Creating contact', { email: lead.email });

      const res = await this.client.post('/crm/v3/objects/contacts', {
        properties: {
          firstname: lead.firstName,
          lastname: lead.lastName,
          email: lead.email,
          jobtitle: lead.title,
          company: lead.company?.name,
          industry: lead.company?.industry,
          numberofemployees: lead.company?.employeeCount,
          website: lead.company?.website,
          lead_score: lead.score,
          lead_status: 'New',
          lead_source: 'AI Outreach Agent',
        },
      });

      logger.info('HubSpot: Contact created', { contactId: res.data.id });
      return res.data;
    } catch (error) {
      if (error.response?.status === 409) {
        logger.warn('HubSpot: Contact already exists', { email: lead.email });
        return await this.getContactByEmail(lead.email);
      }
      logger.error('HubSpot createContact failed', { error: error.message });
      throw error;
    }
  }

  async getContactByEmail(email) {
    try {
      const res = await this.client.get(
        `/crm/v3/objects/contacts/${email}?idProperty=email`
      );
      return res.data;
    } catch (error) {
      logger.error('HubSpot getContactByEmail failed', { email, error: error.message });
      throw error;
    }
  }

  async updateContact(contactId, properties) {
    try {
      const res = await this.client.patch(
        `/crm/v3/objects/contacts/${contactId}`,
        { properties }
      );
      logger.info('HubSpot: Contact updated', { contactId });
      return res.data;
    } catch (error) {
      logger.error('HubSpot updateContact failed', { contactId, error: error.message });
      throw error;
    }
  }

  // ─── DEALS ─────────────────────────────────────────────

  async createDeal(contactId, lead) {
    try {
      logger.info('HubSpot: Creating deal', { contactId });

      const res = await this.client.post('/crm/v3/objects/deals', {
        properties: {
          dealname: `${lead.company?.name} - AI Outreach`,
          dealstage: 'appointmentscheduled',
          pipeline: 'default',
          amount: '',
          closedate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
        },
        associations: [
          {
            to: { id: contactId },
            types: [{ associationCategory: 'HUBSPOT_DEFINED', associationTypeId: 3 }],
          },
        ],
      });

      logger.info('HubSpot: Deal created', { dealId: res.data.id });
      return res.data;
    } catch (error) {
      logger.error('HubSpot createDeal failed', { error: error.message });
      throw error;
    }
  }

  async updateDeal(dealId, properties) {
    try {
      const res = await this.client.patch(
        `/crm/v3/objects/deals/${dealId}`,
        { properties }
      );
      logger.info('HubSpot: Deal updated', { dealId });
      return res.data;
    } catch (error) {
      logger.error('HubSpot updateDeal failed', { dealId, error: error.message });
      throw error;
    }
  }

  // ─── ACTIVITIES ────────────────────────────────────────

  async logEmailActivity(contactId, { subject, body, outcome }) {
    try {
      await this.client.post('/crm/v3/objects/emails', {
        properties: {
          hs_email_direction: 'EMAIL',
          hs_email_status: 'SENT',
          hs_email_subject: subject,
          hs_email_text: body,
          hs_email_outcome: outcome || 'SENT',
          hs_timestamp: Date.now(),
        },
        associations: [
          {
            to: { id: contactId },
            types: [{ associationCategory: 'HUBSPOT_DEFINED', associationTypeId: 198 }],
          },
        ],
      });
      logger.info('HubSpot: Email activity logged', { contactId });
    } catch (error) {
      logger.error('HubSpot logEmailActivity failed', { error: error.message });
    }
  }

  async logMeeting(contactId, meeting) {
    try {
      await this.client.post('/crm/v3/objects/meetings', {
        properties: {
          hs_meeting_title: meeting.title,
          hs_meeting_start_time: new Date(meeting.startTime).getTime(),
          hs_meeting_end_time: new Date(meeting.endTime).getTime(),
          hs_meeting_outcome: 'SCHEDULED',
          hs_internal_meeting_notes: meeting.notes || '',
        },
        associations: [
          {
            to: { id: contactId },
            types: [{ associationCategory: 'HUBSPOT_DEFINED', associationTypeId: 200 }],
          },
        ],
      });
      logger.info('HubSpot: Meeting logged', { contactId });
    } catch (error) {
      logger.error('HubSpot logMeeting failed', { error: error.message });
    }
  }

  // ─── REPORTING ─────────────────────────────────────────

  async getPipelineMetrics() {
    try {
      const deals = await this.client.get('/crm/v3/objects/deals?limit=100&properties=dealstage,amount,closedate');
      return deals.data;
    } catch (error) {
      logger.error('HubSpot getPipelineMetrics failed', { error: error.message });
      throw error;
    }
  }
}

module.exports = new HubSpotTool();
