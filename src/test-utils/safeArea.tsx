/** Wraps a test tree in a SafeAreaProvider with fixed phone-sized metrics. */
import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

export const TEST_SAFE_AREA_METRICS = {
    frame: { x: 0, y: 0, width: 402, height: 874 },
    insets: { top: 59, left: 0, right: 0, bottom: 34 },
};

export const withSafeArea = (ui: React.ReactElement) => (
    <SafeAreaProvider initialMetrics={TEST_SAFE_AREA_METRICS}>{ui}</SafeAreaProvider>
);
