import js from '@eslint/js';
import globals from 'globals';

const sharedRules = {
  'no-unused-vars': [
    'error',
    {
      argsIgnorePattern: '^_',
      caughtErrorsIgnorePattern: '^_',
      varsIgnorePattern: '^_',
    },
  ],
};

export default [
  {
    ignores: [
      'coverage/**',
      'dist/**',
      'docs/**',
      'node_modules/**',
      'packages/react/dist/**',
      'packages/react/dist-types/**',
      'testing/accessibility/results/**',
      'testing/backstop/backstop_data/bitmaps_reference/**',
      'testing/backstop/backstop_data/bitmaps_test/**',
      'testing/backstop/backstop_data/ci_report/**',
      'testing/backstop/backstop_data/html_report/**',
      // BackstopJS vendor engine scripts copied into the repo in 9f54978.
      'testing/backstop/backstop_data/engine_scripts/**',
      'testing/nextjs-hydration/.next/**',
      'testing/nextjs-hydration/vendor/**',
      '.release/**',
    ],
  },
  js.configs.recommended,
  {
    files: ['**/*.{js,mjs,cjs,jsx}'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      parserOptions: {
        ecmaFeatures: {
          jsx: true,
        },
      },
      globals: {
        ...globals.browser,
        ...globals.node,
      },
    },
    rules: sharedRules,
  },
  {
    files: [
      '**/*.cjs',
      '**/*.visual.js',
      'babel.config.js',
      'backstop.config.js',
      'jest.config.js',
      'testing/check-dev.js',
      'testing/accessibility/**/*.js',
      'testing/docs-hydration.js',
      'testing/docs-hydration.test.js',
      'testing/docs-hydration-signal.js',
      'testing/docs-hydration-signal.test.js',
      'testing/docs-core-alias.test.js',
      'testing/nextjs-hydration.js',
      'testing/nextjs-hydration.test.js',
    ],
    languageOptions: {
      sourceType: 'commonjs',
    },
  },
  {
    files: [
      '**/*.test.js',
      '**/*.test.jsx',
      'jest.config.js',
      'packages/react/jest.config.cjs',
      'packages/react/jest.setup.cjs',
    ],
    languageOptions: {
      globals: {
        ...globals.jest,
      },
    },
  },
];
