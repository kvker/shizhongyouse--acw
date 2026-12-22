# projects/game 工作单元说明

「诗中有色」—— 看一句中国古诗，从四个色块里猜出对应的中国传统色；竖屏 H5 游戏，移动端优先，只做抖音小站。项目草案见 `background/project-brief-draft.md`，源数据见 `background/zhongguose.union.json`；当前为脚手架占位，具体玩法实现与平台接入待确认。

## 目录约定

```text
projects/game/
├── index.html          # 竖屏入口（viewport 禁止缩放、viewport-fit=cover）
├── src/                # 游戏源码（main.ts 入口、app.ts、style.css、*.test.ts）
├── package.json        # 脚本与依赖
├── tsconfig.json       # TypeScript strict
└── vite.config.ts      # Vite + Vitest 配置
```

- 抖音小站子工程以后放在 `projects/game/douyin/`（尚未创建）。
- 本目录只放交付物与强相关技术文档（README/AGENTS）；计划、需求、评审、进度写在 ACW `artifacts/`。

## 技术栈（脚手架默认，待草案确认）

- 构建：Vite（`base: './'`，产物资源使用相对路径）
- 语言：TypeScript（`strict: true`），`moduleResolution: bundler`
- 测试：Vitest，源码同目录 `*.test.ts`
- 依赖尚未安装：`npm install --registry=https://registry.npmmirror.com`（本机在境内网络）

## 常用命令

```bash
npm run dev          # 本地开发（127.0.0.1:5173）
npm run typecheck
npm run test
npm run build        # 类型检查 + vite build -> dist/
npm run check        # typecheck + test + build
npm run preview      # 预览构建（127.0.0.1:4173）
```

## 约定

- 移动端竖屏优先：视口禁止缩放、`touch-action: none`、安全区适配。
- 不复制外部作品素材或代码；素材来源需登记。
- 命令、脚本或配置变化时同步更新本文件与 ACW `background/workspaces.md`。
