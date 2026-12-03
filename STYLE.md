# STYLE.md

## Who writes what
| Tier | Examples | Who |
|---|---|---|
| Core | Parsers, calculations, input checks (the logic) | Me. AI only helps and reviews (Learning mode). |
| Support | Services, ViewModels, tests | Shared. AI drafts pieces I can explain. |
| Boilerplate | Screen layout, styling, config | AI can write it. |

## Structure: one folder per section
Every feature ("section") has the same layers, each in its own file. Like UIPath: one main process that calls named sequences.

| File | Role | Rule |
|---|---|---|
| `XScreen` (+ `Components/`) | View | Only shows data and passes taps on. No logic, no network. |
| `XViewModel` | Main process | Holds the state and runs the steps in order (`Process_` functions). Never draws anything. |
| `XService` | Outside world | Network (`API_`) and storage (`Storage_`), nothing else. |
| `XHelpers` | Pure logic | `Parse_`, `Calc_`, `Validate_`, `Format_`. No network, no state, so they're unit tested. |

Sections: _[e.g. Search, Detail, Favourites, Settings]_, plus `Shared/` (data types, HTTP client, storage, theme).

- **Our own data model** (`Shared/Types`). Only `Parse_` functions know an API's JSON shape.
- State that several screens need lives in one shared place (e.g. a React Context), never one copy per screen.
- Screens only talk to their ViewModel. ViewModels never navigate (that's the View's job).

## Naming
- **UpperCamelCase** for files, folders, components and types.
- **Functions: `Prefix_VerbNoun`**, so the name says what kind of work it does:

| Prefix | Means | Example |
|---|---|---|
| `API_` | calls an external API | `API_GetItems` |
| `Parse_` | raw JSON → our model | `Parse_Items` |
| `Calc_` | pure calculation | `Calc_Total` |
| `Validate_` | checks user input | `Validate_Email` |
| `Format_` | model → text on screen | `Format_Price` |
| `Storage_` | saves/loads on the device | `Storage_SaveItems` |
| `Device_` | asks the device for something | `Device_GetLocation` |
| `Process_` | a step of the main process (ViewModel) | `Process_LoadItems` |

Exceptions: hooks start with `use…`, and tiny inline functions need no prefix.
Variables in lowerCamelCase, **with units in the name** (`timeoutMs`, `priceSek`, `temperatureC`).

## Easy to navigate (Ctrl+click)
- Import directly from the file that defines a thing. No `index` re-exports.
- Call functions by name, so Ctrl+click always reaches the definition.
- Types everywhere. No `any`.
- Comments explain **why**, not what.
- All colours from one theme file, never written in a screen.

## Errors
- Every failure is one error type with a `kind` (network, timeout, http, parse, notFound, invalidInput, cancelled).
- Data from the internet comes in as `unknown` and is checked field by field. Better an error than a wrong value.
- Never a crash or a blank screen: show saved data with a message, or an error with "Try again".
- Two fast requests never show the wrong result: cancel the old one and only use the newest answer.

## Testing
- Unit tests for every `Parse_`, `Calc_`, `Validate_` and `Format_`, written together with the function.
- Tests use saved real API responses (`__tests__/fixtures/`) and never call the internet.
- Also test against the real APIs and on a real device: that's where the surprising bugs are.
- Mutation test each key function: break one line on purpose, see a test fail, undo it.
- After each change: type check, tests and build before "done".
