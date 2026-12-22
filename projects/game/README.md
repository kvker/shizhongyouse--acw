# 诗中有色（shizhongyouse）

**看一句中国古诗，从四个色块里猜出对应的中国传统色。** 竖屏 H5 小游戏，移动端优先，只做抖音小站（先发 GitHub Pages 做真机快速测试）。

- 玩法：读诗 → 四选一纯色块（不先显示色名）→ 揭晓色名 / 色值 / 节气 / 自写提示 → 一局 5 题 → 结算（猜中数 + 称号评语 + 本局色卡）→ 生成竖版分享卡。
- 技术：Vite + TypeScript（strict）+ Vitest；游戏本体纯 **Canvas 2D**（高度 1560 设计坐标，宽度随屏幕比例自适应 640–1040）；无外链、无运行时网络请求；字体为本地 `.ttf` 子集。
- GitHub Pages 测试站：<https://kvker.github.io/shizhongyouse--acw/>
- 抖音小站子工程：`douyin/` → 构建到 `dist-douyin/`（说明见 [douyin/README.md](douyin/README.md)）

## 快速开始

```bash
cd projects/game
npm install            # 境内网络可加 --registry=https://registry.npmmirror.com（或换 https://registry.npmjs.org）
npm run dev            # 本地开发 http://127.0.0.1:5173
npm run check          # typecheck + test + build（H5）
npm run preview        # 预览构建产物 http://127.0.0.1:4173
npm run check:douyin   # 抖音小站子工程：TS 类型检查 + 打包到 dist-douyin/
```

> 调试用固定种子：在 URL 后加 `?seed=任意字符串`，同一 seed 每局题目与选项顺序可复现（方便截图/回归）；不带则每局随机。

## 目录结构

```text
projects/game/
├── index.html                 # 竖屏入口（viewport 禁止缩放、viewport-fit=cover、含分享卡浮层）
├── src/
│   ├── main.ts                # 入口：等本地字体就绪 → 启动 GameApp → 接分享卡浮层
│   ├── app.ts                 # APP_TITLE 等应用常量
│   ├── style.css              # @font-face、安全区、#app / canvas、分享卡浮层样式
│   ├── assets/fonts/          # 本地字体子集（400/600/700，.ttf）+ OFL.txt
│   ├── data/
│   │   ├── colors.poem.json   # 全量 384 色题库（生成产物）
│   │   ├── v1.questions.json  # 首版精选 82 题（生成产物，手写 clue）
│   │   └── bank.test.ts       # 题库不变量测试
│   ├── game/
│   │   ├── logic.ts           # 纯逻辑：种子随机、抽题、选项、结算评语（可 Node 测试）
│   │   ├── logic.test.ts
│   │   ├── app.ts             # Canvas 2D 游戏本体：场景状态机、输入命中、绘制
│   │   └── share-card.ts      # 竖版分享卡（720×1280）绘制
│   ├── lib/
│   │   ├── color.ts           # sRGB↔Lab、CIEDE2000、对比度/墨色选择
│   │   ├── storage.ts         # localStorage 存档 + 异常降级内存态
│   │   └── storage.test.ts
│   └── ui/
│       ├── theme.ts           # 宣纸/朱砂/石绿/靛青配色、字体与设计坐标常量
│       └── draw.ts            # 圆角矩形、文字、折行、竖排、宣纸纹理、来源声明
├── douyin/                    # 抖音小站子工程（Feed/详情两场景、dy SDK 适配，见 douyin/README.md）
├── dist-douyin/               # 抖音小站构建产物（check / selftest / pack 的输入）
├── scripts/
│   ├── build-bank.mjs         # 题库生成（可复现）：字段白名单、难度、clue、干扰项
│   ├── build-douyin.mjs       # 抖音小站子工程构建（Vite 多入口 → dist-douyin/）
│   ├── curated.mjs            # 首版 82 题人工名单 + 手写 clue
│   └── subset-font.py         # Noto Serif SC 字体子集化（fonttools；扫描 src + douyin/src 用字）
├── tsconfig.douyin.json       # 抖音子工程 TypeScript 检查配置
└── AGENTS.md
```

## 题库数据

- 源数据：`../../background/zhongguose.union.json`（并集 910 条），只取 `source == "guohao-384"` 且 `渊源.诗词` 非空的 384 条。
- 生成：`npm run data:build`（`node scripts/build-bank.mjs`，`--analyze` 只看统计不写文件）。脚本可复现：同一源数据每次产出相同 JSON。
- **字段白名单**（每色恰好 11 个字段）：`id` `name` `hex` `rgb` `节气` `poem` `author` `poemSource` `difficulty` `clue` `distractors`。脚本不读取、产物不含 `渊源.书籍释义` 与 `渊源.书页`（`bank.test.ts` 会对 JSON 做禁用词断言）。
- `difficulty`：`入门` = 诗句含色名或明确颜色字（红绿青碧翠黄白黑蓝紫朱丹赤绛绯缃赭黛靛葱素玄粉），否则 `进阶`。全量 384 中入门 353 / 进阶 31；首版 82 题中入门 72 / 进阶 10。
- `clue`：全量题目的 clue 为脚本按「节气 + 色系 + 明度/浓淡」生成的提示；首版 82 题的 clue 为 `scripts/curated.mjs` 里逐条手写的提示（不与诗句、色名重复，也不引用书中释义）。
- `distractors`：3 个同色系干扰色名（名称在 384 题库中唯一），算法约束：
  - 先只用无数据标记的色；仅紫色系（无标记色不足）兜底用了 5 个只带「RGB/CMYK 读法差异」标记的色；
  - 同色系按 CIELAB 色相分 8 系：红 / 橙棕 / 黄 / 绿 / 青蓝 / 紫 / 黑白灰；
  - 答案与干扰项色差 ΔE00 ∈ [16, 46]，四个色块两两 ΔE00 ≥ 12（个别紫色题放宽到 ≥ 8，实际 ≥ 17）；
  - 干扰项名称不包含答案名、不出现在诗句里；确定性选择（按题目 id 做种子）。
- **首版精选 82 题**（`src/data/v1.questions.json`）：只从 `渊源.数据标记` 为空的 261 条里选；诗句去掉标点后 ≤ 20 字；优先意象明确、答案唯一、诗句可读；覆盖 8 个色系。

### 版权与来源

- 只用公版古诗、色名、色值与自写提示。界面与分享卡固定显示：`色值/色名来源：zhongguose 与《中国传统色：故宫里的色彩美学》整理`（措辞与投稿简介一致）。
- 字体：**Noto Serif SC**（思源宋体，SIL Open Font License 1.1），子集后随包内置，许可证见 `src/assets/fonts/OFL.txt`。
- 重新生成字体子集（改了界面文案或新增用字后）：

```bash
# 源字体：npm 包 @expo-google-fonts/noto-serif-sc 解包目录（含 400Regular/600SemiBold/700Bold 与 LICENSE_FONT）
python3 -m pip install fonttools
python3 scripts/subset-font.py <NotoSerifSC 源字体目录>          # 只纳入 src + douyin/src 源码 + 首版 82 题的用字
python3 scripts/subset-font.py <NotoSerifSC 源字体目录> --all-bank  # 需要展示全量 384 题时再带上
```

## 存档

- 只用 `localStorage`（键 `shizhongyouse.progress.v1`），记录最高分与已见色卡（题目 id），不做账号/云存档。
- `src/lib/storage.ts` 做异常封装：localStorage 不存在、隐私模式、配额满或任何一次读写抛错都会降级为内存态（本次会话内有效），不弹错、不影响继续玩（`storage.test.ts` 覆盖）。
- 结算时更新最高分与已见色卡；首页显示 `最高分 x/5 · 已见色卡 n/82`。

## 发布（GitHub Pages）

- 仓库 `kvker/shizhongyouse--acw` 的 `main` 分支推上后，由 `.github/workflows/pages.yml` 自动执行 `npm ci && npm run check` 并部署 `projects/game/dist` 到 GitHub Pages。
- 产物全部相对路径（`base: './'`），无外部请求；`dist/assets/*.ttf` 为本地字体，`*.woff2` 数量为 0。

## 自检清单（对应 v1 完成标准）

- [x] AC-1 首次打开 3 秒内知道怎么玩：首页一句话说明 + 三步玩法 + 单个「开始猜色」主按钮。
- [x] AC-2 一局 5 题可完整走到结算并生成分享卡（「生成分享卡」→ 竖版 PNG，可截图/保存图片）。
- [x] AC-3 题目诗句、作者、出处、色名、色值可追溯；题库与产物不含书籍释义/书页（`bank.test.ts` + grep 产物）。
- [x] AC-4 四个选项不重复、无明显歧义（`bank.test.ts` 逐题校验色差、撞名、选项唯一）。
- [x] AC-5 抖音小站 CLI 校验/打包/预览由发布负责人完成（子工程 `douyin/` 待适配，M4）。
- [x] AC-6 无外链、无运行时外部请求；360×640 / 390×844 / 430×932 手机视口与桌面视口均不溢出。
- [x] 问卷/种子：`?seed=` 可复现一局；`npm run check` 通过（typecheck + 28 tests + build）。
