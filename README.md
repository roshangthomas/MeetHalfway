<p align="center">
  <img src="assets/store/ios/AppIcon-1024.png" alt="MeetHalfway app icon" width="120" height="120">
</p>

<h1 align="center">MeetHalfway</h1>

<p align="center">
  <strong>Find a fair place to meet: equal travel time for up to four people.</strong>
</p>

MeetHalfway is a React Native + Expo app for iOS and Android. You add your friends' addresses, and it finds restaurants, cafes, bars and other places where everyone's travel time is about the same. It ships as **Whats Halfway** (bundle ID and package `com.whatshalfway`).

## Features

- **Up to four people.** You, plus up to three others. Addresses autocomplete as you type.
- **Fair by travel time.** With two people the app finds the point halfway along the route *by travel time* for the chosen mode. With three or four it uses the centroid of everyone's locations.
- **Driving, walking, cycling or transit.** Travel times come from Google for the mode you pick.
- **Six place types:** restaurants, coffee shops, bars, parks, shopping and movies. You can pick more than one.
- **Map-first UI.** Home shows your location on a full-screen map. A progress card follows the search step by step. Results show numbered pins on a map with a bottom sheet of places, and each row has a bar showing how the travel time splits between people.
- **Ranking and filters.** Sort by best match, fairest or top rated. Filter by minimum rating, minimum review count and maximum price.
- **Place details:** photos, rating, price, today's hours in the venue's time zone (expandable to the whole week), open or closed now, phone, and each person's travel time and distance.
- **Actions:** directions in Apple Maps (iOS) or Google Maps (Android), share, call, and save places with the heart.
- **Built to fail gracefully.** You can retry or type an address when location is denied, see an offline banner, get clear error messages, and cancel a search at any time.

## How a search works

1. Resolve every address to coordinates (Places API (New) for autocomplete picks, Geocoding otherwise).
2. Find the midpoint: halfway along the route by travel time (Directions API) for two people, the centroid for three or four.
3. Move the midpoint onto the best-scoring real venue near it.
4. Search for nearby places of the selected types (Places API (New) Nearby Search).
5. Get everyone's travel time to every candidate (Distance Matrix API, batched).
6. Rank by fairness (50%), rating (30%) and average travel time (20%). Places with missing travel data always rank last.

[TECHNICAL_DOCUMENTATION.md](TECHNICAL_DOCUMENTATION.md) covers the full pipeline, the API layer, error handling and the release process.

## Tech stack

| Area | Technology |
|---|---|
| Framework | Expo SDK 58, React Native 0.88 (new architecture), React 19.3 |
| Language | TypeScript 6 (strict) |
| Navigation | React Navigation 7, native stack |
| Maps | react-native-maps: Apple Maps on iOS, Google Maps on Android |
| UI | @gorhom/bottom-sheet 5, Reanimated 4, Gesture Handler, expo-image, Lottie |
| Data | axios, @tanstack/react-query, AsyncStorage |
| Platform APIs | expo-location, NetInfo, expo-haptics |
| Google Maps Platform | Places API (New), Geocoding, Directions, Distance Matrix, Maps SDK for Android |
| Quality | Jest 30 + jest-expo + React Native Testing Library 14, ESLint 9, GitHub Actions |

## Prerequisites

- **Node.js 22** (22.13 or newer; CI uses Node 22) and npm.
- **iOS:** macOS with Xcode, an iOS Simulator and CocoaPods.
- **Android:** Android Studio with the Android SDK, an emulator image, and the JDK it bundles.
- **A Google Cloud project with billing enabled**, for the Google Maps Platform key.
- *Optional, for cloud builds:* an Expo account and EAS CLI (`npm install -g eas-cli`, then `eas login`). The `build:*` and `submit:*` scripts call `eas` directly.

The app uses Continuous Native Generation (CNG), so `ios/` and `android/` are not in the repo. `expo prebuild` (run for you by `expo run:*` and by EAS Build) generates them from `app.json` and `app.config.ts`, and they are gitignored.

## Setup

### 1. Install

```bash
git clone https://github.com/roshangthomas/MeetHalfway.git
cd MeetHalfway
npm ci
```

### 2. Configure environment variables

```bash
cp .env.example .env
```

| Variable | Required | Read in | Purpose |
|---|---|---|---|
| `EXPO_PUBLIC_GOOGLE_MAPS_API_KEY` | Yes | `src/config/env.ts` | The key for every Google web-service call (Places, Geocoding, Directions, Distance Matrix, place photos). Expo inlines it into the JavaScript bundle. |
| `GOOGLE_MAPS_ANDROID_API_KEY` | No | `app.config.ts` | Android Maps SDK key, written into the Android manifest at build time. If it is not set, the public key above is used. |

Use `.env` for local builds. For EAS builds, add the same variables as EAS environment variables (expo.dev → your project → Environment variables, or `eas env:create`) for each environment your build profiles use. `.env` is gitignored, so never commit a key.

> Anything named `EXPO_PUBLIC_*` ships inside the app, where anyone can extract it. Protect the key with API restrictions and quotas, as described below.

### 3. Set up Google Maps Platform

In the [Google Cloud Console](https://console.cloud.google.com/google/maps-apis), enable these APIs on the project that owns the key:

| API | Used for |
|---|---|
| **Places API (New)** | Address autocomplete, place lookup, Nearby Search, place details, photos |
| **Geocoding API** | Typed addresses → coordinates; the area name shown during a search |
| **Directions API** | The travel-time midpoint for two people, and the route lines on the map |
| **Distance Matrix API** | Everyone's travel time to each candidate place |
| **Maps SDK for Android** | The Android map (enable it on whichever key serves the map) |

Notes:

- You need **Places API (New)**, not the legacy "Places API". Every Places call goes to `places.googleapis.com/v1`.
- iOS uses Apple Maps, so you don't need Maps SDK for iOS.
- **Do not give `EXPO_PUBLIC_GOOGLE_MAPS_API_KEY` an Android-apps or iOS-apps application restriction.** The app calls the web services directly, and those requests don't send the app-identity headers such a restriction checks for. Google rejects them, so every search fails. Instead, set **API restrictions** that allow only the APIs above, and add quotas or budget alerts.
- `GOOGLE_MAPS_ANDROID_API_KEY` is used only by the Maps SDK, so you can restrict it to Android apps (package `com.whatshalfway` plus the SHA-1 fingerprints of the signing certificates: the EAS keystore and, for Play releases, the Play app-signing key) and to Maps SDK for Android.

## Running the app

### Simulator or emulator (development build)

```bash
npm run ios       # npx expo run:ios     — builds and opens the iOS Simulator
npm run android   # npx expo run:android — builds and opens the Android emulator
```

These commands generate the native project, compile a debug build, install it and start Metro. After that, keep Metro running (or restart it with `npm start`) and JavaScript changes reload in place.

You need to rebuild (run `expo run:*` again, and add `npx expo prebuild --clean` if something looks stale) when you:

- change `app.json`, `app.config.ts` or `plugins/`
- add or upgrade a native dependency
- change `GOOGLE_MAPS_ANDROID_API_KEY`

When you change `EXPO_PUBLIC_GOOGLE_MAPS_API_KEY`, a Metro restart is enough: `npx expo start --clear`.

The project uses development builds, not Expo Go. Its config plugins (the Android Maps key and the Android light theme) only take effect in a native build.

To simulate a location, use Features → Location in the iOS Simulator, or the emulator's Extended controls → Location. [docs/TESTING.md](docs/TESTING.md) has the full device checklist.

### Physical device

- **Local build:** connect the device and run `npx expo run:ios --device` or `npx expo run:android --device`. iOS needs a signing team set up in Xcode.
- **EAS preview build:** an installable build you can share without a local toolchain:

  ```bash
  npm run build:preview                            # Android APK, internal distribution
  eas build --profile preview --platform ios       # iOS ad hoc build; register devices first with `eas device:create`
  ```

## Scripts

| Script | What it does |
|---|---|
| `npm start` | Start Metro (`expo start`) for an installed development build |
| `npm run ios` / `npm run android` | Build, install and launch a debug build (`expo run:ios` / `expo run:android`) |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | `expo lint` on `src/` (ESLint 9, `eslint-config-expo`, `no-console` as an error) |
| `npm test` | Jest |
| `npm run verify` | Typecheck, lint, then `jest --ci`. This is the merge gate. |
| `npm run build:dev` | EAS build, `development` profile (Android APK, internal) |
| `npm run build:preview` | EAS build, `preview` profile (Android APK, internal) |
| `npm run build:prod` | EAS build, `production` profile (Android App Bundle, build number auto-incremented) |
| `npm run submit:android` | `eas submit --platform android` (Play Console, internal track) |
| `npm run build:submit` | Production Android build, submitted automatically when it finishes |

## Quality gates

- **CI:** `.github/workflows/ci.yml` runs `npm ci` and `npm run verify` on Node 22 for every pull request and every push to `main`. Verify must pass before a PR is merged.
- **Bug review:** every PR also gets a `review-bugbot` review before merge (`.claude/skills/review-bugbot/SKILL.md`). This is a pass over the diff that reports only verified defects. High and Medium findings are fixed before merging, or explicitly accepted.
- **Conventions:** the project rules are in [CLAUDE.md](CLAUDE.md). Highlights: use `logger` instead of `console`, take user-facing text from `src/constants/messages.ts`, use design tokens instead of magic numbers, and don't use `any` or `@ts-ignore`. Use Conventional Commits.

## Project structure

```
App.tsx                  App shell: providers, native-stack navigator, splash
app.json, app.config.ts  Expo config; app.config.ts adds the Android Maps key from the environment
eas.json                 EAS Build / Submit profiles
plugins/                 Config plugins (withAndroidLightTheme)
__mocks__/               Jest stand-in for react-native-maps
src/
  api/                   axios clients for Google (legacy + Places (New)), TTL LRU cache, error mapping
  components/            Shared components (FilterModal, LocationInput, ErrorBoundary, OfflineNotice, …)
    home/                Home map, sheet, route block, travel-mode and category pickers
    search/              Search progress overlay
    results/             Results map, sheet rows, sort chips, travel split bar, selection hooks
    map/                 Markers, result pins, route polylines, map framing
    detail/              Place detail sections (hours, travel comparison, action bar)
    location/            Permission and manual-location building blocks
  config/env.ts          Reads EXPO_PUBLIC_GOOGLE_MAPS_API_KEY
  constants/             Design tokens, copy and messages, map and search constants
  hooks/                 useUserLocation, useParticipants, useMeetingSearch, useSearchPreferences, usePlaceDetails, …
  navigation/            Navigation container ref (used by ErrorBoundary)
  providers/             QueryProvider, SavedPlacesProvider
  screens/               Home, Results, RestaurantDetail, ChangeLocation, LocationPermission, NoResults
  services/              Search pipeline (meetingSearch, midpoint, scoring), Places, Geocoding, Distance Matrix, device location
  styles/                StyleSheets for the detail and location screens
  test-utils/            Test helpers (contrast checks, safe area, results screen)
  types.ts, types/api.ts App types; Google response types and type guards
  utils/                 Pure helpers (formatting, sorting, hours, split bar, search progress, …)
docs/HANDOFF.md          Handoff notes from the November 2026 remediation
docs/TESTING.md          Device testing guide
docs/superpowers/plans/  The 2026-11 remediation plan (history and decisions)
```

## Troubleshooting

| Symptom | Likely cause and fix |
|---|---|
| Metro logs `EXPO_PUBLIC_GOOGLE_MAPS_API_KEY is not set`, and searches end with "API key is invalid or expired" | `.env` is missing or Metro started before you created it. Add the key and restart with `npx expo start --clear`. For EAS builds, set the EAS environment variable. |
| Every search ends with "API key is invalid or expired. Please check your configuration." and Metro logs `Google API POST /places:searchNearby failed: API_KEY_INVALID (HTTP 403 PERMISSION_DENIED)` | **Places API (New)** isn't enabled on the key's project, or the key's API restrictions leave it out. Enable it (not the legacy Places API) and allow it on the key. |
| Same message, logged as `GET /geocode/json`, `/directions/json` or `/distancematrix/json` failing with `REQUEST_DENIED` | Geocoding, Directions or Distance Matrix isn't enabled or allowed on the key, or billing is off for the project. |
| Autocomplete shows nothing, photos fall back to the placeholder, and searches fail even though all the APIs are enabled | The key has an **Android apps** or **iOS apps** application restriction. Remove it from `EXPO_PUBLIC_GOOGLE_MAPS_API_KEY` and rely on API restrictions instead (see setup step 3). |
| Android: the Home map is blank or the app closes when it opens | The build had no Maps SDK key, or Maps SDK for Android isn't enabled for it. Set `GOOGLE_MAPS_ANDROID_API_KEY` (or the public key) before building, enable the SDK, and rebuild. The key is read at build time. |
| "API request limit exceeded" | Quota reached. Check quotas and billing in the Cloud Console. |
| The Location Access screen keeps appearing, or Home can't find you | Grant location in Settings → Whats Halfway (iOS) or App info → Permissions (Android), turn on Location Services, or enter an address manually (the app remembers it while location stays unavailable). |
| Odd Metro or bundling errors | `npx expo start --clear`. If native config changed, run `npx expo prebuild --clean` and rebuild. |

## Documentation

- [TECHNICAL_DOCUMENTATION.md](TECHNICAL_DOCUMENTATION.md): architecture, search pipeline, API layer, testing, build and release, known limitations
- [docs/HANDOFF.md](docs/HANDOFF.md): handoff from the November 2026 remediation and redesign: what changed, manual setup steps, open items
- [docs/TESTING.md](docs/TESTING.md): device testing guide, with setup steps and a per-screen checklist
- [CODE_QUALITY_IMPROVEMENTS.md](CODE_QUALITY_IMPROVEMENTS.md): code-quality work, done and open
- [FUTURE_ENHANCEMENTS.md](FUTURE_ENHANCEMENTS.md): ideas and their status
- [docs/superpowers/plans/2026-11-28-meethalfway-remediation.md](docs/superpowers/plans/2026-11-28-meethalfway-remediation.md): the remediation and redesign plan

## License

MIT. See [LICENSE](LICENSE).
