# MeetHalfway Technical Documentation

How the app is built as of the 2026-11 remediation and redesign: architecture, the search pipeline, the API layer, error handling, state, the design system, testing, and build and release.

The code is the source of truth. The history and the reasoning behind each decision are in [docs/superpowers/plans/2026-11-28-meethalfway-remediation.md](docs/superpowers/plans/2026-11-28-meethalfway-remediation.md). `MeetHalfway_Architecture.excalidraw` was drawn before the remediation and still shows the old `location.ts` / `places.ts` layout. Where it disagrees with this document, this document is correct.

## Contents

1. [Stack](#1-stack)
2. [App shell, navigation and screens](#2-app-shell-navigation-and-screens)
3. [Data flow and the search pipeline](#3-data-flow-and-the-search-pipeline)
4. [User location](#4-user-location)
5. [API layer and caching](#5-api-layer-and-caching)
6. [Error handling](#6-error-handling)
7. [State and persistence](#7-state-and-persistence)
8. [Design system and accessibility](#8-design-system-and-accessibility)
9. [Testing strategy](#9-testing-strategy)
10. [Build and release](#10-build-and-release)
11. [Known limitations](#11-known-limitations)

---

## 1. Stack

| Area | Choice | Notes |
|---|---|---|
| Runtime | Expo SDK 58, React Native 0.88, React 19.3 | New architecture; Hermes |
| Language | TypeScript 6, `strict` | `tsconfig.json` extends `expo/tsconfig.base` |
| Navigation | React Navigation 7, `@react-navigation/native-stack` | One stack, six routes |
| Maps | `react-native-maps` 1.29 | No `provider` prop, so each platform uses its default: Apple Maps on iOS, Google Maps SDK on Android |
| Sheets and motion | `@gorhom/bottom-sheet` 5, Reanimated 4 (+ `react-native-worklets`), Gesture Handler | |
| HTTP | axios | Two clients, one for each Google API family (§5) |
| Request state | `@tanstack/react-query` 5 | Only for place details (§7) |
| Persistence | AsyncStorage | §7 |
| Device | expo-location, NetInfo, expo-haptics, expo-image, Lottie | |
| Tests | Jest 30, jest-expo, React Native Testing Library 14 | §9 |
| Lint | ESLint 9 flat config, `eslint-config-expo` | `no-console` is an error everywhere except `src/utils/logger.ts` |

Google Maps Platform services the app calls:

| Service | Endpoint | Used by |
|---|---|---|
| Places API (New): Autocomplete | `POST places.googleapis.com/v1/places:autocomplete` | `services/autocomplete.ts` |
| Places API (New): Place Details | `GET /v1/places/{id}` | `services/autocomplete.ts` (location), `services/placeDetails.ts` (detail screen) |
| Places API (New): Nearby Search | `POST /v1/places:searchNearby` | `services/placesSearch.ts` |
| Places API (New): Photos | `GET /v1/{photoName}/media` | `utils/photos.ts` (URLs handed to expo-image) |
| Geocoding API | `GET maps.googleapis.com/maps/api/geocode/json` | `services/geocoding.ts` |
| Directions API (Google legacy service) | `GET /maps/api/directions/json` | `services/midpoint.ts` |
| Distance Matrix API (Google legacy service) | `GET /maps/api/distancematrix/json` | `services/distanceMatrix.ts` |

The code calls the `maps.googleapis.com` family (Geocoding, Directions, Distance Matrix) the "legacy" client, as opposed to Places API (New).
| Maps SDK for Android | native | `react-native-maps` on Android |

---

## 2. App shell, navigation and screens

### Provider tree (`App.tsx`)

```
GestureHandlerRootView
└─ SafeAreaProvider
   └─ BottomSheetModalProvider        (picker sheets portal here: they only see safe-area context)
      ├─ StatusBar style="dark"
      └─ QueryProvider
         ├─ SavedPlacesProvider
         │  └─ NavigationContainer ref={navigationRef}
         │     └─ ErrorBoundary       (app-level)
         │        ├─ OfflineNotice    (the only instance)
         │        └─ Stack.Navigator  (native stack)
         └─ AnimatedSplash            (overlay, first launch)
```

`SplashScreen.preventAutoHideAsync()` runs at module scope. The native splash hides when the navigator is ready, and then the Lottie `AnimatedSplash` plays briefly over the app. `navigationRef` (`src/navigation/navigationRef.ts`) lets code outside screens reset the stack. The `ErrorBoundary` "Go to Home" action uses it.

### Routes (`RootStackParamList` in `src/types.ts`)

| Route | Params | Header | Purpose |
|---|---|---|---|
| `Home` | `{ newLocation?, newAddress? }` | hidden | Map, search sheet, search progress overlay |
| `ChangeLocation` | `{ previousLocation, previousAddress, permissionDenied? }` | "Change Location" | Pick the user's own starting point (current location or typed address) |
| `LocationPermission` | — | "Location Access", no back, no swipe-back | Shown when permission is denied or Location Services are off and no typed fallback is remembered |
| `Results` | `{ restaurants, participants, searchCenter, travelMode, categories? }` | hidden | Map with numbered pins and a bottom sheet of places |
| `RestaurantDetail` | `{ restaurant, participants, travelMode }` | place name | Photos, details, travel comparison, actions |
| `NoResults` | `{ errorMessage? }` | "No Results", no back | Empty search or failed search |

Navigation rules:

- **Returning to Home preserves its state.** ChangeLocation and NoResults use `navigation.popTo('Home', …)`. Results' Back and Edit both call `goBack()`. Participants, travel mode and categories survive, because Home is never pushed twice.
- **Resets** happen only on the permission path. When `useUserLocation` reports `denied`, Home calls `reset` to LocationPermission. LocationPermission resets back to Home, with the typed location as params when the user entered one. `ErrorBoundary` → "Go to Home" also resets to Home.
- **The user's own location comes back as params.** ChangeLocation or LocationPermission returns `newLocation` and `newAddress`. Home applies them through `useUserLocation().setUserLocation` and then clears the params. `INFO_MESSAGES.CURRENT_LOCATION` as the address means "device location", which is stored as a null address.

### Screens

- **Home** (`screens/HomeScreen.tsx`, components in `components/home/`). A full-bleed `HomeMap` centred on the user with a pulsing `ParticipantMarker`, and `HomeSheet` over it:
  - a title ("Where are you two meeting?" / "…all meeting?")
  - the route block: a "You" row with *Change*, and a row per other person (their address, or *Add location*) with remove controls. Tapping a person's row swaps the sheet's content for `AddressSearchPanel`: the sheet grows to full height above the keyboard, with a search field and a full-width suggestion list (`PredictionRow`: name, area, distance). Picking a suggestion, *Done*, the keyboard's done key or Android back returns to the sheet; whatever was typed stays as the address
  - *Add person*, up to `MAX_PARTICIPANTS = 4` people in total
  - travel-mode and category pills that open bottom-sheet pickers (`TravelModeSheet`, `CategorySheet`; the last category can't be deselected)
  - *Find the middle*, disabled until every person has an address

  While location is being detected, or detection failed, the route block is replaced by `LocationStatus`, which offers *Try again* and *Enter location manually*. On Android, a `PrecisionBanner` asks for precise location when only approximate location is granted. During a search, the sheet is replaced by `SearchProgressOverlay` (three steps, a progress bar and Cancel). After 30 s it adds a "taking longer" line and keeps Cancel available. The map then frames the participants, routes and midpoint as progress events arrive.
- **Results** (`screens/ResultsScreen.tsx`, `components/results/`).
  - `ResultsMap` shows participant dots and a numbered `ResultPin` per place.
  - `ResultsSummaryBar` floats over the map with Back, "You and Them" / "You and N others", mode and categories, and Edit.
  - A `@gorhom/bottom-sheet` has snap points at 30 / 54 / 90 % and opens at 54 %. It holds a header ("N places in the middle"), `SortChips` (Best match, Fairest, Top rated, plus a Filters chip that opens `FilterModal`), and a `BottomSheetFlatList` of `ResultRow`s. Each row has a thumbnail with a rank badge, the name, a save heart, a meta line and a `TravelSplitBar`.
  - Selection is shared between map and list (`useResultSelection`, `usePinnedResult`). Tapping a pin selects its place and shows it in a pinned slot above the list. Otherwise the top visible row is highlighted, and so is its pin.
- **RestaurantDetail** (`screens/RestaurantDetailScreen.tsx`, `components/detail/`). `ImageCarousel` with the heart, the name, an open/closed badge, rating, price and type, the editorial summary, and `TravelComparison` (one card per person, plus a `FairnessBadge`). It also shows the address (opens the maps app), `BusinessHours` (today's hours in the venue's time zone, expandable to the full week) and the phone number. `DetailActionBar` holds Directions, Share and Call. `usePlaceDetails` loads details, with one retry and an inline error with a *Try Again* button.
- **ChangeLocation** and **LocationPermission** (`components/location/`). Both share `ManualLocationForm`, which puts an autocomplete address field inside a card. `useLocationRequest` makes sure that leaving the screen, or starting another lookup, discards a stale result. LocationPermission walks through two steps (`PermissionStepCard`): open Settings, then apply. Device Location Services settings open when they're off; otherwise the app's own settings page opens.
- **NoResults** shows only known app messages (anything else falls back to the generic empty-search text). An empty search gets tips; a failure gets the error title. The button returns to Home with inputs intact, and the outcome is announced to screen readers.

---

## 3. Data flow and the search pipeline

### From button to results

```
HomeScreen.runSearch
  └─ useMeetingSearch.search(input, onProgress)      owns the AbortController
       └─ searchMeetingPlaces(input, { signal, onProgress })   services/meetingSearch.ts
            ├─ progress events ──► searchProgressReducer ──► SearchProgressOverlay + HomeMap
            └─ result: results | empty | error
  ├─ results ─► navigate('Results', { restaurants, participants, searchCenter, travelMode, categories })
  ├─ empty/error ─► navigate('NoResults', { errorMessage })
  └─ null (cancelled or superseded) ─► do nothing
```

`useMeetingSearch` aborts any search still running when a new one starts, when Cancel is pressed and on unmount. It resolves to `null` for a search that is no longer current, so stale work can never set state or navigate. After starting a search, Home clears every participant's autocomplete session token, because the search's place lookups end those sessions.

### `searchMeetingPlaces` step by step

`searchMeetingPlaces` never rejects. It returns `{ kind: 'results' }`, `{ kind: 'empty' }` when every API call succeeded and found nothing, or `{ kind: 'error', message }` with a user-safe message. It calls `throwIfAborted(signal)` between steps, and once `signal` aborts it makes no further calls and emits no further progress.

| # | Step | Code | Detail |
|---|---|---|---|
| 1 | Resolve participants | `geocoding.resolveLocation` | All in parallel. An autocomplete pick is resolved by Place Details (New) with the essentials mask `id,location,formattedAddress` and the session token, which ends the billing session. A typed address, or a failed place lookup, falls back to Geocoding. An unknown address becomes `GEOCODING_FAILED` → "Unable to find that location". Emits `resolved`. |
| 2 | Midpoint | `midpoint.calculateRoadMidpoint` | **2 people:** Directions for the selected mode. Walk the leg's steps adding up `duration.value` until half the total, then interpolate by time inside that step, along the step's own polyline when it has one. Identical endpoints return the shared point (no NaN). The route's overview polyline is split at the midpoint into one segment per person for the map. **3–4 people:** centroid with straight segments. Transient failures fall back to the centroid. Emits `route` (total minutes for 2 people, else null). |
| 3 | Practical midpoint | `midpoint.findPracticalMidpoint` | Nearby Search around the midpoint for the selected categories, starting at 500 m and widening through `SEARCH_RADIUS.EXPANDED` (up to 30 km) only while empty. Score the 10 nearest (`MAX_RESULTS.VENUES_FOR_MIDPOINT`) with one Distance Matrix call, then move the search centre to the best-scoring venue with complete travel data. Otherwise keep the midpoint. |
| 4 | Area name | `geocoding.reverseGeocodeAreaName` | Neighbourhood, then sublocality, then locality. Purely decorative: it runs alongside step 5, and every failure resolves to null. Emits `midpoint` with the search centre and area name. |
| 5 | Venue search | `placesSearch.searchNearbyPlaces` | One Nearby Search (New) with **all selected categories** in `includedTypes`, `maxResultCount: 20`, and a circle `locationRestriction` from 1.5 km, widening only while empty. `CLOSED_TEMPORARILY` / `CLOSED_PERMANENTLY` businesses are dropped. `toPlaceSummary` is the single place-to-venue mapper (≤ 3 photos, Places price level → 0–4, `openNow`). No venues → `empty` with `NO_PLACES_FOUND`. |
| 6 | Trim | `meetingSearch.nearestTo` | Keep the 40 candidates nearest the centre (haversine) **before** any Distance Matrix work. |
| 7 | Travel times | `distanceMatrix.getBatchTravelInfo` | Origins = every participant. Destinations per request = `min(25, floor(100 / origins))`, so no request exceeds 100 elements. Batches run in parallel. Emits `travelTimes` with `0/total` first, then after each batch. A failed element or batch becomes `ParticipantTravel` with nulls (never a sentinel). A rejected key, exhausted quota or cancellation is rethrown, and so is the last failure when **every** batch fails, so being offline doesn't produce a list of unranked venues. |
| 8 | Score and rank | `scoring.scoreVenue` | See below. Sort by score, keep the top `MAX_RESULTS.RESTAURANTS` (20). |

One Nearby Search returns at most 20 places, so today the 40-candidate cap in step 6 and the 20-result cut in step 8 never bind, and step 7 makes one Distance Matrix request. They are safety limits in case more candidates are ever gathered.

A typical two-person search makes about seven Google requests:

- one place lookup per other person
- Directions
- Nearby Search and Distance Matrix for the practical midpoint
- reverse geocoding
- Nearby Search and Distance Matrix for the venues

Widening radii adds Nearby Search calls. Three or four people skip Directions.

### Scoring (`services/scoring.ts`)

Every component is on a 0–100 scale:

```
fairness   = 100 − min(maxTimeDifference, 100)      maxTimeDifference = slowest − fastest trip (min)
rating     = (rating ?? 3) / 5 × 100                 unrated venues get a neutral 3
travelTime = 100 − min(averageTravelTime, 100)

score = 0.5 × fairness + 0.3 × rating + 0.2 × travelTime      (SCORE_WEIGHTS)
```

If any participant's travel time is unknown, `maxTimeDifference` and `averageTravelTime` are `null` and `score = 0.3 × rating − 100`. That is always below every venue with complete data, so incomplete venues rank last. They also get no fairness badge and a grey split-bar segment, and the sorts put them after known values without NaN comparisons (`utils/sortRestaurants.ts`).

Fairness levels (`utils/fairness.ts`, `FAIRNESS_THRESHOLDS`):

| Level | Gap |
|---|---|
| Very Fair | ≤ 5 min |
| Somewhat Fair | ≤ 15 min |
| Uneven | > 15 min |
| `unknown` | any trip unknown; the badge renders nothing |

The split bar shows "Even split" at 0 min and colours the gap label green up to 5 min.

### Progress events

```ts
type SearchProgress =
  | { step: 'resolved'; participants }
  | { step: 'route'; totalDurationMinutes: number | null; routeSegments: Location[][] }
  | { step: 'midpoint'; searchCenter; areaName: string | null }
  | { step: 'travelTimes'; completed: number; total: number };
```

`utils/searchProgress.ts` folds these events into three rows ("Route between you", "Halfway point", "Checking travel times") and a bar fill that never decreases. A step is never moved backwards if events arrive out of order.

---

## 4. User location

`hooks/useUserLocation.ts` is a small state machine: `loading → ready | unavailable | denied`.

1. Check Location Services and load any remembered typed location. If services are off, use the typed location, or report `denied`.
2. Read the permission without prompting. Prompt only when it's undetermined, or denied but still askable, **unless** the user previously typed an address over a denied permission. Denied → typed location or `denied`.
3. Get a quick fix: the OS last-known position (≤ 10 min old, ≤ 1 km accuracy), then the app's cached fix (≤ 24 h), then a 5 s current-position attempt. Then get a fresh fix (10 s timeout) in the background.
4. No fix at all → `unavailable`, with a message plus *Try again* and *Enter location manually*.

Rules:

- **A user-chosen location wins.** `setUserLocation` sets an override, so no later device fix can replace it. `retry()` clears the override.
- **Typed fallback.** An address typed while device location is unusable (permission denied or services off) is saved as next launch's fallback (`@meethalfway/manualLocation`). If it was typed over a denied permission, the app stops re-prompting while the permission stays denied. Choosing device location, or location starting to work again, clears it.
- **Precise location.** On Android with approximate-only permission, `requestPreciseLocation` offers to open Settings. The fix it produces never replaces a chosen address.

`services/location.ts` handles the device side: permission check (Android `fine` vs `coarse` → `granted` / `limited`), last-known and current position with timeout, and the single location cache key `@meethalfway/lastLocation`. `utils/settings.ts` opens the app's settings page, or on Android the device Location Services screen (`android.settings.LOCATION_SOURCE_SETTINGS`).

---

## 5. API layer and caching

### Clients (`src/api/client.ts`)

| Client | Base URL | Auth | Methods |
|---|---|---|---|
| `googleMapsClient` | `https://maps.googleapis.com/maps/api` | `key` query param | `get(endpoint, params, guard, { cacheTTL, signal })` |
| `placesClient` | `https://places.googleapis.com/v1` | `X-Goog-Api-Key` header | `get`/`post(path, …, guard, { fieldMask, cacheTTL, signal })`; `fieldMask` is required, sent as `X-Goog-FieldMask`, and decides the billing tier |

Both use a 15 s timeout and accept an `AbortSignal`. Every call passes a **response guard** (a type guard from `src/types/api.ts`), and data that fails it becomes `AppError('SERVER')`. Services never use an unvalidated response. Field masks are kept minimal and defined next to each call: Nearby Search, Place Details for the detail screen, the essentials-only location lookup, and Autocomplete.

### Cache (`src/api/cache.ts`)

`TtlCache` is a bounded LRU with per-entry expiry: at most 200 entries per client. A read refreshes recency and drops an expired entry. A write sweeps expired entries and then evicts the least recently used beyond the bound.

- **Only successes are cached.** For the legacy client that means status `OK` or `ZERO_RESULTS` with a passing guard. For Places it means a 2xx response with a passing guard. Errors throw before `cache.set`, so a denied key, an exhausted quota or an outage is never replayed from cache.
- The cache key is the method, path, field mask (Places) and the sorted params or JSON body.
- TTLs (`CACHE_TTL`):

  | Request | TTL |
  |---|---|
  | Geocoding | 24 h |
  | Directions, Distance Matrix | 5 min |
  | Nearby Search, Place Details | 10 min (details carry the live open state, so they must not outlive search results) |
  | Autocomplete | 1 min |

- The cache is in memory and lasts for the session. Don't add a second cache on top of it. `usePlaceDetails` deliberately configures React Query to keep no copy (§7).

### Error mapping (`src/api/apiErrors.ts`)

Every failure becomes an `AppError` with a code and a user-safe message from `ERROR_MESSAGES`:

| Source | Mapping |
|---|---|
| Legacy client `status` field | `REQUEST_DENIED`, `OVER_DAILY_LIMIT` → `API_KEY_INVALID`; `OVER_QUERY_LIMIT` → `QUOTA_EXCEEDED`; `INVALID_REQUEST`, `MAX_*` → `INVALID_REQUEST`; `NOT_FOUND` → `NOT_FOUND`; `UNKNOWN_ERROR` / missing → `SERVER` |
| Places `error.status` | `PERMISSION_DENIED`, `UNAUTHENTICATED` → `API_KEY_INVALID`; `RESOURCE_EXHAUSTED` → `QUOTA_EXCEEDED`; `INVALID_ARGUMENT`, `FAILED_PRECONDITION`, `OUT_OF_RANGE` → `INVALID_REQUEST`; `NOT_FOUND`; `DEADLINE_EXCEEDED` → `TIMEOUT`; `INTERNAL`, `UNAVAILABLE`, … → `SERVER` |
| HTTP status (no API status) | 401/403 → `API_KEY_INVALID`, 404 → `NOT_FOUND`, 408 → `TIMEOUT`, 429 → `QUOTA_EXCEEDED`, 5xx → `SERVER`, other 4xx → `INVALID_REQUEST` |
| Transport | axios timeout → `TIMEOUT`, no response → `NETWORK`, abort → `CANCELLED` |

The raw axios error is never attached as `cause`, because its config contains the API key. Logging records only the method, the path, the code and the HTTP or API status, for example `Google API POST /places:searchNearby failed: API_KEY_INVALID (HTTP 403 PERMISSION_DENIED)`. Params, headers and bodies are never logged.

`isFatalApiError` marks `CANCELLED`, `API_KEY_INVALID` and `QUOTA_EXCEEDED` as fatal. These abort the whole search, because retrying with other inputs can't succeed. Everything else degrades (next section).

---

## 6. Error handling

- **`AppError`** (`utils/errors.ts`) carries a `code` and a `userMessage` that is always an `ERROR_MESSAGES` value. `toUserMessage(error, fallback)` returns an AppError's message, a known app message, or the fallback. Raw `error.message` is never rendered. `isCancellation` recognises a CANCELLED AppError, an axios cancel and `AbortError`.
- **The search** returns `error` results instead of throwing (§3). Home routes them to NoResults, which shows only known messages and says whether the search was empty or failed.
- **Graceful degradation:**

  | Failure | Fallback |
  |---|---|
  | Place lookup for an autocomplete pick | Geocode the address text |
  | Directions (non-fatal) | Centroid midpoint |
  | Practical midpoint (non-fatal) | Route midpoint |
  | Area name | None shown |
  | One Distance Matrix batch | Unknown travel for those venues, ranked last |
  | Place details | Search-time data stays on screen, with an inline error and Retry |
  | Device location | Cached fix, then manual entry |

- **`ErrorBoundary`** wraps the navigator and every screen. It shows a generic message and logs the error and component stack. *Try Again* re-renders the subtree, and *Go to Home* resets the stack.
- **`OfflineNotice`** (NetInfo) is a single app-level banner with an alert role and a screen-reader announcement.
- **Detail actions** (`hooks/useRestaurantActions.ts`): failing to open a maps app or start a call shows an Alert with a message constant. Directions without a known start explain why instead of doing nothing. Share passes the maps link exactly once per platform.
- **Logging:** `utils/logger.ts` only. `log`, `info` and `warn` are dev-only, and `error` always logs. No precise user locations, keys or request params are logged.

---

## 7. State and persistence

Most state is local and lives as close to its use as possible.

| Hook / provider | Owns |
|---|---|
| `useUserLocation` | The user's starting point and its status (§4) |
| `useParticipants` | The other people: `{ id, address, placeId, sessionToken }[]`, 1–3 entries, with stable ids as React keys, plus `add`, `remove`, `update`, `canAdd`, `isComplete` |
| `useSearchPreferences` | Travel mode (default driving) and categories (default restaurants), loaded from and saved to AsyncStorage. A choice made before loading finishes is never overwritten. |
| `useMeetingSearch` | The running search's AbortController and `isSearching` |
| `usePlaceDetails` | Detail-screen request state via React Query: `['placeDetails', id]`, `retry: 1`, cancelled on unmount. It uses `staleTime: 0`, `gcTime: 0` and `refetchOnMount: true`, so the API client's TTL cache stays the only cache. `withPlaceDetails` merges the result into the search-time venue. |
| `SavedPlacesProvider` / `useSavedPlaces` | One app-wide set of saved place ids (`savedIds`, `isSaved`, `toggleSaved`, `isLoaded`). Toggles made before storage loads are kept as intent and merged onto the stored ids, never overwriting them. Writes happen outside state updaters. `hooks/useSavedPlaces.ts` re-exports it. |
| `QueryProvider` | The shared `QueryClient` (defaults: 5 min stale, 30 min GC, no refetch on focus, reconnect or mount) |

Smaller hooks: `useLocationPermission`, `useLocationRequest`, `useManualLocationSubmit`, `usePlaceAutocomplete` (shared by Home's address search and `LocationInput`: debounced 300 ms, ≥ 3 characters, one session token per pick, stale responses dropped), `useDebounce`, `useReduceMotion`, `useScreenReaderAnnouncement`, `useDismissOnBack`, `useKeyboardVerticalOffset`, `useScrollFieldIntoView`, `useRestaurantActions`.

Search results travel to Results and RestaurantDetail as navigation params. They aren't persisted.

AsyncStorage keys:

| Key | Written by | Content |
|---|---|---|
| `@meethalfway/lastLocation` | `services/location.ts` | The last device fix with a timestamp (ignored after 24 h) |
| `@meethalfway/manualLocation` | `useUserLocation` | The typed fallback location, its address and `suppressPrompt` |
| `@meethalfway/travelMode` | `useSearchPreferences` | Travel mode |
| `@meethalfway/categories` | `useSearchPreferences` | JSON array of categories |
| `meethalfway_saved_places` | `SavedPlacesProvider` | JSON array of saved place ids |

Every stored value is parsed with a type guard. Malformed data is ignored, never trusted.

---

## 8. Design system and accessibility

### Tokens (`src/constants/`, re-exported from `src/constants/index.ts`)

- **`colors.ts`:** `COLORS` and `PARTICIPANT_TEXT_COLORS`. The design colours (`PRIMARY #4A80F0`, `SUCCESS`, `WARNING`, and `PARTICIPANT_COLORS` in `map.ts`) are used **only for fills, dots, bars and lines**. Small text uses darker tokens of the same hue, lowered just enough to reach 4.5:1:
  - `PRIMARY_TEXT`, `SUCCESS_TEXT`, `WARNING_TEXT`
  - `TEXT_SECONDARY_ON_TINT` (for text on `BACKGROUND` or `SELECTED_ROW`)
  - `PARTICIPANT_TEXT_COLORS`, one per participant colour

  White text sits on `PRIMARY_STRONG #326FEE` (the primary button, selected pins, rank badges) rather than on `PRIMARY`.
- **`spacing.ts`:**
  - `SPACING` (4–32), `FONT_SIZES`, `BORDER_RADIUS`
  - `TYPE_SCALE`, the handoff's type sizes for the map-first screens
  - `SHEET_RADIUS` (28), `MIN_TOUCH_TARGET` (44), `Z_INDEX`
  - the safe-area edge preset for edge-to-edge Android (`SCREEN_SAFE_AREA_EDGES`)
- **`shadows.ts`:** `SHADOWS` (iOS shadow and Android elevation together), including map-marker, floating-bar and sheet presets.
- **Copy:**
  - `messages.ts`: `ERROR_MESSAGES`, `INFO_MESSAGES`, action, accessibility and screen copy
  - `copy.ts`: search, split, progress, results and Home copy
  - `travelModes.ts`: labels, icons and phrases for each mode

  Components don't hardcode user-facing strings.

### Contrast test

`src/constants/__tests__/colors.contrast.test.ts` computes the WCAG 2.x contrast ratio (`src/test-utils/contrast.ts`) for **every text/background token pair the UI uses**: the redesigned screens, the shared components and the remaining screens. It requires ≥ 4.5:1, or ≥ 3:1 for large text (≥ 18.66 px bold or ≥ 24 px), and checks that every participant colour has a text colour. Several component tests also use `renderedTextContrast` to check the colours a rendered component actually ends up with. When you add a token pair, add it to the test.

### Accessibility practices

- Every interactive element has an `accessibilityLabel` and an `accessibilityRole`. Chips and pins report `selected`, and the hours toggle reports `expanded`. Hints are used where an action isn't obvious.
- Touch targets are at least 44 pt, expanded with `hitSlop` or padding where the visual is smaller (sort chips, hearts).
- Errors and outcomes are announced. Live regions are used on Android, and `useScreenReaderAnnouncement` (`announceForAccessibilityWithOptions`, queued) on iOS: location errors, place-details errors, NoResults, the "taking longer" notice and going offline.
- Motion: transitions take 150–200 ms with ease-out. The pulse rings and the step spinner stop when reduce motion is on (`useReduceMotion`). Row add and remove animate only when motion is allowed.
- Map and sheets: while a search runs, the Home map is hidden from screen readers and the progress card is `accessibilityViewIsModal`. The Results sheet sets `accessible={false}` so its rows stay reachable. The split bar's label reads every person's minutes and the gap.
- The app is light-only. `plugins/withAndroidLightTheme.js` pins the Android theme to AppCompat Light so system dark mode can't produce unreadable native text.

---

## 9. Testing strategy

- **Tooling:**
  - Jest 30 with the `jest-expo` preset and React Native Testing Library 14.
  - `jest.resolver.js` chains Reanimated's resolver in front of the preset's, so Reanimated and worklets run their web implementations in Jest.
  - `jest.setup.ts` mocks AsyncStorage (the library's mock), `src/config/env` (a fixed test key), `@gorhom/bottom-sheet` (the library's mock) and `react-native-worklets`, and loads the gesture-handler setup.
  - `__mocks__/react-native-maps.tsx` renders map children as Views that keep their props and exposes the imperative map methods as `jest.fn()`.
  - `src/__tests__/nativeLibraryMocks.test.tsx` guards these mocks.
- **Layout:** tests sit next to the code in `__tests__/` folders (`src/api`, `services`, `utils`, `hooks`, `components/**`, `screens`, `providers`, `constants`, `config`). Names follow `describe('fnName') / it('should … when …')`.
- **No network, ever:**
  - `services/__testUtils__/fakeGoogle.ts` replaces both API clients with handlers that still run response guards (`googleClientMock.ts`).
  - `meetingWorld.ts` is a small fixed world where travel minutes are derived from latitude differences, so pipeline tests can assert real rankings.
- **What is covered:**
  - **API layer:** each status and HTTP mapping, "never caches failures", "never logs the key", LRU and TTL eviction.
  - **Services:** the time-based midpoint (asymmetric fixtures, identical endpoints), closed-business filtering, price mapping including 0, malformed responses, batch sizing (4 origins × 30 venues → requests of ≤ 100 elements), partial travel data ranked last, abort mid-search making no further calls, and error-versus-empty outcomes.
  - **Pure utilities:** sorting with nulls, hours in the venue's time zone, the split bar, the progress reducer, copy.
  - **Hooks:** stale-result and override races, the persistence merge, the permission flow.
  - **Components and screens (RNTL):** disabled states, pickers, sort and filter, pin ↔ row selection, saved hearts, cancel, navigation that returns to the existing Home.
  - **Contrast** (§8).
- **Gate:** `npm run verify` = `tsc --noEmit`, then `expo lint`, then `jest --ci`. CI (`.github/workflows/ci.yml`, Node 22) runs it on every pull request and every push to `main`. Every PR also gets the `review-bugbot` review (`.claude/skills/review-bugbot/SKILL.md`), and High and Medium findings are fixed or explicitly accepted before merge.
- **Device QA:** maps, sheets, gestures, permission prompts, haptics, deep links to maps apps and the phone dialler, and VoiceOver/TalkBack behaviour can't be proven in Jest. [docs/TESTING.md](docs/TESTING.md) has the setup steps and a per-screen device checklist, with the riskiest items marked (§11).

---

## 10. Build and release

### Continuous Native Generation

`android/` and `ios/` are generated and gitignored. All native configuration lives in:

- **`app.json`:**
  - name *Whats Halfway*, slug `whatshalfway`, version, portrait, light UI
  - iOS bundle ID and Android package `com.whatshalfway`
  - Android `allowBackup: false`, fine and coarse location permissions only, and `SYSTEM_ALERT_WINDOW` / external-storage permissions blocked
  - the EAS project ID
  - plugins:
    - `expo-build-properties`: R8 minify and resource shrinking for Android release builds, plus `extraProguardRules` for React Native annotations, Hermes/JNI/TurboModules, Play Services common and location, the Google Maps SDK, okhttp and Expo modules
    - `expo-location`: the iOS when-in-use string; no "always" or background permission
    - `expo-splash-screen`
    - `./plugins/withAndroidLightTheme`
    - `expo-font`
- **`app.config.ts`:** extends `app.json` and sets `android.config.googleMaps.apiKey` from `GOOGLE_MAPS_ANDROID_API_KEY`, falling back to `EXPO_PUBLIC_GOOGLE_MAPS_API_KEY`. The value is read when the config is evaluated (prebuild or EAS Build), so changing it needs a rebuild. iOS needs no key.

Run `npx expo prebuild --clean` to regenerate locally. `npx expo run:ios|android` builds a debug app from the generated projects.

### Environment

| Variable | When it is read | Notes |
|---|---|---|
| `EXPO_PUBLIC_GOOGLE_MAPS_API_KEY` | Bundle time (Metro inlines it) | Must be read as the literal `process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY` (`src/config/env.ts`). A missing key is logged, not thrown, so the app still renders and API calls fail with a handled error. |
| `GOOGLE_MAPS_ANDROID_API_KEY` | Config evaluation | Optional. Can be restricted to Android apps. |

Locally, both come from `.env` (template: `.env.example`). For EAS, set them as EAS environment variables for the environments the profiles build with.

### EAS profiles (`eas.json`)

| Profile | Extends | Output | Distribution | Notes |
|---|---|---|---|---|
| `base` | — | — | — | Sets `EXPO_PUBLIC_APP_VARIANT=production` |
| `development` | base | Android APK | internal | `developmentClient: true`, `EXPO_PUBLIC_APP_VARIANT=development` |
| `preview` | base | Android APK | internal | For device testing. On iOS it is an ad hoc build, so devices must be registered (`eas device:create`). |
| `production` | base | Android App Bundle (`:app:bundleRelease`) | store | `autoIncrement: true` |

The npm `build:*` scripts target Android. Run iOS builds with `eas build --platform ios --profile <profile>`.

- **Signing:** handled by EAS-managed credentials (`eas credentials`): the Android keystore, and the iOS distribution certificate and provisioning profiles. Keystores, `.p8`/`.p12` files and provisioning profiles are gitignored and never committed.
- **Versioning:** `cli.appVersionSource: "remote"`. EAS stores the Android `versionCode` and iOS `buildNumber`, and the production profile's `autoIncrement` bumps them on every production build. The user-facing version (`expo.version` in `app.json`, kept equal to `package.json` `version`) is bumped by hand.
- **Submit:** `submit.production.android` uploads to the Play Console **internal** track with the service-account key at `./playstore.json`. That file is gitignored and stays on the releasing machine. Use `npm run submit:android`, or `npm run build:submit` to build and submit in one step. No iOS submit profile is configured.
- **What ships:** `.easignore` controls what EAS uploads. It excludes docs, Markdown other than the README, IDE folders, tests and logs.

### Release checklist

1. `npm run verify` passes on `main`.
2. Bump `version` in `app.json` (and `package.json`) for a user-visible release.
3. Make sure the EAS environment has `EXPO_PUBLIC_GOOGLE_MAPS_API_KEY` (and optionally `GOOGLE_MAPS_ANDROID_API_KEY`).
4. `npm run build:preview` (and an iOS preview build), then work through [docs/TESTING.md](docs/TESTING.md) on real devices. R8 shrinking only runs in release builds.
5. `npm run build:submit` for Android production to the internal track. Promote it in the Play Console.

---

## 11. Known limitations

- **Things only a device can verify.** Jest uses mocks for maps, bottom sheets, Reanimated and native modules. Check these on real iOS and Android builds before a release ([docs/TESTING.md](docs/TESTING.md) has the full checklist):
  - map rendering, framing and marker performance (on Android, custom markers keep `tracksViewChanges` on only while they animate and briefly after they change)
  - sheet snapping and list scrolling
  - the keyboard pushing the Home sheet up
  - permission prompts, including Android approximate location and Location Services off
  - the Android back button closing the pickers
  - haptics
  - opening Apple Maps, Google Maps and the dialler
  - share sheets
  - VoiceOver and TalkBack focus order and announcements
  - edge-to-edge insets on Android
- **The API key is embedded in the app.** `EXPO_PUBLIC_GOOGLE_MAPS_API_KEY` is inlined into the JavaScript bundle and appears in place-photo URLs. It can be extracted, and it can't carry an Android or iOS application restriction, because Places (New) requests and photo URLs don't send app identity. The mitigations are API restrictions, quotas and budget alerts. A server-side proxy would remove the key from the client.
- **Legacy Directions and Distance Matrix are still in use.** Google has moved both to legacy status in favour of the Routes API (`computeRoutes`, `computeRouteMatrix`). Migrating is future work, and the client and error mapping are already split by API family to make it easier. Until then, both legacy APIs must stay enabled on the key.
- **Search breadth.** One Nearby Search returns at most 20 places, ranked by Google's default (popularity), and the selected categories share those 20. With several categories selected, less popular types can be crowded out.
- **Midpoint model.** For three or four people the starting midpoint is the geographic centroid rather than a travel-time optimum. The practical-midpoint step and the fairness ranking partly correct for this. Travel times don't account for traffic, and transit times depend on Google's defaults for "now".
- **Results aren't persisted.** Search results live only in navigation params, and there is no offline mode or search history.
- **Saved places are ids only.** Hearts persist across launches, but no screen lists saved places yet.
- **The app is light-only and English-only.** Place details are requested in English so hours can be matched by day name.
