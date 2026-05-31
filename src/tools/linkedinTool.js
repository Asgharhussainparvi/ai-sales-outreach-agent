// src/tools/linkedinTool.js
const axios = require('axios');
const config = require('../config');
const logger = require('../utils/logger');

class LinkedInTool {
  constructor() {
    this.client = axios.create({
      baseURL: 'https://api.linkedin.com/v2',
      headers: {
        Authorization: `Bearer ${config.linkedin.accessToken}`,
        'Content-Type': 'application/json',
        'X-Restli-Protocol-Version': '2.0.0',
      },
    });
  }

  /**
   * Search for people by keywords and filters
   * @param {Object} filters
   * @returns {Array} LinkedIn profiles
   */
  async searchPeople(filters = {}) {
    try {
      logger.info('LinkedIn: Searching people', { filters });

      // LinkedIn Sales Navigator search (requires Sales Nav API)
      const params = {
        q: 'search',
        keywords: filters.keywords || '',
        facets: 'List(CURRENT_COMPANY,CURRENT_TITLE)',
        start: 0,
        count: filters.limit || 25,
      };

      const res = await this.client.get('/people', { params });
      const elements = res.data?.elements || [];

      logger.info(`LinkedIn: Found ${elements.length} profiles`);
      return elements.map(this._normalizeProfile);
    } catch (error) {
      logger.error('LinkedIn searchPeople failed', { error: error.message });
      // Return empty — Apollo is primary source
      return [];
    }
  }

  /**
   * Get a person's profile by LinkedIn URL
   * @param {string} profileUrl
   * @returns {Object} Profile data
   */
  async getProfile(profileUrl) {
    try {
      logger.info('LinkedIn: Fetching profile', { profileUrl });

      const vanityName = this._extractVanityName(profileUrl);
      const res = await this.client.get(`/people/(vanityName:${vanityName})`, {
        params: {
          projection: '(id,firstName,lastName,headline,summary,positions,educations,skills)',
        },
      });

      return this._normalizeProfile(res.data);
    } catch (error) {
      logger.error('LinkedIn getProfile failed', { profileUrl, error: error.message });
      throw error;
    }
  }

  /**
   * Get company info by LinkedIn company ID or URL
   * @param {string} companyId
   * @returns {Object} Company data
   */
  async getCompany(companyId) {
    try {
      logger.info('LinkedIn: Fetching company', { companyId });

      const res = await this.client.get(`/organizations/${companyId}`, {
        params: {
          projection:
            '(id,name,description,specialties,industries,staffCount,headquartersLocation)',
        },
      });

      return {
        id: res.data.id,
        name: res.data.localizedName,
        description: res.data.localizedDescription,
        industries: res.data.industries,
        employeeCount: res.data.staffCount,
        headquarters: res.data.headquartersLocation,
        specialties: res.data.specialties,
      };
    } catch (error) {
      logger.error('LinkedIn getCompany failed', { companyId, error: error.message });
      throw error;
    }
  }

  /**
   * Send a connection request with a note
   * @param {string} recipientUrn - LinkedIn URN
   * @param {string} message - Personalization note (max 300 chars)
   */
  async sendConnectionRequest(recipientUrn, message = '') {
    try {
      logger.info('LinkedIn: Sending connection request', { recipientUrn });

      await this.client.post('/invitations', {
        invitee: {
          'com.linkedin.voyager.growth.invitation.InviteeProfile': {
            profileId: recipientUrn,
          },
        },
        message: message.slice(0, 300),
      });

      logger.info('LinkedIn: Connection request sent', { recipientUrn });
      return { success: true, sentAt: new Date().toISOString() };
    } catch (error) {
      logger.error('LinkedIn sendConnectionRequest failed', { error: error.message });
      throw error;
    }
  }

  // ─── Private helpers ──────────────────────────────────

  _normalizeProfile(raw) {
    return {
      linkedinId: raw.id,
      firstName: raw.firstName?.localized?.en_US || raw.localizedFirstName || '',
      lastName: raw.lastName?.localized?.en_US || raw.localizedLastName || '',
      headline: raw.localizedHeadline || '',
      summary: raw.summary || '',
      profileUrl: raw.vanityName
        ? `https://www.linkedin.com/in/${raw.vanityName}`
        : null,
      currentPosition: raw.positions?.elements?.[0] || null,
    };
  }

  _extractVanityName(url) {
    const match = url.match(/linkedin\.com\/in\/([^/]+)/);
    return match ? match[1] : url;
  }
}

module.exports = new LinkedInTool();
