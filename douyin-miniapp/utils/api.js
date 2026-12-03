const app = getApp();

const API_BASE = '/api';

/**
 * Fetch high scores from server, fallback to local storage
 */
function getHighscores() {
  return new Promise((resolve) => {
    tt.request({
      url: API_BASE + '/scores',
      method: 'GET',
      success(res) {
        if (res.data && Array.isArray(res.data) && res.data.length > 0) {
          resolve(res.data);
        } else {
          // Fallback to local storage
          resolve(getLocalHighscores());
        }
      },
      fail() {
        resolve(getLocalHighscores());
      }
    });
  });
}

/**
 * Save a high score
 */
function saveHighscore(name, time, gridSize, mode) {
  return new Promise((resolve) => {
    tt.request({
      url: API_BASE + '/scores',
      method: 'POST',
      header: { 'Content-Type': 'application/json' },
      data: { name, time, gridSize, mode },
      success() {
        resolve();
      },
      fail() {
        // Fallback to local storage
        saveLocalHighscore(name, time, gridSize, mode);
        resolve();
      }
    });
  });
}

/**
 * Clear all high scores
 */
function clearHighscores() {
  return new Promise((resolve) => {
    tt.request({
      url: API_BASE + '/scores',
      method: 'DELETE',
      success() {
        clearLocalHighscores();
        resolve();
      },
      fail() {
        clearLocalHighscores();
        resolve();
      }
    });
  });
}

// ---------- Local storage fallbacks ----------

function getLocalHighscores() {
  try {
    return app.globalData.highScores || [];
  } catch (e) {
    return [];
  }
}

function saveLocalHighscore(name, time, gridSize, mode) {
  try {
    const scores = getLocalHighscores();
    scores.push({
      name,
      time: parseFloat(parseFloat(time).toFixed(1)),
      gridSize,
      mode,
      date: Date.now()
    });
    scores.sort((a, b) => a.time - b.time);
    if (scores.length > 100) scores.length = 100;
    app.globalData.highScores = scores;
    app.saveScoresToStorage(scores);
  } catch (e) {
    console.error('Failed to save local score:', e);
  }
}

function clearLocalHighscores() {
  app.globalData.highScores = [];
  app.saveScoresToStorage([]);
}

module.exports = {
  getHighscores,
  saveHighscore,
  clearHighscores,
  getLocalHighscores
};
