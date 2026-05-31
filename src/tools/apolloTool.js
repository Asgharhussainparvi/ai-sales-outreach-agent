// src/tools/apolloTool.js
const axios = require('axios');
const config = require('../config');
const logger = require('../utils/logger');

class ApolloTool {
  constructor() {
    this.client = axios.create({
      baseURL: config.apollo.baseUrl,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-cache',
        'X-Api-Key': config.apollo.apiKey,
      },
    });
  }

  /**
   * Search for people matching ICP criteria
   * @param {Object} filters - ICP filter criteria
   * @returns {Array} Raw prospect list
   */
  async searchPeople(filters = {}) {
    try {
      logger.info('Apollo: Searching for prospects', { filters });

      const payload = {
        page: 1,
        per_page: filters.limit || 50,
        person_titles: filters.jobTitles || config.icp.jobTitles,
        organization_num_employees_ranges: [
          `${config.icp.minCompanySize},${config.icp.maxCompanySize}`,
        ],
        organization_industry_tag_ids: [],
        q_organization_domains: filters.domains || [],
      };

      const response = await this.client.post('/mixed_people/search', payload);
      const people = response.data?.people || [];

      logger.info(`Apollo: Found ${people.length} prospects`);
      return people;
    } catch (error) {
      logger.error('Apollo searchPeople failed', { error: error.message });
      throw error;
    }
  }

  /**
   * Enrich a single person's data
   * @param {string} email
   * @param {string} linkedinUrl
   * @returns {Object} Enriched contact data
   */
  async enrichPerson(email, linkedinUrl) {
    try {
      logger.info('Apollo: Enriching person', { email });

      const response = await this.client.post('/people/match', {
        email,
        linkedin_url: linkedinUrl,
        reveal_personal_emails: false,
        reveal_phone_number: false,
      });

      const person = response.data?.person;
      if (!person) throw new Error('No enrichment data returned');

      return {
        firstName: person.first_name,
        lastName: person.last_name,
        email: person.email,
        title: person.title,
        linkedinUrl: person.linkedin_url,
        company: {
          name: person.organization?.name,
          website: person.organization?.website_url,
          industry: person.organization?.industry,
          employeeCount: person.organization?.num_employees,
          revenue: person.organization?.annual_revenue,
          technologies: person.organization?.technologies || [],
          location: person.organization?.city,
        },
        enrichedAt: new Date().toISOString(),
      };
    } catch (error) {
      logger.error('Apollo enrichPerson failed', { email, error: error.message });
      throw error;
    }
  }

  /**
   * Enrich a company by domain
   * @param {string} domain
   * @returns {Object} Company data
   */
  async enrichCompany(domain) {
    try {
      logger.info('Apollo: Enriching company', { domain });

      const response = await this.client.post('/organizations/enrich', {
        domain,
      });

      const org = response.data?.organization;
      return {
        name: org?.name,
        domain: org?.website_url,
        industry: org?.industry,
        employeeCount: org?.num_employees,
        revenue: org?.annual_revenue,
        technologies: org?.technologies || [],
        founded: org?.founded_year,
        description: org?.short_description,
      };
    } catch (error) {
      logger.error('Apollo enrichCompany failed', { domain, error: error.message });
      throw error;
    }
  }
}

module.exports = new ApolloTool();
