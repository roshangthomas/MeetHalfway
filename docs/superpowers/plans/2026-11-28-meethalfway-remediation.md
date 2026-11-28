# MeetHalfway Remediation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. You are assigned ONE workstream below; read Global Constraints, Shared Interfaces, Review Focus, and your workstream section.

**Goal:** Fix every defect found in the 2026-11-28 project review, upgrade to Expo SDK 58 (Play target API 36), migrate Places calls to Places API (New), and leave the repo with tests, lint and CI.

**Architecture:** Five workstreams in four phases. Phase 0 (tooling + cleanup) and Phase 1 (SDK upgrade) are sequential foundations. Phase 2 runs the data layer (A) and UI behaviour (B) in parallel worktrees with file-region ownership. Phase 3 runs screen refactors (C1) and component a11y/refactors (C2) in parallel. Each workstream lands as one PR merged by the integrator after `npm run verify` passes.

**Tech Stack:** Expo SDK 58 (React Native, new architecture), TypeScript strict, React Navigation native-stack, axios, AsyncStorage, @tanstack/react-query, jest-expo + @testing-library/react-native, ESLint (eslint-config-expo). Google: Places API (New), legacy Geocoding / Directions / Distance Matrix / Static Maps (kept).

**Spec:** The review findings, condensed into each workstream's "Defects to fix" list below. Each item is the requirement; the code location is where it was observed on 2026-11-28 (line numbers drift — search for the quoted code).

## Global Constraints

- Follow `CLAUDE.md` at repo root (logger not console, messages from `src/constants/messages.ts`, design tokens, no `any`, no `@ts-ignore`/`@ts-expect-error`, prefer type guards over `as`, `React.memo` components, `as const` constants). Do NOT edit `CLAUDE.md`, `AGENTS.md`, `.codex/`, `.claude/`.
- Files you create must be under 300 lines. Do not grow a file that is already over 300 lines except where your task splits it.
- Dependencies: no new runtime dependencies. Approved dev dependencies only: `jest-expo`, `jest`, `@testing-library/react-native`, `@types/jest`, `eslint`, `eslint-config-expo`. Version changes via `npx expo install` are allowed in Phase 1. Removing unused dependencies is allowed. Anything else: stop and report.
- Participants: `MAX_PARTICIPANTS = 4` total (the user + up to 3 others).
- Commits: Conventional Commits (`feat:`, `fix:`, `refactor:`, `test:`, `chore:`, `docs:`). One commit per task at minimum. **Never** add `Co-Authored-By`, "Generated with", or any AI/agent attribution to commits, code, or docs. Branch names must not contain "codex".
- Gate: `npm run verify` (typecheck + lint + jest) must pass at every commit you push and before you report done.
- Git: work only in your assigned worktree/branch. Push your branch to `origin` after each task. Do not push to `main`, do not open or merge PRs (the integrator does). Before your final push run `git fetch origin && git merge origin/main`, resolve conflicts preserving both sides' intent, re-run verify.
- Ownership: stay inside your workstream's files/regions. If you must touch another region, keep it minimal and list it in your final report.
- User-visible errors: always `toUserMessage(error, fallback)` (Shared Interfaces) — never render `error.message` directly.
- Tests: TDD for logic (services, utils, hooks, reducers). Mock `src/api/client` (or axios) and AsyncStorage; never hit the network. Test names: `describe('fnName') / it('should … when …')`.

## Shared Interfaces (created in Phase 0 unless noted)

`src/utils/errors.ts` (Phase 0):
```ts
export type AppErrorCode =
  | 'NETWORK' | 'TIMEOUT' | 'API_KEY_INVALID' | 'QUOTA_EXCEEDED' | 'INVALID_REQUEST'
  | 'NOT_FOUND' | 'SERVER' | 'LOCATION_PERMISSION_DENIED' | 'LOCATION_UNAVAILABLE'
  | 'GEOCODING_FAILED' | 'ROUTE_NOT_FOUND' | 'CANCELLED' | 'UNKNOWN';
export class AppError extends Error {
  constructor(code: AppErrorCode, userMessage: string, options?: { cause?: unknown });
  readonly code: AppErrorCode;
  readonly userMessage: string; // always a value from ERROR_MESSAGES
}
export function isAppError(e: unknown): e is AppError;
export function toUserMessage(e: unknown, fallback: string): string; // AppError → userMessage; anything else → fallback
export function isCancellation(e: unknown): boolean; // AppError CANCELLED, axios CanceledError, or DOMException AbortError
```

`src/types.ts` final shapes (Workstream A implements; B/C code against these names):
```ts
export interface ParticipantTravel {
  minutes: number | null;        // null = unknown (no 9999 sentinels anywhere)
  durationText: string | null;
  distanceMeters: number | null;
  distanceText: string | null;
}
export interface OpeningHours { weekdayDescriptions: string[] } // Monday-first, as Places API (New) returns
export interface Restaurant {
  id: string; name: string; latitude: number; longitude: number;
  address: string | null; rating: number | null; totalRatings: number | null;
  priceLevel: number | null;   // 0 = free … 4; null = unknown
  types: string[]; photoUrls: string[]; isOpenNow: boolean | null;
  travel: ParticipantTravel[]; // same order as participants; index 0 = the user
  maxTimeDifference: number | null; // minutes; null when any travel.minutes is null
  averageTravelTime: number | null; // minutes; null when any travel.minutes is null
  score: number;               // ranking score, higher is better
  phoneNumber?: string | null; openingHours?: OpeningHours | null;
  utcOffsetMinutes?: number | null; editorialSummary?: string | null; // detail-only
}
export type SortOption = 'recommended' | 'distance' | 'rating' | 'price' | 'travelTimeDiff';
export type FairnessLevel = 'very-fair' | 'fair' | 'uneven' | 'unknown';
// RootStackParamList.Results becomes:
//   { restaurants: Restaurant[]; participants: Participant[]; searchCenter: Location; travelMode: TravelMode }
// Participant gains: sessionToken?: string | null
```

`src/services/meetingSearch.ts` (Workstream A):
```ts
export interface MeetingSearchInput {
  user: { location: Location; address: string };
  others: { name: string; address: string; placeId: string | null; sessionToken: string | null }[];
  travelMode: TravelMode; categories: PlaceCategory[];
}
export type MeetingSearchResult =
  | { kind: 'results'; restaurants: Restaurant[]; participants: Participant[]; searchCenter: Location }
  | { kind: 'empty'; message: string }
  | { kind: 'error'; message: string };
export function searchMeetingPlaces(input: MeetingSearchInput, signal?: AbortSignal): Promise<MeetingSearchResult>;
```

`src/utils/fairness.ts` (Workstream A): `getFairnessLevel(r: Pick<Restaurant,'maxTimeDifference'>): FairnessLevel` (≤5 very-fair, ≤15 fair, >15 uneven, null unknown; thresholds as `FAIRNESS_THRESHOLDS` in constants). `src/components/FairnessBadge.tsx` (Workstream A) renders it and renders nothing for `'unknown'`.

`src/providers/SavedPlacesProvider.tsx` (Workstream B): `SavedPlacesProvider`; `useSavedPlaces(): { savedIds: ReadonlySet<string>; isSaved(id: string): boolean; toggleSaved(id: string): void; isLoaded: boolean }` (re-exported from `src/hooks/useSavedPlaces.ts` so call sites don't change).

## Review Focus

1. Partial travel data (one participant's legs fail): no "Very Fair" badge, venue ranks below venues with complete data, sorts don't produce NaN. → A, Task A4 tests.
2. API denied / quota / offline: user sees the matching ERROR_MESSAGES text (not "No results"), and the failure is not cached. → A, Task A1 + A5 tests.
3. Rapid actions: cancel a slow search then search again; select a prediction while a request is in flight; remove a middle participant. Stale work must never update UI or navigate. → A Task A6, B Task B3 tests.
4. Venue hours: overnight, 24h, split hours, temporarily/permanently closed — open state comes from the API's `openNow`, closed businesses are excluded, "today" uses the venue's UTC offset. → A Task A3 tests.
5. Relaunch persistence: saved places survive navigating list ↔ detail and app restart; a user who denied location and typed an address is not asked again on next launch. → B Tasks B1, B4 tests.

---

## Phase 0 — Tooling & cleanup (integrator, branch `chore/tooling-cleanup`)

### Task 0.1: Remove dead code and junk dependencies
**Files:** delete `src/components/Map.tsx`, `src/components/MapViewWrapper.tsx`, `src/components/LoadingSpinner.tsx`, `src/components/PriceLevelDisplay.tsx`, `src/utils/mapRegion.ts`, `src/data/mockPlaces.ts`, `test.py`, `app.plugin.js`; modify `src/utils/index.ts`, `src/utils/priceLevel.ts` (drop `getPriceLevelDisplay`), `package.json`.
- [ ] Uninstall: `vector-icons`, `dotenv`, `@react-native-picker/picker`, `react-native-maps`, `@types/react-native`, `@types/react-navigation`, `@types/react-native-maps`, `@react-native-community/cli`.
- [ ] Verify `npx tsc --noEmit` and `npx expo export --platform android` succeed. Commit `chore: remove dead components and unused dependencies`.

### Task 0.2: Test, lint, CI tooling
**Files:** `package.json` (scripts `typecheck`, `lint`, `test`, `verify`; jest config), `jest.setup.ts`, ESLint config from `npx expo lint`, `.github/workflows/ci.yml`, first tests under `src/**/__tests__/`.
- [ ] `npx expo install jest-expo jest @types/jest @testing-library/react-native -- --save-dev`; jest preset `jest-expo`; AsyncStorage mock in setup.
- [ ] `npx expo lint` to scaffold ESLint; fix lint *errors* (warnings allowed).
- [ ] `verify` = `npm run typecheck && npm run lint && npm run test -- --ci`.
- [ ] Characterization tests for `formatting.ts`, `mapUrls.ts`, `priceLevel.ts`.
- [ ] CI: Node 22, `npm ci`, `npm run verify` on pull_request and push to main.
- [ ] Commit `chore: add jest, eslint, verify script and CI`.

### Task 0.3: Shared error utilities
**Files:** `src/utils/errors.ts`, `src/utils/__tests__/errors.test.ts`, `src/utils/index.ts`.
- [ ] Tests: `toUserMessage(new AppError('QUOTA_EXCEEDED', ERROR_MESSAGES.API_QUOTA_EXCEEDED), 'x')` → quota message; `toUserMessage(new Error('Request failed with status code 403'), FALLBACK)` → FALLBACK; `isCancellation` true for `new AppError('CANCELLED', …)` and for an axios `CanceledError`.
- [ ] Implement per Shared Interfaces. Keep `handleAxiosError` working (A replaces it). Commit `feat: add AppError and toUserMessage`.

---

## Phase 1 — Expo SDK 58, CNG, native-stack (agent `upgrade`, branch `chore/expo-sdk-58`)

### Task 1.1: Upgrade SDK and dependencies
- [ ] `npx expo install expo@^58.0.0` then `npx expo install --fix`; `npx expo-doctor` clean (fix or document each remaining item).
- [ ] Fix all type errors from React 19 / RN upgrade without `any`/`as` shortcuts.
- [ ] Every remaining native dependency must support the new architecture; replace or remove any that don't (report which).
- [ ] Commit per logical step.

### Task 1.2: Continuous Native Generation
- [ ] Delete `android/` and `ios/`; add `/android` and `/ios` to `.gitignore`.
- [ ] Move native config into `app.json` (`expo-build-properties`): release `enableProguardInReleaseBuilds: true`, `enableShrinkResourcesInReleaseBuilds: true`, `extraProguardRules` carrying the current `android/app/proguard-rules.pro` rules for Hermes, `com.facebook.jni`, `com.facebook.react.turbomodule`, play-services `common`/`location`, okhttp/okio, `expo.modules` (drop the react-native-maps and reanimated rules — those libraries are not used). Do not pin target/compile SDK below the SDK 58 default (must be ≥ 36).
- [ ] `android.permissions`: fine + coarse location only; `android.blockedPermissions`: `android.permission.SYSTEM_ALERT_WINDOW`, `android.permission.READ_EXTERNAL_STORAGE`, `android.permission.WRITE_EXTERNAL_STORAGE`.
- [ ] Remove the `googleMaps`/`googleMapsApiKey` native config (no native map SDK is used). Configure `expo-location` plugin with an iOS when-in-use permission string. Move splash config to the `expo-splash-screen` plugin; drop deprecated top-level `splash` keys and `assetBundlePatterns`.
- [ ] Remove `plugins/withPlayServicesLocation.js` and `scripts/validate-android.js` plus their npm scripts (both target the deleted `android/`), unless expo-doctor/prebuild shows the play-services pin is still required.
- [ ] Verify with `npx expo prebuild --platform android --clean --no-install` and inspect generated files: targetSdk ≥ 36, blocked permissions absent from the manifest, proguard rules present. Then delete the generated `android/`. Commit.

### Task 1.3: Environment variables
- [ ] Replace `react-native-dotenv`/`@env` with `process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY` read in a new `src/config/env.ts` exporting `GOOGLE_MAPS_API_KEY: string` (logs via `logger.error` once if empty). Remove the babel plugin, `src/types/env.d.ts`, and the dependency. Add `.env.example` with `EXPO_PUBLIC_GOOGLE_MAPS_API_KEY=`. Update the three call sites. Commit.

### Task 1.4: Native stack navigator + edge-to-edge
- [ ] Switch `App.tsx` to `createNativeStackNavigator`; remove `@react-navigation/stack` and `react-native-gesture-handler` if nothing else needs them. Keep the same six routes, titles and flow. Map options (`headerLeft: () => null` → `headerBackVisible: false`, etc.).
- [ ] Audit every `navigation.navigate(...)` for the installed React Navigation major's semantics: returning to an existing Home with params (ChangeLocation → Home, LocationPermission manual entry, NoResults "Return to Search") must go back, not push a duplicate (use `popTo`/`popToTop` + params if the version requires it). Add a test or document how you verified.
- [ ] Android is edge-to-edge: replace `SafeAreaView` from `react-native` with `react-native-safe-area-context` (`SafeAreaView edges` or `useSafeAreaInsets`) in all screens and both modals so bottom bars/sheets clear the system nav bar. Add `<StatusBar style="dark" />` from `expo-status-bar`.
- [ ] Move `SplashScreen.preventAutoHideAsync()` to module scope in `App.tsx`; wrap `hideAsync` in try/catch.
- [ ] Verify: `npm run verify`, `npx expo export --platform android --platform ios`. Commit.

---

## Phase 2A — Data layer + Places API (New) (agent `data`, branch `fix/data-layer`)

**Owns:** `src/api/**`, `src/services/**`, `src/utils/**` (except `haptics.ts`, `settings.ts`), `src/types.ts`, `src/types/api.ts`, `src/constants/messages.ts` (additions), `src/constants/map.ts` (except `MAX_PARTICIPANTS`); in UI files ONLY these regions: `HomeScreen.handleSearch` + the LoadingOverlay `onTimeout` wiring, `ResultsScreen` sort/filter logic, fairness badge in `RestaurantList` and `RestaurantDetailScreen`, `RestaurantDetailScreen` details fetch + hours + travel comparison rendering, `LocationInput`'s `onPlaceSelected` signature, `ChangeLocationScreen`/`LocationPermissionScreen` calls to `resolveLocation`. New `src/components/FairnessBadge.tsx`.

**Defects to fix:** B3 errors cached (client caches any 200 incl. OVER_QUERY_LIMIT/REQUEST_DENIED); B13 API failures shown as "no results"; B1 batch >100 elements; B2/1.8 9999 sentinel scores as perfectly fair; B5/1.4 default sort is user's distance text with mixed units; B4 hours logic wrong (overnight, midnight, split, 24h, device TZ); B6 midpoint ignores travel mode and is distance- not time-based; B7 only first `type` used in nearby search; B8 `isOnMajorRoad` always true; B10 session token never sent with details; B11 stale last-known location (no maxAge); B12 Results midpoint ≠ search center; B14 technical errors reach UI, no geocode fallback when placeId fails; B15 open/closed + business_status dropped; B17 NaN when origin==destination; B18 price level 0 treated as unknown; C1/C2 per-venue Details + Directions in fallback path; C3 Distance Matrix on all venues before trimming; C4 unbounded cache; S3 raw axios error (with key) logged; S4 responses not validated; import cycle utils↔services; dead try/catch around functions that never throw; duplicated Google→Restaurant mapping and Nearby Search code; unused exports (`getSingleTravelInfo`, `parseDurationToMinutes`, `formatMinutesToDuration`, `getPriceLevelDescription`, `formatPlaceType` duplicate `capitalize`, `createApiError`, `hapticSuccess` stays, `MAP_CONFIG`, `ENDPOINTS.placePhoto`, `api/index.ts` barrel); 1.3/1.12 duplicated `LOCATION_CACHE_KEY`.

### Task A1: API clients
**Files:** `src/api/client.ts` (split if >300: `src/api/cache.ts`, `src/api/placesClient.ts`), tests in `src/api/__tests__/`.
- [ ] `TtlCache` (`get`, `set`, LRU max 200 entries, expired entries evicted on read/write). Tests: evicts least-recently-used beyond 200; expired entry returns undefined.
- [ ] Legacy client `googleMapsClient.get<T>(endpoint, params, { cacheTTL?, signal? })`: returns data for `OK`/`ZERO_RESULTS`; throws `AppError` for `REQUEST_DENIED` (API_KEY_INVALID), `OVER_QUERY_LIMIT` (QUOTA_EXCEEDED), `INVALID_REQUEST`, `NOT_FOUND`, `UNKNOWN_ERROR` (SERVER); HTTP/network/timeout/cancel → AppError (NETWORK/TIMEOUT/SERVER/CANCELLED). Caches only OK/ZERO_RESULTS. Tests for each status + "does not cache OVER_QUERY_LIMIT".
- [ ] `placesClient.post<T>(path, body, { fieldMask, cacheTTL?, signal? })` and `placesClient.get<T>(path, params, { fieldMask, … })` against `https://places.googleapis.com/v1`, headers `X-Goog-Api-Key`, `X-Goog-FieldMask`. Map HTTP errors via `error.status`: PERMISSION_DENIED/UNAUTHENTICATED → API_KEY_INVALID, RESOURCE_EXHAUSTED → QUOTA_EXCEEDED, INVALID_ARGUMENT → INVALID_REQUEST, NOT_FOUND → NOT_FOUND, 5xx → SERVER. Tests per mapping.
- [ ] Logging: endpoint path + status only; never params, headers, or the raw error object. Test that a logged failure does not contain the key.
- [ ] Remove `handleAxiosError`/`createApiError` once unused. Commit.

### Task A2: Places API (New) services
**Files:** `src/services/places.ts` (split by concern if needed: `placesSearch.ts`, `placeDetails.ts`, `autocomplete.ts`), `src/types/api.ts` (New response types + type guards), `src/utils/photos.ts`, `src/utils/priceLevel.ts`, tests.
- [ ] `getPlacePredictions(input, { sessionToken, bias?: Location, signal? }): Promise<PlacePrediction[]>` → POST `places:autocomplete` (`locationBias.circle` radius ≤ 50000; no bias when location unknown).
- [ ] `resolvePlaceLocation(placeId, sessionToken): Promise<{ location: Location; address: string }>` → GET `places/{id}?sessionToken=` mask `id,location,formattedAddress` (ends the autocomplete session).
- [ ] `searchNearbyPlaces({ center, radiusMeters, categories, signal }): Promise<Restaurant[]>` → POST `places:searchNearby`, `includedTypes: categories` (all of them in one call), `maxResultCount: 20`, mask `places.id,places.displayName,places.formattedAddress,places.location,places.rating,places.userRatingCount,places.priceLevel,places.photos,places.types,places.businessStatus,places.currentOpeningHours.openNow`. Exclude `CLOSED_TEMPORARILY`/`CLOSED_PERMANENTLY`. One mapper `toRestaurant(place)` (no other copy). Keep ≤ 3 photos per place.
- [ ] `getPlaceDetails(placeId, signal?)` → mask `id,nationalPhoneNumber,regularOpeningHours.weekdayDescriptions,currentOpeningHours.openNow,utcOffsetMinutes,editorialSummary` returning the detail-only Restaurant fields.
- [ ] `buildPhotoUrl(photoName, maxWidthPx = 800)` → `https://places.googleapis.com/v1/${photoName}/media?maxWidthPx=…&key=…`.
- [ ] `priceLevelFromApi(level?: string): number | null` (`PRICE_LEVEL_FREE`→0 … `PRICE_LEVEL_VERY_EXPENSIVE`→4, else null); `renderPriceLevelText(0)` → `'Free'`, `null` → `''`.
- [ ] Validate every response with type guards before use; malformed → `AppError('SERVER', ERROR_MESSAGES.SERVER_ERROR)`. Tests: request body/mask shape, closed-business filtering, price mapping incl. 0, malformed response.
- [ ] Commit per function group.

### Task A3: Opening hours
**Files:** `src/utils/businessHours.ts`, tests.
- [ ] Replace string parsing with: `getTodayHoursText(hours: OpeningHours | null | undefined, utcOffsetMinutes: number | null | undefined, now: Date): string` choosing `weekdayDescriptions[(venueLocalDay + 6) % 7]` where venueLocalDay uses the offset (falls back to device day when offset null); returns `ERROR_MESSAGES`/`INFO_MESSAGES` constant for missing data. Open state comes from `isOpenNow`/`currentOpeningHours.openNow` — delete `isBusinessOpen`, `parseBusinessHours`, `convertTimeToMinutes`, `getGoogleDayIndex`.
- [ ] Tests: Monday-first indexing; a venue at UTC+9 when device is UTC-8 picks the venue's day; missing hours → constant.
- [ ] Commit.

### Task A4: Travel times and scoring
**Files:** `src/services/distanceMatrix.ts`, `src/services/scoring.ts` (new, pure), `src/utils/fairness.ts`, `src/components/FairnessBadge.tsx`, `src/constants/map.ts`, tests.
- [ ] `getBatchTravelInfo(origins, venues, mode, signal?)`: destinations per request = `min(25, floor(100 / origins.length))`; keep `distance.value` as `distanceMeters`; failed element or failed batch → `ParticipantTravel` with nulls (never 9999). Tests: 4 origins × 30 venues → 2 requests each ≤ 100 elements; failed batch → nulls.
- [ ] `scoreVenue(travel: ParticipantTravel[], rating: number | null): { maxTimeDifference: number | null; averageTravelTime: number | null; score: number }` — weights as named constants (fairness 0.5, rating 0.3, time 0.2). Any null minutes → `maxTimeDifference = null`, `averageTravelTime = null`, and score strictly below every venue with complete data. Tests: incomplete data ranks below a complete venue with a 25-min gap; null rating uses neutral 3.
- [ ] `getFairnessLevel` + `FairnessBadge` per Shared Interfaces; use in `RestaurantList` and `RestaurantDetailScreen` (replace both inline copies). Tests for each level incl. unknown → renders nothing.
- [ ] Commit.

### Task A5: Midpoint, venue search, orchestration
**Files:** `src/services/midpoint.ts` (new; move `calculateRoadMidpoint`/`findPracticalMidpoint`/`calculateMidpoint` out of `location.ts`), `src/services/meetingSearch.ts` (new), `src/services/location.ts` (device location only), `src/services/geocoding.ts` (move `resolveLocation` here from utils — breaks the import cycle; update callers), tests.
- [ ] Road midpoint (2 people): Directions with the selected `mode`; walk steps accumulating `duration.value` to half the total duration and interpolate within the step by time; zero-length route or identical endpoints → return the shared point (no NaN). 3+ people: centroid. Tests: time-based point differs from distance-based on an asymmetric fixture; identical endpoints → that point.
- [ ] Practical midpoint: nearby search uses the user's selected categories; drop `isOnMajorRoad`; candidates with null travel data never win.
- [ ] `searchMeetingPlaces` (Shared Interfaces): resolve all participants in parallel (`resolvePlaceLocation` when placeId, else Geocoding; if placeId resolution fails fall back to geocoding the address); compute search center; `searchNearbyPlaces` (expand radius through `SEARCH_RADIUS.EXPANDED` only while empty); trim to the 40 candidates nearest the center (`haversineDistance`) BEFORE Distance Matrix; score; sort by score; top `MAX_RESULTS.RESTAURANTS`. Returns `empty` with `ERROR_MESSAGES.NO_PLACES_FOUND` only when the APIs succeeded with nothing; API failures return `error` with the AppError's message; respects `signal` (throws/returns nothing after abort). Remove the old per-venue Directions/Details fallback path entirely. Tests: geocode failure for "Them 2" → error naming the invalid address message; REQUEST_DENIED → API key message (not empty); abort mid-search → resolves without results and makes no further client calls.
- [ ] `getLastKnownLocation`: pass `maxAge` 10 min and `requiredAccuracy` 1000 m (named constants). Single location-cache key.
- [ ] Commit per sub-step.

### Task A6: Wire UI to the new data layer
**Files (regions listed under Owns):** `HomeScreen.tsx`, `ResultsScreen.tsx`, `RestaurantList.tsx`, `RestaurantDetailScreen.tsx`, `LocationInput.tsx`, `ChangeLocationScreen.tsx`, `LocationPermissionScreen.tsx`, `src/types.ts`.
- [ ] HomeScreen `handleSearch` → `searchMeetingPlaces` with an `AbortController` held in a ref; a new search or LoadingOverlay cancel aborts the previous one; results from a stale request never set state or navigate; navigate to `Results` with `searchCenter`. Cancel sets no error (user chose to cancel).
- [ ] `LocationInput.onPlaceSelected(placeId, description, sessionToken)`; HomeScreen stores the token on the participant entry and passes it in `MeetingSearchInput`.
- [ ] ResultsScreen: default sort `'recommended'` (by `score`), add the option to SortModal list, `'distance'` sorts by `travel[0].distanceMeters` with nulls last, `'price'` puts null last; no NaN comparisons. Tests for the sort comparator (extract to `src/utils/sortRestaurants.ts`).
- [ ] RestaurantDetailScreen: details fetch uses `getPlaceDetails`; hours via `getTodayHoursText`; travel comparison renders from `travel[]` and shows "—" for nulls.
- [ ] Commit; then `git merge origin/main`, verify, push.

---

## Phase 2B — UI behaviour (agent `ui`, branch `fix/ui-behavior`)

**Owns:** `src/providers/**` (new SavedPlacesProvider), `src/hooks/useSavedPlaces.ts`, `src/hooks/useLocationPermission.ts`, `src/components/FilterModal.tsx`, `LocationInput.tsx` (except the `onPlaceSelected` signature), `LoadingOverlay.tsx`, `ErrorBoundary.tsx`, `OfflineNotice.tsx`, `ImageCarousel.tsx`, `StaticMapPreview.tsx`, `NoResultsScreen.tsx`, `App.tsx`, `src/constants/map.ts` `MAX_PARTICIPANTS` only, `src/constants/messages.ts` (additions); in screens: HomeScreen location bootstrap/participants/OfflineNotice/keyboard/error display (NOT `handleSearch`), ChangeLocation/LocationPermission flow (NOT their `resolveLocation` calls), RestaurantDetail action handlers (map link, call, share, directions).

**Defects to fix:** saved places split state (two hook instances overwrite each other); FilterModal keeps unapplied edits; LocationInput stale dropdown after selection (in-flight request) and re-fetch/re-open on `userLocation` change or row reuse; participant rows keyed by index; MAX_PARTICIPANTS 5→4; Home dead end when no location (no retry/manual entry, false "Using last known location" message); late background GPS fix overwrites a user-chosen location (also `handlePreciseLocationPrompt` updates location without address); location services off routed to app settings instead of device location settings; denied users must retype address every launch; double `navigation.reset` in denied path; unguarded `hasServicesEnabledAsync`; useLocationPermission AppState listener not cleaned up on unmount; ChangeLocation applies a location after the user backed out; ChangeLocation ignores `previousAddress`; OfflineNotice rendered twice; ErrorBoundary loops on "Try Again" and shows raw `error.message`; NoResults always says "No Results Found" with no retry; LoadingOverlay Lottie loops while invisible (and may be focusable by TalkBack); keyboardVerticalOffset hardcoded 64/80; RestaurantDetail address opens Apple Maps on Android, `tel:` has no catch, share duplicates the URL on iOS, Directions silently no-ops without user location; ImageCarousel loads all photos per card on mount; StaticMapPreview unrounded coordinates and `size` double-scaled past 640.

### Task B1: Saved places provider
- [ ] Tests (RTL): two consumers under one provider — toggling in one updates the other; toggling before storage load completes merges with stored IDs rather than overwriting; persisted value written outside the state updater.
- [ ] Implement per Shared Interfaces; wrap the app in `App.tsx`; `useSavedPlaces` re-export keeps call sites unchanged. Commit.

### Task B2: FilterModal resync
- [ ] Test: change rating, close without applying, reopen → shows applied filters; Reset then close → applied filters unchanged.
- [ ] Re-sync draft state from `initialFilters` whenever `visible` becomes true. Commit.

### Task B3: Participants and LocationInput
- [ ] `MAX_PARTICIPANTS = 4`; participant entries get a stable `id` (counter or generated) used as the React key.
- [ ] LocationInput: request-id ref bumped on selection/clear and checked after each await; no render reads a ref; predictions are fetched only for user-typed text (not when `userLocation` changes or a selected value arrives via props). Tests: response resolving after selection does not show predictions; changing `userLocation` does not refetch; prop value change does not open the dropdown.
- [ ] Commit.

### Task B4: Location bootstrap and permission flow
- [ ] Extract HomeScreen location bootstrap into `src/hooks/useUserLocation.ts` (state machine: `loading | ready | unavailable | denied`) with `retry()`; a user-chosen location (ChangeLocation params) sets a `userOverride` flag that any later GPS result must not override. Tests: late GPS after override is ignored; all tiers fail → `unavailable` (not stuck loading); denied + cached manual location → `ready` with that location (no redirect).
- [ ] HomeScreen: `unavailable` shows the message plus "Try again" and "Enter location manually" (→ ChangeLocation); fix `LOCATION_TIMEOUT` text (no false fallback claim); single reset on denial; services-off → open device location settings (`Linking.sendIntent('android.settings.LOCATION_SOURCE_SETTINGS')` on Android, app settings on iOS) via `src/utils/settings.ts`; manual locations saved to the location cache.
- [ ] `useLocationPermission`: remove AppState subscription on unmount; don't re-request permission from the listener.
- [ ] ChangeLocation: prefill from `previousAddress`; ignore resolve results after the screen loses focus/unmounts. Commit per sub-step.

### Task B5: App shell, errors, overlays, detail actions
- [ ] Remove HomeScreen's `OfflineNotice` (keep the app-level one); give it `accessibilityRole="alert"` / live region.
- [ ] ErrorBoundary: generic `ERROR_MESSAGES` text, logs the error, "Go to Home" resets navigation to Home via a navigation container ref; "Try Again" retained.
- [ ] NoResults: title/body from the error message when present, "Try again" (go back to Home preserving inputs) plus existing action.
- [ ] LoadingOverlay: mount `LottieView` only while visible; hidden overlay not accessible (`accessibilityElementsHidden`/`importantForAccessibility="no-hide-descendants"`).
- [ ] Keyboard offsets via `useHeaderHeight()`.
- [ ] RestaurantDetail: address opens `getShareUrl`/platform maps URL; `tel:` has `.catch` + Alert with a messages constant; share passes the URL once (message or url per platform); Directions without user location shows an Alert.
- [ ] Commit per item group.

### Task B6: Image and static map cost
- [ ] ImageCarousel: `initialNumToRender={1}`, `windowSize={2}` (photos load as the user pages).
- [ ] StaticMapPreview: round coordinates to 4 decimals; `size` ≤ 640×640 in points with `scale=2`. Test the URL builder (extract to a pure function). Commit, merge `origin/main`, verify, push.

---

## Phase 3 — Refactors & accessibility (after A and B merge)

### Workstream C1 — Screens (agent `screens`, branch `refactor/screens`)
**Owns:** `src/screens/**`, `src/styles/**`, new screen sub-components under `src/components/home/`, `src/components/detail/`, `src/components/location/`, new hooks.
- [ ] Split every screen file to < 300 lines: HomeScreen (`useSearchPreferences`, `useParticipants`, `RouteCard`, `ParticipantRow`), RestaurantDetailScreen (`BusinessHours`, `TravelComparison`, `DetailActionBar`, styles file, `usePlaceDetails` via react-query `useQuery(['placeDetails', id])` with retry and an error+retry UI), LocationPermissionScreen (`PermissionStepCard`, `ManualLocationForm` shared with ChangeLocation, styles file). Remove unused styles in `App.styles.ts` (< 300 lines).
- [ ] Validate stored travel mode / categories with type guards (drop `as` casts); `useWindowDimensions` instead of module-level `Dimensions`; Results empty state names the selected categories and offers "Clear filters"; remove dead imports/vars.
- [ ] Accessibility: label + role on every touchable in screens (share, call, hours toggle with `expanded` state, filter pills with readable price labels, permission links, banners), touch targets ≥ 44pt (Results pills, permission links, detail rows, "Add person"), error text announced (`accessibilityLiveRegion`/`AccessibilityInfo.announceForAccessibility`).
- [ ] Hardcoded strings/duplicated messages → constants; magic numbers → tokens.
- [ ] Commit per screen.

### Workstream C2 — Components (agent `components`, branch `refactor/components-a11y`)
**Owns:** `src/components/**` (not `home/`, `detail/`, `location/`), `src/constants/colors.ts`, `src/constants/spacing.ts`, `src/constants/shadows.ts`.
- [ ] Contrast to WCAG AA (≥ 4.5:1 for text < 18pt): adjust `SUCCESS`, `WARNING`, `OPEN_TEXT`, `CLOSED_TEXT`, and text-on-`PRIMARY` usage; add a unit test computing contrast ratios for each text/background token pair used. Distinguish participants by label, not colour only.
- [ ] RestaurantList: split `RestaurantCard.tsx` (< 300 lines each); card a11y so the heart is reachable and travel times/price/open state are announced; stable `onToggleSave(id)` so `React.memo` holds; entry animation only on first mount.
- [ ] FilterModal: merge duplicated platform slider branches and draft state; labels on sliders; close buttons labelled and ≥ 44pt; Apply `disabled` + `accessibilityState`.
- [ ] Pickers (TravelModePicker, CategoryPicker, SortModal): `accessibilityRole` + `accessibilityState={{ selected }}`; chips ≥ 44pt; remove dead `isDisabled`/`MAX_CATEGORIES` logic or make it real; `React.memo` on LocationInput/CategoryPicker/TravelModePicker; LocationInput `accessibilityLabel` per participant and prediction rows with roles.
- [ ] Hardcoded colours/strings/magic numbers in components → tokens/constants; iOS shadows (move `overflow: 'hidden'` to an inner view); modal sheets reach the bottom edge using safe-area insets; ImageCarousel width from `onLayout` (no paging drift) and clamped `activeIndex`; RatingDisplay label; AnimatedSplash unused ref.
- [ ] Commit per component group.

---

## Phase 4 — Integrator wrap-up
- [ ] Update README (setup: `.env` with `EXPO_PUBLIC_GOOGLE_MAPS_API_KEY`, required Google APIs incl. Places API (New), `npm run verify`), TECHNICAL_DOCUMENTATION (architecture after refactor), CLAUDE.md SDK version and commands.
- [ ] Whole-repo review; fix findings; final report to the user including manual steps (enable Places API (New) on the key, rename EAS env var, run an EAS preview build and smoke-test on device).
