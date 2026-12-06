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
      mode: game.mode, size: game.size, variant: game.variant, sound: soundEnabled
    }));
  } catch (e) {}
}

// ---------- Edition ----------
// The full game, or the free web demo built by npm run build:itch (set in edition.js).
var EDITION = window.FOCUS_TRAINER_EDITION || { demo: false, fullGameUrl: '' };
var PLAYABLE_VARIANTS = playableVariants(EDITION);

function isPlayable(variant) {
  return PLAYABLE_VARIANTS.indexOf(variant) !== -1;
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
    // The web demo has no score server: its host's /api is someone else's.
    if (location.protocol === 'file:' || EDITION.demo) {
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
        name: 'Player', time: run.time, gridSize: run.gridSize, mode: run.mode,
        mistakes: run.mistakes, variant: run.variant, daily: run.daily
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

function bestFor(mode, size, variant) {
  var entry = bestTimes(store.runs)[recordKey(mode, size, variant)];
  return entry ? entry.time : null;
}

function currentRank() {
  return rankFor(totalPoints(bestTimes(store.runs)));
}

// ---------- State ----------
var COUNTDOWN_STEP_MS = 450;
var TREND_RUNS = 30;

var game = {
  size: 5,
  mode: 'numbers',
  variant: 'classic',
  daily: null,     // today's challenge while playing the daily puzzle
  order: [],       // tiles in the order they must be tapped
  index: 0,
  mistakes: 0,
  startTime: 0,
  timerId: null,
  running: false,
  finished: false,
  pending: []      // countdown timeouts, cleared when a run is abandoned
};

// The grid currently in play: the menu choice, or the daily puzzle.
function playing() {
  return game.daily || { size: game.size, mode: game.mode, variant: game.variant };
}

// ---------- DOM refs ----------
var $ = function(id) { return document.getElementById(id); };
var menuEl = $('menu');
var playEl = $('play');
var gridEl = $('grid');
var sizePickerEl = $('sizePicker');
var variantPickerEl = $('variantPicker');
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
var trendChartEl = $('trendChart');

// ---------- Text helpers ----------
function modeName(mode) {
  return mode === 'numbers' ? 'Numbers' : 'Letters';
}

function describe(config) {
  return config.size + '×' + config.size + ' ' + modeName(config.mode) + ' · ' + VARIANT_INFO[config.variant].name;
}

function medalIcon(medal) {
  return medal ? medal.icon : '';
}

function goalText(best, config) {
  var next = nextMedal(best, config.size, config.mode, config.variant);
  if (!next) return 'All medals won';
  return next.medal.icon + ' ' + formatTime(next.target);
}

// ---------- Menu ----------
function renderRank() {
  var rank = currentRank();
  $('rankName').textContent = '⭐ ' + rank.name;
  $('rankPoints').textContent = rank.points + (rank.points === 1 ? ' pt' : ' pts');
  var pct = 100;
  if (rank.next) {
    pct = ((rank.points - rank.floor) / (rank.next.at - rank.floor)) * 100;
    var left = rank.next.at - rank.points;
    $('rankNext').textContent = left + ' more medal point' + (left === 1 ? '' : 's') + ' to ' + rank.next.name;
  } else {
    $('rankNext').textContent = 'Top rank reached';
  }
  $('rankBar').style.width = Math.max(3, pct) + '%';
  $('rankBarTrack').setAttribute('aria-valuenow', String(Math.round(pct)));
}

function renderDaily() {
  var today = dailyChallenge(localDateString(), PLAYABLE_VARIANTS);
  var result = dailyResult(store.runs, today.date);
  var days = daysPlayed(store.runs);
  $('dailyDesc').textContent = describe(today);
  $('dailyStatus').textContent = result
    ? 'Today: ' + formatTime(result.time) + ' after ' + result.count + (result.count === 1 ? ' try' : ' tries') +
      ' · ' + days + (days === 1 ? ' day' : ' days') + ' played'
    : 'Same grid for everyone today' + (days ? ' · ' + days + (days === 1 ? ' day' : ' days') + ' played' : '');
  $('dailyBtn').textContent = result ? '↻ Again' : '▶ Play';
}

function renderModeButtons() {
  modeButtons.forEach(function(btn) {
    btn.setAttribute('aria-checked', String(btn.dataset.mode === game.mode));
  });
}

function renderVariantPicker() {
  variantPickerEl.innerHTML = '';
  VARIANTS.forEach(function(variant) {
    var info = VARIANT_INFO[variant];
    var locked = !isPlayable(variant);
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'variant-btn' + (locked ? ' locked' : '');
    btn.setAttribute('role', 'radio');
    btn.setAttribute('aria-checked', String(variant === game.variant));
    if (locked) btn.setAttribute('aria-disabled', 'true');
    btn.textContent = (locked ? '🔒 ' : info.icon + ' ') + info.name;
    btn.addEventListener('click', function() {
      if (locked) {
        $('variantDesc').textContent = '🔒 ' + info.name + ' is in the full game. ' + info.desc;
        return;
      }
      game.variant = variant;
      saveSettings();
      renderMenu();
    });
    variantPickerEl.appendChild(btn);
  });
  $('variantDesc').textContent = VARIANT_INFO[game.variant].desc;
}

function renderDemoBanner() {
  if (!EDITION.demo) return;
  $('demoBanner').classList.remove('hidden');
  var link = $('fullGameLink');
  if (EDITION.fullGameUrl) {
    link.href = EDITION.fullGameUrl;
    link.classList.remove('hidden');
  }
}

function renderSizePicker() {
  var bests = bestTimes(store.runs);
  sizePickerEl.innerHTML = '';
  GRID_SIZES.forEach(function(size) {
    var entry = bests[recordKey(game.mode, size, game.variant)];
    var medal = entry ? medalFor(entry.time, size, game.mode, game.variant) : null;
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'size-btn' + (entry ? '' : ' unplayed');
    btn.setAttribute('role', 'radio');
    btn.setAttribute('aria-checked', String(size === game.size));
    btn.innerHTML =
      '<span class="size-label">' + size + '×' + size + '</span>' +
      '<span class="size-best">' + (entry ? medalIcon(medal) + ' ' + formatTime(entry.time) : 'new') + '</span>';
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
  var config = { mode: game.mode, variant: game.variant };
  $('recordsTitle').textContent = '🏆 ' + VARIANT_INFO[game.variant].name + ' · ' + modeName(game.mode);
  var rows = GRID_SIZES.filter(function(size) { return bests[recordKey(game.mode, size, game.variant)]; });
  recordsBody.innerHTML = '';
  if (rows.length === 0) {
    recordsBody.innerHTML = '<tr><td colspan="4" class="empty">No runs here yet. Play a round!</td></tr>';
    return;
  }
  rows.forEach(function(size) {
    var entry = bests[recordKey(game.mode, size, game.variant)];
    var medal = medalFor(entry.time, size, game.mode, game.variant);
    config.size = size;
    var tr = document.createElement('tr');
    if (size === game.size) tr.className = 'current';
    tr.innerHTML =
      '<td>' + size + '×' + size + '</td>' +
      '<td class="best">' + formatTime(entry.time) + '</td>' +
      '<td>' + (medal ? medal.icon + ' ' + medal.name : '—') + '</td>' +
      '<td>' + goalText(entry.time, config) + '</td>';
    recordsBody.appendChild(tr);
  });
}

function renderMenu() {
  renderRank();
  renderDaily();
  renderModeButtons();
  renderVariantPicker();
  renderSizePicker();
  renderRecords();
  renderTrend();
}

function renderSoundButton() {
  soundToggleBtn.textContent = soundEnabled ? '🔊 Sound on' : '🔇 Sound off';
}

// ---------- Trend chart (SVG) ----------
// One series (your times, oldest to newest) with the medal targets as labelled reference lines.
var SVG_NS = 'http://www.w3.org/2000/svg';

function svg(tag, attrs, parent) {
  var el = document.createElementNS(SVG_NS, tag);
  Object.keys(attrs).forEach(function(k) { el.setAttribute(k, attrs[k]); });
  if (parent) parent.appendChild(el);
  return el;
}

function renderTrend() {
  var config = { size: game.size, mode: game.mode, variant: game.variant };
  var allRuns = runsFor(store.runs, config.mode, config.size, config.variant);
  var runs = allRuns.slice(-TREND_RUNS);
  var firstNumber = allRuns.length - runs.length + 1;
  $('trendTitle').textContent = 'Your last runs · ' + describe(config);
  trendChartEl.innerHTML = '';

  if (runs.length < 2) {
    trendChartEl.innerHTML = '<p class="trend-empty">Play this grid ' +
      (runs.length ? 'once more' : 'twice') + ' to see your trend.</p>';
    return;
  }

  var times = runs.map(function(r) { return Number(r.time); });
  var best = Math.min.apply(null, times);
  var worst = Math.max.apply(null, times);
  var next = nextMedal(best, config.size, config.mode, config.variant);
  var lo = Math.min(best, next ? next.target : best);
  var span = Math.max(worst - lo, 1);
  var yMin = Math.max(0, lo - span * 0.15);
  var yMax = worst + span * 0.12;

  var W = 340, H = 170, L = 38, R = 64, T = 10, B = 22;
  var x = function(i) { return L + (runs.length === 1 ? 0 : (i / (runs.length - 1)) * (W - L - R)); };
  var y = function(t) { return T + (1 - (t - yMin) / (yMax - yMin)) * (H - T - B); };

  var root = svg('svg', {
    viewBox: '0 0 ' + W + ' ' + H, class: 'trend-svg', role: 'img',
    'aria-label': runs.length + ' runs at ' + describe(config) + ': latest ' + formatTime(times[times.length - 1]) +
      ', best ' + formatTime(best) + ', first ' + formatTime(times[0]) + '.'
  });

  // Gridlines: solid hairlines at round steps (1, 2, 5, 10, ...), recessive.
  var raw = (yMax - yMin) / 4;
  var magnitude = Math.pow(10, Math.floor(Math.log10(raw)));
  var step = [1, 2, 5, 10].map(function(m) { return m * magnitude; }).filter(function(s) { return s >= raw; })[0];
  for (var tv = Math.ceil(yMin / step) * step; tv <= yMax; tv += step) {
    svg('line', { x1: L, x2: W - R, y1: y(tv), y2: y(tv), class: 'grid-line' }, root);
    var label = svg('text', { x: L - 6, y: y(tv) + 4, class: 'axis-label', 'text-anchor': 'end' }, root);
    label.textContent = (step < 1 ? tv.toFixed(1) : Math.round(tv)) + 's';
  }

  // Medal targets inside the visible range, labelled on the right.
  MEDALS.forEach(function(medal) {
    var target = medalTarget(medal.id, config.size, config.mode, config.variant);
    if (target < yMin || target > yMax) return;
    svg('line', { x1: L, x2: W - R, y1: y(target), y2: y(target), class: 'target-line target-' + medal.id }, root);
    var t = svg('text', { x: W - R + 6, y: y(target) + 4, class: 'target-label' }, root);
    t.textContent = medal.icon + ' ' + formatTime(target);
  });

  // The series: a 2px line with 8px dots; the best run is the only point with a value label.
  var points = times.map(function(t, i) { return x(i) + ',' + y(t); }).join(' ');
  svg('polyline', { points: points, class: 'trend-line' }, root);
  var bestIndex = times.lastIndexOf(best);
  times.forEach(function(t, i) {
    svg('circle', { cx: x(i), cy: y(t), r: i === bestIndex ? 5 : 4, class: i === bestIndex ? 'trend-dot best' : 'trend-dot' }, root);
  });
  var bestLabel = svg('text', {
    x: x(bestIndex), y: y(best) + 18, class: 'best-label',
    'text-anchor': bestIndex === 0 ? 'start' : bestIndex === times.length - 1 ? 'end' : 'middle'
  }, root);
  bestLabel.textContent = 'best ' + formatTime(best);

  // Hover: a crosshair snaps to the nearest run and a tooltip shows it.
  var cross = svg('line', { x1: 0, x2: 0, y1: T, y2: H - B, class: 'crosshair hidden-mark' }, root);
  var ring = svg('circle', { cx: 0, cy: 0, r: 7, class: 'hover-ring hidden-mark' }, root);
  var hit = svg('rect', { x: L - 8, y: 0, width: W - L - R + 16, height: H, class: 'hit' }, root);
  var tip = document.createElement('div');
  tip.className = 'trend-tip hidden';
  trendChartEl.appendChild(root);
  trendChartEl.appendChild(tip);

  function show(evt) {
    var box = root.getBoundingClientRect();
    var px = ((evt.clientX - box.left) / box.width) * W;
    var i = Math.round(((px - L) / (W - L - R)) * (runs.length - 1));
    i = Math.max(0, Math.min(runs.length - 1, i));
    cross.setAttribute('x1', x(i));
    cross.setAttribute('x2', x(i));
    ring.setAttribute('cx', x(i));
    ring.setAttribute('cy', y(times[i]));
    cross.classList.remove('hidden-mark');
    ring.classList.remove('hidden-mark');
    var run = runs[i];
    var when = run.date ? new Date(Number(run.date)).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : '';
    var medal = medalFor(times[i], config.size, config.mode, config.variant);
    tip.innerHTML = '<strong>' + formatTime(times[i]) + '</strong> ' + (medal ? medal.icon : '') +
      '<span>Run ' + (firstNumber + i) + (when ? ' · ' + escapeHtml(when) : '') +
      (run.mistakes ? ' · ' + run.mistakes + ' mistake' + (run.mistakes === 1 ? '' : 's') : '') + '</span>';
    tip.classList.remove('hidden');
    var left = (x(i) / W) * box.width;
    tip.style.left = Math.min(Math.max(left, 60), box.width - 60) + 'px';
    tip.style.top = (y(times[i]) / H) * box.height - 8 + 'px';
  }
  function hide() {
    cross.classList.add('hidden-mark');
    ring.classList.add('hidden-mark');
    tip.classList.add('hidden');
  }
  hit.addEventListener('pointermove', show);
  hit.addEventListener('pointerdown', show);
  hit.addEventListener('pointerleave', hide);
}

// ---------- Screens ----------
function showMenu() {
  abandonRun();
  game.daily = null;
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

function updateTimer() {
  timerEl.textContent = formatTime(elapsedSeconds() + game.mistakes * PENALTY_SECONDS);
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
  var total = game.order.length;
  foundCountEl.textContent = game.index + '/' + total;
  progressBarEl.style.width = (total ? (game.index / total) * 100 : 0) + '%';
}

function tileClasses(tile, random) {
  if (tile.tone) return 'tone-' + tile.tone;
  return CELL_COLORS[Math.floor(random() * CELL_COLORS.length)];
}

function paintCell(cell, tile, colorClass) {
  cell.className = 'grid-cell ' + colorClass + (tile.label.length >= 3 ? ' long' : '');
  cell.dataset.key = tile.key;
  cell.dataset.color = colorClass;
  cell.textContent = tile.label;
  cell.setAttribute('aria-label', (tile.tone ? (tile.tone === 'a' ? 'Red ' : 'Blue ') : '') +
    (playing().mode === 'numbers' ? 'number ' : 'letter ') + tile.label);
}

function showNextTarget() {
  var tile = game.order[game.index];
  nextTargetEl.textContent = tile ? tile.label : '✓';
  nextTargetEl.className = tile && tile.tone ? 'tone-' + tile.tone : '';
}

function buildGrid() {
  var config = playing();
  // The daily puzzle lays out the same grid, in the same colours, for everyone.
  var random = game.daily ? seededRandom(game.daily.seed) : Math.random;
  game.order = generateSequence(config.size, config.mode, config.variant);
  game.index = 0;
  game.mistakes = 0;
  var tiles = shuffle(game.order, random);

  gridEl.style.setProperty('--n', config.size);
  gridEl.classList.remove('game-complete-celebration');
  gridEl.classList.add('masked');
  gridEl.innerHTML = '';

  tiles.forEach(function(tile) {
    var cell = document.createElement('div');
    paintCell(cell, tile, tileClasses(tile, random));
    cell.setAttribute('role', 'button');
    cell.setAttribute('tabindex', '-1');
    gridEl.appendChild(cell);
  });

  showNextTarget();
  updateProgress();
}

function setCellsInteractive(interactive) {
  gridEl.querySelectorAll('.grid-cell').forEach(function(cell) {
    if (!cell.classList.contains('found')) cell.setAttribute('tabindex', interactive ? '0' : '-1');
  });
}

// Shuffle variant: the tiles still to find swap places after every correct tap.
function reshuffleRemaining() {
  var cells = Array.prototype.filter.call(gridEl.querySelectorAll('.grid-cell'), function(cell) {
    return !cell.classList.contains('found');
  });
  var contents = shuffle(cells.map(function(cell) {
    return { tile: { key: cell.dataset.key, label: cell.textContent, tone: null }, color: cell.dataset.color };
  }));
  cells.forEach(function(cell, i) {
    paintCell(cell, contents[i].tile, contents[i].color);
    cell.classList.add('moved');
  });
  setTimeout(function() {
    cells.forEach(function(cell) { cell.classList.remove('moved'); });
  }, 200);
}

function handleCell(cell) {
  if (!game.running || cell.classList.contains('found')) return;

  if (cell.dataset.key === game.order[game.index].key) {
    cell.classList.remove('wrong');
    cell.classList.add('found');
    cell.setAttribute('tabindex', '-1');
    game.index++;
    playCorrectClick();
    updateProgress();
    if (game.index >= game.order.length) {
      finishRun();
      return;
    }
    showNextTarget();
    if (playing().variant === 'shuffle') reshuffleRemaining();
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

  buildGrid();
  timerEl.textContent = formatTime(0);
  var config = playing();
  var best = game.daily
    ? (dailyResult(store.runs, game.daily.date) || {}).time
    : bestFor(config.mode, config.size, config.variant);
  bestTimeEl.textContent = best == null ? '—' : formatTime(best);

  // 3, 2, 1, then the tiles appear and the clock starts.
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

function startDaily() {
  game.daily = dailyChallenge(localDateString(), PLAYABLE_VARIANTS);
  startRun();
}

function startPractice() {
  game.daily = null;
  startRun();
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

  var config = playing();
  var cells = game.order.length;
  var time = finalTime(elapsed, game.mistakes);
  var rankBefore = currentRank();
  var previousBest = game.daily
    ? (dailyResult(store.runs, game.daily.date) || {}).time
    : bestFor(config.mode, config.size, config.variant);
  if (previousBest === undefined) previousBest = null;
  var medalBefore = game.daily ? null : medalFor(previousBest, config.size, config.mode, config.variant);

  timerEl.textContent = formatTime(time);
  showNextTarget();
  gridEl.classList.add('game-complete-celebration');
  store.add({
    time: time, gridSize: config.size, mode: config.mode, variant: config.variant,
    mistakes: game.mistakes, daily: game.daily ? game.daily.date : null, date: Date.now()
  });

  var outcome = {
    time: time,
    previousBest: previousBest,
    verdict: compareToBest(time, previousBest),
    stats: runStats(time, game.mistakes, cells),
    medalBefore: medalBefore,
    medalNow: game.daily ? null : medalFor(Math.min(time, previousBest == null ? time : previousBest),
      config.size, config.mode, config.variant),
    rankBefore: rankBefore,
    rankNow: currentRank()
  };

  if (outcome.verdict.isNewBest || outcome.rankNow.index > rankBefore.index) playNewBest(); else playGameComplete();
  setTimeout(function() {
    if (game.finished) showResults(outcome);
  }, 450);
}

function showResults(o) {
  var config = playing();
  $('resultsTitle').textContent = (game.daily ? '📅 Daily · ' : '') + describe(config);
  $('resultTime').textContent = formatTime(o.time);
  $('resultPerCell').textContent = o.stats.secondsPerCell.toFixed(2) + 's';
  $('resultAccuracy').textContent = Math.round(o.stats.accuracy * 100) + '%';
  $('resultMistakes').textContent = game.mistakes === 0
    ? '0'
    : game.mistakes + ' (+' + formatTime(game.mistakes * PENALTY_SECONDS) + ')';

  var deltaEl = $('resultDelta');
  deltaEl.className = 'result-delta';
  var bestWord = game.daily ? 'today’s best' : 'your best';
  if (o.verdict.isFirst) {
    deltaEl.textContent = game.daily ? 'First try at today’s puzzle!' : 'First run at this grid: now beat it!';
  } else if (o.verdict.isNewBest) {
    deltaEl.textContent = '−' + formatTime(-o.verdict.delta) + ' faster than ' + bestWord;
    deltaEl.classList.add('better');
  } else if (o.verdict.delta === 0) {
    deltaEl.textContent = 'Tied ' + bestWord + '!';
  } else {
    deltaEl.textContent = '+' + formatTime(o.verdict.delta) + ' off ' + bestWord + ' (' + formatTime(o.previousBest) + ')';
    deltaEl.classList.add('worse');
  }

  // Medal earned this run (only when it is better than the one held before).
  var medalEl = $('resultMedal');
  var newMedal = o.medalNow && (!o.medalBefore || MEDALS.indexOf(o.medalNow) < MEDALS.indexOf(o.medalBefore));
  medalEl.classList.toggle('hidden', !newMedal);
  if (newMedal) medalEl.textContent = o.medalNow.icon + ' ' + o.medalNow.name + ' medal earned!';

  // The next target: the hook for one more try.
  var goalEl = $('resultGoal');
  if (game.daily) {
    goalEl.textContent = 'Practise any grid from the menu to earn medals.';
  } else {
    var bestNow = Math.min(o.time, o.previousBest == null ? o.time : o.previousBest);
    var next = nextMedal(bestNow, config.size, config.mode, config.variant);
    goalEl.textContent = next
      ? 'Next: ' + next.medal.icon + ' ' + next.medal.name + ' at ' + formatTime(next.target) +
        ' (' + formatTime(next.toGo) + ' to go)'
      : '💎 Every medal on this grid. Try a bigger one!';
  }

  var rankEl = $('rankUp');
  var rankedUp = o.rankNow.index > o.rankBefore.index;
  rankEl.classList.toggle('hidden', !rankedUp);
  if (rankedUp) rankEl.textContent = '⭐ Rank up: ' + o.rankNow.name + '!';

  var celebrate = o.verdict.isNewBest || newMedal || rankedUp;
  $('newBest').classList.toggle('hidden', !o.verdict.isNewBest);
  resultsEl.classList.toggle('celebrate', celebrate);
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

playBtn.addEventListener('click', startPractice);
$('dailyBtn').addEventListener('click', startDaily);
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
  if (confirm('Clear all your best times, medals and run history?')) {
    store.clear().then(renderMenu);
  }
});

document.addEventListener('keydown', function(e) {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  var inPlay = !playEl.classList.contains('hidden');
  if (inPlay && e.key === 'Escape') {
    e.preventDefault();
    showMenu();
  } else if (inPlay && (e.key === 'r' || e.key === 'R')) {
    e.preventDefault();
    startRun();
  } else if (!inPlay && e.key === 'Enter' && document.activeElement === document.body) {
    e.preventDefault();
    startPractice();
  }
});

// ---------- Init ----------
(function init() {
  var settings = loadSettings();
  if (settings.mode === 'numbers' || settings.mode === 'letters') game.mode = settings.mode;
  if (GRID_SIZES.indexOf(settings.size) !== -1) game.size = settings.size;
  if (isPlayable(settings.variant)) game.variant = settings.variant;
  if (settings.sound === false) soundEnabled = false;
  renderDemoBanner();
  renderSoundButton();
  renderMenu();
  store.init().then(renderMenu);
})();
