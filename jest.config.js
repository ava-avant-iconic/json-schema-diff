module.exports = {
  testEnvironment: 'node',
  coverageDirectory: 'coverage',
  collectCoverageFrom: [
    'src/**/*.js',
    '!src/**/*.test.js'
  ],
  testMatch: ['<rootDir>/tests/**/*.test.js'],
  verbose: true,
  transformIgnorePatterns: ['node_modules']
};
