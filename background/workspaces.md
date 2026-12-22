# 工作单元清单

## game

- **路径**：`projects/game`
- **类型**：竖屏 H5 小游戏（Vite + TypeScript strict + Vitest；移动端优先；无后端）
- **内容**：
  - `index.html`：竖屏入口（viewport 禁止缩放、`viewport-fit=cover`，标题「诗中有色」）。
  - `src/main.ts`：入口，渲染占位页；`src/app.ts`：`APP_TITLE`；`src/style.css`：移动端基础样式与安全区。
  - `src/app.test.ts`：Vitest 冒烟测试。
  - `vite.config.ts`、`tsconfig.json`、`package.json`：项目配置；`AGENTS.md`、`README.md`：工作单元约定与说明。
- **可执行动作**（来自 `package.json`，详见 `.agents/recipes.json`）：`npm run dev` / `build` / `preview` / `test` / `typecheck` / `check`（依赖尚未安装）。
- **后续**：抖音小站子工程计划放在 `projects/game/douyin/`（尚未创建）；草案见 `background/project-brief-draft.md`，源数据见 `background/zhongguose.union.json`。
- **来源**：`projects/game/package.json`、`projects/game/README.md`、`.agents/recipes.json`、`background/project-brief-draft.md`。
