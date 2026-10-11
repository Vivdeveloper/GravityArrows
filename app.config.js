/**
 * app.json holds the config; this only adds settings that depend on the EAS profile.
 * See docs/play-store.md → App size and docs/firebase.md.
 */
module.exports = ({ config }) => {
  // eas.json → build.preview.env sets APP_VARIANT=preview.
  const preview = process.env.APP_VARIANT === 'preview';
  return {
    ...config,
    // Read by src/telemetry/firebase.ts: test builds must not send data to the live Firebase project.
    extra: { ...config.extra, appVariant: preview ? 'preview' : 'production' },
    plugins: [
      ...config.plugins,
      [
        'expo-build-properties',
        {
          android: {
            // Strip unused Java code and resources from release builds.
            enableMinifyInReleaseBuilds: true,
            enableShrinkResourcesInReleaseBuilds: true,
            // The installable test APK only needs modern 64-bit phones, with compressed native
            // libraries. The Play Store .aab keeps every architecture; Google Play sends each
            // phone only its own, so store downloads stay small anyway.
            ...(preview ? { buildArchs: ['arm64-v8a'], useLegacyPackaging: true } : {}),
          },
        },
      ],
    ],
  };
};
