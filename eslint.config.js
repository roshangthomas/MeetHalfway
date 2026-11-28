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
      // Turned on as errors by the SDK 58 preset (eslint-plugin-react-hooks 7 /
      // React Compiler rules). Existing violations live in screens and components
      // that later remediation workstreams rewrite; set back to 'error' once fixed.
      'react-hooks/refs': 'warn',
      'react-hooks/set-state-in-effect': 'warn',
      'react-hooks/immutability': 'warn',
      'react/no-unescaped-entities': 'warn',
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
