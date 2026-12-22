# projects/game 工作单元说明

「诗中有色」—— 看一句中国古诗，从四个色块里猜出对应的中国传统色；竖屏 H5 游戏，移动端优先，只做抖音小站。项目草案见 `background/project-brief-draft.md`，源数据见 `background/zhongguose.union.json`；当前已实现 H5 v1（题库 + Canvas 2D 游戏 + GitHub Pages 发布）与抖音小站子工程 `douyin/`（构建到 `dist-douyin/`，适配说明见 `douyin/README.md`）。

## 目录约定

```text
projects/game/
├── index.html              # 竖屏入口（viewport 禁止缩放、viewport-fit=cover、分享卡浮层 DOM）
├── src/
│   ├── main.ts             # 入口：等字体就绪、创建 GameApp、接分享浮层
│   ├── app.ts              # APP_TITLE 等常量
│   ├── style.css           # @font-face（本地 ttf）、安全区、浮层样式
│   ├── assets/fonts/       # Noto Serif SC 子集 ttf（400/600/700）+ OFL.txt
│   ├── data/               # colors.poem.json（384 全量）、v1.questions.json（首版 82 题）+ bank.test.ts
│   ├── game/               # logic.ts（纯逻辑）+ app.ts（Canvas 2D 场景/输入）+ share-card.ts + 测试
│   ├── lib/                # color.ts（Lab/CIEDE2000）、storage.ts（localStorage+内存降级）+ 测试
│   └── ui/                 # theme.ts（配色/坐标）、draw.ts（绘制工具）
├── scripts/
│   ├── build-bank.mjs      # 题库生成（字段白名单 / 难度 / clue / 干扰项）
│   ├── curated.mjs         # 首版 82 题人工名单 + 手写 clue
│   └── subset-font.py      # Noto Serif SC 子集化（fonttools）
├── package.json            # 脚本与依赖
├── tsconfig.json           # TypeScript strict
└── vite.config.ts          # Vite（base './'）+ Vitest
```

- 抖音小站子工程在 `projects/game/douyin/`（源）→ `npm run build:douyin` 输出 `projects/game/dist-douyin/`（`check / selftest / pack` 的输入）；详见 `douyin/README.md`。
- 本目录只放交付物与强相关技术文档（README/AGENTS）；计划、需求、评审、进度写在 ACW `artifacts/`。

## 技术栈与关键决策（2026-12-22，负责人拍板）

- 构建：Vite 8（`base: './'`，产物相对路径），TypeScript 7 `strict: true`，Vitest 5。
- 渲染：纯 Canvas 2D，无 PixiJS/Three 等重依赖；设计坐标高 1560、宽随屏幕比例 640–1040 自适应，安全区由 `#app` padding `env(safe-area-inset-*)` 处理。
- 色块：首版按草案主流程「纯色块，不先显示色名」，选中后揭晓色名与色值（D1）。
- 存档：只用 `localStorage`（`shizhongyouse.progress.v1`）记录最高分 + 已见色卡；存储层异常封装，不可用/抛错时降级为内存态，不弹错、不影响继续玩。
- 无外链、无运行时网络请求；字体为本地 `.ttf` 子集（抖音禁 `.woff2`）。
- 题目来源：只用 `src/data/v1.questions.json`（首版精选 82 题）；全量 384 在 `colors.poem.json`（供干扰项查色值与后续扩展）。

## 常用命令

```bash
cd projects/game
npm install                 # 境内慢可换 --registry=https://registry.npmjs.org
npm run dev                 # 本地开发（127.0.0.1:5173）
npm run typecheck
npm run test
npm run build               # 类型检查 + vite build -> dist/
npm run check               # typecheck + test + build
npm run preview             # 预览构建（127.0.0.1:4173）
npm run data:build          # 重新生成 src/data/colors.poem.json 与 v1.questions.json（可加 -- --analyze）
npm run check:douyin        # 抖音小站子工程：tsc -p tsconfig.douyin.json + vite 多入口打包 → dist-douyin/
```

- 抖音小站（`douyin/src/main.ts`）：`dy.watchSafeArea` 取 `safeArea/avoidAreas` 算 `box`；场景在虚拟画布（Feed 440×830、详情 440×930）里布局并等比放进 `box`；生命周期只用 `dy.onLifecycleChange`；`dy.deferFeedReady()` 首帧可玩后调用；字体 `FontFace`（`ShiZhongSerif` 400/600/700，回退 `dy.loadFont`）；存档用同一份 `src/lib/storage.ts`（localStorage + 内存降级，`h5.local-storage` 提醒为预期）。固定种子 `FIXED_SEED='shizhongyouse-v1'`，各路径题目顺序见 `douyin/README.md`。

- 字体子集：`python3 scripts/subset-font.py <NotoSerifSC 源字体目录>`（需 `fonttools`；扫描 `src/` 与 `douyin/src/` 的用字，改了文案或数据后重跑并重新构建 H5 与 douyin；字体缺 `✕` 字形，douyin 用矢量笔画）。
- 调试：URL 加 `?seed=xxx` 可复现一局；`window.__szys` 暴露 `GameApp` 实例（供自动化验证）。
- 发布：推 `main` 后 GitHub Actions（`.github/workflows/pages.yml`）自动 `npm ci && npm run check` 并部署 `projects/game/dist` 到 GitHub Pages。

## 约定

- 移动端竖屏优先：视口禁止缩放、`touch-action: none`、安全区适配。
- 题库产物字段白名单：`id name hex rgb 节气 poem author poemSource difficulty clue distractors`；**严禁** `渊源.书籍释义`、`渊源.书页` 进入数据、界面与产物。
- 界面来源声明措辞固定：`色值/色名来源：zhongguose 与《中国传统色：故宫里的色彩美学》整理`（与投稿简介一致，发布前 grep 产物核对）。
- 不复制外部作品素材或代码；素材来源需登记（字体：Noto Serif SC / SIL OFL 1.1，见 `src/assets/fonts/OFL.txt`）。
- 命令、脚本或配置变化时同步更新本文件与 ACW `background/workspaces.md`（经 `$an-refresh`）。
