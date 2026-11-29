# Future Enhancements & Performance Improvements

> **Reviewed 2026-11-29 against the 2026-11 remediation:** the Expo SDK 58 upgrade, the Places API (New) migration and the map-first redesign. The plan is in [docs/superpowers/plans/2026-11-28-meethalfway-remediation.md](docs/superpowers/plans/2026-11-28-meethalfway-remediation.md).
>
> Each item now starts with a **Status** line. Every item keeps its original proposal for reference, but the proposal code predates the remediation: `@env`, direct axios calls, 9999 sentinels and `console.*` are all gone from the app. Follow the current code and [TECHNICAL_DOCUMENTATION.md](TECHNICAL_DOCUMENTATION.md), not those snippets. Adding a dependency still needs approval (see `CLAUDE.md`).

This document outlines planned enhancements and performance optimizations for MeetHalfway, along with implementation strategies for each.

---

## Table of Contents

- [High Priority](#high-priority)
  - [1. Distance Matrix API Integration](#1-distance-matrix-api-integration) — done
  - [2. API Response Caching](#2-api-response-caching) — done (in the API client)
  - [3. Image Caching & Optimization](#3-image-caching--optimization) — mostly done
  - [4. Consolidate API Client](#4-consolidate-api-client) — done
- [Medium Priority](#medium-priority)
  - [5. Skeleton Loading States](#5-skeleton-loading-states) — open
  - [6. Lazy Load Screens](#6-lazy-load-screens) — open
  - [7. Global State Management](#7-global-state-management) — open
  - [8. Map Marker Clustering](#8-map-marker-clustering) — open
  - [9. Request Cancellation](#9-request-cancellation) — done
- [Lower Priority](#lower-priority)
  - [10. Dark Mode Support](#10-dark-mode-support) — open
  - [11. Offline Mode](#11-offline-mode) — open
  - [12. Group Meetups](#12-group-meetups) — done (up to 4 people)
  - [13. Real-Time Traffic](#13-real-time-traffic) — open
  - [14. User Accounts & Favorites](#14-user-accounts--favorites) — partly done (local saved places)
  - [15. Venue Reservations](#15-venue-reservations) — open
- [Technical Debt](#technical-debt)
  - [16. TypeScript Strict Mode](#16-typescript-strict-mode) — open
  - [17. Testing Infrastructure](#17-testing-infrastructure) — done
  - [18. Performance Monitoring](#18-performance-monitoring) — open
- [Found in the 2026-11 review](#found-in-the-2026-11-review)

---

## High Priority

### 1. Distance Matrix API Integration

**Status: Done (2026-11).** `src/services/distanceMatrix.ts` `getBatchTravelInfo(origins, venues, mode, { signal, onProgress })` works like this:

- It takes all 2–4 participants as origins.
- Each request carries `min(25, floor(100 / origins))` destinations, so no request exceeds 100 elements.
- Batches run in parallel and report progress.
- A failed element or batch yields `null` travel, never the 9999 sentinel used below, and those venues rank last.

The search trims candidates to the nearest 40 before calling it. Directions is used only for the two-person midpoint.

**Original problem (before 2026-11):**
The app makes sequential API calls to get travel times for each venue. For 20 venues, this means ~40 individual Directions API requests (one from each user's location to each venue).

**Solution:**
Use Google's Distance Matrix API which can calculate travel times for multiple origin-destination pairs in a single request.

**Implementation:**

```typescript
// src/services/distanceMatrix.ts

import axios from 'axios';
import { GOOGLE_MAPS_API_KEY } from '@env';
import { Location, TravelMode } from '../types';

interface DistanceMatrixResult {
  venueId: string;
  travelTimeA: number;
  travelTimeB: number;
  distanceA: string;
  distanceB: string;
  durationA: string;
  durationB: string;
}

export const getBatchTravelInfo = async (
  locationA: Location,
  locationB: Location,
  venues: Array<{ id: string; latitude: number; longitude: number }>,
  mode: TravelMode
): Promise<DistanceMatrixResult[]> => {
  // Distance Matrix API supports up to 25 destinations per request
  const BATCH_SIZE = 25;
  const results: DistanceMatrixResult[] = [];
  
  for (let i = 0; i < venues.length; i += BATCH_SIZE) {
    const batch = venues.slice(i, i + BATCH_SIZE);
    const destinations = batch
      .map(v => `${v.latitude},${v.longitude}`)
      .join('|');
    
    // Single request for both origins to all destinations in batch
    const response = await axios.get(
      `https://maps.googleapis.com/maps/api/distancematrix/json`, {
        params: {
          origins: `${locationA.latitude},${locationA.longitude}|${locationB.latitude},${locationB.longitude}`,
          destinations,
          mode,
          key: GOOGLE_MAPS_API_KEY
        }
      }
    );
    
    // Parse results - row 0 is from locationA, row 1 is from locationB
    batch.forEach((venue, index) => {
      const fromA = response.data.rows[0].elements[index];
      const fromB = response.data.rows[1].elements[index];
      
      results.push({
        venueId: venue.id,
        travelTimeA: fromA.duration?.value || 9999,
        travelTimeB: fromB.duration?.value || 9999,
        distanceA: fromA.distance?.text || 'Unknown',
        distanceB: fromB.distance?.text || 'Unknown',
        durationA: fromA.duration?.text || 'Unknown',
        durationB: fromB.duration?.text || 'Unknown',
      });
    });
  }
  
  return results;
};
```

**Impact:** Reduces ~40 API calls to 2 calls (one for each batch of 25 venues).

---

### 2. API Response Caching

**Status: Done (2026-11), with a different design.** Caching lives in the API client, not in per-API React Query hooks. `src/api/cache.ts` is a bounded (200-entry) TTL LRU cache used by both clients in `src/api/client.ts`. It stores only successful, validated responses. TTLs:

- Geocoding: 24 h
- Directions and Distance Matrix: 5 min
- Nearby Search and Place Details: 10 min
- Autocomplete: 1 min

`QueryProvider` exists, but React Query is used only for place-details request state, configured to keep no copy of its own. The `useGeocoding` and `usePlacePredictions` hooks below were not built, and shouldn't be: they would duplicate the client cache.

**Original problem (before 2026-11):**
No caching exists for API responses. Repeated searches for the same location hit the API every time.

**Solution:**
Implement react-query for automatic caching, deduplication, and background refetching.

**Implementation:**

```bash
npm install @tanstack/react-query
```

```typescript
// src/providers/QueryProvider.tsx

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000, // 5 minutes
      gcTime: 30 * 60 * 1000,   // 30 minutes (formerly cacheTime)
      retry: 2,
      refetchOnWindowFocus: false,
    },
  },
});

export const QueryProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <QueryClientProvider client={queryClient}>
    {children}
  </QueryClientProvider>
);
```

```typescript
// src/hooks/useGeocoding.ts

import { useQuery } from '@tanstack/react-query';
import { geocodeAddress } from '../services/location';

export const useGeocoding = (address: string) => {
  return useQuery({
    queryKey: ['geocode', address],
    queryFn: () => geocodeAddress(address),
    enabled: address.length > 3,
    staleTime: 24 * 60 * 60 * 1000, // Cache for 24 hours - addresses don't change
  });
};
```

```typescript
// src/hooks/usePlacePredictions.ts

import { useQuery } from '@tanstack/react-query';
import { getPlacePredictions } from '../services/places';

export const usePlacePredictions = (input: string) => {
  return useQuery({
    queryKey: ['placePredictions', input],
    queryFn: () => getPlacePredictions(input),
    enabled: input.length > 2,
    staleTime: 60 * 1000, // 1 minute
  });
};
```

**Impact:** Eliminates redundant API calls, provides instant results for cached queries.

---

### 3. Image Caching & Optimization

**Status: Mostly done (2026-11).** `ResultRow` and `ImageCarousel` use `expo-image` with `cachePolicy="disk"` and the bundled placeholder, and the carousel renders photos lazily as you page.

Smaller thumbnails are **still open**. Photos come from Places API (New) via `buildPhotoUrl(photoName, maxWidthPx = 800)` in `src/utils/photos.ts`, not the legacy `place/photo` endpoint shown below. The 76pt list thumbnails use the same 800 px URL as the detail hero. Fixing this means keeping the photo resource names on the venue, or building a second, smaller URL for rows.

`RestaurantList.tsx` and `location.ts`, referenced below, no longer exist.

**Original problem (before 2026-11):**
Restaurant images are loaded fresh every time with no disk caching.

**Solution:**
Replace React Native's `Image` with `expo-image` which provides automatic caching.

**Implementation:**

```bash
npx expo install expo-image
```

```typescript
// src/components/RestaurantList.tsx

import { Image } from 'expo-image';

// Replace the existing Image component
<Image
  source={
    restaurant.photoUrl
      ? { uri: restaurant.photoUrl }
      : require('../../assets/placeholder-restaurant.png')
  }
  style={styles.image}
  contentFit="cover"
  transition={200}
  placeholder={require('../../assets/placeholder-restaurant.png')}
  cachePolicy="disk"  // Cache to disk for persistence
/>
```

**Additional optimization - reduce image size for list view:**

```typescript
// In location.ts, change photo URL generation
const getPhotoUrl = (photoReference: string, maxWidth: number = 200) => {
  return `https://maps.googleapis.com/maps/api/place/photo?maxwidth=${maxWidth}&photoreference=${photoReference}&key=${GOOGLE_MAPS_API_KEY}`;
};

// Use 200 for list thumbnails, 400 for detail view
```

**Impact:** Images load instantly on revisit, smoother scrolling, reduced bandwidth.

---

### 4. Consolidate API Client

**Status: Done (2026-11).** Every Google call goes through `src/api/client.ts`:

- `googleMapsClient`: Geocoding, Directions, Distance Matrix
- `placesClient`: Places API (New), with a required field mask

Each call passes a response type guard. Failures map to `AppError` with user-safe messages (`src/api/apiErrors.ts`), and only successes are cached. The class-with-interceptors sample below was not used. Note that it treats `ZERO_RESULTS` as an error and would cache failed responses, and the real client does neither.

**Original problem (before 2026-11):**
`src/api/client.ts` exists but services use direct axios calls.

**Solution:**
Migrate all API calls to use the centralized client.

**Implementation:**

```typescript
// src/api/client.ts - Enhanced version

import axios, { AxiosInstance, AxiosRequestConfig } from 'axios';
import { GOOGLE_MAPS_API_KEY } from '@env';
import { ERROR_MESSAGES } from '../constants/index';
import { logger } from '../utils/logger';

class GoogleMapsClient {
  private client: AxiosInstance;
  private requestCache: Map<string, { data: any; timestamp: number }> = new Map();
  private CACHE_TTL = 5 * 60 * 1000; // 5 minutes

  constructor() {
    this.client = axios.create({
      baseURL: 'https://maps.googleapis.com/maps/api',
      params: { key: GOOGLE_MAPS_API_KEY },
      timeout: 10000,
    });

    this.setupInterceptors();
  }

  private setupInterceptors() {
    // Request logging
    this.client.interceptors.request.use((config) => {
      logger.info(`API Request: ${config.url}`);
      return config;
    });

    // Response error handling
    this.client.interceptors.response.use(
      (response) => response,
      (error) => {
        if (error.response?.data?.status) {
          const status = error.response.data.status;
          switch (status) {
            case 'OVER_QUERY_LIMIT':
              throw new Error(ERROR_MESSAGES.API_QUOTA_EXCEEDED);
            case 'REQUEST_DENIED':
              throw new Error(ERROR_MESSAGES.API_KEY_INVALID);
            case 'ZERO_RESULTS':
              throw new Error(ERROR_MESSAGES.PARTNER_LOCATION_INVALID);
          }
        }
        throw error;
      }
    );
  }

  async get<T>(endpoint: string, params?: Record<string, any>): Promise<T> {
    const cacheKey = `${endpoint}:${JSON.stringify(params)}`;
    
    // Check cache
    const cached = this.requestCache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < this.CACHE_TTL) {
      return cached.data;
    }

    const response = await this.client.get<T>(endpoint, { params });
    
    // Store in cache
    this.requestCache.set(cacheKey, {
      data: response.data,
      timestamp: Date.now(),
    });

    return response.data;
  }

  clearCache() {
    this.requestCache.clear();
  }
}

export const googleMapsClient = new GoogleMapsClient();
```

```typescript
// src/services/places.ts - Updated to use client

import { googleMapsClient } from '../api/client';

export const searchRestaurants = async (location: Location, category: PlaceCategory) => {
  const response = await googleMapsClient.get<GooglePlacesResponse>(
    '/place/nearbysearch/json',
    {
      location: `${location.latitude},${location.longitude}`,
      radius: 1500,
      type: category,
    }
  );
  // ... rest of the function
};
```

**Impact:** Centralized error handling, built-in caching, easier debugging.

---

## Medium Priority

### 5. Skeleton Loading States

**Status: Open, smaller scope.** Searches now show a step-by-step progress card over the Home map (`SearchProgressOverlay`), and Results receive their data with navigation, so neither has a spinner. Spinners remain for place details on the detail screen (with "Loading details...") and for the location screens' `LoadingOverlay`. Those are the candidates for skeletons. Use the design tokens (`SPACING`, `BORDER_RADIUS`, `COLORS.SKELETON`) instead of the literal sizes in the sample.

**Original problem (before 2026-11):**
Loading states show only a spinner with no content preview.

**Solution:**
Add skeleton placeholder components that match the final UI layout.

**Implementation:**

```typescript
// src/components/SkeletonCard.tsx

import React, { useEffect, useRef } from 'react';
import { View, StyleSheet, Animated } from 'react-native';
import { COLORS } from '../constants/colors';

export const SkeletonCard: React.FC = () => {
  const shimmerAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(shimmerAnim, {
          toValue: 1,
          duration: 1000,
          useNativeDriver: true,
        }),
        Animated.timing(shimmerAnim, {
          toValue: 0,
          duration: 1000,
          useNativeDriver: true,
        }),
      ])
    );
    animation.start();
    return () => animation.stop();
  }, []);

  const opacity = shimmerAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.3, 0.7],
  });

  return (
    <View style={styles.card}>
      <Animated.View style={[styles.image, { opacity }]} />
      <View style={styles.content}>
        <Animated.View style={[styles.title, { opacity }]} />
        <Animated.View style={[styles.subtitle, { opacity }]} />
        <Animated.View style={[styles.rating, { opacity }]} />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.SURFACE,
    borderRadius: 16,
    marginVertical: 8,
    marginHorizontal: 4,
    overflow: 'hidden',
  },
  image: {
    width: '100%',
    height: 200,
    backgroundColor: COLORS.SKELETON,
  },
  content: {
    padding: 16,
  },
  title: {
    height: 20,
    width: '70%',
    backgroundColor: COLORS.SKELETON,
    borderRadius: 4,
    marginBottom: 8,
  },
  subtitle: {
    height: 14,
    width: '50%',
    backgroundColor: COLORS.SKELETON,
    borderRadius: 4,
    marginBottom: 8,
  },
  rating: {
    height: 14,
    width: '30%',
    backgroundColor: COLORS.SKELETON,
    borderRadius: 4,
  },
});
```

```typescript
// src/components/SkeletonList.tsx

export const SkeletonList: React.FC<{ count?: number }> = ({ count = 5 }) => (
  <View style={styles.container}>
    {Array.from({ length: count }).map((_, index) => (
      <SkeletonCard key={index} />
    ))}
  </View>
);
```

**Impact:** Better perceived performance, reduced layout shift.

---

### 6. Lazy Load Screens

**Status: Open, low value.** Screens are named exports (`export const ResultsScreen`), so `React.lazy` would need default exports or a wrapper. Measure startup before investing here.

**Current Problem:**
All screens are bundled and loaded at startup.

**Solution:**
Use React.lazy for code splitting.

**Implementation:**

```typescript
// App.tsx

import React, { Suspense, lazy } from 'react';
import { ActivityIndicator, View } from 'react-native';

// Lazy load heavy screens
const ResultsScreen = lazy(() => import('./src/screens/ResultsScreen'));
const RestaurantDetailScreen = lazy(() => import('./src/screens/RestaurantDetailScreen'));

const LoadingFallback = () => (
  <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
    <ActivityIndicator size="large" color={COLORS.PRIMARY} />
  </View>
);

// In Navigator
<Stack.Screen name="Results">
  {(props) => (
    <Suspense fallback={<LoadingFallback />}>
      <ResultsScreen {...props} />
    </Suspense>
  )}
</Stack.Screen>
```

**Note:** React Native's Metro bundler has limited code splitting support. For full benefits, consider using `@expo/metro-runtime` or wait for better native support.

**Impact:** Faster initial app load time.

---

### 7. Global State Management

**Status: Open.** Search results still travel to Results and RestaurantDetail as navigation params. The sample store below predates group search: it would need a participants list (see `useParticipants`), not a single partner. Search inputs already live in hooks (`useParticipants`, `useUserLocation`, `useSearchPreferences`), and saved places in `SavedPlacesProvider`. Zustand would be a new dependency.

**Current Problem:**
Large data objects are passed through navigation params, causing serialization overhead.

**Solution:**
Use Zustand for lightweight global state.

**Implementation:**

```bash
npm install zustand
```

```typescript
// src/store/searchStore.ts

import { create } from 'zustand';
import { Location, Restaurant, TravelMode, PlaceCategory } from '../types';

interface SearchState {
  // User inputs
  userLocation: Location | null;
  userAddress: string | null;
  partnerAddress: string | null;
  travelMode: TravelMode;
  selectedCategories: PlaceCategory[];
  
  // Results
  partnerLocation: Location | null;
  midpointLocation: Location | null;
  restaurants: Restaurant[];
  
  // Actions
  setUserLocation: (location: Location, address?: string) => void;
  setPartnerAddress: (address: string) => void;
  setTravelMode: (mode: TravelMode) => void;
  setCategories: (categories: PlaceCategory[]) => void;
  setSearchResults: (
    partner: Location,
    midpoint: Location,
    restaurants: Restaurant[]
  ) => void;
  clearResults: () => void;
}

export const useSearchStore = create<SearchState>((set) => ({
  userLocation: null,
  userAddress: null,
  partnerAddress: null,
  travelMode: 'driving',
  selectedCategories: ['restaurant'],
  partnerLocation: null,
  midpointLocation: null,
  restaurants: [],

  setUserLocation: (location, address) => 
    set({ userLocation: location, userAddress: address || null }),
  
  setPartnerAddress: (address) => 
    set({ partnerAddress: address }),
  
  setTravelMode: (mode) => 
    set({ travelMode: mode }),
  
  setCategories: (categories) => 
    set({ selectedCategories: categories }),
  
  setSearchResults: (partner, midpoint, restaurants) =>
    set({ partnerLocation: partner, midpointLocation: midpoint, restaurants }),
  
  clearResults: () =>
    set({ partnerLocation: null, midpointLocation: null, restaurants: [] }),
}));
```

```typescript
// Usage in components
const { restaurants, userLocation } = useSearchStore();

// Navigation becomes simpler
navigation.navigate('Results'); // No params needed
```

**Impact:** Cleaner navigation, faster screen transitions, persistent state.

---

### 8. Map Marker Clustering

**Status: Open, low value for now.** Maps came back in the redesign (`react-native-maps` on Home and Results: Apple Maps on iOS, Google Maps on Android), but a search returns at most 20 places, so there are at most 20 pins. Clustering would matter only if results grow. Any clustering library must work with the custom `ResultPin` markers and Apple Maps.

**Current Problem:**
All markers render individually, causing performance issues with many venues.

**Solution:**
Implement marker clustering.

**Implementation:**

```bash
npm install react-native-map-clustering
```

```typescript
// src/components/ClusteredMap.tsx

import MapView from 'react-native-map-clustering';
import { Marker } from 'react-native-maps';

export const ClusteredMap: React.FC<MapProps> = ({ restaurants, ...props }) => {
  return (
    <MapView
      {...props}
      clusterColor={COLORS.PRIMARY}
      clusterTextColor={COLORS.SURFACE}
      clusterFontFamily="System"
      radius={50}
      minZoom={1}
      maxZoom={20}
      extent={512}
    >
      {restaurants.map((restaurant) => (
        <Marker
          key={restaurant.id}
          coordinate={{
            latitude: restaurant.latitude,
            longitude: restaurant.longitude,
          }}
          title={restaurant.name}
        />
      ))}
    </MapView>
  );
};
```

**Impact:** Smooth map performance with 100+ markers.

---

### 9. Request Cancellation

**Status: Done (2026-11).**

- **Searches:** `useMeetingSearch` owns an `AbortController`. A new search, Cancel, or unmount aborts the old one, and a cancelled search resolves to `null` so it can't update the UI. Both API clients accept an `AbortSignal`.
- **Place details:** `usePlaceDetails` passes React Query's signal.
- **Location screens:** these discard stale results with request ids (`useLocationRequest`).
- **Autocomplete (still open):** `LocationInput` ignores stale prediction responses but doesn't yet abort the in-flight request.

**Original problem (before 2026-11):**
In-flight requests continue even when user navigates away or types new input.

**Solution:**
Use AbortController to cancel outdated requests.

**Implementation:**

```typescript
// src/hooks/useCancelableRequest.ts

import { useRef, useEffect, useCallback } from 'react';

export const useCancelableRequest = () => {
  const abortControllerRef = useRef<AbortController | null>(null);

  const cancel = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
  }, []);

  const getSignal = useCallback(() => {
    cancel(); // Cancel any previous request
    abortControllerRef.current = new AbortController();
    return abortControllerRef.current.signal;
  }, [cancel]);

  useEffect(() => {
    return () => cancel(); // Cancel on unmount
  }, [cancel]);

  return { getSignal, cancel };
};
```

```typescript
// Usage in component
const { getSignal } = useCancelableRequest();

const search = async () => {
  try {
    const response = await axios.get(url, { signal: getSignal() });
    // handle response
  } catch (error) {
    if (axios.isCancel(error)) {
      // Request was cancelled, ignore
      return;
    }
    throw error;
  }
};
```

**Impact:** Reduced unnecessary network traffic, prevents race conditions.

---

## Lower Priority

### 10. Dark Mode Support

**Status: Open.** The app is light-only on purpose: `userInterfaceStyle: "light"`, and `plugins/withAndroidLightTheme.js` pins the Android theme. A dark theme would need dark variants of every text token, including the WCAG AA `*_TEXT` tokens and `PARTICIPANT_TEXT_COLORS`, with the pairs added to `src/constants/__tests__/colors.contrast.test.ts`. It would also need dark map styles.

**Solution:**
Use React Native's `useColorScheme` hook and create theme variants.

**Implementation:**

```typescript
// src/constants/themes.ts

export const lightTheme = {
  PRIMARY: '#4A80F0',
  BACKGROUND: '#F8F9FA',
  SURFACE: '#FFFFFF',
  TEXT: '#212121',
  TEXT_SECONDARY: '#757575',
  // ... other colors
};

export const darkTheme = {
  PRIMARY: '#6B9FFF',
  BACKGROUND: '#121212',
  SURFACE: '#1E1E1E',
  TEXT: '#FFFFFF',
  TEXT_SECONDARY: '#B0B0B0',
  // ... other colors
};
```

```typescript
// src/hooks/useTheme.ts

import { useColorScheme } from 'react-native';
import { lightTheme, darkTheme } from '../constants/themes';

export const useTheme = () => {
  const colorScheme = useColorScheme();
  return colorScheme === 'dark' ? darkTheme : lightTheme;
};
```

---

### 11. Offline Mode

**Status: Open.** Today `OfflineNotice` shows a banner and announces the loss of connection, and searches fail with the network message. If you implement this, use `logger` instead of `console.error`, and parse stored data with a type guard (as the other AsyncStorage readers do). Remember that place open/closed state goes stale quickly.

**Solution:**
Cache search results to AsyncStorage for offline access.

**Implementation:**

```typescript
// src/services/offlineCache.ts

import AsyncStorage from '@react-native-async-storage/async-storage';

const CACHE_KEY = 'offline_searches';
const MAX_CACHED_SEARCHES = 10;

export const cacheSearchResults = async (
  searchKey: string,
  results: Restaurant[]
) => {
  try {
    const existing = await AsyncStorage.getItem(CACHE_KEY);
    const cache = existing ? JSON.parse(existing) : {};
    
    cache[searchKey] = {
      results,
      timestamp: Date.now(),
    };
    
    // Keep only recent searches
    const keys = Object.keys(cache);
    if (keys.length > MAX_CACHED_SEARCHES) {
      const oldest = keys.sort((a, b) => 
        cache[a].timestamp - cache[b].timestamp
      )[0];
      delete cache[oldest];
    }
    
    await AsyncStorage.setItem(CACHE_KEY, JSON.stringify(cache));
  } catch (error) {
    console.error('Failed to cache results:', error);
  }
};

export const getCachedResults = async (searchKey: string) => {
  try {
    const existing = await AsyncStorage.getItem(CACHE_KEY);
    if (!existing) return null;
    
    const cache = JSON.parse(existing);
    return cache[searchKey]?.results || null;
  } catch {
    return null;
  }
};
```

---

### 12. Group Meetups

**Status: Done for up to 4 people (2026-11).** `MAX_PARTICIPANTS = 4`, so it's you plus three others.

- **Midpoint:** two people use the travel-time midpoint along the route. Three or four use the centroid, which is then moved onto the best-scoring nearby venue.
- **Ranking:** fairness is the spread between the longest and shortest trip (`maxTimeDifference`), weighted 50%.
- **UI:** a dynamic participant list on Home, and one split-bar segment and travel card per person.

Still open:

- a travel-time-optimal starting point for 3–4 people instead of the geographic centroid
- an option to minimise the longest trip
- more than four people

**Solution:**
Extend the algorithm to handle 3+ people by finding a centroid and optimizing for minimal total/maximum travel time.

**High-level approach:**
1. Calculate weighted centroid of all locations
2. Search venues near centroid
3. Score venues by minimizing the maximum travel time (fairness for the person traveling furthest)
4. UI changes: dynamic location input list, expanded travel info display

---

### 13. Real-Time Traffic

**Status: Open.** Add the parameters through `googleMapsClient` in `src/services/midpoint.ts` (Directions) and `src/services/distanceMatrix.ts` (Distance Matrix also supports `departure_time` and `duration_in_traffic`), not with a direct axios call and key as in the sample. The cache keys include the params, so traffic-aware responses cache separately. Both are Google legacy services, so migrating to the Routes API (traffic-aware routing preferences) may be the better path.

**Solution:**
Add `departure_time=now` to Directions API calls to get traffic-aware estimates.

```typescript
const response = await axios.get(
  `https://maps.googleapis.com/maps/api/directions/json`,
  {
    params: {
      origin: `${origin.lat},${origin.lng}`,
      destination: `${dest.lat},${dest.lng}`,
      mode: 'driving',
      departure_time: 'now', // Enable real-time traffic
      traffic_model: 'best_guess',
      key: GOOGLE_MAPS_API_KEY,
    }
  }
);

// Use duration_in_traffic instead of duration
const travelTime = response.data.routes[0].legs[0].duration_in_traffic;
```

---

### 14. User Accounts & Favorites

**Status: Partly done.** You can save places on the device: the heart on result rows and the detail screen toggles a saved place id, persisted in AsyncStorage by `SavedPlacesProvider`. There is no saved-places screen yet, no frequent locations, no history and no accounts or sync. Firebase would be a new dependency.

**Solution:**
Integrate Firebase Authentication and Firestore.

**Features:**
- Save favorite venues
- Save frequent locations (home, work)
- Search history
- Share meetup plans with others

---

### 15. Venue Reservations

**Status: Open.** With Places API (New), reservation support comes from the place's `reservable` field. Adding it to the details field mask in `src/services/placeDetails.ts` moves the request to a higher billing tier.

**Solution:**
Integrate with reservation APIs like OpenTable, Resy, or Yelp Reservations.

**Implementation approach:**
1. Check if venue supports reservations via Place Details API
2. Display "Reserve" button for supported venues
3. Deep link to reservation platform or embed reservation widget

---

## Technical Debt

### 16. TypeScript Strict Mode

**Status: Open.** Still only `strict: true` (TypeScript 6, `expo/tsconfig.base`). Expo CLI resolves `tsconfig.json` `paths` itself, so `babel-plugin-module-resolver` (a new dependency) shouldn't be needed for aliases. There is no `src/store/` for the `@store/*` alias below.

**Current state:** Basic strict mode enabled.

**Enhancement:**

```json
// tsconfig.json
{
  "extends": "expo/tsconfig.base",
  "compilerOptions": {
    "strict": true,
    "noImplicitAny": true,
    "strictNullChecks": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "noImplicitReturns": true,
    "noFallthroughCasesInSwitch": true,
    "forceConsistentCasingInFileNames": true,
    "baseUrl": ".",
    "paths": {
      "@components/*": ["src/components/*"],
      "@screens/*": ["src/screens/*"],
      "@services/*": ["src/services/*"],
      "@hooks/*": ["src/hooks/*"],
      "@utils/*": ["src/utils/*"],
      "@constants/*": ["src/constants/*"],
      "@store/*": ["src/store/*"]
    }
  }
}
```

Also add `babel-plugin-module-resolver` for path alias support.

---

### 17. Testing Infrastructure

**Status: Done (2026-11).**

- **Stack:** Jest 30 with `jest-expo` and React Native Testing Library 14. RNTL's built-in matchers replace `@testing-library/jest-native`.
- **Mocks:** `jest.setup.ts` and `__mocks__/react-native-maps.tsx` cover the native libraries, and a fake Google world (`src/services/__testUtils__/`) keeps tests off the network.
- **Gate:** `npm run verify` (typecheck, lint, Jest) runs in CI on every PR.
- **Sample below:** it's outdated. `calculateMidpoint` now lives in `src/services/midpoint.ts` and takes a `Location[]`.

**Solution:**
Set up Jest with React Native Testing Library.

```bash
npm install --save-dev jest @testing-library/react-native @testing-library/jest-native
```

```typescript
// src/services/__tests__/location.test.ts

import { calculateMidpoint } from '../location';

describe('calculateMidpoint', () => {
  it('calculates correct geographic midpoint', () => {
    const locA = { latitude: 40.7128, longitude: -74.0060 }; // NYC
    const locB = { latitude: 34.0522, longitude: -118.2437 }; // LA
    
    const midpoint = calculateMidpoint(locA, locB);
    
    expect(midpoint.latitude).toBeCloseTo(37.3825, 2);
    expect(midpoint.longitude).toBeCloseTo(-96.1248, 2);
  });
});
```

---

### 18. Performance Monitoring

**Status: Open.** `logger.error` only writes to the console, so release builds have no crash or error reporting. `sentry-expo`, used below, is deprecated in favour of `@sentry/react-native` and its Expo config plugin. Either way it is a new dependency, and events must not include the API key or precise locations.

**Solution:**
Integrate Sentry or Firebase Performance.

```bash
npx expo install sentry-expo
```

```typescript
// App.tsx
import * as Sentry from 'sentry-expo';

Sentry.init({
  dsn: 'YOUR_SENTRY_DSN',
  enableInExpoDevelopment: false,
  debug: __DEV__,
  tracesSampleRate: 1.0,
});
```

Add custom performance spans:

```typescript
const transaction = Sentry.startTransaction({ name: 'search-venues' });
const span = transaction.startChild({ op: 'api-call', description: 'fetch-restaurants' });
// ... API call
span.finish();
transaction.finish();
```

---

## Found in the 2026-11 review

New items from the remediation's known limitations (see [TECHNICAL_DOCUMENTATION.md](TECHNICAL_DOCUMENTATION.md#11-known-limitations)):

- **Move Directions and Distance Matrix to the Routes API** (`computeRoutes`, `computeRouteMatrix`). Google has moved both to legacy status.
- **Keep the API key off the device** with a small server-side proxy. Today `EXPO_PUBLIC_GOOGLE_MAPS_API_KEY` is in the bundle and in photo URLs, and it can't carry an app restriction.
- **Broader venue search.** One Nearby Search returns at most 20 places shared across all selected categories. Searching per category, or paging, would stop popular types from crowding out the rest.
- **A saved-places screen** for the places saved with the heart.

---

## Implementation Priority Matrix

| Enhancement | Impact | Effort | Priority Score | Status (2026-11) |
|------------|--------|--------|----------------|------------------|
| Distance Matrix API | 🔥🔥🔥 | Medium | **10** | Done |
| API Response Caching | 🔥🔥🔥 | Medium | **9** | Done (API client cache) |
| Image Caching | 🔥🔥 | Low | **8** | Done; smaller thumbnails open |
| Skeleton Loading | 🔥🔥 | Medium | **7** | Open (detail screen) |
| Consolidate API Client | 🔥 | Low | **7** | Done |
| Global State (Zustand) | 🔥🔥 | Medium | **6** | Open |
| Request Cancellation | 🔥 | Low | **6** | Done; autocomplete abort open |
| Map Clustering | 🔥🔥 | Medium | **5** | Open (≤ 20 pins today) |
| Dark Mode | 🔥 | Medium | **4** | Open |
| Lazy Loading | 🔥 | Low | **4** | Open |
| Testing Setup | 🔥 | High | **3** | Done |
| Offline Mode | 🔥 | High | **3** | Open |
| Group Meetups | 🔥🔥 | High | **2** | Done (up to 4 people) |

---

## Getting Started

To implement any of these enhancements:

1. Create a feature branch: `git checkout -b feature/enhancement-name`
2. Follow the implementation guide above, adapted to the current code (see the status notes)
3. Run `npm run verify`, and test on both iOS and Android
4. Submit a pull request with a description of the changes. CI runs `npm run verify`, and the PR gets a `review-bugbot` review before merge.

---

*Last updated: November 2026 (reviewed against the 2026-11 remediation)*


