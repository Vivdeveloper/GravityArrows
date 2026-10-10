const { withAppBuildGradle } = require('expo/config-plugins');

/**
 * Bundles native debug symbols into release builds so Google Play Console
 * (Android vitals → Crashes and ANRs) shows readable native stack traces.
 */
module.exports = function withNativeDebugSymbols(config, { level = 'SYMBOL_TABLE' } = {}) {
  return withAppBuildGradle(config, (cfg) => {
    const gradle = cfg.modResults.contents;
    if (gradle.includes('debugSymbolLevel')) return cfg;
    cfg.modResults.contents = gradle.replace(
      /(buildTypes\s*\{[\s\S]*?release\s*\{)/,
      `$1\n            ndk { debugSymbolLevel '${level}' }`,
    );
    return cfg;
  });
};
