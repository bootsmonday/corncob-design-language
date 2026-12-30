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
    // Dist files import each other with .js. Keep resolving that form in Jest
    // if a source file still uses the compiled specifier.
    '^(\\.{1,2}/.*)\\.js$': '$1',
  },
};
