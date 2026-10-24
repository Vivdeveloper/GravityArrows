/**
 * app.json holds the config; this only adds settings that depend on the EAS profile.
 * See docs/play-store.md → App size and docs/firebase.md.
 */
/**
 * AdMob App ID for Android (AdMob console → App settings). This is Google's sample ID, which only
 * serves test ads: replace it with yours before releasing with ads on. See docs/ads.md.
 */
const ADMOB_ANDROID_APP_ID = 'ca-app-pub-3940256099942544~3347511713';

module.exports = ({ config }) => {
  // eas.json → build.preview.env sets APP_VARIANT=preview.
  const preview = process.env.APP_VARIANT === 'preview';
  return {
    ...config,
    // Read by src/telemetry/firebase.ts: test builds must not send data to the live Firebase project.
    extra: { ...config.extra, appVariant: preview ? 'preview' : 'production' },
    plugins: [
      ...config.plugins,
      ['react-native-google-mobile-ads', { androidAppId: ADMOB_ANDROID_APP_ID }],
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
