module.exports = function (api) {
  api.cache(true);
  return {
    // Breez's web glue uses `import.meta.url`; Metro needs it transformed (docs/01 ARC-02).
    presets: [["babel-preset-expo", { transformImportMeta: true }]],
  };
};
