# 诗中有色（shizhongyouse）

竖屏 H5 游戏，移动端优先，只做抖音小站；子工程预留在 `douyin/`。项目草案（`background/project-brief-draft.md`）与源数据（`background/zhongguose.union.json`）已由 @百科全书 放入工作区。

## 快速开始

```bash
npm install --registry=https://registry.npmmirror.com
npm run dev
```

## 目录

- `index.html` — 竖屏入口
- `src/main.ts` — 入口，渲染占位页
- `src/app.ts` — 应用常量（`APP_TITLE`）
- `src/style.css` — 移动端基础样式与安全区
- `src/app.test.ts` — Vitest 冒烟测试
- `AGENTS.md` — 工作单元约定与命令

## 脚本

`dev` / `build` / `preview` / `test` / `typecheck` / `check`

## 待确认

- 玩法与美术风格（以项目草案为准）
- 是否引入渲染库（Three.js / PixiJS / Canvas 2D）
- 抖音小站接入方式与发布流程
