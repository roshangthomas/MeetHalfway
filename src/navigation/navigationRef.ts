import { createNavigationContainerRef } from '@react-navigation/native';
import type { RootStackParamList } from '../types';

/** The app's NavigationContainer ref, for code outside screens (e.g. ErrorBoundary). */
export const navigationRef = createNavigationContainerRef<RootStackParamList>();

/** Replaces the whole stack with a fresh Home. Returns false when no navigator is mounted. */
export function resetToHome(): boolean {
    if (!navigationRef.isReady()) return false;
    navigationRef.reset({ index: 0, routes: [{ name: 'Home' }] });
    return true;
}
