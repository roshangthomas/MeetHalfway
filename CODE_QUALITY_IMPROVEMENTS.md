# Code Quality Improvement Plan

> **Reviewed 2026-11-29 against the 2026-11 remediation:** the Expo SDK 58 upgrade, the Places API (New) migration and the map-first redesign. The plan is in [docs/superpowers/plans/2026-11-28-meethalfway-remediation.md](docs/superpowers/plans/2026-11-28-meethalfway-remediation.md).
>
> Sections 1–11 record the January 2026 refactor. Where the remediation later replaced a file or approach, a **2026-11 update** note says what exists now. Open items (12, 13) were re-checked against the code. For the current architecture, see [TECHNICAL_DOCUMENTATION.md](TECHNICAL_DOCUMENTATION.md).

This document outlines recommended improvements for the MeetHalfway codebase to enhance maintainability, type safety, performance, and overall code quality.

---

## Table of Contents

1. [Priority Overview](#priority-overview)
2. [High Priority Tasks](#high-priority-tasks)
3. [Medium Priority Tasks](#medium-priority-tasks)
4. [Low Priority Tasks](#low-priority-tasks)
5. [Detailed Recommendations](#detailed-recommendations)

---

## Priority Overview

| Priority | Category | Estimated Effort | Status |
|----------|----------|------------------|--------|
| 🔴 High | Architecture & File Organization | 2-3 days | ✅ COMPLETED |
| 🔴 High | Type Safety Fixes | 1-2 days | ✅ COMPLETED |
| 🔴 High | Duplicate Code Elimination | 1-2 days | ✅ COMPLETED |
| 🟡 Medium | Custom Hooks Extraction | 1 day | ✅ COMPLETED |
| 🟡 Medium | API Abstraction Layer | 1-2 days | ✅ COMPLETED |
| 🟡 Medium | Package.json Cleanup | 0.5 day | ✅ COMPLETED |
| 🟡 Medium | Performance Optimizations | 1 day | ✅ COMPLETED |
| 🟢 Low | Accessibility Improvements | 1 day | ✅ COMPLETED |
| 🟢 Low | Error Boundary Enhancement | 0.5 day | ✅ COMPLETED |
| 🟢 Low | Console Cleanup | 0.5 day | ✅ COMPLETED |
| 🟢 Low | TypeScript Configuration Strengthening | 0.5 day | Open |
| 🟢 Low | Documentation | 1 day | Partly done (2026-11) |
| 🔴 High | Tests, lint, `npm run verify` and CI (2026-11) | — | ✅ COMPLETED |
| 🔴 High | Error handling: `AppError`, user-safe messages, no cached failures (2026-11) | — | ✅ COMPLETED |

---

## High Priority Tasks

### 1. Architecture & File Organization ✅ COMPLETED

#### Problem
`App.tsx` was 931 lines containing `HomeScreen`, `ChangeLocationScreen`, and the main `App` component all in one file.

#### Completed Tasks
- [x] Extract `HomeScreen` to `src/screens/HomeScreen.tsx` (294 lines)
- [x] Extract `ChangeLocationScreen` to `src/screens/ChangeLocationScreen.tsx` (193 lines)
- [x] Keep `App.tsx` focused only on navigation setup and providers (96 lines)
- [x] Target achieved: Each file under 300 lines (still true after the 2026-11 remediation, tests included)

#### New File Structure Created
```
src/
├── components/
│   └── (existing components)
├── constants/
│   ├── colors.ts
│   └── index.ts
├── hooks/                  # NEW
│   ├── useLocationPermission.ts
│   └── index.ts
├── screens/
│   ├── HomeScreen.tsx      # EXTRACTED from App.tsx
│   ├── ChangeLocationScreen.tsx  # EXTRACTED from App.tsx
│   ├── ResultsScreen.tsx
│   ├── RestaurantDetailScreen.tsx
│   ├── NoResultsScreen.tsx
│   └── LocationPermissionScreen.tsx
├── services/
│   ├── location.ts         # REFACTORED
│   └── places.ts           # REFACTORED
├── styles/
│   └── (existing styles)
├── types/
│   ├── api.ts              # NEW: Shared API types
│   ├── env.d.ts
│   └── index.ts
└── utils/                  # NEW
    ├── duration.ts
    ├── formatting.ts
    ├── settings.ts
    └── index.ts
```

> **2026-11 update:** the tree above is historical.
> - `services/location.ts` now handles only device location. Search logic lives in `services/meetingSearch.ts`, `midpoint.ts`, `scoring.ts` and `distanceMatrix.ts`.
> - `services/places.ts` was split into `placesSearch.ts`, `placeDetails.ts`, `autocomplete.ts` and `geocoding.ts`.
> - `types/env.d.ts` is gone (the key is read in `src/config/env.ts`), and so is `utils/duration.ts`.
> - `src/providers/`, `src/config/`, `src/navigation/` and the `components/{home,search,results,map,detail,location}/` folders are new.
>
> The README's *Project structure* shows the current layout.

---

### 2. Type Safety Fixes ✅ COMPLETED

#### Problems Fixed
- Removed excessive use of `any` type
- Removed `@ts-ignore` comments - properly typed the accuracy property
- Removed unnecessary type assertions like `userLocation as LocationType`
- Standardized on `Location` type
- Added proper error type narrowing using `axios.isAxiosError()`

#### Code Changes Made

**Before:**
```typescript
catch (error: any) {
    if (error && error.response === undefined && error.request) {
        // ...
    }
}
```

**After:**
```typescript
catch (error: unknown) {
    if (axios.isAxiosError(error)) {
        const axiosError = error as AxiosError;
        if (!axiosError.response && axiosError.request) {
            throw new Error(ERROR_MESSAGES.NETWORK_ERROR);
        }
    }
    if (error instanceof Error) {
        // Handle Error type
    }
}
```

#### Files Updated
- [x] `src/services/location.ts` - Removed `any`, added proper typing for Android permissions
- [x] `src/services/places.ts` - Replaced `any` with `unknown` and proper type guards
- [x] `src/screens/HomeScreen.tsx` - Removed type assertions
- [x] `src/screens/ChangeLocationScreen.tsx` - Removed type assertions

> **2026-11 update:** the "After" snippet above (with its `error as AxiosError` cast) no longer exists. Every HTTP failure now goes through `appErrorFromFailure` in `src/api/apiErrors.ts`, and every API response is checked by a type guard from `src/types/api.ts` before it is used. Production code has no `any`, no `@ts-ignore` and no `as` type assertions.

---

### 3. Duplicate Code Elimination ✅ COMPLETED

#### Duplications Resolved

| Duplication | Resolution |
|-------------|------------|
| `GooglePlacesResponse` interface | ✅ Moved to `src/types/api.ts` |
| `GoogleDirectionsResponse` interface | ✅ Moved to `src/types/api.ts` |
| `GoogleGeocodingResponse` interface | ✅ Moved to `src/types/api.ts` |
| `GooglePlacesAutocompleteResponse` interface | ✅ Moved to `src/types/api.ts` |
| `GooglePlaceDetailsResponse` interface | ✅ Moved to `src/types/api.ts` |
| `parseTravelTime()` / `convertDurationToMinutes()` | ✅ Moved to `src/utils/duration.ts` |
| `promptForPreciseLocation()` logic | ✅ Created `useLocationPermission` hook |
| `openLocationSettings()` function | ✅ Moved to `src/utils/settings.ts` |
| `formatAddressForDisplay()` | ✅ Moved to `src/utils/formatting.ts` |

#### New Files Created
- [x] `src/types/api.ts` - Shared API response interfaces
- [x] `src/utils/duration.ts` - Time parsing utilities (`parseDurationToMinutes`)
- [x] `src/utils/formatting.ts` - Display formatting functions (`formatAddressForDisplay`)
- [x] `src/utils/settings.ts` - Device settings helpers (`openLocationSettings`)
- [x] `src/utils/index.ts` - Barrel export file
- [x] `src/hooks/useLocationPermission.ts` - Location permission management hook
- [x] `src/hooks/index.ts` - Barrel export file

> **2026-11 update:** `src/utils/duration.ts` and its text parsing are gone. Travel minutes come from the seconds value (`duration.value`) in Distance Matrix and Directions responses, and an unknown time is `null`, never a sentinel. The Google response interfaces in `src/types/api.ts` now include the Places API (New) shapes and runtime type guards.

---

## Medium Priority Tasks

### 4. Custom Hooks Extraction ✅ COMPLETED

#### Completed Tasks
- [x] Create `src/hooks/useLocationPermission.ts`
- [x] Create `src/hooks/useDebounce.ts`

#### Hook Specifications

**useLocationPermission.ts** ✅ IMPLEMENTED
```typescript
interface UseLocationPermissionReturn {
    permissionStatus: LocationPermissionStatus;
    setPermissionStatus: (status: LocationPermissionStatus) => void;
    checkPermission: () => Promise<LocationPermissionStatus>;
    promptForPreciseLocation: (onLocationUpdated?: (location: Location) => void) => void;
    openSettings: () => void;
}
```

**useDebounce.ts** ✅ IMPLEMENTED
```typescript
function useDebounce<T>(value: T, delay: number): T;
```

> **2026-11 update:** in `useLocationPermission`, `openSettings` is now async: it opens device Location Services when they are off, otherwise the app's settings. The hook also removes its AppState listener on unmount. New hooks:
> - `useUserLocation`: location bootstrap state machine
> - `useParticipants`: up to three other people, with stable ids
> - `useMeetingSearch`: owns the AbortController
> - `useSearchPreferences`: persisted travel mode and categories
> - `usePlaceDetails`: React Query
> - smaller UI hooks
>
> Saved places moved into `SavedPlacesProvider`.

---

### 5. API Abstraction Layer ✅ COMPLETED

#### Completed Tasks
- [x] Create `src/api/client.ts` with axios instance
- [x] Add request/response interceptors for error handling
- [x] Centralize API key configuration
- [x] Define endpoint constants

> **2026-11 update:** the interceptors, `handleAxiosError` and the `src/api/index.ts` barrel were removed. `src/api/client.ts` now has two clients:
> - `googleMapsClient`, for Geocoding, Directions and Distance Matrix
> - `placesClient`, for Places API (New) with required field masks
>
> Both use a bounded TTL LRU cache (`src/api/cache.ts`) that stores only successful, validated responses. Both map failures to `AppError` (`src/api/apiErrors.ts`), and their logs never include the key or request params. The key comes from `EXPO_PUBLIC_GOOGLE_MAPS_API_KEY` via `src/config/env.ts`.

---

### 6. Package.json Cleanup ✅ COMPLETED

#### Completed Tasks
- [x] Remove invalid dependency `"18": "^0.0.0"`
- [x] Remove unnecessary `@types/axios` (axios includes types)
- [x] (2026-11) Remove unused dependencies: `dotenv`, `react-native-dotenv`, `@react-native-picker/picker`, `@react-navigation/stack`, stray `@types/*` packages and others. Upgrade to Expo SDK 58 with `npx expo install --fix`.

---

### 7. Performance Optimizations ✅ COMPLETED

#### Completed Tasks
- [x] Added `React.memo()` to `RestaurantCard` component
- [x] Added `FlatList` optimization props (`windowSize`, `initialNumToRender`, `maxToRenderPerBatch`, `removeClippedSubviews`, `getItemLayout`)
- [x] Added `useCallback` for `renderItem` and `getItemLayout` functions

> **2026-11 update:** `RestaurantList` and `RestaurantCard` were replaced by `ResultRow` (`React.memo`) in a `BottomSheetFlatList` on the Results screen, with `keyExtractor`, `windowSize={10}` and `removeClippedSubviews`. Rows change height with text size, so there is no `getItemLayout`. `onScrollToIndexFailed` falls back to an estimated offset instead. Rows show a category icon instead of a photo. `ImageCarousel` uses `expo-image` with `cachePolicy="disk"` and requests each photo only when the user reaches it.

---

### 8. Hardcoded Values Cleanup ✅ COMPLETED

#### Completed Tasks
- [x] Move inline colors to `COLORS` constant
- [x] Added semantic color names (WARNING_BANNER_BG, WARNING_BANNER_BORDER, WARNING_BANNER_TEXT, SKELETON, BLACK)
- [x] Updated `src/styles/App.styles.ts` and `src/styles/Results.styles.ts`

> **2026-11 update:** `App.styles.ts` and `Results.styles.ts` were deleted with the screens they styled. The remaining shared styles are `src/styles/LocationScreens.styles.ts` and `src/styles/RestaurantDetail.styles.ts`. The token set grew:
> - `TYPE_SCALE`, `SHEET_RADIUS`, `MIN_TOUCH_TARGET`, `Z_INDEX` and new `SHADOWS` presets
> - WCAG AA text colours (`PRIMARY_TEXT`, `SUCCESS_TEXT`, `WARNING_TEXT`, `TEXT_SECONDARY_ON_TINT`, `PARTICIPANT_TEXT_COLORS`) and `PRIMARY_STRONG` for white text, checked by `src/constants/__tests__/colors.contrast.test.ts`

---

### 9. Console Statement Cleanup ✅ COMPLETED

#### Completed Tasks
- [x] Created `src/utils/logger.ts` utility
- [x] Replaced all console statements with logger in services
- [x] Replaced all console statements with logger in screens
- [x] Removed debug console.log statements from LocationInput
- [x] (2026-11) ESLint now enforces this: `no-console` is an error everywhere except `src/utils/logger.ts`

---

## Low Priority Tasks

### 10. Accessibility Improvements ✅ COMPLETED

#### Completed Tasks
- [x] Added `accessibilityLabel`, `accessibilityHint`, and `accessibilityRole` to main search button
- [x] Added accessibility props to ErrorBoundary retry button
- [x] (2026-11) Labels and roles on every interactive element, `selected` and `expanded` states, 44pt touch targets, screen-reader announcements for errors and outcomes, reduce-motion support, and AA text contrast checked by a unit test

---

### 11. Error Boundary Enhancement ✅ COMPLETED

#### Completed Tasks
- [x] Added `resetError()` method for retry functionality
- [x] Added "Try Again" button to error state
- [x] Improved error message display with title and description
- [x] Added styling for error state UI
- [x] (2026-11) Show only the generic `ERROR_MESSAGES` text (never the raw `error.message`). Log the error and component stack. Add *Go to Home*, which resets navigation through `src/navigation/navigationRef.ts`. Wrap every screen as well as the navigator.

---

### 12. TypeScript Configuration Strengthening

**Status (2026-11 review):** still open. `tsconfig.json` extends `expo/tsconfig.base` and sets only `strict: true` (plus `types`). None of the options below are enabled yet.

#### Tasks
- [ ] Enable stricter TypeScript options
- [ ] Add path aliases for cleaner imports

#### Updated tsconfig.json
```json
{
    "extends": "expo/tsconfig.base",
    "compilerOptions": {
        "strict": true,
        "noImplicitAny": true,
        "noUnusedLocals": true,
        "noUnusedParameters": true,
        "noImplicitReturns": true,
        "noFallthroughCasesInSwitch": true,
        "exactOptionalPropertyTypes": true,
        "baseUrl": ".",
        "paths": {
            "@components/*": ["src/components/*"],
            "@screens/*": ["src/screens/*"],
            "@services/*": ["src/services/*"],
            "@hooks/*": ["src/hooks/*"],
            "@utils/*": ["src/utils/*"],
            "@constants/*": ["src/constants/*"],
            "@types/*": ["src/types/*"],
            "@api/*": ["src/api/*"]
        }
    }
}
```

---

### 13. Documentation

#### Tasks
- [ ] Add JSDoc comments to all exported functions (2026-11: most services, hooks and utilities now have doc comments, but not every export does)
- [x] Document complex business logic (2026-11: `TECHNICAL_DOCUMENTATION.md` covers the search pipeline, scoring, caching and error handling)
- [x] Update main README.md with project overview (2026-11)
- [x] Add inline comments for non-obvious code (2026-11)

---

## Progress Tracking

### Phase 1: Foundation (Week 1) ✅ COMPLETED
- [x] Complete High Priority Task 1 (Architecture)
- [x] Complete High Priority Task 2 (Type Safety)
- [x] Complete High Priority Task 3 (Duplicate Code)

### Phase 2: Refactoring (Week 2) ✅ COMPLETED
- [x] Complete Medium Priority Task 4 (Custom Hooks)
- [x] Complete Medium Priority Task 5 (API Layer)
- [x] Complete Medium Priority Task 6 (Package Cleanup)

### Phase 3: Polish (Week 3) ✅ COMPLETED
- [x] Complete Medium Priority Task 7 (Performance)
- [x] Complete Medium Priority Task 8 (Hardcoded Values)
- [x] Complete Medium Priority Task 9 (Console Cleanup)

### Phase 4: Quality Assurance (Week 4) ✅ COMPLETED
- [x] Complete Task 10 (Accessibility)
- [x] Complete Task 11 (Error Boundary)
- [x] Tasks 12-13 (TypeScript Config, Documentation) - Deferred (2026-11: Task 13 mostly done; Task 12 still open)

---

## Changelog

### 2026-11-28/29 - Remediation and redesign

See [docs/superpowers/plans/2026-11-28-meethalfway-remediation.md](docs/superpowers/plans/2026-11-28-meethalfway-remediation.md) for the full list.

- **Tooling:** Jest 30 + jest-expo + React Native Testing Library, ESLint 9 (`eslint-config-expo`), `npm run verify`, and GitHub Actions CI on every PR. Every PR also gets a `review-bugbot` review before merge.
- **Platform:** Expo SDK 58 (React Native 0.88, new architecture, React 19.3, TypeScript 6). Continuous Native Generation (`android/` and `ios/` are gitignored). Native stack navigator. Edge-to-edge safe areas. `EXPO_PUBLIC_GOOGLE_MAPS_API_KEY` replaces `react-native-dotenv`.
- **Data layer:**
  - Places API (New) for autocomplete, Nearby Search, details and photos
  - `AppError` with user-safe messages, and a bounded TTL LRU cache that never caches failures
  - response type guards
  - Distance Matrix batches of 100 elements or fewer
  - null travel data instead of 9999 sentinels, with incomplete venues ranked last
  - a time-based midpoint for the selected travel mode
  - opening hours in the venue's time zone
- **UI behaviour:** `SavedPlacesProvider`, `useParticipants` (up to four people), the `useUserLocation` state machine, the permission flow fixes, and cancellable searches that never let stale results through.
- **Redesign:** a map-first Home, a search progress overlay and a map + bottom-sheet Results screen (`react-native-maps`, `@gorhom/bottom-sheet`, Reanimated 4).
- **Refactors and accessibility:** detail and location screens split into components and hooks, every file under 300 lines, accessibility labels and roles throughout, and AA contrast tokens with a contrast test.

### 2026-01-21 - Phase 3 & 4 Completed

#### Performance Improvements
- `src/components/RestaurantList.tsx` - Added React.memo, FlatList optimizations

#### Console Cleanup
- `src/services/location.ts` - Replaced all console.* with logger.*
- `src/services/places.ts` - Replaced all console.* with logger.*
- `src/screens/HomeScreen.tsx` - Replaced all console.* with logger.*
- `src/screens/ChangeLocationScreen.tsx` - Replaced all console.* with logger.*
- `src/components/LocationInput.tsx` - Removed debug console.log statements

#### Accessibility & Error Handling
- `src/screens/HomeScreen.tsx` - Added accessibility props to main button
- `src/components/ErrorBoundary.tsx` - Added reset functionality and improved UI

---

### 2026-01-21 - Phase 2 Completed

#### New Files Created
- `src/hooks/useDebounce.ts` - Generic debounce hook
- `src/api/client.ts` - Axios client with interceptors
- `src/api/index.ts` - Barrel exports
- `src/utils/logger.ts` - Dev-only logging utility

#### Files Modified
- `package.json` - Removed invalid "18" dependency and @types/axios
- `src/constants/colors.ts` - Added semantic color names
- `src/styles/App.styles.ts` - Updated to use COLORS constants
- `src/styles/Results.styles.ts` - Updated to use COLORS constants
- `src/hooks/index.ts` - Added useDebounce export
- `src/utils/index.ts` - Added logger export

---

### 2026-01-21 - Phase 1 Completed

#### Files Created
- `src/screens/HomeScreen.tsx` - Extracted from App.tsx
- `src/screens/ChangeLocationScreen.tsx` - Extracted from App.tsx
- `src/types/api.ts` - Shared API response interfaces
- `src/utils/duration.ts` - Time parsing utilities
- `src/utils/formatting.ts` - Display formatting functions
- `src/utils/settings.ts` - Device settings helpers
- `src/utils/index.ts` - Barrel exports
- `src/hooks/useLocationPermission.ts` - Location permission hook
- `src/hooks/index.ts` - Barrel exports

#### Files Modified
- `App.tsx` - Reduced from 931 lines to 96 lines (navigation only)
- `src/services/location.ts` - Refactored with proper types, removed duplicates
- `src/services/places.ts` - Refactored with shared types
- `src/screens/ResultsScreen.tsx` - Updated to use shared duration utility

#### Key Improvements
1. **Code Organization**: App.tsx reduced by 90% (931 → 96 lines)
2. **Type Safety**: Removed all `any` types and `@ts-ignore` comments
3. **DRY Principle**: Eliminated duplicate interfaces and utility functions
4. **Reusability**: Created shared hooks and utilities for common patterns

---

## Notes

- Each task should be completed in a separate branch
- Run `npm run verify` (CI runs it on every PR), and test on iOS and Android devices after each major change
- Update this document as tasks are completed
- Consider creating GitHub issues for each task for better tracking
