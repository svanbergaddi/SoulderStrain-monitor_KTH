# iOS development build (no Mac)

Expo Go has no Bluetooth, so the app runs as its own "development build": like Expo Go, but with
`react-native-ble-plx` inside. GitHub builds it on a Mac; Sideloadly installs it from Windows.

## Build (only when a native library changes)
1. Commit and push.
2. GitHub → repo → **Actions** → **iOS dev build** → **Run workflow** (~15–25 min).
3. Open the finished run → **Artifacts** → download `ArmElevation-dev-ipa` → unzip → `ArmElevation-dev.ipa`.

## Install with Sideloadly (Windows)
One-time setup:
- Install **iTunes** and **iCloud** from apple.com (not the Microsoft Store versions), then Sideloadly (sideloadly.io).
- iPhone: plug in by USB, tap **Trust**.

Each install:
1. Sideloadly: drag in the `.ipa`, choose the iPhone, type your Apple ID → **Start**.
2. iPhone, first time: Settings → Privacy & Security → **Developer Mode** → on (restarts the phone).
3. iPhone: Settings → General → VPN & Device Management → your Apple ID → **Trust**.

A free Apple ID install **expires after 7 days**. Presentation is Fri 2026-12-11: reinstall on 12-10 or the morning of 12-11.

## Daily work
- `npm run dev` (= `npx expo start --dev-client --tunnel`), then scan the QR code with the iPhone camera → opens in Arm Elevation.
- `npm run tunnel` still opens the app in Expo Go (phone sensors only, no Bluetooth).
