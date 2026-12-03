// 专注力训练 - 抖音小程序
App({
  onLaunch() {
    // Initialize app data
    this.globalData = {
      highScores: [],
      serverBase: '/api'  // Will use cloud/backend API if available
    };
    
    // Load scores from local storage
    try {
      const scores = tt.getStorageSync('focusTrainerHighscores');
      if (scores) {
        this.globalData.highScores = scores;
      }
    } catch (e) {
      console.error('Failed to load scores:', e);
    }
  },

  globalData: {
    highScores: [],
    serverBase: '/api'
  },

  // Save scores helper
  saveScoresToStorage(scores) {
    try {
      tt.setStorageSync('focusTrainerHighscores', scores);
    } catch (e) {
      console.error('Failed to save scores:', e);
    }
  }
});
