/**
 * 🎯 专注力训练 - 抖音小游戏
 * Focus Trainer - Douyin Mini-Game
 * Pure Canvas 2D rendering - no game engine required
 */

// ============================================================
// Canvas Setup
// ============================================================
const canvas = tt.createCanvas();
const ctx = canvas.getContext('2d');

const sysInfo = tt.getSystemInfoSync();
const SW = canvas.width = sysInfo.windowWidth;
const SH = canvas.height = sysInfo.windowHeight;
const PX = SW / 375;

function rpx(v) { return Math.round(v * PX); }

// ============================================================
// Colors
// ============================================================
const COLORS = {
  bg1: '#0f0c29', bg2: '#302b63', bg3: '#24243e',
  gold: '#ffd200', orange: '#f7971e', cyan: '#4fc3f7',
  white: '#ffffff', textMuted: '#aaa', textDim: '#888',
  cellBg: 'rgba(255,255,255,0.08)', cellBorder: 'rgba(255,255,255,0.15)',
  cellFound: 'rgba(76,175,80,0.5)',
  wrongBg: 'rgba(244,67,54,0.35)', wrongBorder: '#f44336',
  btnText: '#1a1a2e',
  rank1: '#ffd700', rank2: '#c0c0c0', rank3: '#cd7f32', emptyRank: '#666',
};

const CELL_COLORS = ['#ff5252', '#448aff', '#69f0ae', '#ffab40', '#e040fb'];

// ============================================================
// State
// ============================================================
const state = {
  gridSize: 5, mode: 'numbers',
  cells: [], values: [], currentIndex: 0, totalCells: 0,
  gameStarted: false, isFinished: false,
  startTime: 0, elapsed: 0, timerInterval: null,
  cellSize: 0, gridX: 0, gridY: 0,
  wrongCellIndex: -1, wrongTimer: null,
  showStartPrompt: true,
  highScores: [],
  showModal: false, playerName: '', finalTime: '',
};

// ============================================================
// Helpers
// ============================================================
function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function generateValues(size, mode) {
  const count = size * size;
  if (mode === 'numbers') {
    return Array.from({ length: count }, (_, i) => i + 1);
  }
  return Array.from({ length: count }, (_, i) => String.fromCharCode(65 + i));
}

function formatTime(seconds) {
  return seconds.toFixed(1) + '秒';
}

function getRandomColor() {
  return CELL_COLORS[Math.floor(Math.random() * CELL_COLORS.length)];
}

// ============================================================
// Drawing Primitives
// ============================================================
function roundRect(x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawBackground() {
  const grad = ctx.createLinearGradient(0, 0, 0, SH);
  grad.addColorStop(0, COLORS.bg1);
  grad.addColorStop(0.5, COLORS.bg2);
  grad.addColorStop(1, COLORS.bg3);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, SW, SH);
}

function drawTitle() {
  ctx.fillStyle = COLORS.gold;
  ctx.font = 'bold ' + rpx(36) + 'px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText('🎯 专注力训练', SW / 2, rpx(16));
}

// ============================================================
// Controls
// ============================================================
function drawControls() {
  const y = rpx(72);

  ctx.fillStyle = COLORS.textMuted;
  ctx.font = rpx(14) + 'px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('网格大小：', rpx(16), y);

  ctx.fillStyle = 'rgba(255,255,255,0.1)';
  roundRect(rpx(100), y - rpx(14), rpx(60), rpx(28), rpx(8));
  ctx.fill();
  ctx.fillStyle = COLORS.white;
  ctx.font = 'bold ' + rpx(14) + 'px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(state.gridSize + '×' + state.gridSize, rpx(130), y);

  ctx.fillStyle = COLORS.textMuted;
  ctx.font = rpx(14) + 'px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('模式：', rpx(180), y);

  ctx.fillStyle = 'rgba(255,255,255,0.1)';
  roundRect(rpx(228), y - rpx(14), rpx(60), rpx(28), rpx(8));
  ctx.fill();
  ctx.fillStyle = COLORS.white;
  ctx.font = 'bold ' + rpx(14) + 'px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(state.mode === 'numbers' ? '数字' : '字母', rpx(258), y);
}

// ============================================================
// Status Bar
// ============================================================
function drawStatusBar() {
  const barW = Math.min(rpx(320), SW - rpx(32));
  const barH = rpx(42);
  const barX = (SW - barW) / 2;
  const barY = rpx(118);

  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  roundRect(barX, barY, barW, barH, rpx(10));
  ctx.fill();

  ctx.fillStyle = COLORS.textMuted;
  ctx.font = rpx(14) + 'px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('下一个：', barX + rpx(12), barY + barH / 2);

  const nextVal = state.isFinished
    ? '✓ 完成！'
    : state.gameStarted
      ? String(state.values[state.currentIndex])
      : '-';

  ctx.fillStyle = COLORS.gold;
  ctx.font = 'bold ' + rpx(16) + 'px sans-serif';
  ctx.fillText(nextVal, barX + rpx(80), barY + barH / 2);

  const timeStr = state.gameStarted ? formatTime(state.elapsed) : '0.0秒';
  ctx.fillStyle = COLORS.cyan;
  ctx.font = 'bold ' + rpx(16) + 'px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('⏱ ' + timeStr, barX + barW - rpx(12), barY + barH / 2);
}

// ============================================================
// Grid / Game Board
// ============================================================
function calculateGridLayout() {
  const topArea = rpx(180);
  const bottomArea = rpx(200);
  const padding = rpx(20);
  const gap = rpx(4);

  const availW = SW - padding * 2;
  const availH = SH - topArea - bottomArea - padding * 2;

  const maxCell = Math.floor(Math.min(
    (availW - gap * (state.gridSize - 1)) / state.gridSize,
    (availH - gap * (state.gridSize - 1)) / state.gridSize
  ));

  state.cellSize = maxCell;
  const gridW = state.cellSize * state.gridSize + gap * (state.gridSize - 1);
  state.gridX = Math.floor((SW - gridW) / 2);
  state.gridY = topArea + padding;
}

function drawGrid() {
  if (!state.gameStarted && !state.isFinished) return;

  const { gridX, gridY, cellSize, gridSize, cells } = state;
  const gap = rpx(4);

  for (let i = 0; i < cells.length; i++) {
    const cell = cells[i];
    const row = Math.floor(i / gridSize);
    const col = i % gridSize;
    const x = gridX + col * (cellSize + gap);
    const y = gridY + row * (cellSize + gap);

    if (cell.found) {
      ctx.fillStyle = 'rgba(255,255,255,0.04)';
      ctx.strokeStyle = COLORS.cellFound;
    } else if (i === state.wrongCellIndex) {
      ctx.fillStyle = COLORS.wrongBg;
      ctx.strokeStyle = COLORS.wrongBorder;
    } else {
      ctx.fillStyle = COLORS.cellBg;
      ctx.strokeStyle = COLORS.cellBorder;
    }

    roundRect(x, y, cellSize, cellSize, rpx(6));
    ctx.fill();
    ctx.lineWidth = rpx(1.5);
    ctx.stroke();

    if (!cell.found) {
      let fontSize = Math.min(cellSize * 0.38, rpx(36));
      if (state.gridSize >= 7) fontSize = Math.min(cellSize * 0.34, rpx(24));
      if (state.gridSize >= 9) fontSize = Math.min(cellSize * 0.3, rpx(20));

      ctx.font = 'bold ' + fontSize + 'px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = cell.color;
      ctx.fillText(cell.value, x + cellSize / 2, y + cellSize / 2);
    }
  }
}

// ============================================================
// Start Button & Prompt
// ============================================================
function drawStartButton() {
  const btnW = rpx(220);
  const btnH = rpx(52);
  const btnX = (SW - btnW) / 2;
  const btnY = rpx(240);

  const grad = ctx.createLinearGradient(btnX, btnY, btnX + btnW, btnY);
  grad.addColorStop(0, COLORS.orange);
  grad.addColorStop(1, COLORS.gold);
  ctx.fillStyle = grad;
  roundRect(btnX, btnY, btnW, btnH, rpx(14));
  ctx.fill();

  ctx.fillStyle = COLORS.btnText;
  ctx.font = 'bold ' + rpx(18) + 'px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('▶ 开始游戏', SW / 2, btnY + btnH / 2);
}

function drawStartPrompt() {
  if (state.gameStarted) return;
  ctx.fillStyle = 'rgba(255,255,255,0.3)';
  ctx.font = rpx(14) + 'px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.fillText('👆 点击下方按钮开始', SW / 2, SH - rpx(40));
}

// ============================================================
// High Scores
// ============================================================
function drawHighScores() {
  if (state.highScores.length === 0) return;

  const gap = rpx(4);
  const gridH = state.cellSize * state.gridSize + gap * (state.gridSize - 1);
  const startY = state.gridY + gridH + rpx(16);

  ctx.fillStyle = COLORS.gold;
  ctx.font = 'bold ' + rpx(20) + 'px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('🏆 排行榜', SW / 2, startY);

  const maxDisplay = Math.min(state.highScores.length, 5);
  for (let i = 0; i < maxDisplay; i++) {
    const s = state.highScores[i];
    const y = startY + rpx(26) + i * rpx(26);

    const rankColors = [COLORS.rank1, COLORS.rank2, COLORS.rank3, COLORS.emptyRank];
    ctx.fillStyle = rankColors[i < 3 ? i : 3];
    ctx.font = 'bold ' + rpx(13) + 'px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('#' + (i + 1), rpx(16), y);

    ctx.fillStyle = COLORS.textMuted;
    ctx.font = rpx(13) + 'px sans-serif';
    ctx.textAlign = 'left';
    const displayName = s.name.length > 8 ? s.name.slice(0, 8) + '…' : s.name;
    ctx.fillText(displayName, rpx(48), y);

    ctx.fillStyle = COLORS.cyan;
    ctx.font = rpx(13) + 'px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(formatTime(s.time), SW - rpx(16), y);
  }
}

// ============================================================
// Modal (name entry on game complete)
// ============================================================
function drawModal() {
  if (!state.showModal) return;

  ctx.fillStyle = 'rgba(0,0,0,0.65)';
  ctx.fillRect(0, 0, SW, SH);

  const modW = Math.min(rpx(300), SW - rpx(48));
  const modH = rpx(260);
  const modX = (SW - modW) / 2;
  const modY = (SH - modH) / 2;

  ctx.fillStyle = '#1a1a2e';
  roundRect(modX, modY, modW, modH, rpx(20));
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = rpx(1.5);
  roundRect(modX, modY, modW, modH, rpx(20));
  ctx.stroke();

  ctx.fillStyle = COLORS.gold;
  ctx.font = 'bold ' + rpx(22) + 'px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText('🎉 恭喜通关！', SW / 2, modY + rpx(24));

  ctx.fillStyle = COLORS.cyan;
  ctx.font = 'bold ' + rpx(18) + 'px sans-serif';
  ctx.fillText('⏱ 用时：' + state.finalTime, SW / 2, modY + rpx(64));

  ctx.fillStyle = COLORS.textMuted;
  ctx.font = rpx(13) + 'px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('输入你的名字：', SW / 2, modY + rpx(106));

  ctx.fillStyle = '#0f0c29';
  roundRect(modX + rpx(20), modY + rpx(130), modW - rpx(40), rpx(36), rpx(10));
  ctx.fill();
  ctx.strokeStyle = '#555';
  ctx.lineWidth = rpx(1.5);
  roundRect(modX + rpx(20), modY + rpx(130), modW - rpx(40), rpx(36), rpx(10));
  ctx.stroke();

  const name = state.playerName || '匿名玩家';
  ctx.fillStyle = COLORS.white;
  ctx.font = rpx(15) + 'px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(name, SW / 2, modY + rpx(148));

  // Buttons
  const btnW = (modW - rpx(56)) / 2;
  const btnH = rpx(40);
  const btnY = modY + rpx(190);

  const grad = ctx.createLinearGradient(modX + rpx(20), btnY, modX + rpx(20) + btnW, btnY);
  grad.addColorStop(0, COLORS.orange);
  grad.addColorStop(1, COLORS.gold);
  ctx.fillStyle = grad;
  roundRect(modX + rpx(20), btnY, btnW, btnH, rpx(10));
  ctx.fill();
  ctx.fillStyle = COLORS.btnText;
  ctx.font = 'bold ' + rpx(15) + 'px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('保存成绩', modX + rpx(20) + btnW / 2, btnY + btnH / 2);

  ctx.fillStyle = 'transparent';
  ctx.strokeStyle = '#555';
  ctx.lineWidth = rpx(1.5);
  roundRect(modX + rpx(28) + btnW, btnY, btnW, btnH, rpx(10));
  ctx.stroke();
  ctx.fillStyle = COLORS.textMuted;
  ctx.fillText('跳过', modX + rpx(28) + btnW + btnW / 2, btnY + btnH / 2);
}

// ============================================================
// Hit Areas (for touch detection)
// ============================================================
const hitAreas = {
  gridSizeBtn: { x: 0, y: 0, w: 0, h: 0 },
  modeBtn: { x: 0, y: 0, w: 0, h: 0 },
  startBtn: { x: 0, y: 0, w: 0, h: 0 },
  saveBtn: { x: 0, y: 0, w: 0, h: 0 },
  skipBtn: { x: 0, y: 0, w: 0, h: 0 },
  nameInput: { x: 0, y: 0, w: 0, h: 0 },
};

function updateHitAreas() {
  const modW = Math.min(rpx(300), SW - rpx(48));
  const modX = (SW - modW) / 2;
  const modY = (SH - rpx(260)) / 2;
  const btnW = (modW - rpx(56)) / 2;

  hitAreas.gridSizeBtn = { x: rpx(100), y: rpx(72) - rpx(14), w: rpx(60), h: rpx(28) };
  hitAreas.modeBtn = { x: rpx(228), y: rpx(72) - rpx(14), w: rpx(60), h: rpx(28) };
  hitAreas.startBtn = { x: (SW - rpx(220)) / 2, y: rpx(240), w: rpx(220), h: rpx(52) };
  hitAreas.saveBtn = { x: modX + rpx(20), y: modY + rpx(190), w: btnW, h: rpx(40) };
  hitAreas.skipBtn = { x: modX + rpx(28) + btnW, y: modY + rpx(190), w: btnW, h: rpx(40) };
  hitAreas.nameInput = { x: modX + rpx(20), y: modY + rpx(130), w: modW - rpx(40), h: rpx(36) };
}

function isInRect(x, y, rect) {
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}

// ============================================================
// Game Logic
// ============================================================
function startGame() {
  stopTimer();
  state.showModal = false;

  const size = state.gridSize;
  const mode = state.mode;
  const count = size * size;
  const values = generateValues(size, mode);
  const shuffled = shuffle(values);

  state.values = values;
  state.totalCells = count;
  state.currentIndex = 0;
  state.gameStarted = true;
  state.isFinished = false;
  state.elapsed = 0;
  state.wrongCellIndex = -1;

  state.cells = shuffled.map(function(v, i) {
    return { value: String(v), found: false, color: getRandomColor(), key: i };
  });

  calculateGridLayout();
  state.startTime = Date.now();
  state.timerInterval = setInterval(function() {
    state.elapsed = (Date.now() - state.startTime) / 1000;
  }, 100);

  try { tt.vibrateShort({ type: 'light' }); } catch (e) {}
}

function stopTimer() {
  if (state.timerInterval) {
    clearInterval(state.timerInterval);
    state.timerInterval = null;
  }
}

function handleCellTap(cellIndex) {
  if (!state.gameStarted || state.isFinished) return;
  var cell = state.cells[cellIndex];
  if (cell.found) return;

  var expected = String(state.values[state.currentIndex]);

  if (cell.value === expected) {
    try { tt.vibrateShort({ type: 'light' }); } catch (e) {}
    cell.found = true;
    state.currentIndex++;

    if (state.currentIndex >= state.totalCells) {
      state.isFinished = true;
      stopTimer();
      state.elapsed = (Date.now() - state.startTime) / 1000;
      state.finalTime = formatTime(state.elapsed);
      state.showModal = true;
      state.playerName = '';
    }
  } else {
    try { tt.vibrateShort({ type: 'medium' }); } catch (e) {}
    state.wrongCellIndex = cellIndex;
    if (state.wrongTimer) clearTimeout(state.wrongTimer);
    state.wrongTimer = setTimeout(function() {
      state.wrongCellIndex = -1;
      state.wrongTimer = null;
    }, 300);
  }
}

function saveScore() {
  var name = state.playerName.trim() || '匿名玩家';
  var entry = {
    name: name,
    time: parseFloat(state.elapsed.toFixed(1)),
    gridSize: state.gridSize,
    mode: state.mode,
    date: Date.now()
  };

  state.highScores.push(entry);
  state.highScores.sort(function(a, b) { return a.time - b.time; });
  if (state.highScores.length > 50) state.highScores.length = 50;

  try { tt.setStorageSync('focusTrainerHighscores', state.highScores); } catch (e) {}

  state.showModal = false;
  resetGame();
}

function skipScore() {
  state.showModal = false;
  resetGame();
}

function resetGame() {
  stopTimer();
  state.gameStarted = false;
  state.isFinished = false;
  state.cells = [];
  state.values = [];
  state.currentIndex = 0;
  state.elapsed = 0;
  state.wrongCellIndex = -1;
}

function switchGridSize() {
  var sizes = [2, 3, 4, 5, 6, 7, 8, 9, 10];
  var idx = sizes.indexOf(state.gridSize);
  state.gridSize = sizes[(idx + 1) % sizes.length];
  calculateGridLayout();
}

function switchMode() {
  state.mode = state.mode === 'numbers' ? 'letters' : 'numbers';
}

// ============================================================
// Touch Handler
// ============================================================
tt.onTouchEnd(function(e) {
  var touch = e.changedTouches[0];
  var tx = touch.clientX;
  var ty = touch.clientY;

  // Modal interactions
  if (state.showModal) {
    if (isInRect(tx, ty, hitAreas.nameInput)) {
      tt.showKeyboard({
        defaultValue: state.playerName,
        maxLength: 14,
        multiple: false,
        confirmHold: true
      });
    } else if (isInRect(tx, ty, hitAreas.saveBtn)) {
      saveScore();
    } else if (isInRect(tx, ty, hitAreas.skipBtn)) {
      skipScore();
    }
    return;
  }

  // Settings (before game starts)
  if (!state.gameStarted) {
    if (isInRect(tx, ty, hitAreas.gridSizeBtn)) { switchGridSize(); return; }
    if (isInRect(tx, ty, hitAreas.modeBtn)) { switchMode(); return; }
    if (isInRect(tx, ty, hitAreas.startBtn)) { startGame(); return; }
  }

  // Grid cells
  if (state.gameStarted && !state.isFinished) {
    var gap = rpx(4);
    var col = Math.floor((tx - state.gridX) / (state.cellSize + gap));
    var row = Math.floor((ty - state.gridY) / (state.cellSize + gap));
    if (col >= 0 && col < state.gridSize && row >= 0 && row < state.gridSize) {
      handleCellTap(row * state.gridSize + col);
    }
  }
});

tt.onKeyboardInput(function(res) {
  if (state.showModal) {
    state.playerName = res.value;
  }
});

tt.onKeyboardConfirm(function() {
  if (state.showModal) {
    saveScore();
  }
});

tt.onKeyboardComplete(function() {
  // Keyboard dismissed, do nothing special
});

// ============================================================
// Load High Scores
// ============================================================
function loadHighScores() {
  try {
    var scores = tt.getStorageSync('focusTrainerHighscores');
    if (scores) state.highScores = scores;
  } catch (e) {}
}

// ============================================================
// Main Loop
// ============================================================
function gameLoop() {
  drawBackground();
  drawTitle();
  drawControls();

  if (!state.gameStarted && !state.isFinished) {
    drawStartButton();
    drawStartPrompt();
  } else {
    drawStatusBar();
    drawGrid();
    drawHighScores();
  }

  drawModal();
  requestAnimationFrame(gameLoop);
}

// ============================================================
// Init
// ============================================================
loadHighScores();
calculateGridLayout();
updateHitAreas();

// Wait for canvas to be ready, then start
if (canvas.dispatchEvent) {
  // Canvas is already attached
  requestAnimationFrame(gameLoop);
} else {
  // Use onShow as a signal that the game is visible
  var _gameReady = setInterval(function() {
    if (canvas.width > 0 && canvas.height > 0) {
      clearInterval(_gameReady);
      requestAnimationFrame(gameLoop);
    }
  }, 50);
}
