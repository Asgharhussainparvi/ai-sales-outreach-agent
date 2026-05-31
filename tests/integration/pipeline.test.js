// tests/integration/pipeline.test.js
const salesPipeline = require('../../src/workflows/salesPipeline');
const leadResearchAgent   = require('../../src/agents/leadResearchAgent');
const outreachAgent       = require('../../src/agents/outreachAgent');
const qualificationAgent  = require('../../src/agents/qualificationAgent');
const schedulingAgent     = require('../../src/agents/schedulingAgent');

jest.mock('../../src/agents/leadResearchAgent');
jest.mock('../../src/agents/outreachAgent');
jest.mock('../../src/agents/qualificationAgent');
jest.mock('../../src/agents/schedulingAgent');

const mockLeads = [
  { firstName: 'Alice', lastName: 'Smith', email: 'alice@co.com', score: 'Hot', scoreValue: 90,
    company: { name: 'TechCo', industry: 'SaaS' }, hubspotContactId: 'hs-001' },
  { firstName: 'Bob', lastName: 'Jones', email: 'bob@co.com', score: 'Warm', scoreValue: 65,
    company: { name: 'DataCo', industry: 'FinTech' }, hubspotContactId: 'hs-002' },
];

const mockQualified = [
  {
    from: 'Alice Smith <alice@co.com>',
    subject: 'Re: Quick intro',
    body: 'Yes, very interested! Let\'s talk.',
    threadId: 'thread-001',
    messageId: 'msg-001',
    qualification: { intent: 'Interested', urgency: 'High', summary: 'Ready to meet' },
  },
];

const mockBookings = [
  {
    prospectEmail: 'alice@co.com',
    prospectName: 'Alice Smith',
    meeting: {
      eventId: 'cal-001',
      startTime: '2026-06-01T09:00:00Z',
      endTime: '2026-06-01T09:30:00Z',
      meetLink: 'https://meet.google.com/abc-defg-hij',
    },
  },
];

describe('SalesPipeline Integration', () => {
  beforeEach(() => {
    jest.clearAllMocks();

    leadResearchAgent.run      = jest.fn().mockResolvedValue(mockLeads);
    outreachAgent.run          = jest.fn().mockResolvedValue([{ messageId: 'msg-001' }, { messageId: 'msg-002' }]);
    qualificationAgent.run     = jest.fn().mockResolvedValue(mockQualified);
    schedulingAgent.run        = jest.fn().mockResolvedValue(mockBookings);
    outreachAgent.processFollowUps = jest.fn().mockResolvedValue(undefined);
  });

  test('runFullPipeline executes all stages and returns correct report', async () => {
    const report = await salesPipeline.runFullPipeline({ runQualification: true });

    expect(leadResearchAgent.run).toHaveBeenCalledTimes(1);
    expect(outreachAgent.run).toHaveBeenCalledWith(mockLeads);
    expect(qualificationAgent.run).toHaveBeenCalledTimes(1);
    expect(schedulingAgent.run).toHaveBeenCalledWith(mockQualified);

    expect(report.leadsFound).toBe(2);
    expect(report.emailsSent).toBe(2);
    expect(report.qualified).toBe(1);
    expect(report.meetingsBooked).toBe(1);
    expect(report.errors).toHaveLength(0);
  });

  test('runFullPipeline without qualification skips qualify + schedule', async () => {
    const report = await salesPipeline.runFullPipeline({ runQualification: false });

    expect(qualificationAgent.run).not.toHaveBeenCalled();
    expect(schedulingAgent.run).not.toHaveBeenCalled();

    expect(report.leadsFound).toBe(2);
    expect(report.emailsSent).toBe(2);
    expect(report.qualified).toBe(0);
    expect(report.meetingsBooked).toBe(0);
  });

  test('runQualificationCycle returns bookings', async () => {
    const bookings = await salesPipeline.runQualificationCycle();

    expect(qualificationAgent.run).toHaveBeenCalledTimes(1);
    expect(schedulingAgent.run).toHaveBeenCalledWith(mockQualified);
    expect(bookings).toHaveLength(1);
    expect(bookings[0].prospectEmail).toBe('alice@co.com');
  });

  test('runQualificationCycle skips scheduling if no qualified prospects', async () => {
    qualificationAgent.run.mockResolvedValue([]);

    const bookings = await salesPipeline.runQualificationCycle();

    expect(schedulingAgent.run).not.toHaveBeenCalled();
    expect(bookings).toHaveLength(0);
  });

  test('runFollowUpCycle calls processFollowUps', async () => {
    await salesPipeline.runFollowUpCycle();
    expect(outreachAgent.processFollowUps).toHaveBeenCalledTimes(1);
  });

  test('pipeline records errors without throwing', async () => {
    leadResearchAgent.run.mockRejectedValue(new Error('Apollo API down'));

    const report = await salesPipeline.runFullPipeline({});

    expect(report.errors).toHaveLength(1);
    expect(report.errors[0].stage).toBe('Research/Outreach');
  });
});
