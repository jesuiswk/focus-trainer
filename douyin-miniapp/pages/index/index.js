const api = require('../../utils/api');
const game = require('../../utils/game');

Page({
  data: {
    // Controls
    gridSize: 5,
    gridSizeRange: ['2×2', '3×3', '4×4', '5×5', '6×6', '7×7', '8×8', '9×9', '10×10'],
    gridSizeIndex: 3, // default 5
    modeRange: ['数字', '字母'],
    modeIndex: 0,
    mode: 'numbers',

    // Game state
    gameStarted: false,
    isFinished: false,
    cells: [],
    nextTarget: '-',
    timer: '0.0秒',
    totalCells: 0,
    currentIndex: 0,

    // High scores
    highScores: [],

    // Modal
    showModal: false,
    playerName: '',
    finalTime: '',

    // Internal (not rendered directly)
    _values: [],
    _startTime: null,
    _elapsed: 0,
    _timerInterval: null,
    _wrongTimeout: null
  },

  onLoad() {
    this.loadHighscores();
  },

  onUnload() {
    this.stopTimer();
    if (this.data._wrongTimeout) {
      clearTimeout(this.data._wrongTimeout);
    }
  },

  // ---------- Controls ----------

  onGridSizeChange(e) {
    const index = e.detail.value;
    const size = parseInt(this.data.gridSizeRange[index].split('×')[0], 10);
    this.setData({
      gridSizeIndex: index,
      gridSize: size
    });
  },

  onModeChange(e) {
    const index = e.detail.value;
    const modeVal = index === 0 ? 'numbers' : 'letters';
    tt.showToast({ title: '已切换至' + (modeVal === 'numbers' ? '数字' : '字母') + '模式', icon: 'none' });
    this.setData({
      modeIndex: index,
      mode: modeVal
    });
  },

  // ---------- Timer ----------

  startTimer() {
    const _startTime = Date.now();
    this.data._startTime = _startTime;
    this.data._timerInterval = setInterval(() => {
      const elapsed = (Date.now() - this.data._startTime) / 1000;
      this.data._elapsed = elapsed;
      this.setData({
        timer: game.formatTime(elapsed)
      });
    }, 100);
  },

  stopTimer() {
    if (this.data._timerInterval) {
      clearInterval(this.data._timerInterval);
      this.data._timerInterval = null;
    }
    if (this.data._startTime) {
      const elapsed = (Date.now() - this.data._startTime) / 1000;
      this.data._elapsed = elapsed;
      this.setData({
        timer: game.formatTime(elapsed)
      });
    }
  },

  // ---------- Grid / Game ----------

  startGame() {
    // Stop any existing timer
    this.stopTimer();
    this.hideModal();

    const size = this.data.gridSize;
    const mode = this.data.mode;

    const { cells, values, totalCells } = game.buildGridData(size, mode);

    this.data._values = values;
    this.data._elapsed = 0;
    this.data._startTime = null;

    this.setData({
      cells,
      totalCells,
      currentIndex: 0,
      gameStarted: true,
      isFinished: false,
      nextTarget: String(values[0]),
      timer: '0.0秒'
    }, () => {
      // Start timer after data is set
      this.startTimer();
    });

    // Subtle feedback
    try { tt.vibrateShort({ type: 'light' }); } catch(e) {}
  },

  onCellTap(e) {
    if (!this.data.gameStarted || this.data.isFinished) return;

    const index = e.currentTarget.dataset.index;
    const cells = [...this.data.cells];
    const cell = cells[index];

    if (cell.found) return;

    const expectedValue = String(this.data._values[this.data.currentIndex]);

    if (cell.value === expectedValue) {
      // Correct! - haptic feedback
      try { tt.vibrateShort({ type: 'light' }); } catch(e) {}
      cell.found = true;
      const nextIndex = this.data.currentIndex + 1;

      this.setData({
        cells,
        currentIndex: nextIndex
      });

      if (nextIndex >= this.data.totalCells) {
        // Game complete!
        this.data.isFinished = true;
        this.stopTimer();
        this.setData({
          isFinished: true,
          nextTarget: '✓ 完成！'
        });
        this.showNameModal();
      } else {
        this.setData({
          nextTarget: String(this.data._values[nextIndex])
        });
      }
    } else {
      // Wrong! - error haptic
      try { tt.vibrateShort({ type: 'medium' }); } catch(e) {}
      const wrongClass = 'wrong';
      // We need to temporarily add the wrong class
      const key = `cells[${index}].wrong`;
      this.setData({
        [key]: true
      });
      // Remove wrong class after 300ms
      if (this.data._wrongTimeout) {
        clearTimeout(this.data._wrongTimeout);
      }
      this.data._wrongTimeout = setTimeout(() => {
        const clearKey = `cells[${index}].wrong`;
        this.setData({
          [clearKey]: false
        });
        this.data._wrongTimeout = null;
      }, 300);
    }
  },

  // ---------- Modal ----------

  showNameModal() {
    this.setData({
      showModal: true,
      playerName: '',
      finalTime: game.formatTime(this.data._elapsed)
    });
  },

  hideModal() {
    this.setData({
      showModal: false
    });
  },

  onNameInput(e) {
    this.setData({
      playerName: e.detail.value
    });
  },

  saveScore() {
    const name = this.data.playerName.trim() || '匿名玩家';
    api.saveHighscore(name, this.data._elapsed, this.data.gridSize, this.data.mode)
      .then(() => {
        this.hideModal();
        this.resetGame();
        this.loadHighscores();
      });
  },

  skipScore() {
    this.hideModal();
    this.resetGame();
  },

  // ---------- High Scores ----------

  loadHighscores() {
    api.getHighscores().then((scores) => {
      if (!scores) scores = [];
      const formatted = scores.map((s) => ({
        ...s,
        timeString: game.formatTime(s.time)
      }));
      this.setData({
        highScores: formatted
      });
    });
  },

  clearScores() {
    tt.showModal({
      title: '清除记录',
      content: '确定要清除所有成绩记录吗？',
      success: (res) => {
        if (res.confirm) {
          api.clearHighscores().then(() => {
            this.loadHighscores();
          });
        }
      }
    });
  },

  // ---------- Reset ----------

  resetGame() {
    this.stopTimer();
    this.setData({
      gameStarted: false,
      isFinished: false,
      nextTarget: '-',
      timer: '0.0秒',
      cells: [],
      currentIndex: 0
    });
    this.data._values = [];
    this.data._elapsed = 0;
    this.data._startTime = null;
  }
});
