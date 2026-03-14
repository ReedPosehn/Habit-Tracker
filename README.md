# 🏃 Habit Tracker

A bold, colorful habit tracking web app built with React and Vite. Track daily check-ins, countable goals, and timed habits — with streak tracking, progress history, and persistent storage.

![Habit Tracker](https://img.shields.io/badge/React-18-61DAFB?style=flat&logo=react) ![Vite](https://img.shields.io/badge/Vite-5-646CFF?style=flat&logo=vite) ![License](https://img.shields.io/badge/license-MIT-green)

---

## ✨ Features

- **Three habit types** — daily check-in (yes/no), countable goals (e.g. drink 8 glasses of water), and timed habits (e.g. meditate 20 min)
- **Streak tracking** — consecutive day streaks per habit, plus all-time best streak
- **Progress view** — last 7 days visualized per habit with color-coded completion
- **Persistent storage** — data survives page refreshes and browser closes via localStorage
- **Add, edit, delete** — full habit management with emoji picker and goal configuration
- **Live timer** — real-time countdown display for timed habits
- **Drag-to-reorder** — grab the ⠿ handle on any habit card to drag it into a new position; order is saved automatically
- **Rainbow pastel color palette** — each habit gets a distinct color, infinite dynamic colors for additional habits
- **Built-in test suite** — tap "🧪 Test App" to run 28+ isolated logic tests without touching real data
- **Environment-aware storage** — automatically uses Claude's `window.storage` in artifact mode, falls back to `localStorage` in production

---

## 🚀 Getting Started

### Prerequisites

- [Node.js](https://nodejs.org) (LTS version recommended)

### Installation

```bash
# Clone the repository
git clone https://github.com/YOUR_USERNAME/habit-tracker.git
cd habit-tracker

# Install dependencies
npm install

# Start the development server
npm run dev
```

Open [http://localhost:5173](http://localhost:5173) in your browser.

### Build for Production

```bash
npm run build
```

The output will be in the `dist/` folder, ready to deploy to any static hosting provider.

---

## 🗂️ Project Structure

```
habit-tracker/
├── public/
├── src/
│   ├── App.jsx          # Main component — all app logic and UI lives here
│   ├── main.jsx         # React entry point
│   └── index.css        # Global reset styles
├── index.html
├── vite.config.js
├── package.json
├── CLAUDE.md            # Context file for Claude AI assistant
└── README.md
```

---

## 🧠 Architecture Notes

The app is intentionally kept as a **single-component file** (`App.jsx`) to make it easy to work with in Claude's artifact environment and straightforward to deploy. Key design decisions:

- **State** is managed entirely with React `useState` and `useCallback` — no external state library
- **Storage** is abstracted behind a `Storage` adapter that auto-detects the environment
- **Habit history** is stored as a flat key-value object keyed by ISO date string (`YYYY-MM-DD`)
- **Streaks** are calculated on the fly from history rather than stored separately
- **Colors** use a preset palette of 8 for the first habits, then generate via golden-angle HSL for infinite variety

---

## 💾 Data Storage

Habit data is saved under the key `habits_v2` in localStorage. The data shape for each habit is:

```json
{
  "id": 1234567890,
  "name": "Morning Run",
  "emoji": "🏃",
  "type": "timer",
  "goal": 30,
  "colorIdx": 0,
  "history": {
    "2026-02-21": true,
    "2026-02-20": false
  },
  "timerHistory": {
    "2026-02-21": 32.5
  }
}
```

---

## 🧪 Testing

The app includes a built-in test suite that runs entirely in-memory against isolated data. No real habit data is read, modified, or deleted during tests.

To run tests: tap the **🧪 Test App** button in the bottom-left corner of the app.

Tests cover: streak calculation, best streak logic, count habit increment/decrement, timer accumulation, check-in toggling, habit creation structure, color generation, time formatting, storage isolation, week generation, and deletion logic.

---

## 🗺️ Roadmap

Features identified for future development:

1. **Notes/journal on completions** — add a short text note when completing a habit each day
2. **Habit archiving** — pause a habit without deleting its history
3. **Weekly/monthly history view** — extend the progress tab beyond 7 days
4. **Week bar improvement** — show a per-day completion ratio in the header instead of a binary dot
5. **Completion celebration** — animation or confetti when all habits are done for the day
6. **Retroactive timer entry** — manually log time for timer habits if the timer wasn't running
7. **Expanded emoji picker** — more emojis or freeform input beyond the current 20

---

## 🚢 Deployment

This app deploys as a standard static site. Recommended platforms:

**Vercel** (easiest)
1. Push your repo to GitHub
2. Go to [vercel.com](https://vercel.com) and import your repository
3. Vercel auto-detects Vite — just click Deploy

**Netlify**
1. Push your repo to GitHub
2. Go to [netlify.com](https://netlify.com) and connect your repository
3. Set build command to `npm run build` and publish directory to `dist`

---

## 🛠️ Built With

- [React 18](https://react.dev)
- [Vite 5](https://vitejs.dev)
- [Bebas Neue](https://fonts.google.com/specimen/Bebas+Neue) + [DM Sans](https://fonts.google.com/specimen/DM+Sans) (Google Fonts)

---

## 📄 License

MIT — feel free to use, modify, and distribute.