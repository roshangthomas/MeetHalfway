import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * Extends app.json with values that come from the build environment.
 *
 * Android renders react-native-maps with the Google Maps SDK, which reads its key
 * from the manifest at build time. Use an Android-restricted key in
 * GOOGLE_MAPS_ANDROID_API_KEY; local builds fall back to the app's web-service key.
 * iOS uses Apple Maps and needs no key.
 */
const readEnv = (value: string | undefined): string | undefined => {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
};

const androidGoogleMapsApiKey =
  readEnv(process.env.GOOGLE_MAPS_ANDROID_API_KEY) ??
  readEnv(process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY);

export default ({ config }: ConfigContext): ExpoConfig => {
  const { name, slug } = config;
  if (!name || !slug) {
    throw new Error('app.json must define expo.name and expo.slug');
  }

  return {
    ...config,
    name,
    slug,
    android: {
      ...config.android,
      config: {
        ...config.android?.config,
        googleMaps: { apiKey: androidGoogleMapsApiKey },
      },
    },
  };
};
