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

---

# 抖音小站子工程适配（M4 前端部分，2026-12-22）

- 代码：`projects/game/douyin/`（源：`src/main.ts`、`src/scenes/feed.ts`、`src/scenes/detail.ts`、`src/shared/{host,session,layout}.ts`、SDK/pointer-coordinates/`.dy` 来自官方模板）→ `npm run build:douyin` 输出 `projects/game/dist-douyin/`（已入库）。
- 适配说明、固定种子确定性流程（Feed 轮播与每局题目/选项顺序）、各状态可见文案清单、模拟器 `canvas_point` 坐标表：`projects/game/douyin/README.md`。
- 要点：Feed/详情两场景拆分；Feed 仅独立单击（点色块即时揭晓 + 换一题）；详情全画布内完成 封面→5 题→结算→竖版分享卡（无 DOM 浮层，分享卡不下载）；`dy.watchSafeArea`→`box`（safeArea 减 avoidAreas）+ 保守兜底；`dy.onLifecycleChange` 单入口；`dy.deferFeedReady()`；FontFace 三字重 ttf（共享根工程子集，缺 `✕` 改矢量笔画）；localStorage 存档 + 内存降级。
- 验证（开发阶段，无头模拟器）：
  - `check dist-douyin --json`：ok，errors 0，warnings 5 条（均为 SDK 适配层 `api.*`；模板同样）。
  - `selftest --actions dev-A.json --dpr both`（12 步：详情全对 5 题→结算→生成分享卡→返回结算）：startup/round_trip/actions 全 passed，DPR1/2 全通过；`dev-B.json`/`dev-C.json`（再来一局、4/5 结算、回到首页、封面开始、答错揭晓）DPR1 全通过；`--scene detail` 冷启动通过。
  - `pack dist-douyin --json`：ZIP 1,322,560 B、14 条目、sha256 `9963859bca4a48ded7e4ca8ca5bdd4af6ddfb88d8cfe468a9474145caaf2a050`；无 .woff2/.webp/.ogg；产物 JS 非 ASCII 被 CLI 转义为 \uXXXX（运行显示正常，来源声明在 dist-douyin/chunks/session-*.js 与 scenes/detail.js 中可 grep）。
  - H5 同步改动（theme 字体族覆盖、paperTexture 去渐变、来源声明折行 helper）已过 `npm run check`，push 后 GitHub Pages 重新部署成功（run 51038276854 success）。
- 待发布负责人：用 PNG target 正式用例跑完整 `--dpr both` + `--scene detail`（我的 actions 用的是 canvas_point，仅开发自测），然后 pack / upload / 投稿材料。真机未验证项：真实 safeArea/avoidAreas、主按钮展示时机、端内帧率/首屏耗时、安卓字体渲染。
