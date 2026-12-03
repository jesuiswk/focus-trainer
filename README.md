# 🎯 Focus Trainer

A focus training game for desktop (Steam) and the web that improves concentration and sequential memory. Click numbers or letters in the correct order as fast as you can!

![Focus Trainer Screenshot](https://img.shields.io/badge/version-1.0.0-blue)

## 🎮 How It Works

The game presents a grid of randomly shuffled numbers (1, 2, 3, ...) or letters (A, B, C, ...). Your goal is to click them **in sequential order** as quickly as possible. Each correct click marks the cell as found, and the next target is displayed. Make a mistake? The cell flashes red briefly.

- **Numbers Mode** 🔢 — Click 1, then 2, then 3... all the way through the grid
- **Letters Mode** 🔤 — Click A, then B, then C... through the alphabet
- **Grid Size** — Choose from 2×2 up to 10×10 (harder grids = more cells)
- **High Scores** — Your fastest times are saved and displayed in a leaderboard

## Features

- **Two Game Modes**: Numbers mode (click 1, 2, 3...) or Letters mode (click A, B, C...)
- **Adjustable Grid Size**: 2×2 up to 10×10
- **Sound Feedback**: Audio tones for correct clicks, wrong clicks, and game completion
- **Sound Toggle**: Turn sound on/off
- **Keyboard Accessible**: Grid cells are focusable and clickable with Enter/Space keys
- **Progress Tracking**: "Found" counter and animated progress bar
- **Win Celebration**: Rainbow border animation when you complete the grid
- **High Scores**: Persistent leaderboard via SQLite database (with localStorage fallback)
- **Desktop App**: Packaged with Electron for release on Steam (Windows and Linux, including Steam Deck)

## 🏗️ Project Structure

```
focus-trainer/
├── public/                # The game itself (served to the browser / desktop window)
│   ├── index.html
│   ├── app.js             # Game UI and logic
│   ├── game-logic.js      # Shared pure logic (also used by the tests)
│   └── style.css
├── server.js              # Express + SQLite high-score server
├── electron/
│   └── main.js            # Desktop entry point: starts the server and opens the window
├── steam/                 # SteamPipe upload scripts (app_build.vdf + one depot file per OS)
├── tests/
│   ├── game-logic.test.js # Core game logic tests
│   └── server.test.js     # Score API tests, run against the real server.js
├── package.json           # Dependencies, scripts and desktop build settings
└── vitest.config.js
```

## 🚀 Quick Start

### Prerequisites

- [Node.js](https://nodejs.org/) v20 or later

### Play in the browser

```bash
npm install
npm start
```

Open [http://localhost:3456](http://localhost:3456). Scores are saved in `highscores.db` next to `server.js`.

### Play as a desktop app

```bash
npm install
npm run desktop
```

The desktop app keeps scores in the player's own app-data folder (for example
`%APPDATA%\Focus Trainer` on Windows, `~/.config/Focus Trainer` on Linux), so they survive Steam updates.

### Run Tests

```bash
npm test
npm run test:watch   # re-run on every change
```

## 🧪 Test Coverage

| Test File | Tests | What It Covers |
|-----------|-------|----------------|
| `tests/game-logic.test.js` | 25 | `shuffle()`, `generateValues()`, `formatTime()`, `escapeHtml()` |
| `tests/server.test.js` | 12 | `GET/POST/DELETE /api/scores`, validation, ordering, serving the page, not exposing server files |

## 📡 API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/scores` | Returns top 100 high scores (sorted by time ascending) |
| `POST` | `/api/scores` | Save a new score (requires `name`, `time`, `gridSize`, `mode`) |
| `DELETE` | `/api/scores` | Clear all high scores |

The server only listens on `127.0.0.1`, so other computers on the network can't reach it.

The API has an automatic **localStorage fallback** — if the server is unreachable, scores are saved in the browser's local storage.

## 🚂 Releasing on Steam

You need a [Steamworks](https://partner.steamgames.com/) account, and an App ID for the game (Steam Direct charges a fee per app).

1. **Set up the app in Steamworks.** Under *SteamPipe → Depots*, make one depot for Windows and one for Linux.
   Under *Installation → General*, add a launch option for each:
   - Windows: executable `Focus Trainer.exe`
   - Linux (also used by Steam Deck): executable `focus-trainer`
2. **Fill in your IDs.** Replace the placeholder App ID (`1000000`) and depot IDs (`1000001`, `1000002`)
   in `steam/app_build.vdf`, `steam/depot_build_windows.vdf` and `steam/depot_build_linux.vdf`.
3. **Build.** Build each OS on that OS, or in CI:
   ```bash
   npm run dist:win     # -> dist/win-unpacked/
   npm run dist:linux   # -> dist/linux-unpacked/
   ```
   Steam installs these folders as they are, so no installer is built.
4. **Upload** with `steamcmd` from the [Steamworks SDK](https://partner.steamgames.com/doc/sdk):
   ```bash
   steamcmd +login YOUR_STEAM_BUILD_ACCOUNT +run_app_build "$(pwd)/steam/app_build.vdf" +quit
   ```
   Delete the Linux line from `app_build.vdf` if you only built for Windows, and the other way round.
5. **Set the build live** on a branch from *SteamPipe → Builds* in Steamworks, test it through Steam, then release.

The desktop app already turns on what the Steam overlay needs on Windows, and turns off Electron's
sandbox on Linux when Steam launches it, because Steam doesn't keep the file permission that sandbox needs.

## 🛠️ Tech Stack

| Layer | Technology |
|-------|-----------|
| **Frontend** | Vanilla JavaScript, HTML5, CSS3 |
| **Desktop** | Electron, packaged with electron-builder |
| **Backend** | Node.js, Express 5 |
| **Database** | SQLite (via `sql.js`) |
| **Testing** | Vitest |

## 📝 License

MIT
