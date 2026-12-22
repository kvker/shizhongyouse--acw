# 前端执行摘要：M1 题库 + M2 H5 v1 + M3 GitHub Pages（2026-12-22）

## 产出

- 题库（M1）：`projects/game/src/data/colors.poem.json`（384 全量）、`projects/game/src/data/v1.questions.json`（首版精选 82 题）；生成脚本 `projects/game/scripts/build-bank.mjs` + 人工名单 `scripts/curated.mjs`。命令 `npm run data:build` 可复现。
  - 字段白名单 11 个：`id name hex rgb 节气 poem author poemSource difficulty clue distractors`；脚本不读 `书籍释义`/`书页`，产物不含（`bank.test.ts` 断言 + 产物 grep 验证）。
  - 难度：入门 353 / 进阶 31（全量）；首版 82 题 = 入门 72 + 进阶 10，覆盖 8 个色系。
  - 干扰项：同色系（CIELAB 8 系）、ΔE00 ∈ [16,46]、四块两两 ΔE00 ≥ 12（紫色系 8 道兜底 ≥ 17）、不撞名/不入诗；仅紫色系兜底用了 5 个只带 RGB/CMYK 读法标记的色。
  - 首版口径按 D4：只用无数据标记 261 条、去标点 ≤20 字；clue 全部手写，不含自己的色名。
- 游戏（M2）：`projects/game/` Vite + TS strict + Vitest；Canvas 2D 720×1560 设计坐标（宽随比例 640–1040 自适应）；首页 → 读诗/四色块 → 揭晓（色名/hex/RGB/节气/提示）→ 5 题结算（评语称号 + 本局色卡）→ 竖版分享卡 720×1280（PNG 浮层，可保存/截图）；本地最高分 + 已见色卡（localStorage `shizhongyouse.progress.v1`，不可用或抛错降级内存态）；`?seed=` 固定种子。
- 字体：Noto Serif SC（思源宋体，SIL OFL 1.1）子集 `.ttf` 400/600/700，约 599 KiB/字重，`scripts/subset-font.py` 可重生；许可证 `src/assets/fonts/OFL.txt`。
- 来源声明：`色值/色名来源：zhongguose 与《中国传统色：故宫里的色彩美学》整理`（与简介同措辞；产物 grep 命中 1 次）。
- 发布（M3）：`.github/workflows/pages.yml`（push main / 手动触发 → `npm ci && npm run check` → 部署 `projects/game/dist`）；Pages 已启用（build_type=workflow）；run 51033069894 成功；<https://kvker.github.io/shizhongyouse--acw/> 已上线（200，真机视口验证主页与首题，字体 loaded）。

## 验证证据

- `npm run check`：typecheck 通过、Vitest 4 文件 28 测试全过、vite build 成功。
- 产物核对（dist）：`书籍释义|书页` 0 命中；`https?://` 0 命中（无外链）；`*.woff2` 0 个；共有 index.html + 1 CSS + 1 JS + 3 TTF。
- 视觉/交互（ego-browser，CDP 手机视口）：390×844 完整流程（首页→5 题→5/5 结算→分享卡→关闭→再来一局→刷新后存档保留）；360×640 与 430×932 首页/题目/揭晓均不溢出；桌面 1621×915 居中留白；0/5 与 3/5 评语、错选的 ✕/正确答案金框与 ✓ 徽记正常；「回到首页」正常。
- 存档：`storage.test.ts` 覆盖 null / getItem 抛错 / setItem 抛错（探针与运行中）/ probe 抛错 / 损坏 JSON。

## 偏离与待办

- 抖音小站子工程 `projects/game/douyin/` 留待 M4（发布负责人配合校验/打包/投稿）；本地预览脚本端口仍为脚手架默认 4173（本机与 BB 预览端口冲突时用 `--port 4190`）。
- 全量 384 题尚未进入游戏（首版只用 82 题；字体子集也只覆盖 82 题用字，开放全量时需 `--all-bank` 重跑字体子集）。
- 截图证据在本机临时目录 `/private/var/folders/.../T/opencode/shots/`（未入仓库）。
