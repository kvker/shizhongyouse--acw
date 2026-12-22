# 「诗中有色」抖音小站子工程（projects/game/douyin）

与 H5 工程（`src/` → `dist/` → GitHub Pages）隔离的抖音小站适配子工程：**同套玩法与题库、Canvas 2D 绘制工具/逻辑复用根工程**，按抖音小站容器规范拆成 Feed / 详情两个场景文件，构建到 `../dist-douyin/`。

## 目录

```text
projects/game/douyin/               # 源目录
├── index.html                      # 竖屏入口（openplay-orientation=portrait，先加载 SDK 再加载 main.js）
├── openplay.json                   # { "detailEntry": "scenes/detail.js" }
├── douyin-interact-bridge-sdk.js   # 官方基础 SDK（从 `douyin-interact-bridge-cli template` 参考模板复制）
├── pointer-coordinates.js          # 官方点按坐标换算（从参考模板复制，未改）
├── pointer-coordinates.d.ts        # 上面 js 的类型声明（仅 TS 检查用）
├── .dy/dy.d.ts                     # dy 类型声明（从参考模板复制，不进产物）
├── .gitignore                      # 忽略 .douyin-interact-bridge-cli/
└── src/
    ├── main.ts                     # 入口：场景切换/按需加载详情、watchSafeArea→box、生命周期、Ready、字体
    ├── shared/host.ts              # 场景 ↔ 宿主接口类型（SceneApp / Scene / Box）
    ├── shared/session.ts           # 两场景共用：题库、固定种子随机、Feed 预览状态、详情一局状态、localStorage 存档
    ├── shared/layout.ts            # box→虚拟画布 fit、命中判断、宣纸底、矢量 ✕
    ├── scenes/feed.ts              # Feed 场景：只放 Feed 布局/单击反馈（独立单击，无弹窗/面板）
    └── scenes/detail.ts            # 详情页场景：封面 / 读诗四选一 / 揭晓 / 5 题结算 / 竖版分享卡（全画布内）
projects/game/dist-douyin/          # 构建产物（check / selftest / pack / upload 的输入目录）
```

复用根工程的模块（不复制）：`src/game/logic.ts`（种子随机、组题、选项、评语）、`src/lib/storage.ts`（localStorage + 内存降级）、`src/lib/color.ts`、`src/ui/draw.ts`、`src/ui/theme.ts`、`src/data/colors.poem.json`、`src/data/v1.questions.json`、`src/assets/fonts/*.ttf`（字体由构建脚本从根工程拷入 `dist-douyin/fonts/`）。

## 命令

```bash
cd projects/game
npm run check:douyin        # tsc -p tsconfig.douyin.json + vite 打包 → dist-douyin/
npm run build:douyin        # 只构建

# 抖音小站CLI（对 dist-douyin 操作）
douyin-interact-bridge-cli check dist-douyin --json
bash ~/.agents/skills/douyin-interact-bridge-skill/scripts/web-preview.sh selftest dist-douyin --actions <cases.json> --dpr both --evidence <工程外目录>/evidence
bash ~/.agents/skills/douyin-interact-bridge-skill/scripts/web-preview.sh selftest dist-douyin --scene detail --evidence <工程外目录>/detail
douyin-interact-bridge-cli pack dist-douyin --json
```

> `check` 会在 `dist-douyin/.douyin-interact-bridge-cli/` 下生成产物与 zip（已 gitignore）；重新 `npm run build:douyin` 会清空 `dist-douyin/`，改完要重跑 `check` 才能 `selftest`/`pack`。

## 适配要点（对应验收清单 A–F）

- **两场景拆分**：`scenes/feed.ts` 与 `scenes/detail.ts` 各自导出 `createScene()`；`main.ts` 静态加载 Feed，首屏 Ready 后用动态 `import('./scenes/detail.js')` 预加载详情分包；详情场景只在切到详情时 `mount`。共享规则/状态放 `shared/session.ts`，不在一个文件里 `if` 分两套。
- **Feed 只认独立单击**：`pointerdown` 记录触点、`pointerup` 且位移 ≤22 逻辑像素、按住 ≤750ms 才算一次点按（滑动留给宿主翻页，无双击/连击/长按/拖动玩法）。
  - Feed 内容：标题「诗中有色」+ 引导「点色块 · 猜诗中那抹中国色」+ 一句诗（固定轮播，首题「桃夭」）+ 四个纯色块（不显示色名）。
  - 单击任一色块 → 立即揭晓：正确块金框 + ✓ 徽记，选错块变暗 + 矢量 ✕；下方出现「猜对了！」或「没猜中，正确答案是」+ 色名 + `#HEX · 节气`；出现「换一题 →」按钮（再点进入下一句诗，纯色块重新出现）。
  - Feed 无弹窗/Toast/面板/自绘「进入详情」入口；进详情走宿主平台主按钮；点按区：4 个色块各 205×124 虚拟（×≥1.12 设计像素）、「换一题」220×88，均 ≥88×88 设计像素。
- **详情页**：`cover`（标题/三步玩法/开始猜色/最高分与已见色卡/来源声明）→ `play`（第 n/5 题 + 难度标签 + 进度点 + 诗句卡 + 四色块 → 揭晓：色名、`#HEX · RGB r,g,b · 节气`、提示 + 「下一题 →」/「查看结算 →」）→ `result`（猜中 x/5、新纪录徽记、称号、评语、5 行本局色卡（色块+色名+✓/✕）、已见色卡与最高分、「生成分享卡」「再来一局」「回到首页」）→ `share`（竖版分享卡预览：标题/分数/称号/评语/5 行色块+色名+HEX+对错/日期/来源声明，底部「返回结算」「再来一局」）。
  - **全部画在画布内**：分享卡不是 DOM 浮层，也没有下载链接；结算/分享/重开都在同一场景内切换，不刷新。
  - 只用点按完成整局（详情页未用拖动/滑动/长按）；无任何自由文本输入。
  - 详情冷启动（`--scene detail`）先到封面页，点「开始猜色」从第 1 题玩起；从 Feed 进详情则直接接上 Feed 当前那句诗作为第 1 题（未跳过任何题）；已有进行中的局时保留进度；回 Feed 时 Feed 保持离开前的题与揭晓状态。
- **安全区**：`main.ts` 用 `dy.watchSafeArea(listener)`（旧 SDK 回退 `dy.getSafeArea()` + `dy.onSafeAreaChange`）取 `safeArea` / `avoidAreas`，做「safeArea 减去 avoidAreas」的最大可用矩形 `box`（设计坐标 720×1560）；无快照或 `box` 放不下时用 container.md 保守留边 `{ left: 56, top: 196, right: 576, bottom: 1170 }`。场景把虚拟画布（Feed 440×830 / 详情 440×930）等比缩放居中放进 `box`，绘制与命中用同一套变换；安全区变化时 `onLayout` 重排命中区。
- **生命周期**：只用 `dy.onLifecycleChange(fn)` 单入口：初值/`show`/`hide`/`scene`；`hide` 时停 RAF、`cancelPress`；回前台/切页后重设上一帧时间并重启帧循环（不会连点/计时突跳）。`type==='init'` 且 `scene==='detail'` 识别为详情冷启动。
- **首屏就绪**：同步初始化先 `const ready = dy.deferFeedReady()`；首帧 Feed 画好且 `box` 可用后 `ready()` 只调一次（`main.ts markReady`）。
- **字体**：根工程同一份 Noto Serif SC 子集 `.ttf`（400/600/700，各约 625 KiB，SIL OFL，`fonts/OFL.txt`）；`main.ts` 用 `FontFace` 按字重注册为 `ShiZhongSerif`（失败回退 `dy.loadFont` + `setFontFamily`）。无 `.woff2`、无外链/CSS 网络字体。
- **圆形/矢量符号**：字体缺 `✕`(U+2715) 字形，✕ 一律用 Canvas 笔画绘制（`shared/layout.ts drawCross`）；✓ 用字体内已有字形。
- **存档**：按负责人 2026-12-22 拍板用本地 `localStorage`（键 `shizhongyouse.progress.v1`：最高分 + 已见色卡），不接 dy 云存档；`src/lib/storage.ts` 异常封装：不可用/读写抛错降级内存态、不弹错。`h5.local-storage` 提醒属于预期。
- **数据**：题库与 H5 完全一致（`v1.questions.json` 82 题 + `colors.poem.json` 全量查色值），产物无 `书籍释义/书页`；界面来源声明与简介同措辞 `色值/色名来源：zhongguose 与《中国传统色：故宫里的色彩美学》整理`。

## 固定种子与确定性流程（`shared/session.ts`）

`FIXED_SEED = 'shizhongyouse-v1'`：Feed 轮播、每局题目与选项顺序都由 `hashSeed(seed:key)` 驱动的 mulberry32 生成，完全可复现。色块下标约定：`0=左上 1=右上 2=左下 3=右下`。

| 场景/路径 | 题库 key | 题目（正确答案所在色块下标）与选项顺序 |
| --- | --- | --- |
| Feed 初始（index 0） | `feed:0` | **桃夭**（正确 2 = 左下）；选项顺序：岱赭 / 紫诰 / **桃夭** / 琅玕紫。难度「进阶」 |
| Feed 点「换一题」（index 1） | `feed:1` | **琅玕紫**（正确 1 = 右上）；选项：海天霞 / **琅玕紫** / 朱樱 / 芥拾紫 |
| 从 Feed（桃夭）进详情 → 第 1 局 | `round:0`（首题=Feed 当前诗） | Q1 **桃夭**(3) 岱赭/琅玕紫/紫诰/**桃夭** → Q2 **菉竹**(1) 繱犗/**菉竹**/水龙吟/螺青 → Q3 **霁红**(0) **霁红**/苏梅/檎丹/檀唇 → Q4 **碧落**(2) 青雘/菘蓝/**碧落**/正青 → Q5 **拂紫绵**(1) 油紫/**拂紫绵**/茈藐/樱花 |
| 结算点「再来一局」 | `round:1`（无首题，从题库随机） | Q1 **青黛**(0) → Q2 **女贞黄**(0) → Q3 **柘黄**(3) → Q4 **翠缥**(1) → Q5 **菉竹**(1) |
| 详情冷启动（`--scene detail`）封面点「开始猜色」，或结算「回到首页」后再「开始猜色」 | `round:1`（首题=Feed 当前诗=桃夭） | Q1 **桃夭**(0) 桃夭/紫诰/岱赭/琅玕紫 → Q2 **莓莓**(1) 水龙吟/莓莓/苍筤/铜青 → Q3 **茶色**(2) 人籁/仙米/茶色/鞠衣 → Q4 **柘黄**(0) 柘黄/鹰背褐/龙战/夏籥 → Q5 **玉色**(1) 红藤杖/玉色/千山翠/青鸾 |

> 说明：每次 `newRound` 都会让 `seq` 自增（无论是否带首题）。只从 Feed→详情（不做其他动作）时一定是上表第 3 行的 `round:0`；「再来一局 / 分享卡再来一局」是 `newRound()`（无首题）；「封面开始猜色」是 `newRound(feed 当前诗)`。

## 给自检用例的可见文案 / 控件清单（用于裁 target / expect PNG）

**Feed**
- 首屏：标题「诗中有色」；副标题「点色块 · 猜诗中那抹中国色」；诗句卡（首屏为「桃之夭夭，灼灼其华。之子于归，宜其室家。」+「—— 诗经《周南·桃夭》」）；四个纯色块（无文字）；底部「单击色块，揭晓这首诗里的中国色」「四个色块只显示颜色」。
- 点色块后：状态文案「猜对了！」或「没猜中，正确答案是」；色名（如「桃夭」）；`#F6BEC8 · 惊蛰`；按钮「换一题 →」；正确块角标 ✓、错选块中心 ✕。
- 最稳定可裁的断言素材：标题「诗中有色」、按钮「换一题 →」、揭示行「#F6BEC8 · 惊蛰」/色名「桃夭」（首次点「换一题 →」前的点按选 紫诰(块 1=右上) 可预期得到「没猜中，正确答案是」+「桃夭」；选 桃夭(块 2=左下) 得到「猜对了！」+「桃夭」）。

**详情页**
- 封面：「诗中有色」「读一句古诗」「选一抹中国色」「① 读诗」「② 从四个色块里点选答案」「③ 揭晓色名与色值」「开始猜色」「一局 5 题 · 约 1 分钟」「最高分 — · 已见色卡 0/82」+ 来源声明。
- 对局：「第 1 / 5 题」/…/「第 5 / 5 题」；难度标签「入门」「进阶」；进度点（答对绿 / 答错红）；底部未揭晓「点选诗中对应的那抹颜色」「四个色块只显示颜色」「选中后揭晓色名与色值」；揭晓「猜对了！」或「没猜中，正确答案是」、色名、`#HEX · RGB r, g, b · 节气`、「提示：…」、按钮「下一题 →」（第 5 题是「查看结算 →」）。
- 结算：「本局结果」「猜中 x / 5」（如「猜中 5 / 5」「猜中 4 / 5」）、「新纪录！」（仅本局 > 历史最高时）、称号（「色中诗仙」5/5、「染坊掌柜」4/5、「调色先生」3/5、「配色伙计」2/5、「染坊学徒」0–1）与评语、「本局色卡」5 行（色块+色名+✓/✕ 徽记）、`已见色卡 5/82 · 最高分 5/5`、按钮「生成分享卡」「再来一局」、文字入口「回到首页」。
- 分享卡：「诗中有色」「看古诗 · 猜中国传统色」「猜中 5 / 5」、称号/评语、5 行（色块+色名+`#HEX`+✓/✕）、日期（`formatDate()` UTC+8）、三行来源声明、按钮「返回结算」「再来一局」。

## 模拟器 canvas_point 归一化坐标（开发自测用；正式用例优先 PNG target）

坐标按 selftest 无头模拟器实测快照换算：Feed 快照 `safeArea{12,116,378,620}` + `avoidAreas[{329,356,390,658}]` → `box{0, 237.8, 634.7, 1271.0}`（画布 390×761）；详情快照 `safeArea{30,108,346,824}`、`avoidAreas[]` → `box{21.8, 221.4, 669.5, 1560}`（画布 390×844）。如模拟器快照变了坐标会漂移，正式用例请以 PNG target 为主。

| 场景 | 控件 | canvas_point (x, y) |
| --- | --- | --- |
| Feed | 色块 0/1/2/3 | (0.2762, 0.4477) / (0.6171, 0.4477) / (0.2762, 0.5578) / (0.6171, 0.5578) |
| Feed | 「换一题 →」 | (0.4466, 0.7557) |
| 详情 | 色块 0/1/2/3 | (0.2804, 0.4713) / (0.6837, 0.4713) / (0.2804, 0.5887) / (0.6837, 0.5887) |
| 详情 | 「下一题 →」/「查看结算 →」 | (0.4821, 0.8236) |
| 详情 结算 | 「生成分享卡」/「再来一局」/「回到首页」 | (0.4821, 0.6958) / (0.4821, 0.7809) / (0.4821, 0.8695) |
| 详情 分享卡 | 「返回结算」/「再来一局」 | (0.2795, 0.8423) / (0.6846, 0.8423) |
| 详情 封面 | 「开始猜色」 | (0.4821, 0.6465) |

## 开发阶段自测记录（2026-12-22）

- `douyin-interact-bridge-cli check dist-douyin --json`：`ok: true`、`errors: 0`；warnings 5 条均为 SDK 适配层 `api.*`（`api.escape`×3、`api.ignored`、`api.runtime-filtered`，位于 `dy-web-chunks/`，参考模板同样出现）。
- `web-preview.sh selftest dist-douyin --actions dev-A.json --dpr both`（12 步：详情全对 5 题→结算→生成分享卡→返回结算）：`startup/round_trip/actions` 全 `passed`，DPR 1/2 全步通过。
- `dev-C.json`（12 步：Q1 答错其余答对→4/5 结算→回到首页→开始猜色）与 `dev-B.json`（12 步：全对→结算→再来一局→新一局点色块）：DPR 1 全通过。
- `web-preview.sh selftest dist-douyin --scene detail`：详情冷启动通过（封面页）。
- 截图目检：Feed 首屏/揭晓/换一题、详情封面/答对/答错/结算（5/5、4/5）/分享卡/返回 Feed 均正常；文字无方框、无溢出、不压宿主组件。
- `pack dist-douyin --json`：可打包（ZIP 约 1.32 MB，14 个条目，无 `.woff2/.webp/.ogg`；产物 JS 内非 ASCII 字符被 CLI 转成 `\uXXXX` 转义——运行显示正常；核对来源声明请在 `dist-douyin/chunks/session-*.js` / `scenes/detail.js` 里 grep，或对 ZIP 内 `dy-web-chunks/chunk-*.js` 的 `\u8272\u503C` 转义形式核对）。
- 未验证（需真机/宿主）：真实安全区与避让区数值、平台主按钮展示时机、端内帧率与首屏耗时、安卓真机字体渲染、真机震动。证据截图在 `/private/var/folders/n4/dwllgtln5t94gzc0cv8tvpxr0000gp/T/opencode/dy-ev*/`（本机临时目录）。
