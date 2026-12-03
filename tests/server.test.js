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
