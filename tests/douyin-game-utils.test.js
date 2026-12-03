/**
 * Tests for shared game utility functions from the Douyin miniapp (utils/game.js)
 * These functions are also duplicated in the Douyin minigame (game.js).
 */

import { describe, it, expect } from 'vitest';

// Replicate the functions from douyin-miniapp/utils/game.js for testing

const CELL_COLORS = [
  'color-red',
  'color-blue',
  'color-green',
  'color-orange',
  'color-purple',
];

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function generateValues(gridSize, mode) {
  const count = gridSize * gridSize;
  if (mode === 'numbers') {
    return Array.from({ length: count }, (_, i) => i + 1);
  }
  return Array.from({ length: count }, (_, i) => String.fromCharCode(65 + i));
}

function formatTime(seconds) {
  return seconds.toFixed(1) + '\u79d2'; // 秒
}

function getModeIcon(mode) {
  return mode === 'numbers' ? '\ud83d\udd22' : '\ud83d\udd24'; // 🔢 or 🔤
}

function buildGridData(gridSize, mode) {
  const count = gridSize * gridSize;
  const values = generateValues(gridSize, mode);
  const shuffled = shuffle(values);

  const colorAssignments = [];
  for (let c = 0; c < count; c++) {
    colorAssignments.push(CELL_COLORS[Math.floor(Math.random() * CELL_COLORS.length)]);
  }

  const cells = shuffled.map((value, index) => {
    const expectedIndex = values.indexOf(value);
    return {
      value: String(value),
      expectedIndex,
      color: colorAssignments[index],
      found: false,
      wrong: false,
      key: index,
    };
  });

  return { cells, values, totalCells: count };
}

// ---------- Tests ----------

describe('douyin utils generateValues()', () => {
  it('should generate numbers from 1 to N for numbers mode', () => {
    expect(generateValues(2, 'numbers')).toEqual([1, 2, 3, 4]);
  });

  it('should generate letters for letters mode', () => {
    expect(generateValues(2, 'letters')).toEqual(['A', 'B', 'C', 'D']);
  });

  it('should have the correct total count', () => {
    expect(generateValues(6, 'numbers')).toHaveLength(36);
  });
});

describe('douyin utils formatTime()', () => {
  it('should format time with Chinese suffix', () => {
    expect(formatTime(5)).toBe('5.0\u79d2');
  });
});

describe('douyin utils getModeIcon()', () => {
  it('should return 🔢 for numbers mode', () => {
    expect(getModeIcon('numbers')).toBe('\ud83d\udd22');
  });

  it('should return 🔤 for letters mode', () => {
    expect(getModeIcon('letters')).toBe('\ud83d\udd24');
  });
});

describe('douyin utils buildGridData()', () => {
  it('should return cells, values, and totalCells', () => {
    const result = buildGridData(3, 'numbers');
    expect(result).toHaveProperty('cells');
    expect(result).toHaveProperty('values');
    expect(result).toHaveProperty('totalCells');
    expect(result.totalCells).toBe(9);
  });

  it('should have the correct number of cells', () => {
    expect(buildGridData(4, 'letters').cells).toHaveLength(16);
    expect(buildGridData(5, 'numbers').cells).toHaveLength(25);
  });

  it('each cell should have required properties', () => {
    const { cells } = buildGridData(3, 'numbers');
    cells.forEach((cell, i) => {
      expect(cell).toHaveProperty('value');
      expect(cell).toHaveProperty('expectedIndex');
      expect(cell).toHaveProperty('color');
      expect(cell).toHaveProperty('found', false);
      expect(cell).toHaveProperty('wrong', false);
      expect(cell).toHaveProperty('key', i);
      expect(CELL_COLORS).toContain(cell.color);
    });
  });

  it('cell values should match the original generated values', () => {
    const { cells, values } = buildGridData(3, 'numbers');
    const cellValues = cells.map((c) => parseInt(c.value, 10)).sort((a, b) => a - b);
    expect(cellValues).toEqual(values);
  });

  it('should handle letters mode correctly', () => {
    const { cells, values } = buildGridData(2, 'letters');
    expect(values).toEqual(['A', 'B', 'C', 'D']);
    const cellLetters = cells.map((c) => c.value).sort();
    expect(cellLetters).toEqual(['A', 'B', 'C', 'D']);
  });

  it('every cell should have a valid color assignment', () => {
    const { cells } = buildGridData(10, 'numbers');
    cells.forEach((cell) => {
      expect(CELL_COLORS).toContain(cell.color);
    });
  });
});
