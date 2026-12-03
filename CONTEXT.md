# CONTEXT.md

## Course / project
- Course: CM2023 Mobile sports applications and data mining · Assignment: Lab B:3 Programming & Sensors
- Deadline: one day before the presentation · Presentation: Fri 2026-12-11 (submit by 2026-12-10)
- Submit: **one document**: reflection (~½ page) + App. A test report (with test files) + App. B README.md + App. C SPEC.md + App. D LLM_PROCESS.md. Code is not submitted; it's shown at the oral exam.
- Grading:
  - **1 point:** phone sensors, both algorithms, start/stop, CSV export, plus one extra (live graph / local database / background recording).
  - **2 points:** craft (structured code, designed UI with loading/error states, depth at the oral exam: "why", not just "what") + **one** extension: A) Bluetooth sensor or B) GPS + map.
  - At the presentation: show an Excel plot of exported data, algorithm 1 vs 2, for a slow (10 s) and a fast (1 s) 0→90→0° arm raise.

## Platform
- Expo SDK 58 (React Native + TypeScript). Check the docs for that version, not memory: https://docs.expo.dev/versions/v58.0.0/
- Install packages with: `npx expo install <package>` (picks the version matching the SDK)
- Test on: my iPhone with Expo Go (physical device). A browser preview doesn't count.
- Develop on Windows: no Xcode, no iOS simulator. Only libraries that are **built into Expo Go** work.

## Allowed libraries
Only Expo SDK modules that run in Expo Go: `expo-router`, `expo-sensors`, `expo-sqlite`, `expo-file-system`, `expo-sharing`, `react-native-svg` (for the graph), and `jest-expo` for tests. Extension B would add `expo-location` + `react-native-maps`. Extension A adds `react-native-ble-plx` + `expo-dev-client` (development build, not Expo Go: see docs/IOS_BUILD.md). Ask before adding anything else.

The handout suggests "no external libraries beyond the platform SDK", so no chart or state libraries: we draw the graph with `react-native-svg`.

## APIs
No web APIs. Data comes from the phone's motion sensors (`expo-sensors`: Accelerometer + Gyroscope). In the oral questions, "the API" = the sensor service.

## Sensors and angles
- Axes (handout fig. 2): x = right, y = up the screen, z = out of the screen. Units: accelerometer in g, gyroscope in rad/s (check in the SDK docs).
- Our model: "up is positive" (upright → y = +1 g). The iPhone's sign is flipped in PhoneSensorService.
- Calibration: arm still at the side → rest gravity. Elevation = angle between gravity now and rest gravity.
- Algorithm 1: accelerometer angle, then EWMA `y(n) = α·x(n) + (1−α)·y(n−1)`.
- Algorithm 2: complementary filter on the gravity direction: `α·accGravity + (1−α)·(previous turned by the gyro)`, then the angle to rest gravity.

## Running on a phone
On eduroam or public Wi-Fi the phone can't reach the laptop: use `npm run tunnel` (Expo Go) or `npm run dev` (development build, needed for Bluetooth).
