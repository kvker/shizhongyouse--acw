# 抖音小站适配验收清单（诗中有色 v1）

> 归属：M4 / Raft #shizhongyouse:#3。依据：`~/.agents/skills/douyin-interact-bridge-skill`（SKILL.md、references/container.md、checklist.md、preview-selftest.md、resources.md），CLI `douyin-interact-bridge-cli` 1.2.0（SDK 3.0.0）。
> 验收结论以**当前待上传产物的完整无头自检报告**为准，不以手动试玩代替。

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
