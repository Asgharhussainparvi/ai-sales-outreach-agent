// tests/unit/qualificationAgent.test.js
const qualificationAgent = require('../../src/agents/qualificationAgent');
const gmailTool = require('../../src/tools/gmailTool');
const hubspotTool = require('../../src/tools/hubspotTool');

jest.mock('../../src/tools/gmailTool');
jest.mock('../../src/tools/hubspotTool');
jest.mock('openai');

describe('QualificationAgent', () => {
  beforeEach(() => jest.clearAllMocks());

  test('should classify interested reply and return qualified prospect', async () => {
    gmailTool.fetchReplies.mockResolvedValue([
      {
        messageId: 'msg-001',
        threadId: 'thread-001',
        from: 'John Doe <john@acme.com>',
        subject: 'Re: Quick question',
        body: 'Yes, this sounds interesting! Can we hop on a call?',
        snippet: 'Yes, sounds interesting',
      },
    ]);

    gmailTool.markAsRead.mockResolvedValue(true);

    qualificationAgent._qualifyReply = jest.fn().mockResolvedValue({
      intent: 'Interested',
      confidence: 95,
      urgency: 'High',
      summary: 'Prospect wants to schedule a call',
    });

    const qualified = await qualificationAgent.run();

    expect(qualified).toHaveLength(1);
    expect(qualified[0].qualification.intent).toBe('Interested');
    expect(gmailTool.markAsRead).toHaveBeenCalledWith('msg-001');
  });

  test('should send follow-up for NeedsMoreInfo reply', async () => {
    gmailTool.fetchReplies.mockResolvedValue([
      {
        messageId: 'msg-002',
        threadId: 'thread-002',
        from: 'Jane <jane@corp.com>',
        subject: 'Re: Outreach',
        body: 'What exactly does your product do?',
        snippet: 'What does your product do?',
      },
    ]);

    gmailTool.markAsRead.mockResolvedValue(true);
    gmailTool.sendEmail.mockResolvedValue({ messageId: 'fup-001' });

    qualificationAgent._qualifyReply = jest.fn().mockResolvedValue({
      intent: 'NeedsMoreInfo',
      confidence: 80,
      followUpQuestion: 'Great question! Are you currently using any automation tools?',
      urgency: 'Medium',
      summary: 'Needs more context',
    });

    const qualified = await qualificationAgent.run();

    expect(qualified).toHaveLength(0); // Not passed to scheduling
    expect(gmailTool.sendEmail).toHaveBeenCalled();
  });

  test('should update CRM for not interested reply', async () => {
    gmailTool.fetchReplies.mockResolvedValue([
      {
        messageId: 'msg-003',
        threadId: 'thread-003',
        from: 'Bob <bob@nope.com>',
        subject: 'Re: Outreach',
        body: 'Please remove me from your list.',
        snippet: 'Remove me',
      },
    ]);

    gmailTool.markAsRead.mockResolvedValue(true);
    hubspotTool.getContactByEmail.mockResolvedValue({ id: 'hs-999' });
    hubspotTool.updateContact.mockResolvedValue({});

    qualificationAgent._qualifyReply = jest.fn().mockResolvedValue({
      intent: 'NotInterested',
      confidence: 99,
      objection: 'Unsubscribe request',
      urgency: 'Low',
      summary: 'Not interested',
    });

    const qualified = await qualificationAgent.run();

    expect(qualified).toHaveLength(0);
    expect(hubspotTool.updateContact).toHaveBeenCalledWith(
      'hs-999',
      expect.objectContaining({ lead_status: 'Unqualified' })
    );
  });
});
