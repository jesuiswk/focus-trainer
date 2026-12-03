// ---------- Focus Trainer - Main Game Logic ----------
// Shared pure functions are loaded from game-logic.js (via <script> tag)

// ---------- Sound system (Web Audio API) ----------
let audioCtx = null;
let soundEnabled = true;

function initAudio() {
  if (!audioCtx) {
    try {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    } catch(e) {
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
  } catch(e) {}
}

function playCorrectClick() {
  playTone(659.25, 0.1, 'sine', 0.1);
}

function playWrongClick() {
  playTone(150, 0.3, 'sawtooth', 0.08);
}

function playGameComplete() {
  [523.25, 659.25, 783.99, 1046.50].forEach(function(f, i) {
    setTimeout(function() { playTone(f, 0.2, 'sine', 0.1); }, i * 80);
  });
}

function toggleSound() {
  soundEnabled = !soundEnabled;
  var btn = document.getElementById('soundToggle');
  if (btn) {
    btn.textContent = soundEnabled ? '\ud83d\udd0a Sound On' : '\ud83d\udd07 Sound Off';
  }
}

// ---------- State ----------
let state = {
  gridSize: 5,
  mode: 'numbers',
  values: [],
  currentIndex: 0,
  totalCells: 0,
  startTime: null,
  timerInterval: null,
  elapsed: 0,
  isRunning: false,
  isFinished: false,
};

// ---------- DOM refs ----------
const gridEl = document.getElementById('grid');
const startBtn = document.getElementById('startBtn');
const gridSizeInput = document.getElementById('gridSize');
const modeSelect = document.getElementById('mode');
const nextTargetEl = document.getElementById('nextTarget');
const timerEl = document.getElementById('timer');
const highscoreBody = document.getElementById('highscoreBody');
const nameModal = document.getElementById('nameModal');
const modalTime = document.getElementById('modalTime');
const playerNameInput = document.getElementById('playerName');
const saveScoreBtn = document.getElementById('saveScoreBtn');
const skipScoreBtn = document.getElementById('skipScoreBtn');
const clearScoresBtn = document.getElementById('clearScoresBtn');
const foundCountEl = document.getElementById('foundCount');
const progressBarEl = document.getElementById('progressBar');
const progressContainerEl = document.getElementById('progressContainer');

// ---------- Highscore (Server + SQLite) ----------
var API_BASE = '/api';

function getHighscores() {
  return fetch(API_BASE + '/scores')
    .then(function(res) { return res.json(); })
    .catch(function() { return []; });
}

function saveHighscore(name, time, gridSize, mode) {
  return fetch(API_BASE + '/scores', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: name, time: time, gridSize: gridSize, mode: mode })
  }).then(function(res) { return res.json(); }).then(function() {
    renderHighscores();
  }).catch(function() {
    try {
      var scores = JSON.parse(localStorage.getItem('focusTrainerHighscores')) || [];
      scores.push({ name: name, time: parseFloat(parseFloat(time).toFixed(1)), gridSize: gridSize, mode: mode, date: Date.now() });
      scores.sort(function(a, b) { return a.time - b.time; });
      if (scores.length > 100) scores.length = 100;
      localStorage.setItem('focusTrainerHighscores', JSON.stringify(scores));
    } catch(e) {}
    renderHighscores();
  });
}

function clearHighscores() {
  return fetch(API_BASE + '/scores', { method: 'DELETE' })
    .then(function() {
      localStorage.removeItem('focusTrainerHighscores');
      renderHighscores();
    })
    .catch(function() {
      localStorage.removeItem('focusTrainerHighscores');
      renderHighscores();
    });
}

function renderHighscores() {
  getHighscores().then(function(scores) {
    if ((!scores || scores.length === 0) && localStorage.getItem('focusTrainerHighscores')) {
      try { scores = JSON.parse(localStorage.getItem('focusTrainerHighscores')); } catch(e) {}
    }
    if (!scores) scores = [];

    highscoreBody.innerHTML = '';
    if (scores.length === 0) {
      highscoreBody.innerHTML = '<tr><td colspan="5" style="color:#666;padding:1rem;">No scores yet. Play a round!</td></tr>';
      return;
    }
    scores.slice(0, 50).forEach(function(s, i) {
      var tr = document.createElement('tr');
      if (i < 3) tr.className = 'rank-' + (i + 1);
      tr.innerHTML =
        '<td>#' + (i + 1) + '</td>' +
        '<td>' + escapeHtml(s.name) + '</td>' +
        '<td>' + formatTime(s.time) + '</td>' +
        '<td>' + s.gridSize + '\u00d7' + s.gridSize + '</td>' +
        '<td>' + (s.mode === 'numbers' ? '\ud83d\udd22' : '\ud83d\udd24') + '</td>';
      highscoreBody.appendChild(tr);
    });
  });
}

clearScoresBtn.addEventListener('click', function() {
  if (confirm('Are you sure you want to clear all high scores?')) {
    clearHighscores();
  }
});

// ---------- Timer ----------
function startTimer() {
  state.startTime = performance.now();
  state.timerInterval = setInterval(updateTimer, 100);
}

function updateTimer() {
  state.elapsed = (performance.now() - state.startTime) / 1000;
  timerEl.textContent = formatTime(state.elapsed);
}

function stopTimer() {
  if (state.timerInterval) {
    clearInterval(state.timerInterval);
    state.timerInterval = null;
  }
  if (state.startTime) {
    state.elapsed = (performance.now() - state.startTime) / 1000;
    timerEl.textContent = formatTime(state.elapsed);
  }
}

// ---------- Progress ----------
function updateProgress() {
  if (foundCountEl) {
    foundCountEl.textContent = state.currentIndex + ' / ' + state.totalCells;
  }
  if (progressBarEl && state.totalCells > 0) {
    var pct = (state.currentIndex / state.totalCells) * 100;
    progressBarEl.style.width = Math.min(pct, 100) + '%';
  }
}

// ---------- Cell interactivity ----------
function setCellsInteractive(interactive) {
  var cells = document.querySelectorAll('.grid-cell');
  var tabIndex = interactive ? '0' : '-1';
  for (var i = 0; i < cells.length; i++) {
    cells[i].setAttribute('tabindex', tabIndex);
  }
}

// ---------- Grid ----------
function buildGrid() {
  var size = state.gridSize;
  var count = size * size;
  state.totalCells = count;
  state.values = generateValues(size, state.mode);
  state.currentIndex = 0;
  state.isFinished = false;

  var shuffled = shuffle(state.values);

  gridEl.style.gridTemplateColumns = 'repeat(' + size + ', 1fr)';
  gridEl.innerHTML = '';
  gridEl.classList.remove('game-complete-celebration');

  var colorAssignments = [];
  for (var c = 0; c < count; c++) {
    colorAssignments.push(CELL_COLORS[Math.floor(Math.random() * CELL_COLORS.length)]);
  }

  for (var i = 0; i < count; i++) {
    var cell = document.createElement('div');
    cell.className = 'grid-cell ' + colorAssignments[i];
    cell.dataset.value = shuffled[i];
    cell.dataset.index = i;
    cell.textContent = shuffled[i];
    cell.setAttribute('role', 'button');
    cell.setAttribute('tabindex', '-1');
    cell.setAttribute('aria-label', (state.mode === 'numbers' ? 'Number ' : 'Letter ') + shuffled[i]);
    cell.addEventListener('click', (function(c) { return function() { handleCellClick(c); }; })(cell));
    cell.addEventListener('keydown', (function(c) { return function(e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handleCellClick(c); }
    }; })(cell));
    gridEl.appendChild(cell);
  }

  nextTargetEl.textContent = state.values[0];
  updateProgress();
  if (progressContainerEl) progressContainerEl.classList.remove('hidden');
}

function handleCellClick(cell) {
  if (!state.isRunning || state.isFinished || cell.classList.contains('found') || cell.classList.contains('disabled')) return;

  var clickedValue = cell.dataset.value;
  var expectedValue = state.values[state.currentIndex];

  if (clickedValue === String(expectedValue)) {
    cell.classList.remove('wrong');
    cell.classList.add('found');
    cell.setAttribute('tabindex', '-1');
    state.currentIndex++;
    playCorrectClick();
    updateProgress();

    if (state.currentIndex >= state.totalCells) {
      state.isFinished = true;
      stopTimer();
      nextTargetEl.textContent = '\u2713 Done!';
      playGameComplete();
      gridEl.classList.add('game-complete-celebration');
      showNameModal();
    } else {
      nextTargetEl.textContent = state.values[state.currentIndex];
    }
  } else {
    cell.classList.add('wrong');
    playWrongClick();
    setTimeout(function() { cell.classList.remove('wrong'); }, 300);
  }
}

// ---------- Modal ----------
function showNameModal() {
  modalTime.textContent = 'Time: ' + formatTime(state.elapsed);
  playerNameInput.value = '';
  nameModal.classList.remove('hidden');
  playerNameInput.focus();
}

function hideNameModal() {
  nameModal.classList.add('hidden');
}

saveScoreBtn.addEventListener('click', function() {
  var name = playerNameInput.value.trim() || 'Anonymous';
  saveHighscore(name, state.elapsed, state.gridSize, state.mode);
  hideNameModal();
  resetGame();
});

skipScoreBtn.addEventListener('click', function() {
  hideNameModal();
  resetGame();
});

playerNameInput.addEventListener('keydown', function(e) {
  if (e.key === 'Enter') saveScoreBtn.click();
});

// ---------- Game control ----------
function startGame() {
  initAudio();
  if (state.timerInterval) {
    clearInterval(state.timerInterval);
    state.timerInterval = null;
  }
  hideNameModal();

  var size = parseInt(gridSizeInput.value, 10);
  if (isNaN(size) || size < 2 || size > 10) {
    alert('Grid size must be between 2 and 10.');
    return;
  }

  state.gridSize = size;
  state.mode = modeSelect.value;
  state.isRunning = false;
  state.isFinished = false;
  state.elapsed = 0;
  timerEl.textContent = '0.0s';

  buildGrid();
  startBtn.textContent = '\ud83d\udd04 Restart';
  state.isRunning = true;
  startTimer();
}

function resetGame() {
  state.isRunning = false;
  state.isFinished = false;
  state.elapsed = 0;
  timerEl.textContent = '0.0s';
  nextTargetEl.textContent = '-';
  startBtn.textContent = '\u25b6 Start';

  gridEl.classList.remove('game-complete-celebration');
  if (progressContainerEl) progressContainerEl.classList.add('hidden');
  if (progressBarEl) progressBarEl.style.width = '0%';

  var cells = document.querySelectorAll('.grid-cell');
  for (var i = 0; i < cells.length; i++) { cells[i].classList.add('disabled'); }
  updateProgress();
}

// ---------- Sound toggle ----------
var soundToggleBtn = document.getElementById('soundToggle');
if (soundToggleBtn) {
  soundToggleBtn.addEventListener('click', function() {
    if (!audioCtx) initAudio();
    toggleSound();
  });
}

// ---------- Events ----------
startBtn.addEventListener('click', startGame);

gridSizeInput.addEventListener('keydown', function(e) {
  if (e.key === 'Enter') startGame();
});
modeSelect.addEventListener('keydown', function(e) {
  if (e.key === 'Enter') startGame();
});

// ---------- Init ----------
renderHighscores();
resetGame();
