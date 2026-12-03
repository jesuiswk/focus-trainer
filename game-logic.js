// ---------- Focus Trainer - Pure Game Logic (shared between app.js and tests) ----------

// Color palette
var CELL_COLORS = [
  'color-red',
  'color-blue',
  'color-green',
  'color-orange',
  'color-purple'
];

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
 * Generate sequential values for the grid.
 * Numbers mode: 1, 2, 3, ... N
 * Letters mode: A, B, C, ... (up to gridSize*gridSize)
 */
function generateValues(gridSize, mode) {
  var count = gridSize * gridSize;
  if (mode === 'numbers') {
    var nums = [];
    for (var n = 0; n < count; n++) { nums.push(n + 1); }
    return nums;
  }
  var letters = [];
  for (var l = 0; l < count; l++) { letters.push(String.fromCharCode(65 + l)); }
  return letters;
}

/**
 * Format seconds as display string (e.g. "12.3s").
 */
function formatTime(seconds) {
  return seconds.toFixed(1) + 's';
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
    shuffle: shuffle,
    generateValues: generateValues,
    formatTime: formatTime,
    escapeHtml: escapeHtml
  };
}
