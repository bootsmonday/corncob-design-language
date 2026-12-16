const path = require('path');

module.exports = {
  rootDir: __dirname,
  testEnvironment: '@happy-dom/jest-environment',
  testMatch: ['**/?(*.)+(spec|test).[jt]s?(x)'],
  transform: {
    '^.+\\.[jt]sx?$': [
      'babel-jest',
      { configFile: path.resolve(__dirname, '../../babel.config.js') },
    ],
  },
  setupFilesAfterEnv: ['<rootDir>/jest.setup.cjs'],
  moduleNameMapper: {
    '^@bootsmonday/corncob-design-language$': '<rootDir>/../../src/index.js',
    '\\.(css|less|scss|sass)$': 'identity-obj-proxy',
    // Source files are .jsx but import each other with the .js extension that the build emits.
    '^(\\.{1,2}/.*)\\.js$': '$1',
  },
};
