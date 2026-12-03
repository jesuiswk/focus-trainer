const express = require('express');
const path = require('path');
const fs = require('fs');
const initSqlJs = require('sql.js');

async function start() {
  const SQL = await initSqlJs();

  const DB_PATH = path.join(__dirname, 'highscores.db');
  let db;

  if (fs.existsSync(DB_PATH)) {
    const buffer = fs.readFileSync(DB_PATH);
    db = new SQL.Database(buffer);
  } else {
    db = new SQL.Database();
  }

  db.run(
    'CREATE TABLE IF NOT EXISTS highscores (' +
    'id INTEGER PRIMARY KEY AUTOINCREMENT,' +
    'name TEXT NOT NULL,' +
    'time REAL NOT NULL,' +
    'gridSize INTEGER NOT NULL,' +
    'mode TEXT NOT NULL,' +
    'date INTEGER NOT NULL)'
  );
  saveDb();

  function saveDb() {
    const data = db.export();
    const buffer = Buffer.from(data);
    fs.writeFileSync(DB_PATH, buffer);
  }

  const app = express();
  const PORT = process.env.PORT || 3456;

  app.use(express.json());
  app.use(express.static(path.join(__dirname)));

  // GET /api/scores
  app.get('/api/scores', function(req, res) {
    try {
      const stmt = db.prepare('SELECT id, name, time, gridSize, mode, date FROM highscores ORDER BY time ASC LIMIT 100');
      const rows = [];
      while (stmt.step()) {
        rows.push(stmt.getAsObject());
      }
      stmt.free();
      res.json(rows);
    } catch (err) {
      res.status(500).json({ error: 'Failed to fetch scores' });
    }
  });

  // POST /api/scores
  app.post('/api/scores', function(req, res) {
    try {
      const body = req.body;
      if (!body.name || body.time == null || body.gridSize == null || !body.mode) {
        return res.status(400).json({ error: 'Missing required fields' });
      }
      const date = Date.now();
      const roundedTime = parseFloat(parseFloat(body.time).toFixed(1));
      db.run('INSERT INTO highscores (name, time, gridSize, mode, date) VALUES (?, ?, ?, ?, ?)',
        [body.name, roundedTime, body.gridSize, body.mode, date]);
      const result = db.exec('SELECT last_insert_rowid() as id');
      const id = result[0].values[0][0];
      saveDb();
      res.json({ id: id, name: body.name, time: roundedTime, gridSize: body.gridSize, mode: body.mode, date: date });
    } catch (err) {
      res.status(500).json({ error: 'Failed to save score' });
    }
  });

  // DELETE /api/scores
  app.delete('/api/scores', function(req, res) {
    try {
      db.run('DELETE FROM highscores');
      saveDb();
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ error: 'Failed to clear scores' });
    }
  });

  // Serve frontend for any non-API route
  app.use(function(req, res, next) {
    if (req.path.indexOf('/api/') === 0) {
      return next();
    }
    res.sendFile(path.join(__dirname, 'index.html'));
  });

  app.listen(PORT, function() {
    console.log('Focus Trainer server running at http://localhost:' + PORT);
  });
}

start().catch(function(err) { console.error(err); process.exit(1); });
