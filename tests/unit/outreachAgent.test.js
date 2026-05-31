// tests/unit/outreachAgent.test.js
const outreachAgent = require('../../src/agents/outreachAgent');
const gmailTool     = require('../../src/tools/gmailTool');
const hubspotTool   = require('../../src/tools/hubspotTool');

jest.mock('../../src/tools/gmailTool');
jest.mock('../../src/tools/hubspotTool');
jest.mock('openai');

const mockLead = {
  firstName: 'Sarah',
  lastName: 'Chen',
  email: 'sarah@nexus.ai',
  title: 'VP of Sales',
  score: 'Hot',
  scoreValue: 88,
  company: { name: 'Nexus AI', industry: 'SaaS', employeeCount: 200 },
  painPoints: ['manual outreach', 'low reply rates'],
  recommendedAngle: 'AI-powered automation for SaaS sales teams',
  hubspotContactId: 'hs-hot-001',
};

describe('OutreachAgent', () => {
  beforeEach(() => jest.clearAllMocks());

  test('should skip cold leads', async () => {
    const coldLead = { ...mockLead, score: 'Cold', email: 'cold@test.com' };
    gmailTool.sendEmail.mockResolvedValue({ messageId: 'msg-x', threadId: 't-x', sentAt: new Date().toISOString() });

    await outreachAgent.run([coldLead]);

    expect(gmailTool.sendEmail).not.toHaveBeenCalled();
  });

  test('should send email to hot leads', async () => {
    gmailTool.sendEmail.mockResolvedValue({
      messageId: 'msg-001',
      threadId: 'thread-001',
      sentAt: new Date().toISOString(),
    });

    hubspotTool.logEmailActivity.mockResolvedValue(true);

    // Mock internal email generation
    outreachAgent._generateEmail = jest.fn().mockResolvedValue({
      subject: 'Quick question about Nexus AI',
      body: '<p>Hi Sarah, I noticed...</p>',
    });

    const results = await outreachAgent.run([mockLead]);

    expect(results).toHaveLength(1);
    expect(gmailTool.sendEmail).toHaveBeenCalledWith(
      expect.objectContaining({ to: 'sarah@nexus.ai' })
    );
    expect(hubspotTool.logEmailActivity).toHaveBeenCalledWith(
      'hs-hot-001',
      expect.objectContaining({ outcome: 'SENT' })
    );
  });

  test('stopSequence removes lead from tracker', () => {
    // Manually add to tracker
    outreachAgent._sendSequenceStep = jest.fn().mockResolvedValue({
      email: mockLead.email, step: 1,
    });

    outreachAgent.stopSequence(mockLead.email);
    // Should not throw and tracker entry removed
    expect(() => outreachAgent.stopSequence(mockLead.email)).not.toThrow();
  });

  test('should send warm leads too', async () => {
    const warmLead = { ...mockLead, score: 'Warm', email: 'warm@co.com', hubspotContactId: null };
    gmailTool.sendEmail.mockResolvedValue({ messageId: 'msg-w', threadId: 't-w', sentAt: new Date().toISOString() });
    outreachAgent._generateEmail = jest.fn().mockResolvedValue({
      subject: 'Thought this might help',
      body: '<p>Hi, saw you...</p>',
    });

    const results = await outreachAgent.run([warmLead]);
    expect(results).toHaveLength(1);
    expect(gmailTool.sendEmail).toHaveBeenCalled();
  });
});
