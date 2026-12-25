# Store and icon assets

The exported "icon B" set: a white pin where a blue route line and a purple route line meet, on navy (`#183E5F`). It also includes the store listing graphics.

`app.json` uses `ios/AppIcon-1024.png` as the app icon and `android/adaptive-foreground-1024.png` as the Android adaptive foreground, over the same navy as a background colour. The other files are for the store listings and source artwork.

| File | Size | Use |
|---|---|---|
| `ios/AppIcon-1024.png` | 1024×1024 | iOS app icon / App Store icon |
| `ios/screenshot-6.9-01…03.png` | 1320×2868 | App Store screenshots (6.9" display) |
| `android/adaptive-foreground-1024.png`, `-432.png` | 1024 / 432 px | Adaptive icon foreground layer |
| `android/adaptive-background-1024.png`, `-432.png` | 1024 / 432 px | Adaptive icon background layer |
| `android/play-store-icon-512.png` | 512×512 | Play Store listing icon |
| `android/feature-graphic-1024x500.png` | 1024×500 | Play Store feature graphic |
| `svg/icon-b.svg`, `icon-b-foreground.svg`, `icon-b-background.svg` | vector | Source artwork for the icon and its adaptive layers |

`.easignore` excludes the screenshots and the feature graphic from EAS uploads, because builds never use them.
