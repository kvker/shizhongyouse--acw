# 投稿材料清单与发布流程（诗中有色 v1 抖音小站）

> 归属：M4 / Raft #shizhongyouse:#3。依据：`background/project-brief-draft.md` §4/§6、`~/.agents/skills/douyin-interact-bridge-skill`（规则 6/7、references/container.md 第 4 节封面、checklist.md）。
> 硬约束：**每个互动内容只投稿一次，投稿后不能更新**；`publish` 只在 @zweizhao 明确说「发布/投稿」后执行，发布页由智深本人在网页核对并确认，不替他填/提交。

## 1. 投稿材料清单

| # | 材料 | 要求 | 状态（2026-12-22） | 存放 / 备注 |
| --- | --- | --- | --- | --- |
| 1 | 作品标题 | 1–30 个字（`upload --title`）；最好带钩子、含互动点 | 待写备选 → 负责人@诗中有色负责人/智深确认 | 见下方 §2 备选 |
| 2 | 封面图 | 竖版 PNG 或 JPG，≤10 MB；供给 9:16（建议 1080×1920）；双列/搜索会按 3:4 居中裁切，名称/关键视觉/装饰按钮要在 3:4 居中裁切内完整；另出 `-3x4-preview.png` 自查 | 待做（由首屏/色卡出图，脚本生成） | 建议 `projects/game/store/douyin/cover-1080x1920.png`（+ `.jpg` 备选、`cover-3x4-preview.png`） |
| 3 | 简介 / 文案 | 一句话玩法 + 卖点；话题带 `#抖音小站`（草案要求） | 待写 | 起草后负责人在 #shizhongyouse 定稿 |
| 4 | 截图 | 首屏（读诗四色块）、揭晓页（色名色值）、结算分享卡 各 1 张竖版；来源自无头自检 `--evidence` 或真机预览 | 待产物就绪后出 | 存 `store/douyin/screenshots/` |
| 5 | 互动内容包 ZIP | `pack dist-douyin --json`；最终 ZIP 通过完整自检 + `check <zip>` errors 0；记 SHA-256 | 待 M4 适配完成 | 建议 `projects/game/release/shizhongyouse-douyin-v1.zip` |
| 6 | 首期扶持问卷 / 活动 | 草案：12-30 首期扶持若仍有效，投稿时同步填首期扶持问卷 | **待确认**（活动是否仍有效，找 @诗中有色负责人/智深） | 12-27 前确认 |
| 7 | 云端作品信息 | `upload` 返回 `task_id` / `url` / `app_id` / `version` / `cover_uri` | 待上传 | 记入 `release/release-progress.md` |
| 8 | 版权与来源声明 | 界面与简介注明「色值/色名来源：zhongguose 与《中国传统色：故宫里的色彩美学》整理」；题库不含书籍释义/书页 | 界面由前端实现，发布前核对产物 grep | 验收清单 E 节已列 |

## 2. 标题备选（≤30 字，待定稿）

方向：诗句 + 猜色钩子，突出「看古诗猜中国传统色」「5 题 30–60 秒」。
1. `看一句古诗，猜一种中国传统色`
2. `读诗猜色：这句诗写的是哪种中国色？`
3. `你认识几种中国传统色？读诗猜一猜`

> 最终标题由智深确认后写进 `upload --title`，后续不改就不重复带。

## 3. 简介草稿（待定稿）

> 看一句中国古诗，从四个色块里猜出对应的中国传统色。5 题一局，揭晓色名与色值，生成你的专属色卡。色值/色名来源：zhongguose 与《中国传统色：故宫里的色彩美学》整理。 #抖音小站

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

## 6. 发布进度表（持续更新）

| 项 | 状态 | 时间 | 证据/备注 |
| --- | --- | --- | --- |
| CLI 授权核验 | ✅ 通过 | 12-22 | 1.2.0，access_granted，至 2027-01-21 |
| 验收清单/投稿清单 | ✅ 初稿 | 12-22 | 本目录两份 md |
| 标题/简介/封面/截图 | ⏳ 待定稿 | — | 等 M4 产物首屏 |
| douyin 子工程适配 | ⏳ 待开始 | 12-25~26 | 前端开发 |
| check errors 0 | ⏳ | — | — |
| 完整无头自检 | ⏳ | — | 双 DPR + 详情冷启动 |
| 终包 ZIP + SHA-256 | ⏳ | — | — |
| 首期扶持问卷是否有效 | ⏳ 待确认 | — | — |
| upload（草稿） | ⏳ | — | task_id：— |
| @zweizhao 确认投稿 | ⏳ | — | — |
| 投稿 / publish_status_text | ⏳ | — | — |
