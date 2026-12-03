# SPEC.md: Arm Elevation Monitor

## 1. AI instructions
- Read SPEC.md, STYLE.md and CONTEXT.md first. The handout is `Lab-B3-Sensors.pdf`.
- If my request conflicts with these files, tell me. I decide.
- Building mode (CLAUDE.md): the AI writes code, I review, test and decide. Every piece of Core code the AI writes is logged in §8 and explained to me.
- Never tick requirements, write test results, REFLECTION.md or LLM_PROCESS.md.
- Everything in English.
- Remind me of the end-of-session ritual (§6) when we finish.

## 2. Project
React Native + TypeScript (Expo SDK 58) · No web APIs: phone motion sensors · Tested on my iPhone (Expo Go) · Target grade: 2 points
Solo project · Presentation: Fri 2026-12-11 (submit by 2026-12-10)
Code: https://github.com/svanbergaddi/SoulderStrain-monitor_KTH
Extension: A, Bluetooth sensor (Movesense). Fallback: B, GPS + map, if the iPhone build setup fails.

## 3. Requirements
**Basic (1 point)**
| ID | Requirement | Done |
|---|---|---|
| R-01 | Home screen: start a measurement with the phone's internal sensors. | ☐ |
| R-02 | Algorithm 1: elevation angle from the accelerometer, smoothed with an EWMA filter. | ☐ |
| R-03 | Algorithm 2: complementary filter of accelerometer angle + gyroscope; α tuned against drift. | ☐ |
| R-04 | During a measurement the user can stop it; both algorithms' angles are saved with timestamps. | ☐ |
| R-05 | After stopping, export the data as CSV (timestamp, algorithm 1, algorithm 2). | ☐ |
| R-06 | Extra: live graph of the angle during the measurement, still shown afterwards. | ☐ |
| R-07 | Extra: measurements saved in a local database; a history screen lists them and can export old ones. | ☐ |
| R-08 | Recorded and plotted in Excel: slow (10 s) and fast (1 s) 0→90→0° arm raise, algorithm 1 vs 2. | ☐ |

**Craft (2 points)**
| ID | Requirement | Done |
|---|---|---|
| R-20 | Structured code: sensors, data transformation, state and UI are separate layers (MVVM, STYLE.md). | ☐ |
| R-21 | Designed UI: clear hierarchy, consistent spacing, designed empty / loading / error states. | ☐ |
| R-22 | Errors handled, never a crash or blank screen: sensor unavailable, sensor stops, export or database fails. | ☐ |
| R-23 | Unit tests for the logic + mutation tests; UX scenarios run on the iPhone. | ☐ |
| R-24 | README.md explains the architecture before anyone opens the code. | ☐ |

**Extension** (one of A / B, chosen before starting)
| ID | Requirement | Done |
|---|---|---|
| R-30 | Home screen: scan for Bluetooth devices, show only Movesense sensors. | ☐ |
| R-31 | Connect to a sensor from the list; an alert if connecting fails or the connection drops. | ☐ |
| R-32 | Choose the source (phone or Movesense) on the home screen, then start, stop and export as with the phone. | ☐ |
| R-33 | Excel plots of algorithm 1 vs 2 for both the Movesense and the phone. | ☐ |

## 4. Component specs
One spec per section (its ViewModel), written before building it. Small helpers are covered by their tests.

```
### Section: Measurement (MeasurementViewModel)
- Does: starts the sensors, turns each sample into two angles, keeps the live series, stops, saves.
- In / out: accelerometer + gyroscope samples → [{ timestampMs, accAngleDeg, fusedAngleDeg }]
- Edge cases: sensor unavailable, first sample (no previous value / Δt), irregular Δt, phone flat (division by ~0), stop pressed twice.
- Tests: Calc_AccelAngle, Calc_Ewma, Calc_Complementary, Format_Csv.
- Reqs: R-01–R-06
```

## 5. Decisions
| Date | Decision | Why |
|---|---|---|
| 2026-12-03 | React Native + TypeScript, Expo SDK 58 | Same as Lab B:2; I develop on Windows and test on an iPhone. |
| 2026-12-03 | Only libraries built into Expo Go | No Mac, no Android, no paid Apple account: Expo Go is the only way onto my iPhone. |
| 2026-12-03 | Extras: live graph + local database | Both work in Expo Go; background recording doesn't reliably. |
| 2026-12-03 | Building mode (AI writes code) instead of the handout's recommended "student writes Core" | My choice, for speed. Compensated by logging Core code in §8 and a teach-back for each piece. |
| 2026-12-03 | Extension A (Movesense) | On-theme, I own two, and BLE skills carry over to future sensor apps. Built after milestones 1–6, so the 1-point app is safe first. |
| 2026-12-03 | Our model: gravity "up is positive" (upright → y = +1 g); the iPhone's sign is flipped in PhoneSensorService | One convention for phone and Movesense, so the algorithms never care which sensor it is. |
| 2026-12-03 | ~~Fixed strapping (portrait, top to shoulder), acc angle = atan2(√(x²+z²), y), gyro around x only~~ | Replaced: on the arm it needed the phone exactly upright (landscape read ~70° at rest) and algorithm 2 stopped at 78° when algorithm 1 showed 90°. |
| 2026-12-03 | Calibration: 1.5 s arm still at the side → "rest gravity"; elevation = angle between gravity now and rest gravity | Any strapping, either arm, any raise direction. Rejected if the arm moves (gyro > 0.25 rad/s or \|acc\| ≠ 1 g ± 0.1). |
| 2026-12-03 | Algorithm 2 on the gravity vector: gyro turns the previous estimate (dg/dt = g × ω), then α·accelerometer + (1−α)·prediction | Same complementary formula as the handout, but no fixed rotation axis or sign to guess. Unit test simulates a 1 s raise; flipping the gyro direction makes 3 tests fail. |
| 2026-12-03 | ~~α: EWMA 0.15~~, complementary 0.02 (at 50 Hz) | First guess: EWMA reacts in ~0.13 s; the complementary filter trusts the gyro for ~1 s. |
| 2026-12-03 | EWMA α 0.15 → 0.25 | Re-ran the algorithms on my recording `recordings/…11-31-57`: on the fast raise 0.15 lagged 80 ms and peaked at 86°; 0.25 lags 20 ms, peaks at 90°, still 4.5× smoother than raw. Complementary α barely changed anything between 0.005 and 0.05: kept 0.02. Gyro-only run: 7° drift after 27 s (18° with the sign flipped), so the gyro direction is right and the accelerometer share is needed. |
| 2026-12-03 | Calibrate after Start: 3 s countdown → 1.5 s calibration → recording starts by itself | My recording sat at ~8° with the arm down: calibrating when the screen opened, before strapping the phone on, gives the wrong 0°. Tapping Start moves the arm, hence the countdown. |
| 2026-12-03 | Chart: last 10 s scrolling while recording, whole recording after; ≤ 300 points (every n-th row) | A phone screen can't show more points; only the live window is thinned each 100 ms, so long recordings stay cheap. Maths in ChartHelpers (tested), AngleChart only draws. |
| 2026-12-03 | Recordings capped at 30 min | Rows are kept in memory (~50/s); a whole day would need hundreds of MB of RAM. |
| 2026-12-03 | Angles computed for every sample, screen redrawn at 10 Hz | Correct filtering needs all samples; redrawing 50×/s is wasteful. |
| 2026-12-03 | Graph drawn with `react-native-svg`, no chart library | Handout suggests no external libraries beyond the platform SDK. |
| 2026-12-03 | CSV: `;` between columns, `,` as decimal mark | My Excel uses Icelandic settings (checked: decimal `,`, list separator `;`); a standard comma CSV would open as one column. `STANDARD_CSV` exists if needed. |
| 2026-12-03 | CSV also holds the raw accelerometer/gyroscope columns | The lab needs time + both angles; the raw data lets us re-run and tune the algorithms on real recordings. |
| 2026-12-03 | Export via the iOS share sheet (`expo-file-system` + `expo-sharing`) | Works in Expo Go; the user picks Save to Files, AirDrop, Mail… |
| 2026-12-03 | Sensors stop when a recording stops; "New recording" restarts and recalibrates | Saves battery, and every recording starts from a fresh 0°. |
| 2026-12-03 | One error type `AppError` with a `kind` (sensorUnavailable, sensorFailed, exportFailed, storageFailed) | STYLE.md: one error type, handled the same way in the UI. |
| 2026-12-03 | Database: `expo-sqlite` (in Expo Go), one table `recordings`: summary columns + all rows as JSON in `rows_json` | The list query skips `rows_json`, so History stays fast; rows are only loaded to export one recording. One row per sample would mean ~90 000 inserts for 30 min. |
| 2026-12-03 | Recordings saved automatically on Stop (not a Save button) | Data is never lost by forgetting a tap; the save keeps running if the screen is closed. Failed save → message + "Try saving again". |
| 2026-12-03 | Data read from the database is checked field by field (`Parse_SavedRecordingInfo`, `Parse_RowsJson`); a bad row is left out / not exported | STYLE.md: better an error than a wrong value. |
| 2026-12-03 | History: only the newest list load is used (`loadCountRef`); one export/delete at a time (`busyIdRef`); delete asks first (screen) | STYLE.md race rule; double taps; deleting can't be undone. |
| 2026-12-03 | Movesense via `react-native-ble-plx` + `expo-dev-client` (development build) | Expo has no Bluetooth module and Expo Go can't load one. The handout prefers no libraries beyond the SDK, but BLE in React Native has no SDK option. The dev client keeps the fast workflow: one native build, then JS over --tunnel. |
| 2026-12-03 | iOS build: GitHub Actions (macOS runner, unsigned Debug build) → Sideloadly with my free Apple ID | No Mac, no paid Apple account; repo is public so the Mac minutes are free. A free install expires after 7 days: reinstall 2026-12-10 for the presentation. |

## 6. End-of-session ritual
1. Update the session log (§9).
2. Tick requirements I can explain.
3. Add new decisions (§5).
4. Fill in the oral exam map (§7).
5. Write in docs/LLM_PROCESS.md and docs/REFLECTION.md.

## 7. Oral exam map
"API" in the questions = our sensor service. Q30 is always asked first.
| Q | Where in the code | Test |
|---|---|---|
| 1 Function that makes the "API" request | | |
| 2 Sensor data parsed into our model | | |
| 3 Fields used / ignored, why | | |
| 4 Missing field in a successful response | | |
| 5 Data flow: "connect" → on screen | | |
| 6 Caching: what's stored, when refreshed | | |
| 7 Where sensor data lives (declaration) | | |
| 8 Displayed data when connecting a new sensor | | |
| 9 How the UI knows new data arrived | | |
| 10 State kept when leaving and returning | | |
| 11 Loading state; no stale data in flight | | |
| 12 Race condition and guard | | |
| 13 Sensor request times out | | |
| 14 Bluetooth error vs API error | | |
| 15 No / lost connection | | |
| 16 Connecting a second time | | |
| 17 Error state declared, flow to UI | | |
| 18 Hardest error case | | |
| 19 MVVM layers | | |
| 20 Why the sensor call isn't in the View | | |
| 21 Testable logic separated from UI | | |
| 22 Navigation; why the ViewModel doesn't navigate | | |
| 23 One requirement ID → code | | |
| 24 Architecture change for GPS / other sensors | | |
| 25 AI-written function, line by line | | |
| 26 AI meta-instructions; requirement → code | | |
| 27 Where I pushed back on the AI | | |
| 28 How I verified AI code (test case) | | |
| 29 Most effective prompt | | |
| 30 What I'd do differently | | |

## 8. AI usage
| What | Tool | How |
|---|---|---|
| Project setup docs (CLAUDE, CONTEXT, SPEC, PLAN) from my templates + handout | Claude Code (Opus) | I reviewed and filled the blanks. |
| M1: Expo project, routes, Theme, PrimaryButton (Boilerplate) | Claude Code (Opus) | Opened on my iPhone. |
| M2: Types, PhoneSensorService, MeasureViewModel, raw-data screen (Support) | Claude Code (Opus) | Tilt test on iPhone: upright y ≈ −1, flat z ≈ −1. |
| M3: **Core** AngleHelpers v1 (fixed axis) | Claude Code (Opus) | 16 unit tests passed, but failed on my arm (see §5). |
| M3: **Core** AngleHelpers v2 (`Calc_Calibration`, `Calc_AngleBetweenDeg`, `Calc_GyroPredictGravity`, `Calc_ComplementaryGravity`, `Calc_NextAngles`) + calibration step | Claude Code (Opus) | 23 unit tests + one mutation check; arm test on iPhone: _[ ]_ |
| M4: **Core** `Format_Csv`, `Calc_RecordingSummary`; ExportService; record/stop/export flow | Claude Code (Opus) | 8 unit tests; CSV opened in Excel: _[ ]_ |
| Analysis of my first recording (Python script, re-running both algorithms with other α values) | Claude Code (Opus) | Led to EWMA α 0.25 and calibrate-after-Start (§5). I spotted that calibration must happen after strapping the phone on. |
| M4 rework: countdown → calibrate → record flow, 30 min cap | Claude Code (Opus) | 31 unit tests; on the arm: about 0° with the arm down. |
| M5: ChartHelpers (`Calc_ChartPoints`, `Calc_ChartRange`, `Format_SvgPath`), AngleChart (react-native-svg) | Claude Code (Opus) | 11 unit tests; on the phone: whole-recording chart shown (`recordings/…14-33-12`, normal + fast + slow raise). |
| M6: **Core** `Format_RowsJson`, `Parse_RowsJson`, `Parse_SavedRecordingInfo`, `Format_DateTime`, `Format_Duration`; RecordingStorageService (SQLite), auto-save on Stop, HistoryViewModel + HistoryScreen | Claude Code (Opus) | 13 new unit tests (55 total), one mutation check (row length check removed → 1 test fails); on the phone: saving, History, export and delete work. |
| M7a: build setup: app.json (bundle id, Bluetooth permission), GitHub Actions workflow, docs/IOS_BUILD.md (Boilerplate) | Claude Code (Opus) | Type check, 55 tests, iOS bundle; installed on iPhone: _[ ]_ |

## 9. Session log
| Date | What we did | Next |
|---|---|---|
| 2026-12-03 | Set up context docs from templates and the handout. | Choose extension A/B; milestone 1 (project on the iPhone). |
| 2026-12-03 | Milestones 1–6 on the iPhone: sensors, both algorithms (reworked to calibration + gravity vector after arm tests), record/stop/CSV, live chart, SQLite history. 55 tests. | Ritual; then M7: dev build on the iPhone before any Bluetooth code. |
