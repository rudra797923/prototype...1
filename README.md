# Study Forever — Schedule & Daily Tracker

A complete, self-contained schedule and daily tracker that runs entirely in your browser.
No server, no account, no dependencies — all data is autosaved to your browser's
localStorage, so it works offline and your data stays private.

## Features

| View | What it does |
| --- | --- |
| **Dashboard** | Greeting + date, today's task-progress ring, today's schedule timeline, quick task add, one-tap habit check-offs, a built-in Pomodoro focus timer, and a study-time summary with goal progress |
| **Schedule** | Weekly planner (Mon–Sun, 6 AM–11 PM): click any empty slot to add an event, click an event to edit or delete it, color-coded events, live "now" indicator, browse other weeks |
| **Tasks** | Add tasks with priority (low / medium / high) and optional due date; sort by priority, filter by status, overdue highlighting, one-tap complete |
| **Habits** | Weekly habit grid, current streak 🔥 / week completion / best streak stats, quick check from the dashboard |
| **Study** | Track study time with a live session timer or manual logging; today / week / all-time totals, editable daily goal, last-7-days bar chart, per-subject breakdown, and a deletable session history |
| **Journal** | Daily journal with per-date entries, autosave, entry list with previews and deletion |

## Run it

Just serve the folder with any static file server:

```bash
# Python
python3 -m http.server 8080

# or Node
npx serve .
```

Then open http://localhost:8080

## How it works

- `index.html` — app shell & modals
- `styles.css` — dark responsive theme
- `app.js` — all logic (vanilla JS, zero dependencies)

Everything is stored under the `studyforever.v1` key in localStorage (data from the
older `dayflow.v1` key is migrated automatically on first load). Use the
**Reset all data** button in the sidebar to wipe everything and start fresh.

## First run

The app seeds a few sample events, tasks and habits so you can see how it
looks — delete them or reset all data to start your own.
