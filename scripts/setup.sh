#!/usr/bin/env bash
# scripts/setup.sh — First-time project setup

set -e

echo ""
echo "🤖 AI Sales Outreach Agent — Setup"
echo "═══════════════════════════════════"
echo ""

# Check Node.js version
NODE_VERSION=$(node -v 2>/dev/null || echo "not found")
echo "✔ Node.js: $NODE_VERSION"

# Check npm
NPM_VERSION=$(npm -v 2>/dev/null || echo "not found")
echo "✔ npm: $NPM_VERSION"

# Copy env
if [ ! -f .env ]; then
  cp .env.example .env
  echo "✔ .env created from .env.example — please fill in your API keys"
else
  echo "✔ .env already exists"
fi

# Install dependencies
echo ""
echo "📦 Installing dependencies..."
npm install

# Create logs dir
mkdir -p logs
echo "✔ logs/ directory created"

echo ""
echo "✅ Setup complete!"
echo ""
echo "Next steps:"
echo "  1. Edit .env with your API keys"
echo "  2. npm run dev         — start development server"
echo "  3. npm test            — run test suite"
echo "  4. docker-compose up   — run full stack with Redis"
echo ""
