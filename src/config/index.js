// src/config/index.js
require('dotenv').config();

const config = {
  app: {
    env: process.env.NODE_ENV || 'development',
    port: parseInt(process.env.PORT) || 3000,
    logLevel: process.env.LOG_LEVEL || 'info',
  },

  openai: {
    apiKey: process.env.OPENAI_API_KEY,
    model: process.env.OPENAI_MODEL || 'gpt-4o',
  },

  apollo: {
    apiKey: process.env.APOLLO_API_KEY,
    baseUrl: process.env.APOLLO_BASE_URL || 'https://api.apollo.io/v1',
  },

  linkedin: {
    clientId: process.env.LINKEDIN_CLIENT_ID,
    clientSecret: process.env.LINKEDIN_CLIENT_SECRET,
    accessToken: process.env.LINKEDIN_ACCESS_TOKEN,
  },

  gmail: {
    clientId: process.env.GMAIL_CLIENT_ID,
    clientSecret: process.env.GMAIL_CLIENT_SECRET,
    refreshToken: process.env.GMAIL_REFRESH_TOKEN,
    senderEmail: process.env.GMAIL_SENDER_EMAIL,
  },

  hubspot: {
    apiKey: process.env.HUBSPOT_API_KEY,
    baseUrl: process.env.HUBSPOT_BASE_URL || 'https://api.hubapi.com',
  },

  googleCalendar: {
    calendarId: process.env.GOOGLE_CALENDAR_ID,
    clientId: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    refreshToken: process.env.GOOGLE_REFRESH_TOKEN,
  },

  redis: {
    url: process.env.REDIS_URL || 'redis://localhost:6379',
  },

  sequence: {
    step1DelayDays: parseInt(process.env.SEQUENCE_STEP1_DELAY_DAYS) || 0,
    step2DelayDays: parseInt(process.env.SEQUENCE_STEP2_DELAY_DAYS) || 3,
    step3DelayDays: parseInt(process.env.SEQUENCE_STEP3_DELAY_DAYS) || 7,
  },

  icp: {
    minCompanySize: parseInt(process.env.ICP_MIN_COMPANY_SIZE) || 10,
    maxCompanySize: parseInt(process.env.ICP_MAX_COMPANY_SIZE) || 5000,
    industries: process.env.ICP_INDUSTRIES?.split(',') || ['SaaS', 'FinTech'],
    jobTitles: process.env.ICP_JOB_TITLES?.split(',') || ['CEO', 'CTO', 'Founder'],
  },
};

// Validate critical keys
const required = ['openai.apiKey', 'apollo.apiKey', 'gmail.senderEmail'];
for (const key of required) {
  const parts = key.split('.');
  const val = parts.reduce((obj, k) => obj?.[k], config);
  if (!val) {
    console.warn(`⚠️  Missing config: ${key}`);
  }
}

module.exports = config;
