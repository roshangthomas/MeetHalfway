import React, { useState, useCallback } from 'react';
import { StyleSheet } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { BottomSheetModalProvider } from '@gorhom/bottom-sheet';
import { ErrorBoundary } from './src/components/ErrorBoundary';
import { OfflineNotice } from './src/components/OfflineNotice';
import { RootStackParamList } from './src/types';
import { ResultsScreen } from './src/screens/ResultsScreen';
import { RestaurantDetailScreen } from './src/screens/RestaurantDetailScreen';
import { NoResultsScreen } from './src/screens/NoResultsScreen';
import { LocationPermissionScreen } from './src/screens/LocationPermissionScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { ChangeLocationScreen } from './src/screens/ChangeLocationScreen';
import { AnimatedSplash } from './src/components/AnimatedSplash';
import { QueryProvider } from './src/providers/QueryProvider';
import { SavedPlacesProvider } from './src/providers/SavedPlacesProvider';
import { logger } from './src/utils/logger';
import { navigationRef } from './src/navigation/navigationRef';

// Keep the native splash screen up until the navigator has rendered. This must
// run at module scope, before the first render, or the splash can hide early.
SplashScreen.preventAutoHideAsync().catch((error: unknown) => {
  logger.warn('Splash screen preparation error:', error);
});

const SPLASH_ANIMATION_DURATION_MS = 500;

const Stack = createNativeStackNavigator<RootStackParamList>();

/** Home and Results run their map edge to edge with their own floating controls. */
const MAP_SCREEN_OPTIONS = { headerShown: false } as const;

/**
 * Gesture handling must wrap the whole app, so this is the outermost view.
 * Bottom-sheet modals render in a portal at the end of BottomSheetModalProvider,
 * so their content sees only the contexts above it here (safe area), not the
 * navigation or query providers: pass data and callbacks to sheets as props.
 */
function RootProviders({ children }: { children: React.ReactNode }) {
  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <BottomSheetModalProvider>{children}</BottomSheetModalProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

export default function App() {
  const [showSplash, setShowSplash] = useState(true);

  const handleNavigationReady = useCallback(async () => {
    try {
      await SplashScreen.hideAsync();
    } catch (error) {
      logger.warn('Failed to hide splash screen:', error);
    }
  }, []);

  const handleSplashFinish = useCallback(() => {
    setShowSplash(false);
  }, []);

  return (
    <RootProviders>
      <StatusBar style="dark" />
      <QueryProvider>
        <SavedPlacesProvider>
          <NavigationContainer ref={navigationRef} onReady={handleNavigationReady}>
            <ErrorBoundary>
              <OfflineNotice />
              <Stack.Navigator>
                <Stack.Screen
                  name="Home"
                  component={HomeScreen}
                  options={MAP_SCREEN_OPTIONS}
                />
                <Stack.Screen
                  name="ChangeLocation"
                  component={ChangeLocationScreen}
                  options={{
                    title: 'Change Location',
                    headerBackTitle: 'Home',
                  }}
                />
                <Stack.Screen
                  name="LocationPermission"
                  component={LocationPermissionScreen}
                  options={{
                    title: 'Location Access',
                    headerBackVisible: false,
                    gestureEnabled: false,
                  }}
                />
                <Stack.Screen
                  name="Results"
                  component={ResultsScreen}
                  options={MAP_SCREEN_OPTIONS}
                />
                <Stack.Screen
                  name="RestaurantDetail"
                  component={RestaurantDetailScreen}
                  options={({ route }) => ({ title: route.params.restaurant.name })}
                />
                <Stack.Screen
                  name="NoResults"
                  component={NoResultsScreen}
                  options={{ title: 'No Results', headerBackVisible: false }}
                />
              </Stack.Navigator>
            </ErrorBoundary>
          </NavigationContainer>
        </SavedPlacesProvider>

        {showSplash && (
          <AnimatedSplash
            message="Getting everything ready..."
            onAnimationFinish={handleSplashFinish}
            duration={SPLASH_ANIMATION_DURATION_MS}
          />
        )}
      </QueryProvider>
    </RootProviders>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
