# CLAUDE.md — Habit Tracker

This file gives Claude persistent context about this project. Read it at the start of every session before making any changes.

---

## What This Project Is

A habit tracking web app built with React and Vite. Users can track three types of habits: daily check-ins (yes/no), countable goals (e.g. drink 8 glasses of water), and timed habits (e.g. meditate for 20 minutes). It features streak tracking, a 7-day progress view, and persistent storage.

The app was originally built as a Claude artifact and has been migrated to a standalone Vite + React project.

---

## Tech Stack

- **React 18** with hooks only (no class components)
- **Vite 5** as the build tool and dev server
- **No external UI libraries** — all styling is inline styles + a `<style>` tag in the component
- **No state management library** — useState and useCallback only
- **Google Fonts** — Bebas Neue (display) and DM Sans (body), loaded via @import in the style block
- **Storage** — environment-aware adapter (see Storage section below)

---

## File Structure

The app is intentionally a **single component file** (`src/App.jsx`). Do not split it into multiple files unless explicitly asked. This keeps it easy to copy back into Claude's artifact environment for iteration.

```
src/
  App.jsx       ← Everything lives here: logic, styles, sub-components
  main.jsx      ← React entry point, do not modify unless necessary
  index.css     ← Global reset only, no app styles here
```

---

## Storage — Important

The app uses an environment-aware `Storage` adapter at the top of `App.jsx`:

```js
const isClaudeEnv = typeof window !== "undefined" && typeof window.storage !== "undefined";
```

- **In Claude artifacts** → uses `window.storage` (Claude's persistent storage API)
- **In production (Vite/browser)** → uses `localStorage`

**Never replace this adapter with a direct `localStorage` call.** The abstraction is intentional so the same code runs in both environments.

The storage key is `habits_v2`. Do not change this key — it would orphan existing user data.

---

## Habit Data Shape

```js
{
  id: 1234567890,        // Date.now() at creation time
  name: "Morning Run",
  emoji: "🏃",
  type: "timer",         // "checkin" | "count" | "timer"
  goal: 30,              // 1 for checkin, N times for count, N minutes for timer
  colorIdx: 0,           // Index into COLORS array (or beyond for dynamic colors)
  history: {             // ISO date string -> boolean (completed that day?)
    "2026-02-21": true,
    "2026-02-20": false,
  },
  timerHistory: {        // Only present on timer habits. Date -> minutes (float)
    "2026-02-21": 32.5,
  },
  countHistory: {        // Only present on count habits. Date -> count (int)
    "2026-02-21": 6,
  },
}
```

---

## Color System

- First 8 habits use the `COLORS` preset array (Sage, Sky, Lemon, Coral, Lilac, Peach, Teal, Rose)
- Habits beyond index 7 get dynamic colors via golden-angle HSL: `hsl((index * 137.5) % 360, 65%, 58%)`
- Colors are intentionally saturated pastels on light-ish backgrounds with dark text
- **Do not change to white text on pastel cards** — contrast is insufficient

---

## Styling Conventions

- All component styles live in a single `<style>` JSX tag inside the main component
- Class names are short and lowercase (`.hcard`, `.bf`, `.fab`, etc.)
- `.bf` is a utility class for `font-family: 'DM Sans', sans-serif`
- The header gradient is always: `linear-gradient(135deg, #FF4D00 0%, #FF2D78 50%, #7B2FFF 100%)`
- Dark background throughout: `#0D0D0D`
- Card backgrounds: `#1A1A1A` for dark cards, gradient for habit cards
- **Do not add external CSS files or CSS modules** — keep styles co-located
- `.hcard-top` has `padding-right: 48px` and `.hcard-bottom` has `padding-right: 40px` to keep content clear of the absolute-positioned edit button and drag handle

---

## Implemented Features

- **Three habit types** — check-in, count, timer
- **Streak tracking** — current and best streak per habit
- **7-day progress view** — color-coded per habit
- **Persistent storage** — environment-aware adapter (Claude / localStorage)
- **Add, edit, delete habits** — full modal flow
- **Live timer** — real-time countdown for timer habits
- **Drag-to-reorder** — grab handle (⠿) on each habit card; uses native HTML5 DnD, `reorderHabits()` splices the array immutably and auto-saves

---

## Roadmap / Next Steps

These features have been identified as good candidates for future work, in rough priority order:

1. **Notes/journal on completions** — allow adding a short text note when completing a habit each day
2. **Habit archiving** — pause a habit without deleting its history
3. **Weekly/monthly history view** — extend the progress tab beyond 7 days
4. **Week bar improvement** — show a completion ratio in the header bar instead of a binary any/none dot
5. **Completion celebration** — a payoff moment (animation/confetti) when all habits are done for the day
6. **Retroactive timer entry** — manually log time for timer habits if the timer wasn't running
7. **Expanded emoji picker** — more emojis or freeform input beyond the current 20

---

## Test Suite

There is a built-in test suite accessible via the **🧪 Test App** button (bottom-left of the UI). It runs entirely in-memory and never touches real `habits_v2` storage data.

- Tests live in the `runTests()` async function in `App.jsx`
- When adding new logic, add corresponding tests to `runTests()`
- Tests use a simple `assert(name, condition, detail)` pattern — no test framework needed
- The storage isolation test uses key `__test_isolation__` and cleans up after itself

---

## Key Decisions — Do Not Reverse Without Discussion

- **Single file architecture** — keeps artifact ↔ Vite workflow seamless
- **No Redux / Zustand / Context** — the app is simple enough that prop drilling isn't a problem
- **No React Router** — single page, tab switching is handled with a `activeTab` state string
- **Streak calculated on the fly** — not stored, always derived from `history` object
- **`habits_v2` storage key** — the `v2` suffix was added after a schema change; do not bump again without a migration plan
- **Drag-and-drop uses HTML5 native API** — no external DnD library; `dragHabitId` + `dragOverId` state track the operation, `reorderHabits()` splices the array immutably. Do not replace with a library without discussion.

---

## Common Tasks

**Adding a new habit type:**
1. Add the type string to the type selector in `HabitModal`
2. Add rendering logic in the Today tab card
3. Add value calculation in `getTodayValue()`
4. Add a corresponding history object (e.g. `newTypeHistory: {}`)
5. Add test cases in `runTests()`

**Changing the color palette:**
- Edit the `COLORS` array at the top of the file
- Each entry needs `{ name, bg, light }` where `light` is a lighter tint of `bg`
- Ensure sufficient contrast — card text is `#1A1A1A` (dark)

**Deploying:**
- `npm run build` → outputs to `dist/`
- Deploy `dist/` to Vercel or Netlify (both auto-detect Vite)
- No environment variables required