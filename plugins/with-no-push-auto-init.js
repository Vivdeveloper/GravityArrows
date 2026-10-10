const { AndroidConfig, withAndroidManifest } = require('expo/config-plugins');

/**
 * expo-notifications bundles Firebase Cloud Messaging, which registers the device for push
 * on every launch. Gravity Arrows only uses local reminders (see docs/notifications.md), so
 * turn that off: no push token is created and nothing is sent for it.
 */
module.exports = function withNoPushAutoInit(config) {
  return withAndroidManifest(config, (cfg) => {
    const app = AndroidConfig.Manifest.getMainApplicationOrThrow(cfg.modResults);
    AndroidConfig.Manifest.addMetaDataItemToMainApplication(app, 'firebase_messaging_auto_init_enabled', 'false');
    return cfg;
  });
};
