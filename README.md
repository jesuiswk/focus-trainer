# 🎯 Focus Trainer

A focus training game for desktop (Steam) and the web that improves concentration and sequential memory. Click numbers or letters in the correct order as fast as you can!

![Focus Trainer Screenshot](https://img.shields.io/badge/version-1.0.0-blue)

## 🎮 How It Works

The game presents a grid of randomly shuffled numbers (1, 2, 3, ...) or letters (A, B, C, ...). Your goal is to tap them **in sequential order** as quickly as possible. Each correct tap marks the tile as found, and the next target is displayed. A wrong tap flashes red and adds **0.5s** to your time.

- **Numbers Mode** 🔢 — Tap 1, then 2, then 3... all the way through the grid
- **Letters Mode** 🔤 — Tap A, B, C... Z, then AA, AB... on grids bigger than 5×5
- **Grid Size** — 3×3 up to 10×10
- **Variants** — 🎯 Classic, 🔁 Reverse (count down), 🎨 Two-colour (alternate red 1, blue 1, red 2…),
  🔀 Shuffle (the tiles move after every correct tap)
- **Personal Bests** — One best time per grid size, mode and variant, shown on the size buttons and in the menu
- **Medals and ranks** — Beat target times for 🥉 Bronze, 🥈 Silver, 🥇 Gold and 💎 Diamond on every grid;
  medal points raise your rank from Novice to Legend. Targets scale with grid size, letters and variant
  (`MEDALS` and the factors in `public/game-logic.js`)
- **Daily puzzle** — One grid a day, the same size, variant and layout for everyone (seeded by the date).
  It counts days played, never a streak, so a missed day costs nothing
- **Your trend** — A chart of your last 30 runs on the selected grid, with the medal targets marked

## Features

- **Made for phones too**: the grid always fills the screen as the largest square that fits, in portrait and
  landscape (where the HUD moves to a side column); taps register on touch-down and never zoom the page
- **One more try**: a 3-2-1 countdown (tiles stay hidden until Go), then a results card with your time,
  seconds per tile, accuracy, and how it compares with your best; **Retry** is one tap or Enter/Space away
- **New best fanfare** when you beat your time for that grid size and mode
- **Keyboard**: Enter to play or retry, R to restart, Esc for the menu; tiles are focusable and work with Enter/Space
- **Sound** effects with an on/off toggle; mode, grid size and sound are remembered
- **Scores**: saved in the local SQLite database when the score server runs (`npm start`, desktop app);
  anywhere else, such as a static web host or opening `public/index.html` directly, they stay on the device
- **Desktop App**: Packaged with Electron for release on Steam (Windows and Linux, including Steam Deck)

## 🏗️ Project Structure

```
focus-trainer/
├── public/                # The game itself (served to the browser / desktop window)
│   ├── index.html
│   ├── app.js             # Game UI and logic
│   ├── game-logic.js      # Shared pure logic (also used by the tests)
│   ├── edition.js         # Full game or free web demo (the demo build replaces it)
│   └── style.css
├── server.js              # Express + SQLite high-score server
├── electron/
│   └── main.js            # Desktop entry point: starts the server and opens the window
├── scripts/
│   └── build-itch-demo.js # Builds the free web demo for itch.io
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
| `tests/game-logic.test.js` | 46 | shuffling (incl. seeded), grid values and variants, times and penalties, personal bests, medals, ranks, daily puzzle |
| `tests/server.test.js` | 16 | `/api/scores` and `/api/runs`, validation, ordering, mistakes, variants and daily dates, upgrading a 1.0 database, serving the page, not exposing server files |

## 📡 API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/scores` | Returns top 100 high scores (sorted by time ascending) |
| `GET` | `/api/runs` | Returns every run (latest 5000, oldest first), used for personal bests |
| `POST` | `/api/scores` | Save a new score (requires `name`, `time`, `gridSize`, `mode`; optional `mistakes`, `variant`, `daily`) |
| `DELETE` | `/api/scores` | Clear all high scores |

The server only listens on `127.0.0.1`, so other computers on the network can't reach it.

If the page can't reach the server (no `/api/runs`), the game keeps scores in the browser's local storage instead.
Older score databases are upgraded automatically (the `mistakes`, `variant` and `daily` columns are added).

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

## 🕹️ Free web demo on itch.io

```bash
npm run build:itch
```

This builds a demo with only the Classic variant unlocked (Reverse, Two-colour and Shuffle show as locked,
and the daily puzzle is always Classic) into `dist/itch-demo/`, and zips it as
`dist/focus-trainer-itch-demo.zip`. The demo keeps scores in the player's browser and never calls the
score server.

To publish, make an HTML project on itch.io, upload the zip and tick *This file will be played in the
browser*. Once the Steam store page is live, set `FULL_GAME_URL` at the top of
`scripts/build-itch-demo.js` and rebuild: the demo then shows a "Get the full game" button.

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
