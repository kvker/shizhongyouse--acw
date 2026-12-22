# 投稿材料清单与发布流程（诗中有色 v1 抖音小站）

> 归属：M4 / Raft #shizhongyouse:#3。依据：`background/project-brief-draft.md` §4/§6、`~/.agents/skills/douyin-interact-bridge-skill`（规则 6/7、references/container.md 第 4 节封面、checklist.md）。
> 硬约束：**每个互动内容只投稿一次，投稿后不能更新**；`publish` 只在 @zweizhao 明确说「发布/投稿」后执行，发布页由智深本人在网页核对并确认，不替他填/提交。

## 1. 投稿材料清单

| # | 材料 | 要求 | 状态（2026-12-22） | 存放 / 备注 |
| --- | --- | --- | --- | --- |
| 1 | 作品标题 | 1–30 个字（`upload --title`）；最好带钩子、含互动点 | 最终稿已出（1 主 2 备）→ 负责人审 → 投稿前 @zweizhao 确认 | 见下方 §2 |
| 2 | 封面图 | 竖版 PNG 或 JPG，≤10 MB；供给 9:16（建议 1080×1920）；双列/搜索会按 3:4 居中裁切，名称/关键视觉/装饰按钮要在 3:4 居中裁切内完整；另出 `-3x4-preview.png` 自查 | ✅ 草稿已出（待负责人/智深确认） | `projects/game/store/douyin/cover-1080x1920.png`（121 KB）+ `cover-3x4-preview.png`（3:4 居中裁切预览）+ 脚本 `make-cover.py` |
| 3 | 简介 / 文案 | 一句话玩法 + 卖点；含来源声明 + `#抖音小站`（草案要求） | 最终稿已出 → 负责人审 → 投稿前 @zweizhao 确认 | 见下方 §3 |
| 4 | 截图 | Feed 首屏（色卡换色）、详情揭晓、结算分享卡 各 1 张竖版；来源自无头自检 `--evidence` 或真机预览 | ✅ 已出 7 张（取自最终 ZIP DPR2 取证证据） | `projects/game/store/douyin/screenshots/01-feed-start.png` `02-feed-color.png` `03-detail-q1-reveal.png` `04-detail-settlement.png` `05-detail-share-card.png` `06-detail-cover.png` `07-detail-settlement-home.png` |
| 5 | 互动内容包 ZIP | `pack dist-douyin --json`；最终 ZIP 通过完整自检 + `check <zip>` errors 0；记 SHA-256 | ✅ 已出并完成完整自检 | `projects/game/release/shizhongyouse-douyin-v1.zip`（1,322,559 B，sha256 `2b8a5e5e1b464d6452cd0baae088f470aee8ae0131acc058165cab932f5b4589`）；取证 `~/Downloads/shizhongyouse-douyin-evidence-v1/` |
| 6 | 首期扶持问卷 / 活动 | 草案：12-30 首期扶持若仍有效，投稿时同步填首期扶持问卷 | 按「仍有效」准备，投稿当天请 @zweizhao 当场确认 | 12-27 前备好问卷填写项 |
| 7 | 云端作品信息 | `upload` 返回 `task_id` / `url` / `app_id` / `version` / `cover_uri` | 待上传 | 记入 `release/release-progress.md` |
| 8 | 版权与来源声明 | 界面与简介同一书名、同一措辞：「色值/色名来源：zhongguose 与《中国传统色：故宫里的色彩美学》整理」；题库不含书籍释义/书页 | 界面由前端实现；**发布前 grep 产物核对界面声明与简介一致** | 验收清单 E 节已列 |

## 2. 标题定稿（≤30 字；负责人 12-22 审核通过）

- **主（定稿）**：`看一句古诗，猜一种中国传统色`（13 字）
- 备 1：`读诗猜色：这句诗写的是哪种中国色？`（16 字）
- 备 2：`你认识几种中国传统色？读诗猜一猜`（16 字）

> 定稿标题经 @zweizhao 确认后写进 `upload --title`，之后不改就不重复带。

## 3. 简介定稿（负责人 12-22 审核通过）

> 看一句中国古诗，从四个色块里猜出对应的中国传统色。一局 5 题、30–60 秒，揭晓色名与色值，把猜中的颜色收进你的专属色卡。色值/色名来源：zhongguose 与《中国传统色：故宫里的色彩美学》整理。 #抖音小站

## 4. 操作流程（按 skill 规则 6/7）

```bash
# 均在 projects/game/ 下执行；先核 auth status --require-access --json，exit 0 且 access_granted=true
# 1) 静态校验（源目录或构建产物）
douyin-interact-bridge-cli check dist-douyin --json            # exit 0, errors 0
# 2) 完整无头自检（见验收清单 H 节）；保存报告/证据/产物 SHA-256
bash ~/.agents/skills/douyin-interact-bridge-skill/scripts/web-preview.sh selftest dist-douyin --dpr both --evidence <目录外>/evidence
bash ~/.agents/skills/douyin-interact-bridge-skill/scripts/web-preview.sh selftest dist-douyin --scene detail --evidence <目录外>/detail
# 3) 打包并复检 ZIP
douyin-interact-bridge-cli pack dist-douyin --json --out release/shizhongyouse-douyin-v1.zip
douyin-interact-bridge-cli check release/shizhongyouse-douyin-v1.zip --json
# 4) 上传（投稿前可重复 upload 覆盖；标题/封面写进作品，不改就不用再带）
douyin-interact-bridge-cli upload dist-douyin --title '<定稿标题>' --cover <封面路径> --json
douyin-interact-bridge-cli status dist-douyin --json           # 看 task.stage_text / publish_status_text
# 5) 仅当 @zweizhao 明确说「发布/投稿」后：
douyin-interact-bridge-cli publish dist-douyin --json           # exit 7，返回发布页 url，交智深在网页核对标题/封面并确认投稿
# 6) 智深确认已投稿后：
douyin-interact-bridge-cli status dist-douyin --json           # 转达 publish_status_text
```

- `upload` 退出码 4 = 登录过期（按 skill 规则 8 找智深授权）；退出码 5 = 校验/平台处理不通过，照 `errors`/`fail_reason` 改；退出码 7 = 等用户在网页确认。
- 已投稿的作品不能再 `upload` 覆盖（退出码 2）；若之后想改再发，只能经确认后 `upload --new` 作为新作品（意味着新的一次投稿）。
- 用 ego lite（ego-browser）操作抖音小站后台/作品页时，只读核对，不替智深点确认投稿。
- 交付回复提到：投稿后进入审核，通过才上 Feed；每个互动内容只投稿一次，投稿后不能更新。

## 5. 时间线（与 v1 计划对齐）

| 日期 | 事项 | 负责/输出 |
| --- | --- | --- |
| 12-25~26 | 抖音小站适配 + 本清单验收、CLI check/selftest 预跑 | 前端适配，发布验收 |
| 12-27 | 标题/封面/简介/截图定稿 → `upload`（草稿）→ 完整自检终验 → `@zweizhao` 确认投稿 | 发布；材料齐全 |
| 12-28~29 | 智深在发布页确认投稿（赶 12-30 首期扶持） | 发布跟进 `status` |
| 投稿后 | 记 `publish_status_text`；审核结果在创作者中心「内容管理」看 | 发布 |

## 5.1 作品投稿信息（2026-12-22 20:22 更新：**已投稿**，v0.0.4）

- 作品直达链接：https://creator.douyin.com/doubridge/?task_id=7722071344598502185
- 作品：app_id `tt405636ebdf7d8d8421`；**version 0.0.4**；`task.stage_text` = 处理成功；`publish_status_text` = **已投稿**（`publish_status: 2`）；`published_at` = **2026-12-22T12:22:37Z（北京时间 2026-12-22 20:22:37）**
- 投稿路径：CLI `publish dist-douyin --task 7722071344598502185 --version 0.0.4 --json`（exit 7，opened）→ 智深在发布页本人核对标题/封面、勾选协议并点「发布到抖音」→ CLI `status` 核对 `publish_status_text: 已投稿`（`list --json` 中 `published: true`）。未代填/未代点确认。
- 审核跟进：审核结果在创作者中心「内容管理」查看（CLI 无审核状态接口）；首期扶持问卷是否还开着待智深确认。
- 标题（已写入）：看一句古诗，猜一种中国传统色；封面（已写入）：`~/Downloads/shizhongyouse-douyin-cover-1080x1920.png`（`cover_uri` `tos-cn-i-bgurc648h6/568687f5e69645b7be7b68649fdf9994.png`）
- 本次（v0.0.4，Feed 色卡换色 + 会话随机化 `124d719`）上传包 sha256 `7841e0ecbf6cfe4396e4e53a49e326293019cd12c54c343e14ae2145469c6da0`（1,323,237 B），与验收 ZIP `5c9330e2…5195` 仅 `dy-build-meta.json` 时间戳、`project.config.json` appid/键序不同；代码 sha256 `d52270703b34cb73f1ed4e7bfeafdd02a817539980e769ef198a1f2e59f3d14a` 与验收 ZIP check 一致。
- 真机预览二维码（v0.0.4）：`~/Downloads/shizhongyouse-douyin-draft/preview-qr-7722071344598502185-v0.0.4.png`，有效期至 **2026-12-23 20:05（北京时间）**；旧码 v0.0.2/v0.0.3 作废。
- 背景：前端修复（#5）重建 `dist-douyin/` 清空了 `.douyin-interact-bridge-cli/`（原 task 记录丢失），一次不带 `--task` 的 upload 误建了新草稿 task `7722064890990955298`（app_id `tt2187573abeacec7f21`，空标题/无封面/未投稿，未做任何发布）；随后用 `upload dist-douyin --task 7722071344598502185 --title … --cover …` 把修复版传回原作品。**投稿只用 `7722071344598502185`**，误建的 `7722064890990955298` 不投稿、可忽略/如需清理另行处理。
- 2026-12-22 后续：智深反馈「下一题」按钮底部留白（#6）仅改 H5（main `6b509cf`）；抖音版 PlayNext 距安全区底约 55 CSS px、Feed「换一题」约 18 CSS px 本就 ≥16，`dist-douyin/` 与 ZIP `eef4249f…3e53` 未变，草稿 v0.0.2 即最新（已核对 ZIP sha 与 CLI status）。
- 简介（投稿前发布页核对）：见 §3 定稿
- 上传注意：CLI 1.2.0 `upload` 只接受目录（不接受 ZIP）；重建 `dist-douyin` 后要带 `--task` 或先确认 state 仍指向 7722071344598502185。

## 6. 发布进度表（持续更新）

| 项 | 状态 | 时间 | 证据/备注 |
| --- | --- | --- | --- |
| CLI 授权核验 | ✅ 通过 | 12-22 | 1.2.0，access_granted，至 2027-01-21 |
| 验收清单/投稿清单 | ✅ 初稿 | 12-22 | 本目录两份 md |
| 标题/简介 | ✅ 负责人审核通过 | 12-22 | 投稿前智深确认 |
| 封面草稿 | ✅ 已出（待确认） | 12-22 | `store/douyin/cover-1080x1920.png` + 3:4 预览 |
| 界面截图 | ✅ 7 张 | 12-22 | `store/douyin/screenshots/` |
| douyin 子工程适配 | ✅ 完成 | 12-22 | main `61e04c8` |
| check errors 0 | ✅ dist 与 ZIP 均 errors 0 | 12-22 | warnings 5/6 条均在 SDK 层（已记录） |
| 完整无头自检 | ✅ v0.0.4 重跑：4 份 actions（DPR1/2 合计 6+24+24+24 步全过）+ detail 冷启动，first_playable 47–61ms；随机性 4 次首屏各异 | 12-22 | `~/Downloads/shizhongyouse-douyin-evidence-v4/capture.json`（v1–v3 均为旧版） |
| 终包 ZIP + SHA-256 | ✅ v0.0.4 `shizhongyouse-douyin-v1.zip` 5c9330e2…5195 | 12-22 | 1,323,206 B，14 条目（旧版 2b8a5e5e…、eef4249f…、4291da16… 作废） |
| 首期扶持问卷是否有效 | ⏳ 待智深确认 | — | 智深自己决定是否填写 |
| upload（草稿） | ✅ v0.0.4 已覆盖上传（version 0.0.4），处理成功，**未投稿** | 12-22 | task_id `7722071344598502185`；见 §5.1；误建草稿 task `7722064890990955298` 不使用 |
| @zweizhao 确认投稿 | ✅ 已确认并本人在发布页点确认 | 12-22 20:22 | 智深「小站发好了」；发布页由他本人操作 |
| 投稿 / publish_status_text | ✅ **已投稿**（version 0.0.4，published_at 2026-12-22T12:22:37Z / 20:22:37 CST） | 12-22 20:22 | CLI `status`：publish_status 2 / 已投稿；`list --json` published:true；审核结果看创作者中心「内容管理」 |
