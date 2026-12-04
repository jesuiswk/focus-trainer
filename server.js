const express = require('express');
const path = require('path');
const fs = require('fs');
const initSqlJs = require('sql.js');

const PUBLIC_DIR = path.join(__dirname, 'public');

/**
 * Start the high-score server.
 *
 * Options:
 *   dbPath - where the SQLite file lives (default: ./highscores.db)
 *   port   - port to listen on; 0 picks a free one (default: $PORT or 3456)
 *   host   - interface to bind (default: 127.0.0.1, so only this computer can connect)
 *
 * Resolves to { port, close() }.
 */
async function startServer(options) {
  const opts = options || {};
  const dbPath = opts.dbPath || path.join(__dirname, 'highscores.db');
  const port = opts.port != null ? opts.port : (process.env.PORT || 3456);
  const host = opts.host || '127.0.0.1';

  const SQL = await initSqlJs();
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  const db = fs.existsSync(dbPath)
    ? new SQL.Database(fs.readFileSync(dbPath))
    : new SQL.Database();

  db.run(
    'CREATE TABLE IF NOT EXISTS highscores (' +
    'id INTEGER PRIMARY KEY AUTOINCREMENT,' +
    'name TEXT NOT NULL,' +
    'time REAL NOT NULL,' +
    'gridSize INTEGER NOT NULL,' +
    'mode TEXT NOT NULL,' +
    'date INTEGER NOT NULL,' +
    'mistakes INTEGER NOT NULL DEFAULT 0,' +
    "variant TEXT NOT NULL DEFAULT 'classic'," +
    'daily TEXT)'
  );
  // Older databases are missing the newer columns: add them, keeping every score.
  const ADDED_COLUMNS = {
    mistakes: 'INTEGER NOT NULL DEFAULT 0',
    variant: "TEXT NOT NULL DEFAULT 'classic'",
    daily: 'TEXT'
  };
  const columns = db.exec('PRAGMA table_info(highscores)')[0].values.map(function(row) { return row[1]; });
  Object.keys(ADDED_COLUMNS).forEach(function(name) {
    if (columns.indexOf(name) === -1) {
      db.run('ALTER TABLE highscores ADD COLUMN ' + name + ' ' + ADDED_COLUMNS[name]);
    }
  });
  saveDb();

  function selectAll(sql) {
    const stmt = db.prepare(sql);
    const rows = [];
    while (stmt.step()) {
      rows.push(stmt.getAsObject());
    }
    stmt.free();
    return rows;
  }

  function saveDb() {
    fs.writeFileSync(dbPath, Buffer.from(db.export()));
  }

  const app = express();
  app.use(express.json());
  // Only the front-end folder is served, never server code or the database.
  app.use(express.static(PUBLIC_DIR));

  app.get('/api/scores', function(req, res) {
    try {
      res.json(selectAll('SELECT id, name, time, gridSize, mode, date FROM highscores ORDER BY time ASC LIMIT 100'));
    } catch (err) {
      res.status(500).json({ error: 'Failed to fetch scores' });
    }
  });

  // Every run (most recent 5000), oldest first: the game works out personal bests from these.
  app.get('/api/runs', function(req, res) {
    try {
      const rows = selectAll(
        'SELECT id, time, gridSize, mode, date, mistakes, variant, daily FROM highscores ' +
        'ORDER BY date DESC, id DESC LIMIT 5000'
      );
      res.json(rows.reverse());
    } catch (err) {
      res.status(500).json({ error: 'Failed to fetch runs' });
    }
  });

  app.post('/api/scores', function(req, res) {
    try {
      const body = req.body;
      if (!body || !body.name || body.time == null || body.gridSize == null || !body.mode) {
        return res.status(400).json({ error: 'Missing required fields' });
      }
      const date = Date.now();
      const roundedTime = parseFloat(parseFloat(body.time).toFixed(1));
      const mistakes = Number.isInteger(body.mistakes) && body.mistakes > 0 ? body.mistakes : 0;
      const variant = typeof body.variant === 'string' && /^[a-z]{1,16}$/.test(body.variant) ? body.variant : 'classic';
      const daily = typeof body.daily === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.daily) ? body.daily : null;
      db.run('INSERT INTO highscores (name, time, gridSize, mode, date, mistakes, variant, daily) ' +
        'VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        [body.name, roundedTime, body.gridSize, body.mode, date, mistakes, variant, daily]);
      const id = db.exec('SELECT last_insert_rowid() as id')[0].values[0][0];
      saveDb();
      res.json({
        id: id, name: body.name, time: roundedTime, gridSize: body.gridSize, mode: body.mode,
        date: date, mistakes: mistakes, variant: variant, daily: daily
      });
    } catch (err) {
      res.status(500).json({ error: 'Failed to save score' });
    }
  });

  app.delete('/api/scores', function(req, res) {
    try {
      db.run('DELETE FROM highscores');
      saveDb();
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ error: 'Failed to clear scores' });
    }
  });

  // Serve the front end for any other non-API route
  app.use(function(req, res, next) {
    if (req.path.indexOf('/api/') === 0) {
      return next();
    }
    res.sendFile(path.join(PUBLIC_DIR, 'index.html'));
  });

  return new Promise(function(resolve, reject) {
    const server = app.listen(port, host, function() {
      resolve({
        port: server.address().port,
        close: function() {
          return new Promise(function(done) { server.close(function() { done(); }); });
        }
      });
    });
    server.on('error', reject);
  });
}

module.exports = { startServer };

// `npm start` / `node server.js` runs it as a plain web server
if (require.main === module) {
  startServer()
    .then(function(s) { console.log('Focus Trainer server running at http://localhost:' + s.port); })
    .catch(function(err) { console.error(err); process.exit(1); });
}
