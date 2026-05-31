// scripts/seed.js
// Run: node scripts/seed.js
// Simulates a full pipeline run with mock data (no real API calls)

require('dotenv').config();
const logger = require('../src/utils/logger');
const reporting = require('../src/utils/reporting');

const mockLeads = [
  {
    firstName: 'Sarah', lastName: 'Chen', email: 'sarah@nexus.ai',
    title: 'VP of Sales', score: 'Hot', scoreValue: 92,
    company: { name: 'Nexus AI', industry: 'SaaS', employeeCount: 250 },
    painPoints: ['manual prospecting', 'low reply rates'],
    recommendedAngle: 'AI-powered outreach for fast-growing SaaS',
    hubspotContactId: 'hs-mock-001',
  },
  {
    firstName: 'Marcus', lastName: 'Webb', email: 'marcus@cloudcore.io',
    title: 'CEO', score: 'Hot', scoreValue: 88,
    company: { name: 'CloudCore', industry: 'FinTech', employeeCount: 180 },
    painPoints: ['sales cycle too long', 'no pipeline visibility'],
    recommendedAngle: 'Shorten FinTech sales cycles with AI qualification',
    hubspotContactId: 'hs-mock-002',
  },
  {
    firstName: 'Priya', lastName: 'Nair', email: 'priya@finstack.com',
    title: 'Head of Growth', score: 'Warm', scoreValue: 71,
    company: { name: 'Finstack', industry: 'FinTech', employeeCount: 90 },
    painPoints: ['team too small for outbound'],
    recommendedAngle: 'Scale outbound without hiring more SDRs',
    hubspotContactId: 'hs-mock-003',
  },
  {
    firstName: 'James', lastName: 'Okafor', email: 'james@loopify.com',
    title: 'CTO', score: 'Warm', scoreValue: 65,
    company: { name: 'Loopify', industry: 'SaaS', employeeCount: 45 },
    painPoints: ['no sales tooling'],
    recommendedAngle: 'First sales tool for early-stage SaaS',
    hubspotContactId: 'hs-mock-004',
  },
  {
    firstName: 'Lena', lastName: 'Schmidt', email: 'lena@databridge.de',
    title: 'CFO', score: 'Cold', scoreValue: 22,
    company: { name: 'DataBridge', industry: 'Analytics', employeeCount: 30 },
    painPoints: [],
    recommendedAngle: '',
    hubspotContactId: 'hs-mock-005',
  },
];

async function seed() {
  logger.info('Seed: Starting mock pipeline run');

  const hotWarmLeads = mockLeads.filter(l => l.score !== 'Cold');
  logger.info(`Seed: ${mockLeads.length} leads generated, ${hotWarmLeads.length} eligible for outreach`);

  // Simulate outreach
  for (const lead of hotWarmLeads) {
    logger.info(`Seed: Would email → ${lead.firstName} ${lead.lastName} <${lead.email}>`, {
      angle: lead.recommendedAngle,
    });
  }

  // Simulate a reply + qualification
  logger.info('Seed: Simulating reply from sarah@nexus.ai → Interested');
  logger.info('Seed: Simulating meeting booking for sarah@nexus.ai → 2026-06-02 09:00 UTC');

  // Record mock cycle
  reporting.recordCycle({
    leadsFound:      mockLeads.length,
    emailsSent:      hotWarmLeads.length,
    repliesReceived: 2,
    qualified:       1,
    meetingsBooked:  1,
    errors:          [],
  });

  const kpis = reporting.getKPIs();
  console.log('\n📊 Mock KPIs:');
  console.table({
    'Leads Found':      kpis.totals.leadsFound,
    'Emails Sent':      kpis.totals.emailsSent,
    'Replies Received': kpis.totals.repliesReceived,
    'Qualified':        kpis.totals.qualified,
    'Meetings Booked':  kpis.totals.meetingsBooked,
    'Reply Rate':       kpis.rates.replyRate,
    'Meeting Rate':     kpis.rates.meetingRate,
    'Conversion Rate':  kpis.rates.conversionRate,
  });

  logger.info('Seed: Complete ✅');
}

seed().catch(console.error);
