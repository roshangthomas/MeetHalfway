# Handoff: November 2026 remediation and redesign

The November 2026 review produced a list of fixes and a redesign. Both are finished and merged into `main` through PRs #14–#26. This page covers what changed, what you need to set up by hand, and what is still open. The decisions behind each change are in [the remediation plan](superpowers/plans/2026-11-28-meethalfway-remediation.md).

## State of `main` (2026-11-29)

- `npm run verify` passes: typecheck, 0 lint problems, 73 test suites with 776 tests. Before this work there were no tests.
- `npx expo-doctor` passes 20/20 checks.
- The Android and iOS JavaScript bundles export cleanly.
- Every PR passed CI. From #19 onwards, each one also had the `/review-bugbot` review before merging.
- **Nothing has run on a device yet.** Use the checklist in [TESTING.md](TESTING.md).

## Merged pull requests

| PR | Change |
|---|---|
| #14 | Tooling, cleanup and shared error utilities |
| #15 | UI redesign workstream added to the plan |
| #16 | Expo SDK 58, generated native projects, native stack navigation |
| #17 | Data layer rebuilt on Places API (New); ranking, caching and error fixes |
| #18 | Redesign foundations: maps, bottom sheet, map markers, view models, AA colours |
| #19 | UI behaviour: saved places, location flow, participants, errors, detail actions |
| #20 | `review-bugbot` pre-merge review skill |
| #21 | Redesigned Results screen: map, bottom sheet, travel split bars |
| #22 | Redesigned Home and search progress screens |
| #23 | Accessible, token-based FilterModal, ImageCarousel and shared components |
| #24 | Detail and location screens split up; details retry; screen-reader announcements |
| #25 | Wrap-up: strict lint rules, Jest worktree isolation, CLAUDE.md and the testing guide |
| #26 | Refreshed README and technical docs; hardened `.easignore` |

## What changed

### Platform and Play Store
- Upgraded from Expo SDK 52 to SDK 58 (React Native 0.88, new architecture, React 19). The app now targets Android API 36, so updates can ship to the Play Store again.
- `android/` and `ios/` are generated at build time and gitignored (Continuous Native Generation). The launcher icon, ProGuard rules and permission settings moved into `app.json` and `app.config.ts`.
- Navigation uses React Navigation 7's native stack.

### Search
- Uses Places API (New) for nearby search, place details, autocomplete and photos.
- Results are ranked by fairness. Places with unknown travel times are no longer shown as perfectly fair.
- Users see real error messages, for example a bad key or no network, instead of "No results".
- The midpoint is based on travel time for the chosen mode (drive, walk or transit), not straight-line distance.
- Open/closed status and opening hours use the venue's local day.
- Fewer API calls per search, thanks to a bounded cache that stores successful responses only.
- Up to 4 people per search (you plus 3 others). Searches with 5 or more people used to fail.

### Redesign
- **Home:** a full-screen map with the search controls in a sheet.
- **Searching:** a "Finding the middle" progress card that shows each step, with an option to cancel.
- **Results:** a map with a draggable list, sort chips and a travel-time split bar for each place.
- Decisions made during the redesign:
  - The swap button was dropped.
  - Text colours were darkened so even small text meets WCAG AA contrast. A test enforces this.
  - The layout was designed for 3–4 people.

### Fixes
- Saved places stay in sync across screens.
- There's no dead end when GPS is unavailable.
- An address you typed is no longer overwritten by a location lookup that finishes late.
- The filter sheet resets properly.
- On iOS, the keyboard no longer covers the address fields.
- Android back closes pickers.
- The address link opens Apple Maps on iOS and Google Maps on Android.
- Interactive elements have screen-reader labels.

### Repo
- Added Jest, ESLint and GitHub Actions CI. `npm run verify` runs all three checks locally.
- Added the `review-bugbot` skill (`.claude/skills/review-bugbot/`). Run it on every PR before merging. Only meaningful High and Medium findings block a merge.
- Files over 300 lines were split up.
- The README and technical docs were rewritten.
- `.easignore` stops EAS uploads from including the Play service-account key (`playstore.json`), `.env`, keystores and any local `android/` or `ios/` folders.

## Manual steps

1. **Google Cloud:**
   - Enable **Places API (New)** and **Maps SDK for Android**.
   - Keep Geocoding, Directions and Distance Matrix enabled.
2. **API key restrictions:**
   - Don't give the main key Android or iOS *app* restrictions. Places API (New) requests from the app don't send the app's identity, so they would fail. Restrict the key by API instead.
   - Optionally, create a second key restricted to the Android app for the Maps SDK and set it as `GOOGLE_MAPS_ANDROID_API_KEY`.
3. **Local environment:** copy `.env.example` to `.env` and set `EXPO_PUBLIC_GOOGLE_MAPS_API_KEY`.
4. **EAS:**
   - Set `EXPO_PUBLIC_GOOGLE_MAPS_API_KEY` as an EAS environment variable, plus `GOOGLE_MAPS_ANDROID_API_KEY` if you created one. This is required, because `.env` is no longer uploaded.
   - Run `eas credentials -p android` and confirm that EAS holds the Play upload keystore. The old `build.gradle` signing config went away with the generated `android/` folder.
5. **iOS icon:** the app still uses the 512 px `assets/icon.png`. A 1024×1024 icon in the new design is in [`assets/store/ios/AppIcon-1024.png`](../assets/store/ios/AppIcon-1024.png), with Android adaptive layers and store graphics alongside it (see [`assets/store/README.md`](../assets/store/README.md)). Point `app.json` at them to switch icons, or supply your own 1024 px icon.

[TESTING.md](TESTING.md) covers the same setup in more detail.

## Device testing

Follow the per-screen checklist in [TESTING.md](TESTING.md). These items are the most likely to fail:

- The iOS keyboard with 4 people: fields and suggestions must stay above the keyboard.
- On Android, the pulsing location dot and results pins redrawing on selection.
- The Results sheet:
  - the pinned "selected place" row;
  - scrolling back to the top after a re-sort.
- VoiceOver reading the filter sliders' labels and values.
- An Android release build, where R8 shrinking runs.

## Still open

- **Dev client:** `npm run build:dev` won't produce a working development client until `expo-dev-client` is added. The EAS `development` profile sets `developmentClient: true`. It needs a new dependency, so it was left for a decision.
- **Search size:** one Nearby Search returns at most 20 places, shared across all selected place types. As a result, `MAX_TRAVEL_CANDIDATES` (40) in `src/services/meetingSearch.ts` has no effect.
- **Detail errors:** in the rare case that place details return a 404, the detail screen shows wording meant for address entry.
- **Legacy APIs and the embedded key:** Directions and Distance Matrix are still the legacy Google APIs. The next steps would be to:
  - move them to the Routes API;
  - put a server-side proxy in front of Google, so the API key is no longer embedded in the app.

  See "Known limitations" in [TECHNICAL_DOCUMENTATION.md](../TECHNICAL_DOCUMENTATION.md).
- **Unused env variable:** `EXPO_PUBLIC_APP_VARIANT` is set but unused.
- **Lint scope:** `expo lint` only lints `src/`.
- **Diagram:** `MeetHalfway_Architecture.excalidraw` predates this work and is out of date.
- **Old PRs:** the older open PRs #10 and #3 were left untouched.
