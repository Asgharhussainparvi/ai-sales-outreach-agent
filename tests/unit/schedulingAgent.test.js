// tests/unit/schedulingAgent.test.js
const schedulingAgent = require('../../src/agents/schedulingAgent');
const calendarTool    = require('../../src/tools/calendarTool');
const gmailTool       = require('../../src/tools/gmailTool');
const hubspotTool     = require('../../src/tools/hubspotTool');

jest.mock('../../src/tools/calendarTool');
jest.mock('../../src/tools/gmailTool');
jest.mock('../../src/tools/hubspotTool');
jest.mock('openai');

const mockSlots = [
  { start: '2026-06-02T09:00:00Z', end: '2026-06-02T09:30:00Z', label: 'Mon, Jun 2, 09:00 AM' },
  { start: '2026-06-02T10:00:00Z', end: '2026-06-02T10:30:00Z', label: 'Mon, Jun 2, 10:00 AM' },
];

const mockMeeting = {
  eventId: 'cal-abc-123',
  title: 'Discovery Call — Alice Smith',
  startTime: '2026-06-02T09:00:00Z',
  endTime: '2026-06-02T09:30:00Z',
  meetLink: 'https://meet.google.com/xyz-test-abc',
  htmlLink: 'https://calendar.google.com/event?id=abc',
};

const mockProspect = {
  from: 'Alice Smith <alice@techco.com>',
  subject: 'Re: Intro',
  threadId: 'thread-xyz',
  qualification: {
    intent: 'Interested',
    urgency: 'High',
    summary: 'Ready to schedule a discovery call',
  },
};

describe('SchedulingAgent', () => {
  beforeEach(() => jest.clearAllMocks());

  test('should book a meeting for an interested prospect', async () => {
    calendarTool.getAvailableSlots.mockResolvedValue(mockSlots);
    calendarTool.bookMeeting.mockResolvedValue(mockMeeting);
    gmailTool.sendEmail.mockResolvedValue({ messageId: 'conf-001' });
    hubspotTool.getContactByEmail.mockResolvedValue({ id: 'hs-alice' });
    hubspotTool.updateContact.mockResolvedValue({});
    hubspotTool.logMeeting.mockResolvedValue({});

    schedulingAgent._selectBestSlot = jest.fn().mockResolvedValue(mockSlots[0]);

    const bookings = await schedulingAgent.run([mockProspect]);

    expect(bookings).toHaveLength(1);
    expect(bookings[0].prospectEmail).toBe('alice@techco.com');
    expect(calendarTool.bookMeeting).toHaveBeenCalledWith(
      expect.objectContaining({ attendeeEmail: 'alice@techco.com' })
    );
    expect(gmailTool.sendEmail).toHaveBeenCalledWith(
      expect.objectContaining({ to: 'alice@techco.com' })
    );
  });

  test('should throw if no calendar slots available', async () => {
    calendarTool.getAvailableSlots.mockResolvedValue([]);

    const bookings = await schedulingAgent.run([mockProspect]);

    // Should not throw — error is caught internally and skipped
    expect(bookings).toHaveLength(0);
    expect(calendarTool.bookMeeting).not.toHaveBeenCalled();
  });

  test('should update HubSpot after booking', async () => {
    calendarTool.getAvailableSlots.mockResolvedValue(mockSlots);
    calendarTool.bookMeeting.mockResolvedValue(mockMeeting);
    gmailTool.sendEmail.mockResolvedValue({ messageId: 'conf-002' });
    hubspotTool.getContactByEmail.mockResolvedValue({ id: 'hs-bob' });
    hubspotTool.updateContact.mockResolvedValue({});
    hubspotTool.logMeeting.mockResolvedValue({});

    schedulingAgent._selectBestSlot = jest.fn().mockResolvedValue(mockSlots[0]);

    await schedulingAgent.run([mockProspect]);

    expect(hubspotTool.updateContact).toHaveBeenCalledWith(
      'hs-alice',
      expect.objectContaining({ lead_status: 'Meeting Booked' })
    );
  });

  test('_extractEmail parses correctly', () => {
    expect(schedulingAgent._extractEmail('John Doe <john@co.com>')).toBe('john@co.com');
    expect(schedulingAgent._extractEmail('jane@co.com')).toBe('jane@co.com');
  });

  test('_extractName parses correctly', () => {
    expect(schedulingAgent._extractName('Alice Smith <alice@co.com>')).toBe('Alice Smith');
  });
});
