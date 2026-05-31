// jest.config.js
module.exports = {
  testEnvironment: 'node',
  testMatch: [
    '**/tests/**/*.test.js',
  ],
  collectCoverageFrom: [
    'src/**/*.js',
    '!src/index.js',         // Entry point — covered by integration
    '!src/workers/**',       // Workers — covered separately
  ],
  coverageThresholds: {
    global: {
      branches:   70,
      functions:  80,
      lines:      80,
      statements: 80,
    },
  },
  testTimeout: 15000,
  setupFilesAfterFramework: [],
  verbose: true,
};
