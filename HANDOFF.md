# Handoff: setting up Lab B:3

Please set up this project from my templates and fill them in. Ask me for input where needed, and talk me through important details.

## Steps
1. Copy everything from `C:\Users\Lenovo\Documents\Claude-templates\` (CLAUDE, STYLE, SPEC, CONTEXT, PLAN, README, docs/TEST_REPORT, docs/LLM_PROCESS) into this project's root. Keep the template folder itself blank.
2. Read `Lab-B3-Sensors.pdf` in this folder: take the requirements, deliverables, grading criteria and oral exam questions from it.
3. Fill in CLAUDE.md, CONTEXT.md, SPEC.md (requirement IDs, decisions) and PLAN.md. Leave blanks I haven't answered and tell me what they need.

## My answers
- **Course:** CM2023 Mobile sports applications and data mining, Lab B:3 (Sensors / Bluetooth).
- **The app:** monitors a person's **arm elevation** throughout the day, so ergonomists can judge the strain on the shoulder during a workday.
- **Devices:** I develop on **Windows** and test on my **iPhone** (Expo Go; on eduroam use `npx expo start --tunnel`).
- **Platform:** cross-platform, **React Native + TypeScript** (Expo, like Lab B:2).
- **APIs:** probably none (the data comes from the phone's / a sensor's motion data, see the PDF).
- **Mode: Building.** I don't need to write functions myself, but I want to be involved. Most important: get it **working as quickly as possible**.
- **Working style:** split the work into **steps with big milestones**, and make sure each milestone works (on the phone) before moving on.
- **Solo** project. Deadline / presentation: _[see the PDF, or ask me]_.

## How I like to work (also in the templates)
- Short docs and short answers. "Commit" means give me the git commands, never run them yourself.
- MVVM per section (Screen / ViewModel / Service / Helpers), `Prefix_VerbNoun` function names, UpperCamelCase files, Ctrl+click navigation.
- Lab B:2 lesson: check the PDF's rules for LLM_PROCESS.md and REFLECTION.md (the AI may not write them), and use the handout's table formats for the test report from the start.
- Watch out: Expo Go on iPhone may not support every sensor / Bluetooth library. Check what the assignment needs before choosing libraries.
