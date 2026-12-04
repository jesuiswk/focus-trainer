import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import path from 'path';
import fs from 'fs';
import http from 'http';
import { createRequire } from 'module';

const { startServer } = createRequire(import.meta.url)('../server.js');

function fetchJson(url, options = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request(url, options, (res) => {
      let body = '';
      res.on('data', (chunk) => { body += chunk; });
      res.on('end', () => {
        let data;
        try {
          data = body.length > 0 ? JSON.parse(body) : null;
        } catch {
          return reject(new Error('Invalid JSON: ' + body));
        }
        resolve({ status: res.statusCode, headers: res.headers, data });
      });
    });
    req.on('error', reject);
    if (options.body) req.write(options.body);
    req.end();
  });
}

describe('API /api/scores', () => {
  let server;
  let baseUrl;
  const TEST_DB_PATH = path.join(import.meta.dirname, '.tmp-test-highscores.db');

  beforeAll(async () => {
    if (fs.existsSync(TEST_DB_PATH)) fs.unlinkSync(TEST_DB_PATH);
    server = await startServer({ dbPath: TEST_DB_PATH, port: 0 });
    baseUrl = 'http://127.0.0.1:' + server.port;
  });

  afterAll(async () => {
    if (server) await server.close();
    if (fs.existsSync(TEST_DB_PATH)) fs.unlinkSync(TEST_DB_PATH);
  });

  it('should return an empty array on GET initially', async () => {
    const res = await fetchJson(baseUrl + '/api/scores');
    expect(res.status).toBe(200);
    expect(res.data).toEqual([]);
  });

  it('should create a score and return it with an id', async () => {
    const payload = { name: 'Alice', time: 12.34, gridSize: 5, mode: 'numbers' };
    const res = await fetchJson(baseUrl + '/api/scores', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    expect(res.status).toBe(200);
    expect(res.data).toHaveProperty('id');
    expect(typeof res.data.id).toBe('number');
    expect(res.data.name).toBe('Alice');
    expect(res.data.time).toBe(12.3);
    expect(res.data.gridSize).toBe(5);
    expect(res.data.mode).toBe('numbers');
    expect(res.data).toHaveProperty('date');
  });
  it('should return 400 when name is missing', async () => {
    const res = await fetchJson(baseUrl + '/api/scores', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ time: 5.0, gridSize: 3, mode: 'letters' }),
    });
    expect(res.status).toBe(400);
    expect(res.data.error).toBe('Missing required fields');
  });

  it('should return 400 when time is missing', async () => {
    const res = await fetchJson(baseUrl + '/api/scores', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Bob', gridSize: 3, mode: 'letters' }),
    });
    expect(res.status).toBe(400);
    expect(res.data.error).toBe('Missing required fields');
  });
  it('should return 400 when gridSize is missing', async () => {
    const res = await fetchJson(baseUrl + '/api/scores', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Bob', time: 5.0, mode: 'letters' }),
    });
    expect(res.status).toBe(400);
    expect(res.data.error).toBe('Missing required fields');
  });

  it('should return 400 when mode is missing', async () => {
    const res = await fetchJson(baseUrl + '/api/scores', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Bob', time: 5.0, gridSize: 3 }),
    });
    expect(res.status).toBe(400);
    expect(res.data.error).toBe('Missing required fields');
  });
  it('should return 400 with empty body', async () => {
    const res = await fetchJson(baseUrl + '/api/scores', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
    });
    expect(res.status).toBe(400);
    expect(res.data.error).toBe('Missing required fields');
  });

  it('should return scores sorted by time ascending', async () => {
    const scores = [
      { name: 'Charlie', time: 8.5, gridSize: 4, mode: 'numbers' },
      { name: 'Diana', time: 3.2, gridSize: 3, mode: 'letters' },
      { name: 'Eve', time: 6.7, gridSize: 5, mode: 'numbers' },
    ];
    for (const s of scores) {
      const res = await fetchJson(baseUrl + '/api/scores', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(s),
      });
      expect(res.status).toBe(200);
    }
    const res = await fetchJson(baseUrl + '/api/scores');
    expect(res.status).toBe(200);
    expect(Array.isArray(res.data)).toBe(true);
    const times = res.data.map((s) => s.time);
    for (let i = 1; i < times.length; i++) {
      expect(times[i]).toBeGreaterThanOrEqual(times[i - 1]);
    }
    expect(res.data[0].name).toBe('Diana');
    expect(res.data[0].time).toBe(3.2);
    const names = res.data.map((s) => s.name);
    expect(names).toContain('Alice');
    expect(names).toContain('Charlie');
    expect(names).toContain('Diana');
    expect(names).toContain('Eve');
  });
  it('should clear all scores on DELETE', async () => {
    const res = await fetchJson(baseUrl + '/api/scores', { method: 'DELETE' });
    expect(res.status).toBe(200);
    expect(res.data).toEqual({ success: true });
  });

  it('should return empty array after DELETE', async () => {
    const res = await fetchJson(baseUrl + '/api/scores');
    expect(res.status).toBe(200);
    expect(res.data).toEqual([]);
  });

  it('should serve the game page', async () => {
    const res = await new Promise((resolve, reject) => {
      http.get(baseUrl + '/', (r) => {
        let body = '';
        r.on('data', (c) => { body += c; });
        r.on('end', () => resolve({ status: r.statusCode, body }));
      }).on('error', reject);
    });
    expect(res.status).toBe(200);
    expect(res.body).toContain('Focus Trainer');
  });

  it('should not expose server code or the database', async () => {
    for (const file of ['/server.js', '/package.json', '/.tmp-test-highscores.db']) {
      const res = await new Promise((resolve, reject) => {
        http.get(baseUrl + file, (r) => {
          let body = '';
          r.on('data', (c) => { body += c; });
          r.on('end', () => resolve({ status: r.statusCode, body }));
        }).on('error', reject);
      });
      expect(res.body).not.toContain('require(');
      expect(res.body).not.toContain('"dependencies"');
      expect(res.body).not.toContain('SQLite format');
    }
  });
});

describe('API /api/runs', () => {
  let server;
  let baseUrl;
  const TEST_DB_PATH = path.join(import.meta.dirname, '.tmp-test-runs.db');

  function post(body) {
    return fetchJson(baseUrl + '/api/scores', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  }

  beforeAll(async () => {
    if (fs.existsSync(TEST_DB_PATH)) fs.unlinkSync(TEST_DB_PATH);
    server = await startServer({ dbPath: TEST_DB_PATH, port: 0 });
    baseUrl = 'http://127.0.0.1:' + server.port;
  });

  afterAll(async () => {
    if (server) await server.close();
    if (fs.existsSync(TEST_DB_PATH)) fs.unlinkSync(TEST_DB_PATH);
  });

  it('stores mistakes and returns every run oldest first', async () => {
    const saved = await post({ name: 'Player', time: 20, gridSize: 5, mode: 'numbers', mistakes: 2 });
    expect(saved.data.mistakes).toBe(2);
    await post({ name: 'Player', time: 4, gridSize: 3, mode: 'numbers' });
    await post({ name: 'Player', time: 18, gridSize: 5, mode: 'numbers', mistakes: -3 });

    const res = await fetchJson(baseUrl + '/api/runs');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('application/json');
    expect(res.data.map((r) => r.time)).toEqual([20, 4, 18]);
    expect(res.data.map((r) => r.mistakes)).toEqual([2, 0, 0]);
  });

  it('stores the variant and daily date, and ignores malformed ones', async () => {
    const good = await post({ name: 'Player', time: 30, gridSize: 6, mode: 'letters', variant: 'twocolor', daily: '2026-12-03' });
    expect(good.data).toMatchObject({ variant: 'twocolor', daily: '2026-12-03' });
    const bad = await post({ name: 'Player', time: 30, gridSize: 6, mode: 'letters', variant: 'Drop Table', daily: 'tomorrow' });
    expect(bad.data).toMatchObject({ variant: 'classic', daily: null });
    const runs = await fetchJson(baseUrl + '/api/runs');
    expect(runs.data.slice(-2).map((r) => [r.variant, r.daily])).toEqual([['twocolor', '2026-12-03'], ['classic', null]]);
  });

  it('keeps big-grid runs even when many faster small-grid runs exist', async () => {
    for (let i = 0; i < 105; i++) {
      await post({ name: 'Player', time: 1 + i / 100, gridSize: 2, mode: 'numbers' });
    }
    const scores = await fetchJson(baseUrl + '/api/scores');
    expect(scores.data.some((r) => r.gridSize === 5)).toBe(false); // the old top-100 list hides them
    const runs = await fetchJson(baseUrl + '/api/runs');
    expect(runs.data.filter((r) => r.gridSize === 5)).toHaveLength(2);
  });
});

describe('Upgrading a version 1.0 score database', () => {
  const OLD_DB_PATH = path.join(import.meta.dirname, '.tmp-test-old.db');

  afterAll(() => {
    if (fs.existsSync(OLD_DB_PATH)) fs.unlinkSync(OLD_DB_PATH);
  });

  it('adds the mistakes column and keeps the old scores', async () => {
    const initSqlJs = createRequire(import.meta.url)('sql.js');
    const SQL = await initSqlJs();
    const old = new SQL.Database();
    old.run('CREATE TABLE highscores (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, ' +
      'time REAL NOT NULL, gridSize INTEGER NOT NULL, mode TEXT NOT NULL, date INTEGER NOT NULL)');
    old.run("INSERT INTO highscores (name, time, gridSize, mode, date) VALUES ('Old', 9.9, 5, 'numbers', 1)");
    fs.writeFileSync(OLD_DB_PATH, Buffer.from(old.export()));

    const server = await startServer({ dbPath: OLD_DB_PATH, port: 0 });
    try {
      const baseUrl = 'http://127.0.0.1:' + server.port;
      const runs = await fetchJson(baseUrl + '/api/runs');
      expect(runs.data).toEqual([
        { id: 1, time: 9.9, gridSize: 5, mode: 'numbers', date: 1, mistakes: 0, variant: 'classic', daily: null },
      ]);
      const saved = await fetchJson(baseUrl + '/api/scores', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'Player', time: 8, gridSize: 5, mode: 'numbers', mistakes: 1 }),
      });
      expect(saved.status).toBe(200);
      expect(saved.data.mistakes).toBe(1);
    } finally {
      await server.close();
    }
  });
});