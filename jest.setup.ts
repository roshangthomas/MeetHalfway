import mockAsyncStorage from '@react-native-async-storage/async-storage/jest/async-storage-mock';
import 'react-native-gesture-handler/jestSetup';

jest.mock('@react-native-async-storage/async-storage', () => mockAsyncStorage);

// Expo inlines EXPO_PUBLIC_* variables when code is transformed, so tests would
// otherwise see an empty key and log a configuration error on every import.
// src/config/__tests__/env.test.ts covers the real module.
jest.mock('./src/config/env', () => ({
    GOOGLE_MAPS_API_KEY: 'test-google-maps-api-key',
    readGoogleMapsApiKey: (rawValue: string | undefined) => rawValue?.trim() ?? '',
}));

// The library's own test double: sheets render their children inline and the
// imperative methods (present, snapToIndex, ...) are no-ops. The mock is CommonJS
// with a `default` key, so mark it as an ES module for default imports.
jest.mock('@gorhom/bottom-sheet', () => ({
    __esModule: true,
    ...jest.requireActual('@gorhom/bottom-sheet/mock'),
}));

// Worklets' own test double. Reanimated runs its web implementation in Jest (see
// jest.resolver.js) on top of it, and gesture-handler can install its UI-runtime
// bindings against it instead of throwing on a missing native runtime.
jest.mock('react-native-worklets', () => jest.requireActual('react-native-worklets/src/mock'));

// react-native-maps is mocked by __mocks__/react-native-maps.tsx (picked up
// automatically); gesture-handler's native module is mocked by its jestSetup.
