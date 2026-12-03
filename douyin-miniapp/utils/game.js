/**
 * Game utility functions for Focus Trainer
 */

// Color palette for grid cells
const CELL_COLORS = [
  'color-red',
  'color-blue',
  'color-green', 
  'color-orange',
  'color-purple'
];

/**
 * Fisher-Yates shuffle
 */
function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Generate sequential values (numbers or letters)
 */
function generateValues(gridSize, mode) {
  const count = gridSize * gridSize;
  if (mode === 'numbers') {
    return Array.from({ length: count }, (_, i) => i + 1);
  }
  return Array.from({ length: count }, (_, i) => String.fromCharCode(65 + i));
}

/**
 * Format time in seconds
 */
function formatTime(seconds) {
  return seconds.toFixed(1) + '秒';
}

/**
 * Build grid data array with random color assignments
 */
function buildGridData(gridSize, mode) {
  const count = gridSize * gridSize;
  const values = generateValues(gridSize, mode);
  const shuffled = shuffle(values);
  
  const colorAssignments = [];
  for (let c = 0; c < count; c++) {
    colorAssignments.push(CELL_COLORS[Math.floor(Math.random() * CELL_COLORS.length)]);
  }

  const cells = shuffled.map((value, index) => {
    // Find the expected position of this value in the sorted sequence
    const expectedIndex = values.indexOf(value);
    return {
      value: String(value),
      expectedIndex,
      color: colorAssignments[index],
      found: false,
      wrong: false,
      key: index
    };
  });

  return { cells, values, totalCells: count };
}

/**
 * Get the next target display
 */
function getModeIcon(mode) {
  return mode === 'numbers' ? '🔢' : '🔤';
}

module.exports = {
  shuffle,
  generateValues,
  formatTime,
  buildGridData,
  getModeIcon,
  CELL_COLORS
};
