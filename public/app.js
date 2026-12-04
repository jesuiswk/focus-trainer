// ---------- Focus Trainer - Game UI ----------
// Shared pure functions are loaded from game-logic.js (via <script> tag).

// ---------- Sound (Web Audio API) ----------
var audioCtx = null;
var soundEnabled = true;

function initAudio() {
  if (!audioCtx) {
    try {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    } catch (e) {
      soundEnabled = false;
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
}

function playTone(frequency, duration, type, volume) {
  if (!soundEnabled || !audioCtx) return;
  try {
    var osc = audioCtx.createOscillator();
    var gain = audioCtx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(frequency, audioCtx.currentTime);
    gain.gain.setValueAtTime(volume || 0.15, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(audioCtx.currentTime);
    osc.stop(audioCtx.currentTime + duration);
  } catch (e) {}
}

function playArpeggio(freqs, step, volume) {
  freqs.forEach(function(f, i) {
    setTimeout(function() { playTone(f, 0.22, 'sine', volume); }, i * step);
  });
}

function playCorrectClick() { playTone(659.25, 0.1, 'sine', 0.1); }
function playWrongClick() { playTone(150, 0.3, 'sawtooth', 0.08); }
function playCountdownTick() { playTone(440, 0.12, 'triangle', 0.1); }
function playGo() { playTone(880, 0.18, 'triangle', 0.12); }
function playGameComplete() { playArpeggio([523.25, 659.25, 783.99, 1046.5], 80, 0.1); }
function playNewBest() { playArpeggio([523.25, 659.25, 783.99, 1046.5, 1318.5, 1568], 70, 0.12); }

// ---------- Settings (kept on this device) ----------
var SETTINGS_KEY = 'focusTrainerSettings';

function loadSettings() {
  try {
    return JSON.parse(localStorage.getItem(SETTINGS_KEY)) || {};
  } catch (e) {
    return {};
  }
}

function saveSettings() {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({
      mode: game.mode, size: game.size, sound: soundEnabled
    }));
  } catch (e) {}
}

// ---------- Run storage ----------
// With the local server (npm start, desktop app) runs go to its SQLite database.
// Anywhere else (a static web host, a phone home-screen app) they stay on the device.
var LOCAL_RUNS_KEY = 'focusTrainerRuns';
var LEGACY_SCORES_KEY = 'focusTrainerHighscores';
var MAX_LOCAL_RUNS = 5000;

var store = {
  useServer: false,
  runs: [],

  init: function() {
    if (location.protocol === 'file:') {
      store.runs = readLocalRuns();
      return Promise.resolve();
    }
    return fetch('/api/runs')
      .then(function(res) {
        var type = res.headers.get('content-type') || '';
        if (!res.ok || type.indexOf('application/json') === -1) throw new Error('No score server');
        return res.json();
      })
      .then(function(rows) {
        if (!Array.isArray(rows)) throw new Error('Unexpected response');
        store.useServer = true;
        store.runs = rows;
      })
      .catch(function() {
        store.useServer = false;
        store.runs = readLocalRuns();
      });
  },

  add: function(run) {
    store.runs.push(run);
    if (!store.useServer) {
      writeLocalRuns(store.runs);
      return;
    }
    fetch('/api/scores', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Player', time: run.time, gridSize: run.gridSize, mode: run.mode, mistakes: run.mistakes
      })
    }).then(function(res) {
      if (!res.ok) throw new Error('Save failed');
    }).catch(function() {
      // Keep the run on the device rather than lose it.
      writeLocalRuns(readLocalRuns().concat([run]));
    });
  },

  clear: function() {
    store.runs = [];
    try {
      localStorage.removeItem(LOCAL_RUNS_KEY);
      localStorage.removeItem(LEGACY_SCORES_KEY);
    } catch (e) {}
    if (store.useServer) {
      return fetch('/api/scores', { method: 'DELETE' }).catch(function() {});
    }
    return Promise.resolve();
  }
};

function readLocalRuns() {
  try {
    var runs = JSON.parse(localStorage.getItem(LOCAL_RUNS_KEY));
    if (Array.isArray(runs)) return runs;
    // Scores saved by version 1.0 when the server was unreachable.
    var legacy = JSON.parse(localStorage.getItem(LEGACY_SCORES_KEY));
    return Array.isArray(legacy) ? legacy : [];
  } catch (e) {
    return [];
  }
}

function writeLocalRuns(runs) {
  try {
    localStorage.setItem(LOCAL_RUNS_KEY, JSON.stringify(runs.slice(-MAX_LOCAL_RUNS)));
  } catch (e) {}
}

function bestFor(mode, size) {
  var entry = bestTimes(store.runs)[recordKey(mode, size)];
  return entry ? entry.time : null;
}

// ---------- State ----------
var COUNTDOWN_STEP_MS = 450;

var game = {
  size: 5,
  mode: 'numbers',
  values: [],
  index: 0,
  mistakes: 0,
  startTime: 0,
  timerId: null,
  running: false,
  finished: false,
  pending: []   // countdown timeouts, cleared when a run is abandoned
};

// ---------- DOM refs ----------
var $ = function(id) { return document.getElementById(id); };
var menuEl = $('menu');
var playEl = $('play');
var gridEl = $('grid');
var sizePickerEl = $('sizePicker');
var modeButtons = document.querySelectorAll('[data-mode]');
var playBtn = $('playBtn');
var recordsBody = $('recordsBody');
var soundToggleBtn = $('soundToggle');
var nextTargetEl = $('nextTarget');
var timerEl = $('timer');
var bestTimeEl = $('bestTime');
var foundCountEl = $('foundCount');
var progressBarEl = $('progressBar');
var countdownEl = $('countdown');
var resultsEl = $('results');
var retryBtn = $('retryBtn');

// ---------- Menu ----------
function modeName(mode) {
  return mode === 'numbers' ? 'Numbers' : 'Letters';
}

function renderModeButtons() {
  modeButtons.forEach(function(btn) {
    btn.setAttribute('aria-checked', String(btn.dataset.mode === game.mode));
  });
}

function renderSizePicker() {
  var bests = bestTimes(store.runs);
  sizePickerEl.innerHTML = '';
  GRID_SIZES.forEach(function(size) {
    var entry = bests[recordKey(game.mode, size)];
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'size-btn' + (entry ? '' : ' unplayed');
    btn.setAttribute('role', 'radio');
    btn.setAttribute('aria-checked', String(size === game.size));
    btn.innerHTML =
      '<span class="size-label">' + size + '×' + size + '</span>' +
      '<span class="size-best">' + (entry ? formatTime(entry.time) : 'new') + '</span>';
    btn.addEventListener('click', function() {
      game.size = size;
      saveSettings();
      renderMenu();
    });
    sizePickerEl.appendChild(btn);
  });
  playBtn.textContent = '▶ Play ' + game.size + '×' + game.size;
}

function renderRecords() {
  var bests = bestTimes(store.runs);
  var rows = GRID_SIZES.filter(function(size) { return bests[recordKey(game.mode, size)]; });
  recordsBody.innerHTML = '';
  if (rows.length === 0) {
    recordsBody.innerHTML = '<tr><td colspan="4" class="empty">No ' + modeName(game.mode).toLowerCase() +
      ' runs yet. Play a round!</td></tr>';
    return;
  }
  rows.forEach(function(size) {
    var entry = bests[recordKey(game.mode, size)];
    var tr = document.createElement('tr');
    if (size === game.size) tr.className = 'current';
    tr.innerHTML =
      '<td>' + size + '×' + size + '</td>' +
      '<td class="best">' + formatTime(entry.time) + '</td>' +
      '<td>' + (entry.time / (size * size)).toFixed(2) + 's</td>' +
      '<td>' + entry.count + '</td>';
    recordsBody.appendChild(tr);
  });
}

function renderMenu() {
  renderModeButtons();
  renderSizePicker();
  renderRecords();
}

function renderSoundButton() {
  soundToggleBtn.textContent = soundEnabled ? '🔊 Sound on' : '🔇 Sound off';
}

// ---------- Screens ----------
function showMenu() {
  abandonRun();
  resultsEl.classList.add('hidden');
  playEl.classList.add('hidden');
  menuEl.classList.remove('hidden');
  document.body.classList.remove('playing');
  renderMenu();
  playBtn.focus({ preventScroll: true });
}

function showPlay() {
  menuEl.classList.add('hidden');
  playEl.classList.remove('hidden');
  document.body.classList.add('playing');
  window.scrollTo(0, 0);
}

// ---------- Timer ----------
function elapsedSeconds() {
  return (performance.now() - game.startTime) / 1000;
}

function shownTime() {
  return elapsedSeconds() + game.mistakes * PENALTY_SECONDS;
}

function updateTimer() {
  timerEl.textContent = formatTime(shownTime());
}

function stopTimer() {
  if (game.timerId) {
    clearInterval(game.timerId);
    game.timerId = null;
  }
}

function abandonRun() {
  stopTimer();
  game.pending.forEach(clearTimeout);
  game.pending = [];
  game.running = false;
  game.finished = false;
}

// ---------- Grid ----------
function updateProgress() {
  var total = game.values.length;
  foundCountEl.textContent = game.index + '/' + total;
  progressBarEl.style.width = (total ? (game.index / total) * 100 : 0) + '%';
}

function buildGrid() {
  var size = game.size;
  game.values = generateValues(size, game.mode);
  game.index = 0;
  game.mistakes = 0;
  var shuffled = shuffle(game.values);

  gridEl.style.setProperty('--n', size);
  gridEl.classList.remove('game-complete-celebration');
  gridEl.classList.add('masked');
  gridEl.innerHTML = '';

  shuffled.forEach(function(value, i) {
    var cell = document.createElement('div');
    var label = String(value);
    cell.className = 'grid-cell ' + CELL_COLORS[Math.floor(Math.random() * CELL_COLORS.length)];
    if (label.length >= 3) cell.classList.add('long');
    cell.dataset.value = label;
    cell.dataset.index = i;
    cell.textContent = label;
    cell.setAttribute('role', 'button');
    cell.setAttribute('tabindex', '-1');
    cell.setAttribute('aria-label', (game.mode === 'numbers' ? 'Number ' : 'Letter ') + label);
    gridEl.appendChild(cell);
  });

  nextTargetEl.textContent = game.values[0];
  updateProgress();
}

function setCellsInteractive(interactive) {
  gridEl.querySelectorAll('.grid-cell').forEach(function(cell) {
    if (!cell.classList.contains('found')) cell.setAttribute('tabindex', interactive ? '0' : '-1');
  });
}

function handleCell(cell) {
  if (!game.running || cell.classList.contains('found')) return;

  if (cell.dataset.value === String(game.values[game.index])) {
    cell.classList.remove('wrong');
    cell.classList.add('found');
    cell.setAttribute('tabindex', '-1');
    game.index++;
    playCorrectClick();
    updateProgress();
    if (game.index >= game.values.length) {
      finishRun();
    } else {
      nextTargetEl.textContent = game.values[game.index];
    }
  } else {
    game.mistakes++;
    playWrongClick();
    flash(cell, 'wrong', 300);
    flash(timerEl, 'penalty', 400);
    updateTimer();
  }
}

function flash(el, className, ms) {
  el.classList.remove(className);
  void el.offsetWidth; // restart the animation
  el.classList.add(className);
  setTimeout(function() { el.classList.remove(className); }, ms);
}

// Pointer taps answer on press, not release, which matters when racing the clock.
gridEl.addEventListener('pointerdown', function(e) {
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  var cell = e.target.closest('.grid-cell');
  if (!cell) return;
  e.preventDefault();
  handleCell(cell);
});
// Clicks from screen readers and other assistive tech (no pointer press before them).
gridEl.addEventListener('click', function(e) {
  if (e.detail !== 0) return;
  var cell = e.target.closest('.grid-cell');
  if (cell) handleCell(cell);
});
gridEl.addEventListener('keydown', function(e) {
  if (e.key !== 'Enter' && e.key !== ' ') return;
  var cell = e.target.closest('.grid-cell');
  if (!cell) return;
  e.preventDefault();
  handleCell(cell);
});

// ---------- Run flow ----------
function startRun() {
  initAudio();
  abandonRun();
  resultsEl.classList.add('hidden');
  showPlay();

  game.finished = false;
  buildGrid();
  timerEl.textContent = formatTime(0);
  var best = bestFor(game.mode, game.size);
  bestTimeEl.textContent = best == null ? '—' : formatTime(best);

  // 3, 2, 1, then the numbers appear and the clock starts.
  var steps = ['3', '2', '1'];
  countdownEl.classList.remove('hidden');
  steps.forEach(function(text, i) {
    game.pending.push(setTimeout(function() {
      countdownEl.textContent = text;
      flash(countdownEl, 'pop', COUNTDOWN_STEP_MS);
      playCountdownTick();
    }, i * COUNTDOWN_STEP_MS));
  });
  game.pending.push(setTimeout(beginTiming, steps.length * COUNTDOWN_STEP_MS));
}

function beginTiming() {
  game.pending = [];
  countdownEl.classList.add('hidden');
  countdownEl.textContent = '';
  gridEl.classList.remove('masked');
  playGo();
  setCellsInteractive(true);
  game.running = true;
  game.startTime = performance.now();
  game.timerId = setInterval(updateTimer, 100);
}

function finishRun() {
  var elapsed = elapsedSeconds();
  game.running = false;
  game.finished = true;
  stopTimer();

  var cells = game.values.length;
  var time = finalTime(elapsed, game.mistakes);
  var previousBest = bestFor(game.mode, game.size);
  var verdict = compareToBest(time, previousBest);
  var stats = runStats(time, game.mistakes, cells);

  timerEl.textContent = formatTime(time);
  nextTargetEl.textContent = '✓';
  gridEl.classList.add('game-complete-celebration');
  store.add({ time: time, gridSize: game.size, mode: game.mode, mistakes: game.mistakes, date: Date.now() });

  if (verdict.isNewBest) playNewBest(); else playGameComplete();
  setTimeout(function() {
    if (game.finished) showResults(time, verdict, stats, previousBest);
  }, 450);
}

function showResults(time, verdict, stats, previousBest) {
  $('resultsTitle').textContent = game.size + '×' + game.size + ' ' + modeName(game.mode);
  $('resultTime').textContent = formatTime(time);
  $('resultPerCell').textContent = stats.secondsPerCell.toFixed(2) + 's';
  $('resultAccuracy').textContent = Math.round(stats.accuracy * 100) + '%';
  $('resultMistakes').textContent = game.mistakes === 0
    ? '0'
    : game.mistakes + ' (+' + formatTime(game.mistakes * PENALTY_SECONDS) + ')';

  var deltaEl = $('resultDelta');
  deltaEl.className = 'result-delta';
  if (verdict.isFirst) {
    deltaEl.textContent = 'First run at this size: now beat it!';
  } else if (verdict.isNewBest) {
    deltaEl.textContent = '−' + formatTime(-verdict.delta) + ' faster than your old best';
    deltaEl.classList.add('better');
  } else if (verdict.delta === 0) {
    deltaEl.textContent = 'Tied your best!';
  } else {
    deltaEl.textContent = '+' + formatTime(verdict.delta) + ' off your best (' + formatTime(previousBest) + ')';
    deltaEl.classList.add('worse');
  }

  $('newBest').classList.toggle('hidden', !verdict.isNewBest);
  resultsEl.classList.toggle('celebrate', verdict.isNewBest);
  resultsEl.classList.remove('hidden');
  retryBtn.focus({ preventScroll: true });
}

// ---------- Events ----------
modeButtons.forEach(function(btn) {
  btn.addEventListener('click', function() {
    game.mode = btn.dataset.mode;
    saveSettings();
    renderMenu();
  });
});

playBtn.addEventListener('click', startRun);
retryBtn.addEventListener('click', startRun);
$('restartBtn').addEventListener('click', startRun);
$('menuBtn').addEventListener('click', showMenu);
$('quitBtn').addEventListener('click', showMenu);

soundToggleBtn.addEventListener('click', function() {
  initAudio();
  soundEnabled = !soundEnabled;
  renderSoundButton();
  saveSettings();
});

$('clearScoresBtn').addEventListener('click', function() {
  if (confirm('Clear all your best times and run history?')) {
    store.clear().then(renderMenu);
  }
});

document.addEventListener('keydown', function(e) {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  var playing = !playEl.classList.contains('hidden');
  if (playing && e.key === 'Escape') {
    e.preventDefault();
    showMenu();
  } else if (playing && (e.key === 'r' || e.key === 'R')) {
    e.preventDefault();
    startRun();
  } else if (!playing && e.key === 'Enter' && document.activeElement === document.body) {
    e.preventDefault();
    startRun();
  }
});

// ---------- Init ----------
(function init() {
  var settings = loadSettings();
  if (settings.mode === 'numbers' || settings.mode === 'letters') game.mode = settings.mode;
  if (GRID_SIZES.indexOf(settings.size) !== -1) game.size = settings.size;
  if (settings.sound === false) soundEnabled = false;
  renderSoundButton();
  renderMenu();
  store.init().then(renderMenu);
})();
