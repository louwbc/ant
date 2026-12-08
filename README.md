# 蚂蚁大战 · 微信小游戏

用信息素指挥蚁群，在手机上完成一场 3 分钟的蚁巢攻防关卡。

> 当前状态：**M2.5 控制与节奏完成** —— 暂停/静音、金线进攻/蓝线召回、波次预警。

![M2.2 第 2 关战斗](docs/mockup/level2.png)

---

## 快速开始

需要 Node **24**。

```bash
npm install
npm run dev        # 浏览器预览：http://localhost:5173
npm test           # 单元测试（TDD）
npm run build:wx   # 构建微信小游戏到 dist-wx/
```

**浏览器试玩第 1 关**：打开 `http://localhost:5173/`，画线到食物堆，点右下角孵工蚁，90 秒内采集 200 食物。

调试参数：`?demo=1` 自动画线；`?demo=1&ff=30` 再快进 30 秒。

**微信开发者工具**：构建后，用「小游戏」项目打开 `dist-wx/` 目录。`appid` 默认是 `touristappid`（游客模式），发布前替换成自己的 AppID。

---

## 目录结构

```
src/
├── core/               # 纯逻辑，无 DOM / wx，全部可单测
│   ├── rng.ts          # 确定性随机
│   ├── trail.ts        # 信息素方向场
│   └── world.ts        # 蚂蚁 + 路线 + 主循环
├── render/             # Canvas2D 渲染（浏览器 / 微信通用）
├── platform/           # 平台适配：web.ts / wx.ts
├── app.ts              # 固定步长游戏循环 + 输入
├── entry-web.ts
└── entry-wx.ts
wechat/                 # game.json / project.config.json
scripts/build-wx.mjs    # esbuild 打包成 game.js
docs/                   # 技术选型与路线图
```

---

## 技术选型

**原生 Canvas2D + TypeScript**，不引入游戏引擎：

- 玩法是自研蚁群模拟，不需要编辑器或场景系统
- 主包限制 4MB（[微信官方文档](https://developers.weixin.qq.com/minigame/dev/guide/base-ability/subPackage/useSubPackage.html)），零引擎依赖体积最小
- 核心逻辑与渲染/平台解耦，TDD 和浏览器预览都简单

详细对比见 [技术选型](docs/00-技术选型.md)，后续步骤见 [路线图](docs/01-路线图.md)。

---

## 控制

| 线 | 颜色 | 作用 |
|---|---|---|
| 采集线 | 青色 | 工蚁去食物堆 |
| 进攻线 | 金色 | 全线士兵出击，新孵的兵也会自动加入，直到召回 |
| 召回线 | 蓝色 | 取消出击，士兵回巢 |

右上角暂停键：继续 / 重开本关 / 音效开关。

![暂停菜单](docs/mockup/pause.png)

## 测试

CI（GitHub Actions）会跑：`typecheck` → `test` → `web`/`wx` 双端构建。


```bash
npm test
npm run typecheck
```

规则：**先写失败测试，再写实现**；`src/core` 禁止依赖 `document` / `wx` / `Math.random`。
