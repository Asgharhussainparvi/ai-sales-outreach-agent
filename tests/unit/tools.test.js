// tests/unit/tools.test.js
const { validateLead, validateEmail, validateMeeting, validateFilters } = require('../../src/utils/validator');
const { withRetry, sleep } = require('../../src/utils/retry');
const reporting = require('../../src/utils/reporting');

// ─── Validator Tests ───────────────────────────────────
describe('Validator', () => {
  describe('validateLead', () => {
    test('passes valid lead', () => {
      const result = validateLead({
        firstName: 'Alice',
        lastName: 'Smith',
        email: 'alice@example.com',
        title: 'CEO',
        company: { name: 'Acme', industry: 'SaaS', employeeCount: 200 },
      });
      expect(result.email).toBe('alice@example.com');
    });

    test('throws on missing required fields', () => {
      expect(() => validateLead({ firstName: 'Alice' })).toThrow('Validation failed');
    });

    test('throws on invalid email', () => {
      expect(() =>
        validateLead({ firstName: 'A', lastName: 'B', email: 'not-an-email' })
      ).toThrow();
    });
  });

  describe('validateEmail', () => {
    test('passes valid email options', () => {
      const result = validateEmail({
        to: 'bob@corp.com',
        subject: 'Hello Bob',
        body: '<p>Hi</p>',
      });
      expect(result.to).toBe('bob@corp.com');
    });

    test('throws on missing body', () => {
      expect(() =>
        validateEmail({ to: 'bob@corp.com', subject: 'Hi' })
      ).toThrow('Validation failed');
    });
  });

  describe('validateMeeting', () => {
    test('passes valid meeting', () => {
      const result = validateMeeting({
        title: 'Discovery Call',
        startTime: '2026-06-01T09:00:00Z',
        endTime: '2026-06-01T09:30:00Z',
        attendeeEmail: 'prospect@co.com',
      });
      expect(result.title).toBe('Discovery Call');
    });

    test('throws on invalid date', () => {
      expect(() =>
        validateMeeting({
          title: 'Call',
          startTime: 'not-a-date',
          endTime: '2026-06-01T09:30:00Z',
          attendeeEmail: 'x@co.com',
        })
      ).toThrow();
    });
  });

  describe('validateFilters', () => {
    test('passes empty filters', () => {
      expect(() => validateFilters({})).not.toThrow();
    });

    test('passes full filters', () => {
      const result = validateFilters({
        jobTitles: ['CEO', 'CTO'],
        industries: ['SaaS'],
        minSize: 10,
        maxSize: 1000,
        limit: 50,
      });
      expect(result.limit).toBe(50);
    });
  });
});

// ─── Retry Tests ───────────────────────────────────────
describe('withRetry', () => {
  test('resolves on first success', async () => {
    const fn = jest.fn().mockResolvedValue('ok');
    const result = await withRetry(fn, { maxAttempts: 3, baseDelayMs: 10 });
    expect(result).toBe('ok');
    expect(fn).toHaveBeenCalledTimes(1);
  });

  test('retries on failure and eventually resolves', async () => {
    const fn = jest.fn()
      .mockRejectedValueOnce(new Error('fail 1'))
      .mockRejectedValueOnce(new Error('fail 2'))
      .mockResolvedValue('success');

    const result = await withRetry(fn, { maxAttempts: 3, baseDelayMs: 10 });
    expect(result).toBe('success');
    expect(fn).toHaveBeenCalledTimes(3);
  });

  test('throws after max attempts', async () => {
    const fn = jest.fn().mockRejectedValue(new Error('always fails'));
    await expect(
      withRetry(fn, { maxAttempts: 2, baseDelayMs: 10 })
    ).rejects.toThrow('always fails');
    expect(fn).toHaveBeenCalledTimes(2);
  });
});

// ─── Reporting Tests ───────────────────────────────────
describe('ReportingService', () => {
  beforeEach(() => reporting.reset());

  test('recordCycle accumulates totals', () => {
    reporting.recordCycle({ leadsFound: 10, emailsSent: 8, repliesReceived: 2, qualified: 1, meetingsBooked: 1 });
    reporting.recordCycle({ leadsFound: 5, emailsSent: 4, repliesReceived: 1, qualified: 1, meetingsBooked: 0 });

    const kpis = reporting.getKPIs();
    expect(kpis.totals.leadsFound).toBe(15);
    expect(kpis.totals.emailsSent).toBe(12);
    expect(kpis.totals.meetingsBooked).toBe(1);
  });

  test('getKPIs computes rates correctly', () => {
    reporting.recordCycle({ leadsFound: 100, emailsSent: 100, repliesReceived: 20, qualified: 10, meetingsBooked: 5 });

    const kpis = reporting.getKPIs();
    expect(kpis.rates.replyRate).toBe('20.0%');
    expect(kpis.rates.meetingRate).toBe('25.0%');
  });

  test('returns zero rates when no emails sent', () => {
    const kpis = reporting.getKPIs();
    expect(kpis.rates.replyRate).toBe('0%');
    expect(kpis.rates.meetingRate).toBe('0%');
  });

  test('getCycleHistory returns all cycles', () => {
    reporting.recordCycle({ leadsFound: 5, emailsSent: 3, repliesReceived: 1, qualified: 1, meetingsBooked: 1 });
    reporting.recordCycle({ leadsFound: 8, emailsSent: 6, repliesReceived: 2, qualified: 2, meetingsBooked: 2 });

    const history = reporting.getCycleHistory();
    expect(history).toHaveLength(2);
  });
});
