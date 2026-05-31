// tests/unit/leadResearchAgent.test.js
const leadResearchAgent = require('../../src/agents/leadResearchAgent');
const apolloTool = require('../../src/tools/apolloTool');
const hubspotTool = require('../../src/tools/hubspotTool');

jest.mock('../../src/tools/apolloTool');
jest.mock('../../src/tools/hubspotTool');
jest.mock('openai');

describe('LeadResearchAgent', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('should enrich and return scored leads', async () => {
    apolloTool.searchPeople.mockResolvedValue([
      { email: 'john@acme.com', linkedin_url: 'https://linkedin.com/in/john' },
    ]);

    apolloTool.enrichPerson.mockResolvedValue({
      firstName: 'John',
      lastName: 'Doe',
      email: 'john@acme.com',
      title: 'CEO',
      company: { name: 'Acme', industry: 'SaaS', employeeCount: 150 },
    });

    hubspotTool.createContact.mockResolvedValue({ id: 'hs-001' });

    // Mock internal scoring
    leadResearchAgent._scoreLeads = jest.fn().mockResolvedValue([
      {
        firstName: 'John',
        email: 'john@acme.com',
        score: 'Hot',
        scoreValue: 88,
        painPoints: ['scalability'],
        recommendedAngle: 'Fast-growing SaaS',
        hubspotContactId: 'hs-001',
      },
    ]);

    const leads = await leadResearchAgent.run();

    expect(leads).toHaveLength(1);
    expect(leads[0].score).toBe('Hot');
    expect(leads[0].email).toBe('john@acme.com');
  });

  test('should skip leads that fail enrichment', async () => {
    apolloTool.searchPeople.mockResolvedValue([
      { email: 'bad@fail.com', linkedin_url: null },
    ]);

    apolloTool.enrichPerson.mockRejectedValue(new Error('Enrichment failed'));

    leadResearchAgent._scoreLeads = jest.fn().mockResolvedValue([]);

    const leads = await leadResearchAgent.run();
    expect(leads).toHaveLength(0);
  });
});
