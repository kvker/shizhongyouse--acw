# 风格与组织约定

以下约定来自当前工作区脚手架；无证据的领域规则不在此臆造。

## 代码与文件组织

- TypeScript 严格模式（`strict: true`），`moduleResolution: bundler`，`verbatimModuleSyntax: true`。
- 构建使用 Vite，`base: './'`，资源路径保持相对。
- 测试与源码同目录 `*.test.ts`，使用 Vitest。
- 文档、注释以中文为主；标识符、命令与外部 API 保留英文。

## 工具与依赖

- 本机在境内网络，npm 安装使用 `--registry=https://registry.npmmirror.com`。
- 竖屏移动端优先：视口禁止缩放，`touch-action: none`，安全区适配，交互围绕触摸设计。
- 命令、脚本或配置变化时同步更新 `projects/game/AGENTS.md` 与 `background/workspaces.md`。
