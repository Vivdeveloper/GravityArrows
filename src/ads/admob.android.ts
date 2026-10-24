/** Loads the AdMob SDK. Android only: the web build uses admob.ts, which never touches the native module. */
export function loadAdMob() {
  return import('react-native-google-mobile-ads');
}
