/**
 * Unit tests for core game logic (imported from shared game-logic.js).
 */

import { describe, it, expect } from 'vitest';
import { shuffle, generateValues, formatTime, escapeHtml, CELL_COLORS } from '../public/game-logic.js';

describe('shuffle()', () => {
  it('should return an array of the same length', () => {
    const input = [1, 2, 3, 4, 5];
    const result = shuffle(input);
    expect(result).toHaveLength(input.length);
  });

  it('should not mutate the original array', () => {
    const input = [1, 2, 3, 4, 5];
    const copy = [...input];
    shuffle(input);
    expect(input).toEqual(copy);
  });

  it('should contain all original elements', () => {
    const input = [1, 2, 3, 4, 5];
    const result = shuffle(input);
    expect(result.sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5]);
  });

  it('should handle an empty array', () => {
    expect(shuffle([])).toEqual([]);
  });

  it('should handle a single-element array', () => {
    expect(shuffle([42])).toEqual([42]);
  });

  it('should produce a different order sometimes (probabilistic)', () => {
    const input = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    const results = Array.from({ length: 20 }, () => shuffle(input));
    const allSame = results.every(
      (r) => JSON.stringify(r) === JSON.stringify(input)
    );
    expect(allSame).toBe(false);
  });
});

describe('generateValues()', () => {
  it('should generate numbers from 1 to N for numbers mode', () => {
    const result = generateValues(3, 'numbers');
    expect(result).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
  });

  it('should generate letters from A onward for letters mode', () => {
    const result = generateValues(2, 'letters');
    expect(result).toEqual(['A', 'B', 'C', 'D']);
  });

  it('should generate correct count (gridSize * gridSize)', () => {
    expect(generateValues(4, 'numbers')).toHaveLength(16);
    expect(generateValues(5, 'numbers')).toHaveLength(25);
    expect(generateValues(6, 'letters')).toHaveLength(36);
  });

  it('should handle minimum grid size (2)', () => {
    expect(generateValues(2, 'numbers')).toHaveLength(4);
    expect(generateValues(2, 'letters')).toHaveLength(4);
  });

  it('should handle maximum grid size (10)', () => {
    expect(generateValues(10, 'numbers')).toHaveLength(100);
    expect(generateValues(10, 'letters')).toHaveLength(100);
    expect(generateValues(10, 'letters')[99]).toBe(String.fromCharCode(65 + 99));
  });

  it('should return sequential integers with no gaps for numbers', () => {
    const result = generateValues(5, 'numbers');
    for (let i = 0; i < result.length; i++) {
      expect(result[i]).toBe(i + 1);
    }
  });

  it('should return sequential uppercase letters with no gaps', () => {
    const result = generateValues(3, 'letters');
    const expected = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I'];
    expect(result).toEqual(expected);
  });
});

describe('formatTime()', () => {
  it('should format whole seconds correctly', () => {
    expect(formatTime(5)).toBe('5.0s');
  });

  it('should format fractional seconds correctly', () => {
    expect(formatTime(3.456)).toBe('3.5s');
  });

  it('should format 0 correctly', () => {
    expect(formatTime(0)).toBe('0.0s');
  });

  it('should format large values', () => {
    expect(formatTime(123.456)).toBe('123.5s');
  });

  it('should format very small fractions', () => {
    expect(formatTime(0.05)).toBe('0.1s');
  });

  it('should format exactly 0.05s to 0.1s (rounds up)', () => {
    expect(formatTime(0.05)).toBe('0.1s');
  });
});

describe('escapeHtml()', () => {
  it('should escape < and >', () => {
    const result = escapeHtml('<script>');
    expect(result).toBe('&lt;script&gt;');
  });

  it('should escape &', () => {
    const result = escapeHtml('a & b');
    expect(result).toBe('a &amp; b');
  });

  it('should escape double quotes', () => {
    const result = escapeHtml('say "hello"');
    expect(result).toBe('say &quot;hello&quot;');
  });

  it('should return plain text unchanged', () => {
    const result = escapeHtml('Hello World');
    expect(result).toBe('Hello World');
  });

  it('should handle empty string', () => {
    expect(escapeHtml('')).toBe('');
  });
});

describe('CELL_COLORS', () => {
  it('should have all 5 colors', () => {
    expect(CELL_COLORS).toHaveLength(5);
    expect(CELL_COLORS).toContain('color-red');
    expect(CELL_COLORS).toContain('color-blue');
    expect(CELL_COLORS).toContain('color-green');
    expect(CELL_COLORS).toContain('color-orange');
    expect(CELL_COLORS).toContain('color-purple');
  });
});
