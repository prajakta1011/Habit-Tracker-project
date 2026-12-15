# Habit Quest

A game-style habit tracker for web and mobile. Your day is a board: **rows are time slots, columns are activities**. Tap tiles when reminders fire, earn points, build combos and level up.

## Status

| Step | What | State |
|---|---|---|
| 1 | Game engine (pure TypeScript) + tests | ✅ in progress |
| 2 | Expo app + CI | ⏳ |
| 3 | Board UI on local data | ⏳ |
| 4 | Supabase auth + sync | ⏳ |
| 5 | Reminders per slot (expo-notifications) | ⏳ |
| 6 | Level-up rewards, animations, polish | ⏳ |
| 7 | E2E tests (Playwright web, Maestro mobile) + deploy | ⏳ |

## Stack

- **App:** Expo (React Native) + TypeScript: iOS, Android and web from one codebase
- **Backend:** Supabase (auth, Postgres, row-level security)
- **Tests:** Vitest (engine), Playwright (web E2E), Maestro (mobile E2E), GitHub Actions

## Game rules (v1, "gentle mode")

| Event | Points |
|---|---|
| On-time tap | 10 × combo multiplier |
| Late tap (later slot, same day) | 3, resets combo |
| Missed tile | 0, resets combo, never negative |
| Row clear (whole slot on time) | +25 |
| Column clear (activity done all day) | +50 |
| Board clear (everything done) | +100 |

Combo multiplier: 0–2 → ×1, 3–5 → ×1.5, 6+ → ×2. It resets daily.
Slots: user sets `{ start: "07:30", end: "21:00", intervalMinutes: 90 }`; every time in the app is 24h `"HH:MM"`.
Level n → n+1 needs `round(100 × n^1.4)` XP. A streak day is ≥ 60% of the board.

**Design principle:** only *taps* are stored. Points, combos, levels and streaks are all derived by the engine, so nothing can drift out of sync between devices.

## Repo layout

```
packages/
  engine/      pure game logic, no UI, no I/O
    src/       types, slots, scoring, levels and streaks
    test/      Vitest specs (it.todo = open test cases)
```

## Run it

```bash
npm install
npm test          # run all tests
npm run typecheck
```

## Test strategy

The engine is pure, so "now" is always passed in rather than read from the clock. That makes time-based edge cases (slot boundaries, midnight, DST, late taps) deterministic and easy to unit-test. Open cases are marked `it.todo` in `packages/engine/test/`.
