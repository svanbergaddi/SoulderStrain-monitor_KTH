# PLAN.md

Each milestone must run on the iPhone (Expo Go) before the next one starts. Commit after each.

1. **Setup:** Expo SDK 58 project (TypeScript, expo-router), placeholder screens Home / Measure / History, jest-expo with one dummy test. ✅ when: the app opens on the iPhone via `npx expo start --tunnel`.
2. **Sensors live:** `SensorService` subscribes to Accelerometer + Gyroscope; the Measure screen shows raw x/y/z. ✅ when: numbers change as I tilt the phone.
3. **Algorithms:** `Calc_AccelAngle`, `Calc_Ewma`, `Calc_Complementary` with tests; Measure screen shows both angles live. ✅ when: arm down ≈ 0°, arm horizontal ≈ 90° on the phone.
4. **Recording + CSV:** start / stop, keep samples, `Format_Csv`, share the file. ✅ when: the CSV opens in Excel. → 1-point core done.
5. **Live graph:** SVG line chart of both angles, during and after a recording (R-06).
6. **Database + history:** `expo-sqlite`, history screen, export old recordings (R-07). → 1 point done.
7. **Extension A, Movesense:** dev build installed on the iPhone (GitHub Actions + Sideloadly), then scan, connect, subscribe to IMU data, reuse the same algorithms (R-30–R-33). Fallback: B, GPS + map.
8. **UI craft:** theme, spacing, empty / loading / error states, sensor-unavailable handling (R-21, R-22).
9. **Test + data:** all tests, mutation tests, UX scenarios on the iPhone; record slow (10 s) and fast (1 s) raises, Excel plots (R-08, R-23).
10. **Docs:** README, test report, finish SPEC, LLM_PROCESS, reflection. Practise the oral questions.

## Test plan
| Function | Test cases |
|---|---|
| `Calc_AccelAngle` | arm down → 0° · horizontal → 90° · 45° · zero vector (no NaN) |
| `Calc_Ewma` | α = 1 → input · first sample · converges to a constant input |
| `Calc_Complementary` | α = 1 → acc angle · gyro only integrates · first sample · Δt = 0 |
| `Format_Csv` | header + rows · empty recording · decimals use `.` (Excel) |
| `Storage_…` | save + load a recording · empty database |

## UX scenario ideas
Start + stop · stop right after start (no samples) · export empty recording · export, cancel the share sheet · sensor unavailable · app to background during a recording · open history with no recordings · export an old recording · delete a recording · rotate the screen · restart the app (history still there)

## Watch out for
- How the phone is strapped decides which axis is "along the arm". Fix one orientation (e.g. screen facing out, top of the phone pointing to the shoulder) and write it in the README.
- Use the sensors' own timestamps for Δt, not a fixed interval; iOS delivers samples irregularly.
- Gyroscope is rad/s, the angles are degrees: convert once, in one place.
- Expo Go only supports the newest SDK: keep the project on SDK 58.
- CSV for Excel: Swedish Excel may expect `;` as separator. Test on my machine.
