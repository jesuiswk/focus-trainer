/**
 * Unit tests for core game logic (imported from shared game-logic.js).
 */

import { describe, it, expect } from 'vitest';
import {
  shuffle, generateValues, formatTime, escapeHtml, CELL_COLORS, GRID_SIZES, PENALTY_SECONDS,
  letterLabel, roundTime, finalTime, runStats, recordKey, bestTimes, compareToBest,
  VARIANTS, MEDALS, RANKS, hashString, seededRandom, generateSequence, runsFor, medalTarget, medalFor,
  nextMedal, totalPoints, rankFor, localDateString, dailyChallenge, dailyResult, daysPlayed,
  playableVariants,
} from '../public/game-logic.js';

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
    expect(generateValues(10, 'letters')[99]).toBe('CV');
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

describe('letterLabel()', () => {
  it('runs A..Z, then AA, AB.. like spreadsheet columns', () => {
    expect(letterLabel(0)).toBe('A');
    expect(letterLabel(25)).toBe('Z');
    expect(letterLabel(26)).toBe('AA');
    expect(letterLabel(27)).toBe('AB');
    expect(letterLabel(51)).toBe('AZ');
    expect(letterLabel(52)).toBe('BA');
  });

  it('only ever produces capital letters, even on the largest grid', () => {
    const labels = generateValues(Math.max(...GRID_SIZES), 'letters');
    for (const label of labels) expect(label).toMatch(/^[A-Z]+$/);
    expect(new Set(labels).size).toBe(labels.length);
  });
});

describe('run scoring', () => {
  it('rounds times to 0.1s', () => {
    expect(roundTime(12.34)).toBe(12.3);
    expect(roundTime(12.35)).toBe(12.4);
  });

  it('adds a penalty for every wrong tap', () => {
    expect(finalTime(10, 0)).toBe(10);
    expect(finalTime(10, 3)).toBe(roundTime(10 + 3 * PENALTY_SECONDS));
    expect(PENALTY_SECONDS).toBeGreaterThan(0);
  });

  it('reports seconds per tile and accuracy', () => {
    expect(runStats(25, 0, 25)).toEqual({ secondsPerCell: 1, accuracy: 1 });
    expect(runStats(12.5, 5, 25).accuracy).toBeCloseTo(25 / 30);
  });
});

describe('personal bests', () => {
  const runs = [
    { time: 20, gridSize: 5, mode: 'numbers' },
    { time: 15.5, gridSize: 5, mode: 'numbers' },
    { time: 3, gridSize: 3, mode: 'numbers' },
    { time: 9, gridSize: 5, mode: 'letters' },
  ];

  it('keeps one best per mode and grid size, so a tiny grid never hides a big one', () => {
    const bests = bestTimes(runs);
    expect(bests[recordKey('numbers', 5)]).toEqual({ time: 15.5, count: 2 });
    expect(bests[recordKey('numbers', 3)]).toEqual({ time: 3, count: 1 });
    expect(bests[recordKey('letters', 5)]).toEqual({ time: 9, count: 1 });
    expect(bests[recordKey('letters', 3)]).toBeUndefined();
  });

  it('accepts runs saved with string fields and skips broken ones', () => {
    const bests = bestTimes([{ time: '7.5', gridSize: '4', mode: 'numbers' }, { time: 'x', gridSize: 4, mode: 'numbers' }]);
    expect(bests[recordKey('numbers', 4)]).toEqual({ time: 7.5, count: 1 });
  });

  it('says whether a time beats, ties or misses the old best', () => {
    expect(compareToBest(10, null)).toEqual({ isFirst: true, isNewBest: false, delta: 0 });
    expect(compareToBest(9.2, 10)).toEqual({ isFirst: false, isNewBest: true, delta: -0.8 });
    expect(compareToBest(10, 10)).toEqual({ isFirst: false, isNewBest: false, delta: 0 });
    expect(compareToBest(11.5, 10)).toEqual({ isFirst: false, isNewBest: false, delta: 1.5 });
  });

  it('keeps variants apart and leaves daily-puzzle runs out of the records', () => {
    const bests = bestTimes([
      { time: 10, gridSize: 5, mode: 'numbers', variant: 'classic' },
      { time: 30, gridSize: 5, mode: 'numbers', variant: 'twocolor' },
      { time: 5, gridSize: 5, mode: 'numbers', variant: 'classic', daily: '2026-12-03' },
    ]);
    expect(bests[recordKey('numbers', 5)]).toEqual({ time: 10, count: 1 });
    expect(bests[recordKey('numbers', 5, 'twocolor')]).toEqual({ time: 30, count: 1 });
    expect(runsFor([{ time: 1, gridSize: 5, mode: 'numbers' }], 'numbers', 5, 'classic')).toHaveLength(1);
  });
});

describe('generateSequence()', () => {
  const keysOf = (tiles) => tiles.map((t) => t.key);

  it('classic and shuffle count up; reverse counts down', () => {
    expect(keysOf(generateSequence(2, 'numbers', 'classic'))).toEqual(['1', '2', '3', '4']);
    expect(keysOf(generateSequence(2, 'letters', 'shuffle'))).toEqual(['A', 'B', 'C', 'D']);
    expect(keysOf(generateSequence(2, 'numbers', 'reverse'))).toEqual(['4', '3', '2', '1']);
  });

  it('two-colour alternates red and blue runs, red getting the extra tile on odd grids', () => {
    const tiles = generateSequence(3, 'numbers', 'twocolor');
    expect(tiles).toHaveLength(9);
    expect(tiles.map((t) => t.tone + t.label).join(' ')).toBe('a1 b1 a2 b2 a3 b3 a4 b4 a5');
  });

  it('gives every tile a unique key in every variant and size', () => {
    for (const variant of VARIANTS) {
      for (const mode of ['numbers', 'letters']) {
        for (const size of GRID_SIZES) {
          const keys = keysOf(generateSequence(size, mode, variant));
          expect(keys).toHaveLength(size * size);
          expect(new Set(keys).size).toBe(keys.length);
        }
      }
    }
  });
});

describe('seeded randomness', () => {
  it('repeats exactly for the same seed', () => {
    const a = seededRandom(hashString('2026-12-03'));
    const b = seededRandom(hashString('2026-12-03'));
    const seqA = Array.from({ length: 5 }, a);
    expect(Array.from({ length: 5 }, b)).toEqual(seqA);
    for (const v of seqA) expect(v >= 0 && v < 1).toBe(true);
    expect(hashString('2026-12-03')).not.toBe(hashString('2026-12-04'));
  });

  it('shuffles the same way for the same seed', () => {
    const input = Array.from({ length: 25 }, (_, i) => i);
    expect(shuffle(input, seededRandom(42))).toEqual(shuffle(input, seededRandom(42)));
  });
});

describe('medals and ranks', () => {
  it('orders the targets: Diamond fastest, Bronze slowest', () => {
    for (const size of GRID_SIZES) {
      const targets = MEDALS.map((m) => medalTarget(m.id, size, 'numbers', 'classic'));
      for (let i = 1; i < targets.length; i++) expect(targets[i]).toBeGreaterThan(targets[i - 1]);
    }
  });

  it('gives bigger grids, letters and harder variants more time', () => {
    expect(medalTarget('gold', 6, 'numbers', 'classic')).toBeGreaterThan(medalTarget('gold', 5, 'numbers', 'classic'));
    expect(medalTarget('gold', 5, 'letters', 'classic')).toBeGreaterThan(medalTarget('gold', 5, 'numbers', 'classic'));
    expect(medalTarget('gold', 5, 'numbers', 'twocolor')).toBeGreaterThan(medalTarget('gold', 5, 'numbers', 'classic'));
  });

  it('awards the best medal a time reaches, and points to the next one', () => {
    const gold = medalTarget('gold', 5, 'numbers', 'classic');
    expect(medalFor(gold, 5, 'numbers', 'classic').id).toBe('gold');
    expect(medalFor(gold + 0.1, 5, 'numbers', 'classic').id).toBe('silver');
    expect(medalFor(9999, 5, 'numbers', 'classic')).toBeNull();
    expect(medalFor(null, 5, 'numbers', 'classic')).toBeNull();

    const next = nextMedal(gold + 1, 5, 'numbers', 'classic');
    expect(next.medal.id).toBe('gold');
    expect(next.toGo).toBe(1);
    expect(nextMedal(null, 5, 'numbers', 'classic').medal.id).toBe('bronze');
    expect(nextMedal(0.1, 5, 'numbers', 'classic')).toBeNull();
  });

  it('adds medal points over every record and maps them to a rank', () => {
    const gold5 = medalTarget('gold', 5, 'numbers', 'classic');
    const bronze4 = medalTarget('bronze', 4, 'letters', 'reverse');
    const bests = bestTimes([
      { time: gold5, gridSize: 5, mode: 'numbers' },
      { time: bronze4, gridSize: 4, mode: 'letters', variant: 'reverse' },
      { time: 9999, gridSize: 6, mode: 'numbers' },
    ]);
    expect(totalPoints(bests)).toBe(3 + 1);
    expect(rankFor(0)).toMatchObject({ name: RANKS[0].name, index: 0, next: { name: RANKS[1].name } });
    expect(rankFor(RANKS[2].at).index).toBe(2);
    expect(rankFor(100000).next).toBeNull();
  });
});

describe('daily puzzle', () => {
  it('formats local dates as YYYY-MM-DD', () => {
    expect(localDateString(new Date(2026, 0, 5))).toBe('2026-01-05');
    expect(localDateString(new Date(2026, 11, 31))).toBe('2026-12-31');
  });

  it('is the same for everyone on a day and changes between days', () => {
    const today = dailyChallenge('2026-12-03');
    expect(dailyChallenge('2026-12-03')).toEqual(today);
    expect(GRID_SIZES).toContain(today.size);
    expect(VARIANTS).toContain(today.variant);
    expect(['numbers', 'letters']).toContain(today.mode);
    const week = ['04', '05', '06', '07', '08', '09', '10'].map((d) => JSON.stringify(dailyChallenge('2026-12-' + d)));
    expect(new Set(week).size).toBeGreaterThan(1);
  });

  it('uses only the variants it is given, on the same grid as the full game', () => {
    const days = ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10'].map((d) => '2026-12-' + d);
    for (const date of days) {
      const full = dailyChallenge(date);
      const demo = dailyChallenge(date, ['classic']);
      expect(demo.variant).toBe('classic');
      expect({ size: demo.size, mode: demo.mode, seed: demo.seed })
        .toEqual({ size: full.size, mode: full.mode, seed: full.seed });
    }
  });

  it('tracks today’s best and counts days played, never a streak', () => {
    const runs = [
      { time: 20, daily: '2026-12-01' },
      { time: 18, daily: '2026-12-03' },
      { time: 15, daily: '2026-12-03' },
      { time: 9, gridSize: 5, mode: 'numbers' },
    ];
    expect(dailyResult(runs, '2026-12-03')).toEqual({ time: 15, count: 2 });
    expect(dailyResult(runs, '2026-12-02')).toBeNull();
    expect(daysPlayed(runs)).toBe(2);
  });
});
describe('playableVariants()', () => {
  it('gives the full game every variant and the demo only Classic', () => {
    expect(playableVariants({ demo: false })).toEqual(VARIANTS);
    expect(playableVariants(undefined)).toEqual(VARIANTS);
    expect(playableVariants({ demo: true })).toEqual(['classic']);
  });

  it('returns a copy, so callers cannot change the variant list', () => {
    playableVariants({ demo: false }).push('extra');
    expect(VARIANTS).not.toContain('extra');
  });
});
