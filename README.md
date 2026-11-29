# Focus Timer

A zero-dependency, responsive Pomodoro timer built with HTML, CSS, and vanilla JavaScript.

## Run locally

```sh
python3 -m http.server 8000
```

Open http://localhost:8000. No installation or build step is required.

- Focus (25 minutes), short break (5), and long break (15), with custom 1–180 minute durations.
- Start/pause with **Space**, reset with **R**. Shortcuts do not interfere with form controls.
- Add tasks, select one to focus on, mark tasks complete, or delete them.
- Completed focus sessions count toward all-time sessions and focus minutes. Skipped or reset sessions do not count.
- **Skip** moves from focus to a break (long after every fourth completed focus session), or from a break to focus. Sessions start manually.
- Saving durations resets the current countdown. Mode changes also reset it.
- Light/dark themes and a gentle Web Audio completion chime; audio requires interaction and browser permission.
- Settings, tasks, active task, and stats are saved in this browser's `localStorage`. The countdown resets on reload. Storage failure leaves the app usable for the current visit.

The timer uses a wall-clock deadline to avoid interval drift and catches up when a background tab resumes. Chimes can be delayed by browser background throttling. No data leaves your device.

## Verify

```sh
python3 -m unittest discover -s tests -p 'check_app.py' -v
# The requested default discovery command also works:
python3 -m unittest discover -s tests -v
```

Checks cover local assets, DOM references, unique IDs, and JavaScript syntax when Node.js is installed.

MIT licensed.
