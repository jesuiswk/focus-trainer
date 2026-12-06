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

/** Ways to play a grid. Every variant works with numbers and letters and every size. */
var VARIANTS = ['classic', 'reverse', 'twocolor', 'shuffle'];

var VARIANT_INFO = {
  classic: { name: 'Classic', icon: '🎯', desc: 'Tap them in order from the start.' },
  reverse: { name: 'Reverse', icon: '🔁', desc: 'Start at the end and count down.' },
  twocolor: { name: 'Two-colour', icon: '🎨', desc: 'Alternate: red 1, blue 1, red 2, blue 2…' },
  shuffle: { name: 'Shuffle', icon: '🔀', desc: 'The tiles move after every correct tap.' }
};

/**
 * Medal targets, as seconds per tile on a 5×5 classic numbers grid. Bigger grids
 * take longer per tile (more to search), harder variants and letters get more time.
 */
var MEDALS = [
  { id: 'diamond', name: 'Diamond', icon: '💎', perTile: 0.45, points: 4 },
  { id: 'gold', name: 'Gold', icon: '🥇', perTile: 0.65, points: 3 },
  { id: 'silver', name: 'Silver', icon: '🥈', perTile: 1.0, points: 2 },
  { id: 'bronze', name: 'Bronze', icon: '🥉', perTile: 1.6, points: 1 }
];
var SIZE_SCALING = 0.3; // per-tile time grows with (tiles / 25)^SIZE_SCALING
var MODE_FACTOR = { numbers: 1, letters: 1.15 };
var VARIANT_FACTOR = { classic: 1, reverse: 1.05, twocolor: 1.4, shuffle: 1.3 };

/** Ranks earned from medal points across every grid, mode and variant. */
var RANKS = [
  { at: 0, name: 'Novice' },
  { at: 2, name: 'Apprentice' },
  { at: 6, name: 'Focused' },
  { at: 12, name: 'Sharp' },
  { at: 22, name: 'Keen' },
  { at: 36, name: 'Laser' },
  { at: 55, name: 'Hawk-eyed' },
  { at: 80, name: 'Zen' },
  { at: 120, name: 'Grandmaster' },
  { at: 170, name: 'Legend' }
];

/** Sizes the daily puzzle picks from (repeats make the middle sizes more common). */
var DAILY_SIZES = [4, 5, 5, 6, 6, 7];

// ---------- Randomness ----------

/** 32-bit FNV-1a hash of a string, used to seed the daily puzzle. */
function hashString(str) {
  var h = 0x811c9dc5;
  for (var i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

/** Small seeded random number generator (mulberry32): returns a function giving 0..1. */
function seededRandom(seed) {
  var a = seed >>> 0;
  return function() {
    a = (a + 0x6d2b79f5) >>> 0;
    var t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Fisher-Yates shuffle (returns a new array, doesn't mutate input).
 * Pass a seeded random function to get the same order every time.
 */
function shuffle(arr, random) {
  var rand = random || Math.random;
  var a = arr.slice();
  for (var i = a.length - 1; i > 0; i--) {
    var j = Math.floor(rand() * (i + 1));
    var tmp = a[i];
    a[i] = a[j];
    a[j] = tmp;
  }
  return a;
}

// ---------- Grid contents ----------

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

function labelAt(index, mode) {
  return mode === 'numbers' ? String(index + 1) : letterLabel(index);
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
 * The tiles of one grid, in the order they must be tapped.
 * Each tile is { key, label, tone }: key is unique on the grid, label is what it shows,
 * tone is 'a' or 'b' for the two colours of the two-colour variant (null otherwise).
 */
function generateSequence(gridSize, mode, variant) {
  var count = gridSize * gridSize;
  var tiles = [];
  var i;
  if (variant === 'twocolor') {
    // Two interleaved runs: a1, b1, a2, b2, ... ('a' gets the extra tile on odd grids).
    var aCount = Math.ceil(count / 2);
    for (i = 0; i < aCount; i++) {
      tiles.push({ key: 'a:' + labelAt(i, mode), label: labelAt(i, mode), tone: 'a' });
      if (i < count - aCount) {
        tiles.push({ key: 'b:' + labelAt(i, mode), label: labelAt(i, mode), tone: 'b' });
      }
    }
    return tiles;
  }
  for (i = 0; i < count; i++) {
    tiles.push({ key: labelAt(i, mode), label: labelAt(i, mode), tone: null });
  }
  return variant === 'reverse' ? tiles.reverse() : tiles;
}

// ---------- Times ----------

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

// ---------- Records ----------

/** Key that groups runs into one record: same variant, mode and grid size. */
function recordKey(mode, gridSize, variant) {
  return (variant || 'classic') + ':' + mode + ':' + gridSize;
}

function parseRecordKey(key) {
  var parts = key.split(':');
  return { variant: parts[0], mode: parts[1], gridSize: Number(parts[2]) };
}

/**
 * Best (lowest) time per variant, mode and grid size.
 * Returns { 'classic:numbers:5': { time, count }, ... }.
 * Daily-puzzle runs are left out: their layout is known in advance after the first try.
 */
function bestTimes(runs) {
  var bests = {};
  (runs || []).forEach(function(run) {
    if (run.daily) return;
    var time = Number(run.time);
    if (!isFinite(time)) return;
    var key = recordKey(run.mode, Number(run.gridSize), run.variant);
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

/** The runs of one record (not dailies), oldest first. */
function runsFor(runs, mode, gridSize, variant) {
  var key = recordKey(mode, gridSize, variant);
  return (runs || []).filter(function(run) {
    return !run.daily && isFinite(Number(run.time)) &&
      recordKey(run.mode, Number(run.gridSize), run.variant) === key;
  });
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

// ---------- Medals and ranks ----------

function medalById(id) {
  for (var i = 0; i < MEDALS.length; i++) {
    if (MEDALS[i].id === id) return MEDALS[i];
  }
  return null;
}

/** Time to beat (or match) for a medal, rounded to the nearest 0.5s. */
function medalTarget(medalId, gridSize, mode, variant) {
  var medal = medalById(medalId);
  var cells = gridSize * gridSize;
  var seconds = medal.perTile * cells * Math.pow(cells / 25, SIZE_SCALING) *
    (MODE_FACTOR[mode] || 1) * (VARIANT_FACTOR[variant || 'classic'] || 1);
  return Math.max(0.5, Math.round(seconds * 2) / 2);
}

/** The best medal a time earns, or null. */
function medalFor(time, gridSize, mode, variant) {
  if (time == null) return null;
  for (var i = 0; i < MEDALS.length; i++) {
    if (time <= medalTarget(MEDALS[i].id, gridSize, mode, variant)) return MEDALS[i];
  }
  return null;
}

/** The next medal above a best time ({ medal, target, toGo }), or null once Diamond is reached. */
function nextMedal(bestTime, gridSize, mode, variant) {
  var current = medalFor(bestTime, gridSize, mode, variant);
  var index = current ? MEDALS.indexOf(current) : MEDALS.length;
  if (index === 0) return null;
  var medal = MEDALS[index - 1];
  var target = medalTarget(medal.id, gridSize, mode, variant);
  return { medal: medal, target: target, toGo: bestTime == null ? null : roundTime(bestTime - target) };
}

/** Medal points summed over every record. */
function totalPoints(bests) {
  var points = 0;
  Object.keys(bests).forEach(function(key) {
    var r = parseRecordKey(key);
    var medal = medalFor(bests[key].time, r.gridSize, r.mode, r.variant);
    if (medal) points += medal.points;
  });
  return points;
}

/** Rank for a points total: { name, index, points, next: { name, at } | null }. */
function rankFor(points) {
  var index = 0;
  for (var i = 0; i < RANKS.length; i++) {
    if (points >= RANKS[i].at) index = i;
  }
  var next = RANKS[index + 1] || null;
  return {
    name: RANKS[index].name,
    index: index,
    points: points,
    floor: RANKS[index].at,
    next: next ? { name: next.name, at: next.at } : null
  };
}

// ---------- Daily puzzle ----------

/** Local calendar date as YYYY-MM-DD. */
function localDateString(date) {
  var d = date || new Date();
  var mm = String(d.getMonth() + 1);
  var dd = String(d.getDate());
  return d.getFullYear() + '-' + (mm.length < 2 ? '0' : '') + mm + '-' + (dd.length < 2 ? '0' : '') + dd;
}

/**
 * The puzzle for a date: the same size, mode, variant and layout for everyone that day.
 * Returns { date, size, mode, variant, seed }.
 */
function dailyChallenge(dateString, variants) {
  var pool = variants && variants.length ? variants : VARIANTS;
  var seed = hashString('focus-trainer:' + dateString);
  var rand = seededRandom(seed);
  return {
    date: dateString,
    size: DAILY_SIZES[Math.floor(rand() * DAILY_SIZES.length)],
    mode: rand() < 0.65 ? 'numbers' : 'letters',
    variant: pool[Math.floor(rand() * pool.length)],
    seed: seed
  };
}

/** Variants an edition can play: every one in the full game, only Classic in the free demo. */
function playableVariants(edition) {
  return edition && edition.demo ? ['classic'] : VARIANTS.slice();
}

/** Best time and attempts for one day's puzzle, or null if it wasn't played. */
function dailyResult(runs, dateString) {
  var result = null;
  (runs || []).forEach(function(run) {
    if (run.daily !== dateString) return;
    var time = Number(run.time);
    if (!isFinite(time)) return;
    if (!result) result = { time: time, count: 0 };
    result.count++;
    if (time < result.time) result.time = time;
  });
  return result;
}

/** How many different days' puzzles have been played (a count, never a streak). */
function daysPlayed(runs) {
  var days = {};
  (runs || []).forEach(function(run) {
    if (run.daily) days[run.daily] = true;
  });
  return Object.keys(days).length;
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
    VARIANTS: VARIANTS,
    VARIANT_INFO: VARIANT_INFO,
    MEDALS: MEDALS,
    RANKS: RANKS,
    hashString: hashString,
    seededRandom: seededRandom,
    shuffle: shuffle,
    letterLabel: letterLabel,
    generateValues: generateValues,
    generateSequence: generateSequence,
    formatTime: formatTime,
    roundTime: roundTime,
    finalTime: finalTime,
    runStats: runStats,
    recordKey: recordKey,
    parseRecordKey: parseRecordKey,
    bestTimes: bestTimes,
    runsFor: runsFor,
    compareToBest: compareToBest,
    medalTarget: medalTarget,
    medalFor: medalFor,
    nextMedal: nextMedal,
    totalPoints: totalPoints,
    rankFor: rankFor,
    localDateString: localDateString,
    dailyChallenge: dailyChallenge,
    playableVariants: playableVariants,
    dailyResult: dailyResult,
    daysPlayed: daysPlayed,
    escapeHtml: escapeHtml
  };
}
