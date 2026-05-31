# AI Sales Outreach Agent System

A production-grade, multi-agent AI system for automated B2B sales outreach — from lead discovery to booked meetings.

---

## Architecture

```
┌─────────────────────────────────────────────────────────┐
│                    AI Sales Pipeline                     │
│                                                         │
│  [Research] → [Outreach] → [Qualify] → [Schedule]      │
│      ↓            ↓           ↓           ↓            │
│   Apollo        Gmail       OpenAI    Google Cal        │
│   LinkedIn     HubSpot     HubSpot     HubSpot          │
└─────────────────────────────────────────────────────────┘
```

### The 4 Agents

| Agent | File | Responsibility |
|-------|------|---------------|
| Lead Research | `src/agents/leadResearchAgent.js` | Find → Enrich → Score leads |
| Outreach | `src/agents/outreachAgent.js` | Generate → Send → Track emails |
| Qualification | `src/agents/qualificationAgent.js` | Fetch → Classify → Route replies |
| Scheduling | `src/agents/schedulingAgent.js` | Check slots → Book → Confirm |

---

## Project Structure

```
ai-sales-outreach-agent/
├── src/
│   ├── index.js                    Entry point + cron scheduler
│   ├── config/index.js             Central configuration
│   ├── agents/
│   │   ├── leadResearchAgent.js
│   │   ├── outreachAgent.js
│   │   ├── qualificationAgent.js
│   │   └── schedulingAgent.js
│   ├── tools/
│   │   ├── apolloTool.js           Apollo.io API wrapper
│   │   ├── linkedinTool.js         LinkedIn API wrapper
│   │   ├── gmailTool.js            Gmail send/receive wrapper
│   │   ├── hubspotTool.js          HubSpot CRM wrapper
│   │   ├── calendarTool.js         Google Calendar wrapper
│   │   └── openaiTool.js           OpenAI API wrapper
│   ├── workflows/
│   │   └── salesPipeline.js        Orchestrates full pipeline
│   ├── api/
│   │   └── server.js               Express REST API
│   ├── workers/
│   │   └── pipelineWorker.js       Bull queue workers
│   ├── middleware/
│   │   ├── auth.js                 API key auth
│   │   ├── errorHandler.js         Global error handler
│   │   └── requestLogger.js        HTTP request logging
│   └── utils/
│       ├── logger.js               Winston logger
│       ├── queue.js                Bull/Redis queue helpers
│       ├── retry.js                Retry + rate limiting
│       ├── validator.js            Joi schema validation
│       └── reporting.js            KPI aggregation
├── tests/
│   ├── unit/
│   │   ├── leadResearchAgent.test.js
│   │   ├── outreachAgent.test.js
│   │   ├── qualificationAgent.test.js
│   │   ├── schedulingAgent.test.js
│   │   └── tools.test.js
│   └── integration/
│       ├── pipeline.test.js
│       └── api.test.js
├── frontend/
│   └── dashboard.html              Live monitoring dashboard
├── scripts/
│   ├── setup.sh                    First-time setup script
│   └── seed.js                     Mock data seed (no real API calls)
├── .env.example                    Environment variable template
├── Dockerfile
├── docker-compose.yml
└── jest.config.js
```

---

## Quick Start

### 1. Install & Configure

```bash
# Clone & setup
git clone <your-repo>
cd ai-sales-outreach-agent
bash scripts/setup.sh

# Fill in API keys
nano .env
```

### 2. Run Locally

```bash
# Development (with auto-reload)
npm run dev

# Test with mock data (no API keys needed)
node scripts/seed.js

# Run tests
npm test
```

### 3. Docker (Full Stack)

```bash
# Starts: API server + Worker + Redis + Frontend
docker-compose up -d

# View logs
docker-compose logs -f api
```

---

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/health` | Health check |
| `POST` | `/api/pipeline/run` | Run full pipeline |
| `POST` | `/api/pipeline/qualify` | Run qualification cycle |
| `POST` | `/api/pipeline/followups` | Process follow-up emails |
| `GET` | `/api/metrics` | Live metrics (HubSpot + local) |
| `GET` | `/api/metrics/kpis` | KPI summary |
| `GET` | `/api/metrics/history` | Cycle history |
| `GET` | `/api/queues` | Queue job stats |
| `POST` | `/api/webhook/gmail` | Gmail push webhook |

All `/api/*` routes require `X-API-Key` header (set `INTERNAL_API_KEY` in `.env`).

---

## Cron Schedule

| Schedule | Action |
|----------|--------|
| Every 15 min | Qualification cycle (check for replies) |
| Mon–Fri 9 AM | Follow-up email cycle |
| Monday 8 AM | Full pipeline run |

---

## Environment Variables

See `.env.example` for all required variables.

**Required:**
- `OPENAI_API_KEY`
- `APOLLO_API_KEY`
- `GMAIL_CLIENT_ID`, `GMAIL_CLIENT_SECRET`, `GMAIL_REFRESH_TOKEN`, `GMAIL_SENDER_EMAIL`
- `HUBSPOT_API_KEY`
- `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REFRESH_TOKEN`

**Optional:**
- `LINKEDIN_ACCESS_TOKEN` (Apollo is primary source; LinkedIn adds enrichment)
- `REDIS_URL` (defaults to `redis://localhost:6379`)
- `INTERNAL_API_KEY` (skipped in development mode)

---

## Success Metrics

| KPI | Formula |
|-----|---------|
| Reply Rate | Replies ÷ Emails Sent |
| Meeting Rate | Meetings ÷ Replies |
| Qualified Rate | Qualified ÷ Replies |
| Conversion Rate | Meetings ÷ Leads Found |

---

## Testing

```bash
npm test                    # All tests
npm run test:unit           # Unit tests only
npm run test:integration    # Integration tests only
npm test -- --coverage      # With coverage report
```

Coverage thresholds: 80% lines/functions, 70% branches.
