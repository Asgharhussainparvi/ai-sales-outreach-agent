// src/utils/validator.js
const Joi = require('joi');

// ─── Lead Schema ───────────────────────────────────────
const leadSchema = Joi.object({
  firstName: Joi.string().min(1).max(100).required(),
  lastName:  Joi.string().min(1).max(100).required(),
  email:     Joi.string().email().required(),
  title:     Joi.string().max(200).optional(),
  linkedinUrl: Joi.string().uri().optional().allow('', null),
  company: Joi.object({
    name:          Joi.string().max(200).optional(),
    website:       Joi.string().uri().optional().allow('', null),
    industry:      Joi.string().max(100).optional(),
    employeeCount: Joi.number().integer().min(0).optional(),
    revenue:       Joi.alternatives().try(Joi.string(), Joi.number()).optional(),
    technologies:  Joi.array().items(Joi.string()).optional(),
    location:      Joi.string().optional(),
  }).optional(),
  score:      Joi.string().valid('Hot', 'Warm', 'Cold').optional(),
  scoreValue: Joi.number().min(0).max(100).optional(),
  painPoints: Joi.array().items(Joi.string()).optional(),
  recommendedAngle: Joi.string().max(500).optional(),
});

// ─── Pipeline Filters Schema ───────────────────────────
const filtersSchema = Joi.object({
  jobTitles:   Joi.array().items(Joi.string()).optional(),
  industries:  Joi.array().items(Joi.string()).optional(),
  minSize:     Joi.number().integer().min(1).optional(),
  maxSize:     Joi.number().integer().min(1).optional(),
  domains:     Joi.array().items(Joi.string()).optional(),
  limit:       Joi.number().integer().min(1).max(500).optional(),
  keywords:    Joi.string().max(200).optional(),
});

// ─── Email Options Schema ──────────────────────────────
const emailSchema = Joi.object({
  to:       Joi.string().email().required(),
  subject:  Joi.string().min(1).max(255).required(),
  body:     Joi.string().min(1).required(),
  threadId: Joi.string().optional().allow(null),
});

// ─── Meeting Schema ────────────────────────────────────
const meetingSchema = Joi.object({
  title:          Joi.string().min(1).max(255).required(),
  startTime:      Joi.string().isoDate().required(),
  endTime:        Joi.string().isoDate().required(),
  attendeeEmail:  Joi.string().email().required(),
  description:    Joi.string().max(2000).optional().allow(''),
});

// ─── Validation helper ─────────────────────────────────
function validate(schema, data, label = 'data') {
  const { error, value } = schema.validate(data, { abortEarly: false });
  if (error) {
    const messages = error.details.map((d) => d.message).join('; ');
    throw new Error(`Validation failed for ${label}: ${messages}`);
  }
  return value;
}

module.exports = {
  validateLead:    (data) => validate(leadSchema, data, 'lead'),
  validateFilters: (data) => validate(filtersSchema, data, 'filters'),
  validateEmail:   (data) => validate(emailSchema, data, 'email'),
  validateMeeting: (data) => validate(meetingSchema, data, 'meeting'),
  leadSchema,
  filtersSchema,
  emailSchema,
  meetingSchema,
};
