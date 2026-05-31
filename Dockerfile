# ── Stage 1: Base ──────────────────────────────────────
FROM node:20-alpine AS base
WORKDIR /app

# Install dependencies only
COPY package*.json ./
RUN npm ci --only=production

# ── Stage 2: Development ───────────────────────────────
FROM base AS development
RUN npm install --save-dev
COPY . .
CMD ["npm", "run", "dev"]

# ── Stage 3: Production ────────────────────────────────
FROM base AS production
COPY src/ ./src/

# Create logs directory
RUN mkdir -p logs

# Non-root user for security
RUN addgroup -S appgroup && adduser -S appuser -G appgroup
USER appuser

EXPOSE 3000
ENV NODE_ENV=production

CMD ["node", "src/index.js"]
