// tests/integration/api.test.js
const request = require('supertest');
const app     = require('../../src/api/server');
const salesPipeline = require('../../src/workflows/salesPipeline');
const reporting     = require('../../src/utils/reporting');

jest.mock('../../src/workflows/salesPipeline');
jest.mock('../../src/utils/reporting');
jest.mock('../../src/utils/queue');
jest.mock('../../src/tools/hubspotTool');

// Bypass API key in test
process.env.NODE_ENV = 'development';

describe('API Routes', () => {
  beforeEach(() => jest.clearAllMocks());

  // ─── Health ─────────────────────────────────────────
  describe('GET /health', () => {
    test('returns 200 with status ok', async () => {
      const res = await request(app).get('/health');
      expect(res.status).toBe(200);
      expect(res.body.status).toBe('ok');
      expect(res.body.timestamp).toBeDefined();
    });
  });

  // ─── Pipeline ────────────────────────────────────────
  describe('POST /api/pipeline/run', () => {
    test('runs pipeline and returns report', async () => {
      const mockReport = {
        leadsFound: 10, emailsSent: 8, qualified: 3, meetingsBooked: 2, errors: [],
      };
      salesPipeline.runFullPipeline.mockResolvedValue(mockReport);
      reporting.recordCycle.mockReturnValue(undefined);

      const res = await request(app).post('/api/pipeline/run').send({});
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.report.leadsFound).toBe(10);
    });

    test('returns 500 on pipeline error', async () => {
      salesPipeline.runFullPipeline.mockRejectedValue(new Error('Apollo down'));

      const res = await request(app).post('/api/pipeline/run').send({});
      expect(res.status).toBe(500);
      expect(res.body.success).toBe(false);
      expect(res.body.error.message).toBe('Apollo down');
    });
  });

  describe('POST /api/pipeline/qualify', () => {
    test('runs qualification and returns bookings', async () => {
      const mockBookings = [{ prospectEmail: 'test@co.com', prospectName: 'Test User' }];
      salesPipeline.runQualificationCycle.mockResolvedValue(mockBookings);

      const res = await request(app).post('/api/pipeline/qualify');
      expect(res.status).toBe(200);
      expect(res.body.meetingsBooked).toBe(1);
    });
  });

  describe('POST /api/pipeline/followups', () => {
    test('triggers follow-ups successfully', async () => {
      salesPipeline.runFollowUpCycle.mockResolvedValue(undefined);

      const res = await request(app).post('/api/pipeline/followups');
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });
  });

  // ─── Metrics ─────────────────────────────────────────
  describe('GET /api/metrics/kpis', () => {
    test('returns KPI data', async () => {
      reporting.getKPIs.mockReturnValue({
        totals: { leadsFound: 50, emailsSent: 40, meetingsBooked: 5 },
        rates: { replyRate: '15.0%', meetingRate: '33.3%' },
        cycleCount: 3,
      });

      const res = await request(app).get('/api/metrics/kpis');
      expect(res.status).toBe(200);
      expect(res.body.kpis.rates.replyRate).toBe('15.0%');
    });
  });

  // ─── 404 ─────────────────────────────────────────────
  describe('Unknown routes', () => {
    test('returns 404', async () => {
      const res = await request(app).get('/api/does-not-exist');
      expect(res.status).toBe(404);
    });
  });
});
