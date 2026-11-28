// https://docs.expo.dev/guides/using-eslint/
module.exports = {
  // Stop config lookup here so a checkout nested inside another project
  // (e.g. a git worktree) does not pick up the parent's config.
  root: true,
  extends: 'expo',
  ignorePatterns: ['/dist/*', '/android/*', '/ios/*', '/coverage/*'],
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
