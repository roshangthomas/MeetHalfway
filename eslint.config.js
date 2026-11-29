// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*', 'android/*', 'ios/*', 'coverage/*'],
  },
  {
    rules: {
      'no-console': 'error',
    },
  },
  {
    // The logger is the only place allowed to write to the console.
    files: ['src/utils/logger.ts'],
    rules: { 'no-console': 'off' },
  },
  {
    // Node-side config files and config plugins (CommonJS).
    files: ['*.config.js', 'plugins/**/*.js'],
    languageOptions: { sourceType: 'commonjs' },
    rules: { 'no-console': 'off' },
  },
]);
