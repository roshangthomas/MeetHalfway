// https://docs.expo.dev/guides/using-eslint/
module.exports = {
  extends: 'expo',
  ignorePatterns: ['/dist/*', '/android/*', '/ios/*', '/coverage/*'],
  settings: {
    // Virtual module provided by react-native-dotenv at build time.
    'import/core-modules': ['@env'],
  },
  rules: {
    'no-console': 'error',
  },
  overrides: [
    {
      // The logger is the only place allowed to write to the console.
      files: ['src/utils/logger.ts'],
      rules: { 'no-console': 'off' },
    },
    {
      // Node-side build scripts and config files.
      files: ['scripts/**/*.js', 'plugins/**/*.js', '*.config.js', '.eslintrc.js'],
      env: { node: true },
      rules: { 'no-console': 'off' },
    },
  ],
};
