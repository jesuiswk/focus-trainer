// ---------- Focus Trainer - Pure Game Logic (shared between app.js and tests) ----------

// Color palette
var CELL_COLORS = [
  'color-red',
  'color-blue',
  'color-green',
  'color-orange',
  'color-purple'
];

/** Grid sizes offered in the menu. */
var GRID_SIZES = [3, 4, 5, 6, 7, 8, 9, 10];

/** Seconds added to the run time for each wrong tap, so tapping at random never pays. */
var PENALTY_SECONDS = 0.5;

/**
 * Fisher-Yates shuffle (returns a new array, doesn't mutate input).
 */
function shuffle(arr) {
  var a = arr.slice();
  for (var i = a.length - 1; i > 0; i--) {
    var j = Math.floor(Math.random() * (i + 1));
    var tmp = a[i];
    a[i] = a[j];
    a[j] = tmp;
  }
  return a;
}

/**
 * Letter label for a 0-based position, spreadsheet style:
 * 0 -> A, 25 -> Z, 26 -> AA, 27 -> AB, ...
 */
function letterLabel(index) {
  var label = '';
  var n = index;
  do {
    label = String.fromCharCode(65 + (n % 26)) + label;
    n = Math.floor(n / 26) - 1;
  } while (n >= 0);
  return label;
}

/**
 * Generate sequential values for the grid.
 * Numbers mode: 1, 2, 3, ... N
 * Letters mode: A, B, ... Z, AA, AB, ... (gridSize*gridSize of them)
 */
function generateValues(gridSize, mode) {
  var count = gridSize * gridSize;
  var values = [];
  for (var i = 0; i < count; i++) {
    values.push(mode === 'numbers' ? i + 1 : letterLabel(i));
  }
  return values;
}

/**
 * Format seconds as display string (e.g. "12.3s").
 */
function formatTime(seconds) {
  return seconds.toFixed(1) + 's';
}

/** Round a time to the 0.1s that is saved and shown. */
function roundTime(seconds) {
  return Math.round(seconds * 10) / 10;
}

/** Final run time: the clock plus the penalty for every wrong tap. */
function finalTime(elapsedSeconds, mistakes) {
  return roundTime(elapsedSeconds + (mistakes || 0) * PENALTY_SECONDS);
}

/**
 * Per-run stats that can be compared across grid sizes.
 * accuracy is the share of taps that were correct (0..1).
 */
function runStats(time, mistakes, cells) {
  var wrong = mistakes || 0;
  return {
    secondsPerCell: cells > 0 ? time / cells : 0,
    accuracy: cells + wrong > 0 ? cells / (cells + wrong) : 1
  };
}

/** Key that groups runs into one record: same mode, same grid size. */
function recordKey(mode, gridSize) {
  return mode + ':' + gridSize;
}

/**
 * Best (lowest) time per mode and grid size.
 * Returns { 'numbers:5': { time, count }, ... }.
 */
function bestTimes(runs) {
  var bests = {};
  (runs || []).forEach(function(run) {
    var time = Number(run.time);
    if (!isFinite(time)) return;
    var key = recordKey(run.mode, Number(run.gridSize));
    var entry = bests[key];
    if (!entry) {
      bests[key] = { time: time, count: 1 };
    } else {
      entry.count++;
      if (time < entry.time) entry.time = time;
    }
  });
  return bests;
}

/**
 * How a new time compares with the best before it.
 * delta is negative when the new time is faster. isNewBest is false for a first run,
 * which has nothing to beat.
 */
function compareToBest(time, previousBest) {
  if (previousBest == null) return { isFirst: true, isNewBest: false, delta: 0 };
  var delta = roundTime(time - previousBest);
  return { isFirst: false, isNewBest: time < previousBest, delta: delta };
}

/**
 * Escape HTML special characters (no DOM required — uses string replacement).
 */
function escapeHtml(str) {
  var map = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#x27;'
  };
  return String(str).replace(/[&<>"']/g, function(ch) { return map[ch]; });
}

// Export for Node.js
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    CELL_COLORS: CELL_COLORS,
    GRID_SIZES: GRID_SIZES,
    PENALTY_SECONDS: PENALTY_SECONDS,
    shuffle: shuffle,
    letterLabel: letterLabel,
    generateValues: generateValues,
    formatTime: formatTime,
    roundTime: roundTime,
    finalTime: finalTime,
    runStats: runStats,
    recordKey: recordKey,
    bestTimes: bestTimes,
    compareToBest: compareToBest,
    escapeHtml: escapeHtml
  };
}
