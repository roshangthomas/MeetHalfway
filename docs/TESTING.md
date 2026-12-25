# Device testing guide

Automated checks (`npm run verify`, CI, and the `review-bugbot` review) cover logic, rendering and accessibility props in Jest. The items below need a real device, simulator or emulator. They are grouped by screen, and items marked **Known risk** are the ones most likely to fail.

## 1. One-time setup

### Google Cloud
1. On the project that owns your key, enable **Places API (New)**, **Geocoding API**, **Directions API**, **Distance Matrix API** and **Maps SDK for Android**.
2. Don't give the main key Android/iOS *app* restrictions: Places API (New) requests from the app don't send app identity headers, so they would fail with "API key is invalid". Use **API restrictions** limited to the APIs above.
3. Optional: create a second key restricted to the Android app (package `com.whatshalfway` + your signing SHA-1) for the Maps SDK, and set it as `GOOGLE_MAPS_ANDROID_API_KEY`.

### Local environment
```bash
cp .env.example .env        # then set EXPO_PUBLIC_GOOGLE_MAPS_API_KEY=...
# optional: GOOGLE_MAPS_ANDROID_API_KEY=...
npm ci
```

### EAS
- Rename the EAS environment variable to `EXPO_PUBLIC_GOOGLE_MAPS_API_KEY` (and add `GOOGLE_MAPS_ANDROID_API_KEY` if you use one).
- Run `eas credentials -p android` and confirm EAS holds the Play upload keystore. The old `build.gradle` signing config is gone now that `android/` is generated.

## 2. Running the app
- **Development build (recommended):** `npx expo run:ios` (needs Xcode) or `npx expo run:android` (needs Android Studio / SDK and JDK 17).
- **Release-like build:** `npm run build:preview` (Android APK via EAS). Test at least once on a preview or production build: R8 shrinking only runs in release.
- **Simulating location:** iOS Simulator → Features → Location → Custom Location. Android emulator → Extended controls → Location, or `adb emu geo fix <lng> <lat>`.

## 3. Checklist

### Launch and system UI
- [ ] Splash shows, then hides cleanly; no white flash.
- [ ] App icon: Android adaptive icon on its navy background; iOS icon is crisp.
- [ ] Android in dark mode: the app stays light (inputs, alerts and text keep dark-on-light colours).
- [ ] Android 15/16 edge-to-edge: status bar icons are dark; bottom bars and sheets clear the navigation bar (gesture and 3-button).
- [ ] Release build (R8): no crash on launch, location or map screens.

### Location and permissions
- [ ] First launch: the prompt appears; granting centres the Home map on you with the pulsing dot. With Reduce Motion on, there's no pulse.
- [ ] **Known risk (Android):** the pulsing custom marker animates smoothly and still draws correctly after it settles. If it's janky, the fallback is the native location dot.
- [ ] Deny → Location Access screen (once). Enter an address manually → Home uses it. Relaunch → no prompt; the address is applied.
- [ ] Android "Only this time" → type an address in Change Location → after the grant expires, relaunch → the prompt is shown (you're not stuck on the old address).
- [ ] Location Services off: Android opens the device location settings; iOS opens the app settings.
- [ ] No GPS fix (indoors or airplane mode): Home shows "Try Again" and "Enter Location Manually".
- [ ] Android approximate location → the precise-location banner → granting precise returns correctly.
- [ ] Change Location: prefilled with the current address; choosing one returns to Home (no duplicate Home); going back mid-lookup doesn't apply it later.
- [ ] Location Access: returning from Settings advances to step 2; "Refresh App" resets to Home.

### Home
- [ ] The layout matches the design; the title says "two" for a pair and "all" for 3–4 people.
- [ ] An empty person reads "Add location" in blue; tapping their row grows the sheet to full height with the keyboard already open (check Android, where `autoFocus` can be flaky). Reopening a filled row selects its text, so typing replaces it.
- [ ] **Address search (iOS and Android):** the field and every suggestion stay above the keyboard; each suggestion shows a bold name, a grey area line and a distance in the device's unit (mi in the US and UK, km/m elsewhere); one tap on a suggestion fills the row and drops the sheet back down.
- [ ] The search shows "Searching…", "No matches for …" and a network error when offline; ✕ clears the text; Done, the keyboard's done key and Android back all keep what was typed and go back.
- [ ] Add person goes up to 3 others; removing one keeps the others' addresses; "Find the middle" stays disabled until every address is filled.
- [ ] The Drive and place-type pills open picker sheets with a backdrop; the last place type can't be turned off; choices survive an app restart.
- [ ] Android back with a picker open closes it without leaving the app; once it's closed (any way), back behaves normally.
- [ ] Offline: one red banner; VoiceOver announces it.

### Search ("Finding the middle")
- [ ] The card appears over the map; the map frames everyone and the halfway point; route lines in each person's colour; the halfway point pulses.
- [ ] Steps go from spinner to check with values (route time, area name, "n of total"); the progress bar fills. Travel times advance in batches, not one by one.
- [ ] After 30 s, "taking longer" appears; Cancel returns to the sheet with inputs intact; cancelling then searching again works.
- [ ] Errors: a bad key or disabled Places API (New) shows the API key message (not "No results"); going offline mid-search shows the network message; a sparse area shows "No Results Found".
- [ ] Results feel fair: try driving, walking and transit; for 2 people the halfway point sits on the route.

### Results
- [ ] On load, every participant dot and pin is visible between the summary bar and the sheet.
- [ ] The top result's pin starts blue; tapping a pin turns it blue. **Known risk (Android):** pins redraw on selection without flicker or going blank.
- [ ] The sheet drags smoothly to 30 / 54 / 90% and opens at 54%; the list scrolls at 90% without fighting the sheet; sort chips scroll sideways; rows clear the home indicator.
- [ ] At 54% or 30%, tapping a far pin shows the "selected place" row pinned above the list. Swiping up expands the sheet and scrolls to that row; dragging down settles at 30% (it doesn't jump to 90%).
- [ ] **Known risk:** at 90%, scroll to rows 6–10, drag the grabber to 54%, tap "Top rated": the list should show the new #1. The sheet library may hold the old scroll position.
- [ ] Sort chips reorder rows and renumber pins; Filters opens above the sheet; applying updates the count, the chip label ("Filters (n)") and the pins; filtering everything out shows the message inside the sheet.
- [ ] Each row shows an icon for its kind of place (fork and knife, cup, leaf, …), not a photo; the heart toggles without opening the row and stays saved after Detail → back and after a restart.
- [ ] The search lists up to 5 places. *Show more* under the list adds up to 5 more, re-ranks rows and pins, and returns to the top; it disappears when there are no more. Offline, it shows an error, keeps the list, and works again once online.
- [ ] The summary bar reads e.g. "Drive · Restaurants, Bars"; Back, Edit and the system back gesture return to Home with inputs kept.
- [ ] Largest text size: rows grow without overlapping the heart; the summary bar and chips stay usable.

### Restaurant detail
- [ ] Details load; after going offline then online, "Try Again" recovers.
- [ ] Today's hours row matches the venue's local day; the hours toggle announces expanded/collapsed.
- [ ] The open/closed badge (outlined) matches reality.
- [ ] Address opens Apple Maps on iOS and Google Maps on Android; Directions uses the chosen travel mode; Share includes the link once (iOS); Call works.
- [ ] **Known risk (iOS):** cancelling the "Call …?" prompt shouldn't show a "couldn't start a phone call" alert.
- [ ] The first photo loads on opening; each later one loads after a swipe or a tap on the arrows. Until a photo loads, and for a place with none, an icon for its kind of place shows. The carousel pages without drift; dots update; the heart reads "Save place, selected".

### Filter sheet
- [ ] It reaches the bottom edge (Android gesture and 3-button navigation; iOS above the home indicator); the keyboard doesn't hide the reviews field.
- [ ] Tapping the backdrop closes it; tapping inside doesn't.
- [ ] **Known risk:** VoiceOver reads slider labels and values ("Minimum rating, 3 stars"); on the new architecture the slider library may put labels on its wrapper. TalkBack slider adjustments change what Apply applies.

### Accessibility (VoiceOver and TalkBack)
- [ ] Controls, pills, picker options and progress steps are announced with their state.
- [ ] Map markers and pins are announced, with the selected state.
- [ ] Each result row reads as one button (rank, details, travel split); the heart is a separate toggle; swiping up/down on the sheet handle changes its height.
- [ ] While searching, focus stays in the progress card and the map is skipped.
- [ ] Errors are announced: detail failure, location lookup failure, and NoResults when it opens. The hidden loading overlay is skipped.

### Google billing sanity check
After a few searches, check the Google Cloud console: autocomplete should be billed as sessions (one Place Details per selection), with one Nearby Search per search (more only in sparse areas) and one Details call per detail screen opened.
