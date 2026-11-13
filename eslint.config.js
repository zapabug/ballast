// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*'],
  },
  {
    // Metro aliases defined in metro.config.js (Breez web files).
    settings: { 'import/core-modules': ['breez-sdk-web/glue', 'breez-sdk-web/storage', 'breez-sdk-web/tree-store'] },
  },
]);
