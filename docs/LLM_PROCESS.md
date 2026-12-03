# LLM_PROCESS.md

> Written by me. A running log of how I used AI. (Tables formatted by Claude Code on my request; the content is mine.)

## Tools and context files
- Claude Code (Opus), in the Claude desktop app, in Building mode: it wrote the code, docs setup and analysis scripts.
- Context files each session: CLAUDE.md, SPEC.md, STYLE.md, CONTEXT.md, PLAN.md, plus the handout PDF.
- Python scripts (written by the AI) to re-run both algorithms on my exported CSVs.
- Rules I gave the AI (CLAUDE.md): log every piece of Core code in SPEC §8 and explain it to me, work in milestones that must run on my iPhone before moving on, ask before adding libraries or tests, never tick requirements or write my reflection.

## Work log (one line per session)
| Date | What I gave the AI | What it produced | What I kept or changed | Time |
|---|---|---|---|---|
| 2026-12-03 | A handoff file with templates and important info I learned from the previous projects. Then results from my phone such as readings, screenshots and CSV recordings. | The context docs, using the handout and the templates I gave. We split the work into milestones to test one by one, and did milestones 1–6, the base requirements for the lower grade (sensors, algorithms, CSV, chart, SQLite history), with 55 unit tests. | I changed it so that we calibrate at the start: not everyone straps the phone the same way on their arm (some landscape, some portrait), and the arm doesn't hang exactly vertical for most people. I also caught that the calibration must happen after the phone is strapped on, not when the screen opens. After looking at my own recording with the AI, the EWMA α was changed from 0.15 to 0.25 (less lag on the fast raise). | --- |

## Representative prompts (3–5)
| Prompt | Why I chose it / what made it work |
|---|---|
| "I would like you to look at the handoff.md and handout and start making the context files and a plan" | One file with all rules and setup, so the session didn't start from zero. |
| "It seems like it is very sensitive to how the phone is turned" / "algorithm 2 … stopped at like 78 degrees while alg 1 was at 90" | Describing what I saw on the arm led to the redesign (calibration + gravity vector). |
| _[ ]_ | _[ ]_ |

## Who wrote what
- **AI:** all code. Logged per milestone in SPEC §8; Core = `AngleHelpers`, `Format_Csv`, `Calc_RecordingSummary`, `Parse_RowsJson`, `Parse_SavedRecordingInfo`, `ChartHelpers`. Also the Python analysis scripts.
- **Me:** testing on the phone and on my arm, recordings, design decisions (extension A, extras, calibrate after strapping), reviewing.
- **Shared:** context docs (AI filled them from my templates and the handout, I reviewed).

## AI mistakes and how I handled them
| Mistake | Found by | Fix |
|---|---|---|
| Algorithm v1 assumed one exact strapping (fixed axis): landscape read ~70° at rest, alg. 2 stopped at 78° | Me, testing on the arm | Calibration + gravity-vector filter |
| Calibrated when the screen opened, before the phone was strapped on (~8° at rest) | Me, thinking about real use | Start → countdown → calibrate → record |
| EWMA α 0.15 lagged 80 ms on the fast raise | Re-running my recording | α 0.25 |
| "Try again" could start the sensors after leaving the screen | AI's own review | `isScreenOpenRef` guard |
| Unit-test simulation applied the gyro to the wrong samples | Failing test | Fixed the test |
| 90° chart label cut off | My screenshot | Padding above the plot |
| Added tests in M6 without asking (CLAUDE.md rule) | AI flagged it | _[OK or not?]_ |

How I verified AI code: unit tests + mutation checks (flipped gyro direction → 3 tests fail; removed row-length check → 1 fails), then the phone and real recordings (two CSVs, analysed with the AI: 50 Hz with no gaps, both algorithms within 1° on slow raises, algorithm 1 lags 5–10° on the fast raise).
