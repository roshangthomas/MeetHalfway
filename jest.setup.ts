import mockAsyncStorage from '@react-native-async-storage/async-storage/jest/async-storage-mock';

jest.mock('@react-native-async-storage/async-storage', () => mockAsyncStorage);

// Expo inlines EXPO_PUBLIC_* variables when code is transformed, so tests would
// otherwise see an empty key and log a configuration error on every import.
// src/config/__tests__/env.test.ts covers the real module.
jest.mock('./src/config/env', () => ({
    GOOGLE_MAPS_API_KEY: 'test-google-maps-api-key',
    readGoogleMapsApiKey: (rawValue: string | undefined) => rawValue?.trim() ?? '',
}));
