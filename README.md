# _[App name]_

_[Course / assignment]_ · _[framework + language]_ · _[APIs]_

**Code:** https://github.com/svanbergaddi/SoulderStrain-monitor_KTH

_[One or two sentences: what the app does, and what makes it different.]_

## Run it
```
_[install]_
_[start]_
_[test]_
```

## Architecture: MVVM, one folder per section
| File | Layer | Responsibility |
|---|---|---|
| `XScreen` + `Components/` | View | Draws the screen, passes taps on |
| `XViewModel` | ViewModel | Main process: state + `Process_` steps |
| `XService` | Model: data access | `API_` and `Storage_` |
| `XHelpers` | Model: logic | `Parse_`, `Calc_`, `Validate_`, `Format_` (unit tested) |

### How the layers connect
```
_[Screen] → _[ViewModel].Process_… → _[Service].API_… → raw JSON
          → _[Helpers].Parse_… → our model → state → the screen redraws
```

**Shared state:** _[which state is shared, and how]_
**Errors:** _[the error type, and what the user sees]_

## Main files
| Section | Files | What they do |
|---|---|---|
| _[ ]_ | _[ ]_ | _[ ]_ |

## Tests
_[where, how many, saved API responses]_. Details in `docs/TEST_REPORT.md`.

## Data
_[credits / licences the APIs require]_
