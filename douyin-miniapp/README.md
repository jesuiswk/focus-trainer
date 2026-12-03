# 🎯 专注力训练 - 抖音小程序

这是一个专注力训练游戏的抖音小程序版本。

## 项目结构

```
douyin-miniapp/
├── app.js           # 应用入口 - 生命周期与全局数据
├── app.json         # 应用配置 - 页面、窗口设置
├── app.ttss         # 全局样式
├── pages/
│   └── index/
│       ├── index.js     # 页面逻辑（游戏控制器）
│       ├── index.ttml   # 页面模板（替代 HTML）
│       ├── index.ttss   # 页面样式（替代 CSS）
│       └── index.json   # 页面配置
└── utils/
    ├── api.js       # API 通信与本地存储（成绩记录）
    └── game.js      # 游戏逻辑（洗牌、网格生成等）
```

## 如何部署

1. **安装抖音开发者工具** [developer.open-douyin.com](https://developer.open-douyin.com/)
2. 打开工具，创建新小程序项目
3. **在抖音开放平台注册小程序**，获取 AppID
4. 选择 `douyin-miniapp/` 目录作为项目根目录
5. 配置已注册小程序的 AppID
6. 在模拟器中测试，然后上传审核

## 规则说明

- **数字模式**：按 1, 2, 3, 4... 的顺序依次点击网格中的数字
- **字母模式**：按 A, B, C, D... 的顺序依次点击网格中的字母
- 用时越短，排名越高！

## 注意事项

- 成绩系统通过 `tt.request()` 与后端 API 通信
- 如果后端不可用，会自动回退到本地存储（`tt.setStorageSync`）
- 如需启用云端保存，需部署后端服务器并在抖音小程序管理后台配置 `request` 域名
