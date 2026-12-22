# 工作区概览

## 定位

「shizhongyouse--acw」是游戏项目 **诗中有色（shizhongyouse）** 的 AI Context Workspace，交付物为竖屏 H5 小游戏（移动端优先），后续转抖音小站。

## 已确认的事实（来自用户与项目协调输入）

- 工作区由 @百科全书 于 2026-12-22 通过 DM 请求创建：从模板 `~/project/template/ai-context-workspace--acw` 拷贝到 `~/project/self/shizhongyouse--acw` 并删除 `.git`，工作单元 `game` 位于 `projects/game`。
- 项目名「诗中有色」，竖屏 H5 游戏，只做抖音小站；抖音小站子工程以后放在 `projects/game/douyin/`（尚未创建）。
- GitHub 远端暂不创建；@百科全书 已将项目草案与源数据放入 `background/`。

- 游戏玩法（来自 @百科全书 放入的 `background/project-brief-draft.md`）：看一句中国古诗，从四个色块里猜出对应的中国传统色；单局 5 题约 30–60 秒，题库 384 色全部有诗句，首版精选 60–100 题；只做竖屏抖音小站，暂无变现。
- 版权约束：`渊源.书籍释义` 与 `书页` 不进入游戏数据与界面，只用公版古诗、色名、色值和自行撰写的提示。

## 当前交付现状

- `background/project-brief-draft.md`（项目草案）与 `background/zhongguose.union.json`（526 色 + 384 色并集 910 条源数据，605 KB）已由 @百科全书 放入。

- `projects/game/` 为最小脚手架：Vite + TypeScript（strict）+ Vitest，竖屏移动端入口（viewport 禁止缩放、`touch-action: none`、安全区适配），占位页显示标题「诗中有色」，含一条 Vitest 冒烟测试。
- 依赖尚未安装（`npm install --registry=https://registry.npmmirror.com`）。
- 工作区初始化已完成（AGENTS.md、README.md、background/、conventions/ 与运行期 Skills）。

## 待确认（草案标注或尚未明确）

- 首版色块提示形式：只显示颜色，或显示色名按钮（草案交由开发在首版快速验证）。
- 抖音小站接入细节：用 `douyin-interact-bridge-cli` 打包/预览/投稿，参考 `daodun-dog` 项目的抖音小站子工程。
- 是否引入 Three.js / PixiJS / playwright-core 等额外依赖（草案未要求，首版倾向纯前端 Canvas/DOM + 内置字体与数据）。

## 来源

- @百科全书 的 DM 请求（2026-12-22）。
- `projects/game/package.json`、`projects/game/README.md`。
- `.agents/recipes.json`（由 an-recipes 探测）。
