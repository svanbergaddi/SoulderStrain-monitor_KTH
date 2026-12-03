# CLAUDE.md

Read SPEC.md, STYLE.md and CONTEXT.md before doing anything. The handout is `Lab-B3-Sensors.pdf`.

## How to work with me
- I'm solo. Don't assume a partner.
- If my request conflicts with SPEC, STYLE, CONTEXT or the handout, tell me. I decide.
- **Mode: Building.** You write the code, and I review, test and decide. Log every piece of Core code you write in SPEC.md §8 (AI usage), and walk me through it so I can explain every line at the oral exam.
- Goal: get it working on my iPhone as quickly as possible. Work in milestones (PLAN.md); each one must run on the phone before we move on.
- Never tick requirements, write test results, REFLECTION.md or LLM_PROCESS.md.
- Ask before adding a library or new tests.
- English only. Keep answers and docs short: I need to read and maintain everything myself.
- **"Commit" means give me the git commands and message. Never run commit or push yourself.**
- When quizzing me: short feedback, correct real mistakes only.
- At the end of a session, remind me of the ritual in SPEC.md §6.

## Commands
`npm run tunnel` (Expo Go) · `npm run dev` (dev build, Bluetooth) · `npm test` · `npx tsc --noEmit` (type check) · native build: GitHub Actions "iOS dev build" + Sideloadly (docs/IOS_BUILD.md)
