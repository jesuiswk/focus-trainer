# 🎯 Focus Trainer

A web-based focus training game that improves concentration and sequential memory. Click numbers or letters in the correct order as fast as you can!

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

## 🏗️ Project Structure

```
focus-trainer/
├── app.js                 # Frontend application logic (web)
├── game-logic.js          # Shared pure logic (used by app.js and tests)
├── index.html             # Main HTML page
├── style.css              # Stylesheet
├── server.js              # Express API server (scores backend)
├── package.json           # Dependencies & scripts
├── vitest.config.js       # Test configuration
├── highscores.db          # SQLite database (auto-generated)
├── tests/                 # Automated tests
│   ├── game-logic.test.js      # Core game logic tests (25 tests)
│   ├── server.test.js          # Server API integration tests
│   └── douyin-game-utils.test.js  # Douyin utility function tests
├── douyin-miniapp/        # Douyin (TikTok) mini-program version
│   ├── app.js / app.json / app.ttss
│   ├── pages/index/       # Main game page (index.js, .ttml, .ttss)
│   ├── utils/
│   │   ├── game.js        # Shared game logic (shuffle, grid generation)
│   │   └── api.js         # API communication & local storage fallback
│   └── README.md
└── douyin-minigame/       # Douyin mini-game version (Canvas 2D)
    ├── game.json
    └── game.js            # Full game with Canvas rendering
```

## 🚀 Quick Start

### Prerequisites

- [Node.js](https://nodejs.org/) v18 or later

### Install & Run

```bash
# Install dependencies
npm install

# Start the server
npm start
```

Open [http://localhost:3456](http://localhost:3456) in your browser and start training your focus!

The server will automatically create a `highscores.db` SQLite database file for persistent score storage.

### Run Tests

```bash
# Run all tests
npm test

# Run tests in watch mode (for development)
npm run test:watch
```

There are **47 tests** across 3 test files covering game logic, server API endpoints, and Douyin-specific utilities.

## 🧪 Test Coverage

| Test File | Tests | What It Covers |
|-----------|-------|----------------|
| `tests/game-logic.test.js` | 24 | `shuffle()`, `generateValues()`, `formatTime()`, `escapeHtml()` |
| `tests/server.test.js` | 10 | `GET/POST/DELETE /api/scores`, validation, ordering, persistence |
| `tests/douyin-game-utils.test.js` | 12 | `buildGridData()`, `getModeIcon()`, color assignments |

## 📡 API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/scores` | Returns top 100 high scores (sorted by time ascending) |
| `POST` | `/api/scores` | Save a new score (requires `name`, `time`, `gridSize`, `mode`) |
| `DELETE` | `/api/scores` | Clear all high scores |

The API has an automatic **localStorage fallback** — if the server is unreachable, scores are saved in the browser's local storage.

## 🌐 Platform Versions

### Web (main)
The primary version — a responsive single-page app with a minimal Express + SQLite backend. Works on desktop and mobile browsers.

### Douyin Mini-Program (`douyin-miniapp/`)
A Douyin (TikTok) mini-program version using the Douyin framework (`.ttml`/`.ttss`/`.js`). Shares the same core game logic.

### Douyin Mini-Game (`douyin-minigame/`)
A Canvas 2D game for the Douyin mini-game platform. Pure JavaScript rendering — no engine required.

## 🛠️ Tech Stack

| Layer | Technology |
|-------|-----------|
| **Frontend** | Vanilla JavaScript, HTML5, CSS3 |
| **Backend** | Node.js, Express 5 |
| **Database** | SQLite (via `sql.js`) |
| **Testing** | Vitest |
| **Douyin Mini-Program** | Douyin Framework (TTML + TTSS) |
| **Douyin Mini-Game** | Canvas 2D API |

## 📝 License

MIT
