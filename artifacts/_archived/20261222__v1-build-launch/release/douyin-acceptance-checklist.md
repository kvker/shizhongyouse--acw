# 抖音小站适配验收清单（诗中有色 v1）

> 归属：M4 / Raft #shizhongyouse:#3。依据：`~/.agents/skills/douyin-interact-bridge-skill`（SKILL.md、references/container.md、checklist.md、preview-selftest.md、resources.md），CLI `douyin-interact-bridge-cli` 1.2.0（SDK 3.0.0）。
> 验收结论以**当前待上传产物的完整无头自检报告**为准，不以手动试玩代替。

## 验收记录（2026-12-22 四次验收：v0.0.4 Feed 色卡换色 + 随机化，当前有效版本）

> 变更：Raft #shizhongyouse:#8 + #9（commit `124d719`，只动 `projects/game/douyin/`，H5 未动）：Feed 重做为「一排 5 个静态色卡 + 单击整屏铺色 + 色名/色值/公版诗句，白字深色描边标题」；Feed 可达区以整屏水平中线对称、右侧仍不越过 box.right 避让平台互动列；删掉固定 seed，模块加载用 `crypto.getRandomValues`（退化时间+Math.random）生成会话随机种子，Feed 色卡组、详情每局/再来一局/封面开始都随机、同局不重复。以下为**当前上传/投稿应使用的版本**。

- 产物：`projects/game/dist-douyin/`（commit `124d719`）→ ZIP `projects/game/release/shizhongyouse-douyin-v1.zip`（1,323,206 B，14 条目，sha256 `5c9330e2f5c701058fb60a2a63a2b2d50e5805a9c795d594e3d1abd2737e5195`）。
- `check dist-douyin --json`：`ok: true`、errors 0；warnings 5（均 SDK 层：api.escape×3、api.ignored、api.runtime-filtered）。`check <zip> --json`：`ok: true`、errors 0；warnings 6（同上 5 条 + perf.three-lifecycle-pause-no-resume，SDK 文件误报）；代码 sha256 `d5227070…d14a`。`check-canvas2d.py <zip>`：`ok: true`、errors 0（扫描 7 个源文件）。
- 用例：`feed-actions.json` 重写为 3 步色卡单击（色卡 0 / 1 / 4，`canvas_point` y=0.6869）+ `region_change`（整屏中部 x0.08 y0.18 w0.84 h0.45，min_fraction 0.12）；`detail-5of5-share`、`detail-replay`、`detail-wrong-home` 沿用（随机后点固定色块可能对也可能错，流程断言仍成立）。
- 完整无头自检（`verify-canvas2d-report.py capture`，对当前 ZIP）：`actions-1..4`（DPR1/2 合计 6 + 24 + 24 + 24 步）全 passed；`detail-cold` passed；各报告 `report.errors: []`、`screen_painted: true`、`first_playable_frame_ms` 47–61、`scene_7001_mode: explicit / count 1`、`non_black_ratio: 1`、`luma_std` 34–55.8。取证目录：`~/Downloads/shizhongyouse-douyin-evidence-v4/`（`capture.json` checks 全部 0，`reused: {}` 全新运行）。
- 随机性证据：4 次全新会话的 `dpr-1-feed-init` 截图 md5 各不相同（`2efdb14c…` / `4ed98933…` / `eb4f12fe…` / `4705b456…`），色卡组各异；各会话详情第 1 题不同（如 actions-2「小抹淡随寒露立…」、actions-1 其它题）；`detail-cold` 封面与题目为独立随机。
- 视觉核对（DPR2）：Feed 首屏宣纸底 + 白字深描边标题 + 5 色卡居中（不压右侧互动列）；点色卡后整屏铺色，色名/`#HEX · RGB`/公版诗句/出处清晰（深底「丹秫」、浅底黄绿均目检可读）；详情揭晓留边、结算字号缩小无重叠；分享卡完整。`projects/game/store/douyin/screenshots/` 已用 v4 证据重生成：`01-feed-start` `02-feed-color` `03-detail-q1-reveal` `04-detail-settlement` `05-detail-share-card` `06-detail-cover` `07-detail-settlement-home`（旧名 02-feed-reveal / 04-detail-settlement-5of5 / 07-detail-settlement-4of5 已删）。
- 上传播放：见 `submission-materials-checklist.md` §5.1（version **0.0.4**，**2026-12-22 20:22:37 CST 已投稿**，publish_status 2）。
- 仍未验证（真机/宿主项）：真实 `safeArea`/`avoidAreas`、平台主按钮展示时机、端内帧率与首屏耗时、安卓真机字体渲染、真机振动。

## 验收记录（2026-12-22 三次验收：真机反馈视觉调整后，当前有效版本）

> 修复：Raft #shizhongyouse:#7（commit `dedf744`，真机反馈 1–3：Feed 画布纵向 830→768 放大居中/减留白、详情揭晓色名/色值/提示收窄留边、结算页字号整体缩一档；只动 `projects/game/douyin/`，H5 未动）。以下为**当前上传/投稿应使用的版本**；下方记录保留作历史。

- 产物：`projects/game/dist-douyin/`（commit `dedf744`）→ ZIP `projects/game/release/shizhongyouse-douyin-v1.zip`（1,323,020 B，14 条目，sha256 `4291da16a421505e833fbe4f81cb332da3274f936862db56e5cc0e370f6f76fa`）。
- `check dist-douyin --json`：`ok: true`、errors 0；warnings 5（均 SDK 层：api.escape×3、api.ignored、api.runtime-filtered）。`check <zip> --json`：`ok: true`、errors 0；warnings 6（同上 5 条 + perf.three-lifecycle-pause-no-resume，SDK 文件误报）。`check-canvas2d.py <zip>`：`ok: true`、errors 0（扫描 7 个源文件，entries game.js / detail/game.js）。
- 完整无头自检（`verify-canvas2d-report.py capture`，对当前 ZIP）：`actions-1..4`（3 + 12 + 12 + 12 步）DPR 1/2 全 passed；`detail-cold` passed；各报告 `report.errors: []`、`screen_painted: true`、`first_playable_frame_ms` 48–51、`scene_7001_mode: explicit / count 1`、`non_black_ratio: 1`、`luma_std` 42.1–53.4。取证目录：`~/Downloads/shizhongyouse-douyin-evidence-v3/`（`capture.json` checks 全部 0，`reused: {}` 全新运行）。
- 视觉核对：模拟器截图（DPR2）——Feed 内容占宽约 91% 可用区、居中且底部留白收敛；详情揭晓「#F6BEC8 · RGB 246, 190, 200 · 惊蛰」与提示两行左右有留边；结算页「猜中 5 / 5」等字号收小、色卡行与按钮无重叠。`projects/game/store/douyin/screenshots/01..07` 已用 v3 证据（DPR2；封面用单独 DPR2 detail 冷启动）重生成。
- 上传播放：见 `submission-materials-checklist.md` §5.1（draft version **0.0.3**，未投稿）。
- 仍未验证（真机/宿主项）：真实 `safeArea`/`avoidAreas`、平台主按钮展示时机、端内帧率与首屏耗时、安卓真机字体渲染、真机振动。

## 验收记录（2026-12-22 二次验收：诗句排版修复后，当前有效版本）

> 修复：Raft #shizhongyouse:#5（commit `410362f`，保留原诗标点 + 各行左对齐，H5 与抖音版同步）。以下为**当前上传/投稿应使用的版本**；上一节记录保留作历史。

- 产物：`projects/game/dist-douyin/`（commit `410362f`）→ ZIP `projects/game/release/shizhongyouse-douyin-v1.zip`（1,322,975 B，14 条目，sha256 `eef4249fad0acdc3b312bcf1552b776da2795af8b6f2404bf3d96cc50ee63e53`）。
- `check dist-douyin --json`：`ok: true`、errors 0；warnings 5（均 SDK 层）。`check <zip> --json`：`ok: true`、errors 0；warnings 6（5 条 SDK `api.*` + `perf.three-lifecycle-pause-no-resume` 指向 SDK 文件，误报）。`check-canvas2d.py <zip>`：`ok: true`、errors 0。
- 完整无头自检（`verify-canvas2d-report.py capture`，对当前 ZIP）：`actions-1..4`（3 + 12 + 12 + 12 步）DPR 1/2 全 passed；`detail-cold` passed；各报告 `startup`/`round_trip` passed、`report.errors: []`、`screen_painted: true`、`first_playable_frame_ms` 64–86、`scene_7001_mode: explicit / count 1`。取证目录：`~/Downloads/shizhongyouse-douyin-evidence-v2/`（`capture.json` checks 全部 0，`reused: {}` 全新运行）。
- 视觉核对：详情第 1 题诗句两行左对齐且保留句号（「桃之夭夭，灼灼其华。/之子于归，宜其室家。」），封面页无溢出；截图 `projects/game/store/douyin/screenshots/01..07` 已用 v2 证据（DPR2）重生成。
- 上传播放：见 `submission-materials-checklist.md` §5.1。

## 验收记录（2026-12-22，最终产物）

- 产物：`projects/game/dist-douyin/`（commit `61e04c8`）→ 打包 `projects/game/release/shizhongyouse-douyin-v1.zip`（1,322,559 B，14 条目，sha256 `2b8a5e5e1b464d6452cd0baae088f470aee8ae0131acc058165cab932f5b4589`）。
- `douyin-interact-bridge-cli check dist-douyin --json`：`ok: true`、**errors 0**；warnings 5 条（`api.escape`×3、`api.ignored`、`api.runtime-filtered`，均在 SDK 适配层 `dy-web-chunks/`）。
- `check release/shizhongyouse-douyin-v1.zip --json`：`ok: true`、**errors 0**；warnings 6 条 = 上述 5 条 + `perf.three-lifecycle-pause-no-resume`（位于 SDK `dy-web-chunks/index.js`；本项目未用 Three.js，属 SDK 适配层误报）。
- `check-canvas2d.py <zip>`：`ok: true`、errors 0；扫描 7 个源文件，Use 均为 Canvas 2D API。
- 正式无头自检（`verify-canvas2d-report.py capture`，对最终 ZIP）：`actions-1..4` 四份用例（3 + 12 + 12 + 12 步，均 `canvas_point` + `region_change` 零裁图断言）**DPR 1 与 DPR 2 全部 passed**；`detail-cold`（`--scene detail`）passed；每份报告 `startup`/`round_trip` 均 passed、`report.errors: []`、`screen_painted: true`、`first_playable_frame_ms` 66–68、`scene_7001_mode: explicit`、`scene_7001_count: 1`、视觉门禁 `non_black_ratio: 1`、`luma_std` 42.1–54.3；报告兼容项为 SDK 层预期（`document.createElement().relList` filtered、`reportScene`/`setPreferredFramesPerSecond`/`feed.input` limited、`vibrateShort` ignored）。
  - 用例与覆盖：`feed-actions`（Feed 单击答错揭晓→换一题→单击答对）、`detail-5of5-share`（详情接 Feed 桃夭 5 题全对→5/5 结算→生成分享卡→返回结算）、`detail-replay`（5/5→再来一局→新一局第 1 题答对）、`detail-wrong-home`（第 1 题答错→4/5 结算→回到首页→封面「开始猜色」）。
  - 用例文件：`artifacts/20261222__v1-build-launch/release/selftest-actions/*.json`（`targets/` 保留参考裁图；实测 PNG 模板断言在 DPR 2 因抗锯齿差异不匹配，按 skill 推荐改用零裁图 `canvas_point` + 局部 `region_change`）。
  - 取证目录（工程外）：`~/Downloads/shizhongyouse-douyin-evidence-v1/`（`capture.json`、各 `actions-*.json`、`detail-cold.json`、`static-zip.json`、`check-zip.json`、131 个截图/证据文件）。
- ZIP 核对：无 `.woff2` / `.webp` / `.ogg` / `.wav`；无 `书籍释义` / `书页`（转义形式亦无）；`CREDIT_TEXT` = `色值/色名来源：zhongguose 与《中国传统色：故宫里的色彩美学》整理`（在 `dy-web-chunks/chunk-NYMEGWMR.js` 内为 `\uXXXX` 转义，解码后逐字一致；`dist-douyin/scenes/detail.js`、`chunks/session-*.js` 与 H5 `dist/assets/*.js` 同样含该声明）。
- 界面截图（取自取证证据，另存 `projects/game/store/douyin/screenshots/01..07`）：Feed 首屏/揭晓、详情第 1 题揭晓、5/5 结算、分享卡、封面、4/5 结算；目检无方框、无溢出、不压宿主组件。
- 仍未验证（真机/宿主项）：真实 `safeArea`/`avoidAreas`、平台主按钮展示时机、端内帧率与首屏耗时、安卓真机字体渲染、真机振动。
- 未执行：`upload` / `publish`（等 @zweizhao 确认投稿后执行；每个作品只投稿一次）。

## 0. 环境与授权现状（2026-12-22 核对）

- CLI：`/Users/zweizhao/.local/bin/douyin-interact-bridge-cli` 1.2.0（darwin/arm64），已登录 `https://creator.douyin.com`，`access_granted: true`，有效期至 2027-01-21（上传投稿不用重新授权；过期再按 skill 规则 8 `login` / `auth wait`）。
- 重核命令：`douyin-interact-bridge-cli auth status --require-access --json`（exit 0 且 `access_granted: true` 才继续）。
- 参考工程：`/Users/zweizhao/project/self/blade-bark--acw/projects/game/douyin/`（只借鉴结构，不照搬其 Three.js/音频部分；daodun-dog 此刻没有独立目录，blade-bark 即 daodun-dog）。

## 1. 建议子工程结构（`projects/game/douyin/`，与 H5 工程隔离）

```text
projects/game/douyin/            # 源目录（缺构建产物 main.js，check 输入用 dist-douyin/）
├── index.html                   # 竖屏入口，加载本地 SDK 与 main.js；lang="zh-CN"，title「诗中有色」
├── openplay.json                # { "detailEntry": "scenes/detail.js" }
├── douyin-interact-bridge-sdk.js  # 官方基础 SDK（从 `douyin-interact-bridge-cli template <空目录> --name 诗中有色 --json` 生成物复制）
├── scenes/feed.js               # Feed 场景（只放 Feed 布局/点按/画面）
├── scenes/detail.js             # 详情页场景（完整 5 题玩法 + 结算分享卡）
├── src/…（共享逻辑：题库、选色、揭晓、评分、绘制、font/存档封装）
├── fonts/*.ttf                  # 本地中文字体子集（禁用 .woff2）
└── assets/                      # 本地图/音（如无音频可不放；出图优先 png/jpg，禁 .webp）
projects/game/dist-douyin/       # 构建产物（check / selftest / pack / upload 的实际输入）
```

- 先跑一次 `douyin-interact-bridge-cli template <临时空目录> --name 诗中有色 --json` 当基线对照（参考模板即 Canvas 2D 写法：`pointer-coordinates.js`、`scenes/feed.js`、`scenes/detail.js`、`cloud-progress.js`）。
- 前端开发负责 `projects/game/douyin/` 适配 + 构建；我负责按本清单逐项验收、跑 CLI、上传与投稿材料。

## 2. 适配验收清单（逐项打勾，附证据）

### A. 场景拆分与 Feed（容器硬规则）

- [ ] 竖屏；设计坐标 720×1560；`index.html` / `openplay.json` 方向 `portrait` 或省略。
- [ ] Feed 与详情页拆成两个文件：`scenes/feed.js`、`scenes/detail.js`；共享规则/画法放共享模块，不在一个文件里 `if` 分两套；Feed 开局不加载详情场景。
- [ ] Feed 只响应**独立单击**；无双击、快速连击、拖动、滑动、长按的专属动作或连击奖励（Feed 里可做：点色块即时揭晓色名/进入下一题之类的单击预览，不接完整局）。
- [ ] Feed 无业务弹窗、Toast、Tips、二级面板、底栏、Tab 栏；结果与反馈画在画面里。
- [ ] 进入详情只用平台主按钮（宿主提供，不在 Canvas 自绘「进入详情」入口）；Feed 内互动按钮不与主按钮视觉同级、不兼做主入口。
- [ ] 从 Feed 进入详情保留进度；从详情可回 Feed，回 Feed 恢复点按。
- [ ] 同步初始化时调用 `const ready = dy.deferFeedReady();`，首屏画好且点按可用后调用 Ready。

### B. 详情页

- [ ] 完整一局：读诗 → 四选一色块 → 揭晓色名/色值 → 下一题 → 5 题结算（猜中 x/5 + 评语 + 色卡缩略图 + 竖版分享卡）。
- [ ] 独立详情冷启动：不依赖 Feed 初始化，从详情直接开局可玩。
- [ ] 仅从安全区内的点按操作即可完成整局；若加拖动/滑动，仅详情页安全区内开放，Feed 不受影响。
- [ ] 无自由文本输入（无输入框、无自绘键盘、无粘贴）。
- [ ] 结算分享卡在 720×1560 内完整不裁切；「再来一局」不刷新即可重开。

### C. 点按、坐标与字号

- [ ] 所有可点区域 ≥ 88×88 设计像素；相邻可点项不挤在一起（四个色块、下一题/再来一局）。
- [ ] 用模板的 `pointer-coordinates.js` 换算点按（canvas 像素与显示宽高配对），绘制与命中同一套坐标；双 DPR 测试都能点中。
- [ ] 正文 ≥ 28，按钮/标题 ≥ 36（设计尺寸）；文字无方框、无溢出、无裁切（重点：古诗正文、色名、作者/出处、评语、分享卡）。

### D. 安全区、生命周期、首屏就绪

- [ ] `dy.watchSafeArea(listener)` 取 `safeArea` / `avoidAreas`，并随快照变化重排 UI 与命中区；无宿主快照时用保守留边。
- [ ] 生命周期只用 `dy.onLifecycleChange(fn)` 单一入口处理 `hide` / `show` / `scene`；切后台再回来不乱（无计时突跳/连点）。
- [ ] 首屏就绪：模拟器报告 `scene_7001_mode: explicit`、`first_playable_frame_ms` 记录在案，Feed 首帧出画且可点。
- [ ] SDK 调用失败/未实现时照常可玩（如模拟器没实现云档接口）。

### E. 字体、离线与资源

- [ ] 中文字体随包内置 `.ttf`（子集），**ZIP 内无 `.woff2` 文件或引用**；更新 `FontFace` / `dy.loadFont()` 路径；保留字体许可证。
- [ ] 无外链、无运行时网络请求（无 CDN、外链字体、统计/第三方 SDK、`window.open`/`location.href` 外跳）。
- [ ] 若加音效：只用包内 44.1 kHz MP3，首次点按后才播，不用运行时 WebAudio 合成/滤波（否则 `common.runtime-audio` 阻断）；首版可无音效。
- [ ] 图片全部 `.png`/`.jpg`（禁 `.webp`）；音频无 `.ogg`、`.wav` 不入包。
- [ ] 题库数据内置：无 `渊源.书籍释义`、无 `书页` 字段（含产物与界面）；界面来源声明与简介**同一书名、同一措辞**：「色值/色名来源：zhongguose 与《中国传统色：故宫里的色彩美学》整理」——发布前 grep 产物核对。

### F. 存档（已确认：按草案走本地）

> @诗中有色负责人 2026-12-22 拍板：按草案走本地 `localStorage`（最高分 + 已见色卡），不做 dy 云存档；`h5.local-storage` 提醒在交付说明里如实记录即可。

- [ ] 存储层做异常封装：localStorage 不可用（读写抛错/被禁）时降级为内存态，游戏不报错、不中断。
- [ ] 首次无档、重开后最高分/已见色卡恢复；存档损坏（非法 JSON）时不崩溃。
- [ ] 交付说明里记录 `h5.local-storage` 提醒及已确认口径。

### G. CLI 静态校验与容器探针（`check --json`）

- [ ] 在 `projects/game/` 下：`douyin-interact-bridge-cli check douyin --json` 或 `check dist-douyin --json` → exit 0，**errors 0**。
- [ ] warnings 逐条看懂并记录，重点规则：`h5.convert`（语法/模块缺失，error）、`h5.dom-content` / `h5.dom-control`（HTML 内容/控件）、`h5.runtime-network`、`h5.external-link`、`h5.local-storage`、`h5.dom-size`、`h5.canvases`（只一块主画布）、`h5.canvas-input-coordinates`、`common.webp-asset`、`common.ogg-audio`、`common.runtime-audio`、`container.runtime-error` / `container.network-blocked` / `container.feed-ready-unfired` / `container.missing-asset` 等。
- [ ] 包体硬限：ZIP < 50 MiB，解压 ≤ 256 MiB、条目 ≤ 10,000，JS/JSON 单文件 ≤ 16 MiB；记录 `package.main.compressed_bytes`、`largest_files`、`first_playable_frame_ms`。

### H. 无头自检（上传前必须「完整」等级；全部无头执行）

脚本：`bash ~/.agents/skills/douyin-interact-bridge-skill/scripts/web-preview.sh selftest <dist-douyin 或 ZIP> …`

- [ ] 全套操作：`selftest <dist-douyin> --actions <cases.json> --evidence <工程外目录>/evidence`（同时跑 DPR 1 与 2，含 Feed 启动→详情→回 Feed 同实例往返）。
  - 功能→用例覆盖：首屏出画可见标题与色块；点色块→揭晓色名/色值（`expect.appear` 色名文字截图）；连点 5 题→结算页（`expect.appear`「猜中 x/5」/分享卡/再来一局）；点再来一局→回到第 1 题；从详情返回 Feed；Feed 单击响应。
  - 每份用例 ≤ 12 步；用 `expect.appear` 正向断言，不写内部私有状态到 `window`；单步最多等 14 秒。
- [ ] 独立详情冷启动：`selftest <dist-douyin> --scene detail --evidence <目录>/detail` → `ok: true`，不依赖 Feed 初始化。
- [ ] 报告核对：退出码 0、顶层 `ok: true`、`selftest.error` 空、`report.errors` 无、`selftest.visuals` 非黑屏（`non_black_ratio ≥ 0.05`、`luma_std ≥ 4.5`）、`startup` / `round_trip` / `actions` / `detail` 均为 `passed`，无 `not_covered`。
- [ ] 把 `selftest-report.json`、证据目录路径与产物 SHA-256 记入发布进度表（`release/release-progress.md`）。
- [ ] 改动后按影响范围决定针对性重跑；最终上传包必须是对**最终产物**的完整结果（`--dpr both` 终验）。

### I. 打包与产物核对

- [ ] `douyin-interact-bridge-cli pack <dist-douyin> --json` → 记录 ZIP 路径、`sha256`、大小。
- [ ] `douyin-interact-bridge-cli check <zip> --json` → errors 0，确认 ZIP 内无 `.woff2` / `.webp` / `.ogg`。
- [ ] 若需真机预览：`real-device-preview <task_id> --mode preview|debug`（上传后拿到 `task_id` 再做）。

### J. 明确标为未验证（不得冒充实测通过）

- 真机上的宿主主按钮展示时机、真实安全区/避让区、端内帧率与首屏出画：模拟器报告不等价真机结论；无真机/无 `perf collect` 数据时写「未验证」。
- 音频听感（若首版无音效则写「不适用」）。
- 平台编译包字体渲染（`.ttf` 已按规范，安卓真机需另核）。

## 3. 验收结论交付格式（每次交付）

注明：验收等级（完整/针对性/基础）、覆盖项、未覆盖/阻塞项、当前产物版本与 SHA-256、报告与证据路径、复用基线（如有）。
