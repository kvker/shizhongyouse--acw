# 无头自检 actions 用例规划（诗中有色，待 dist-douyin 产出后截图落 PNG 目标）

> 依据：`references/preview-selftest.md`。完整自检必须：全套 actions 双 DPR（1 与 2）+ 独立 `--scene detail` 冷启动；每份 JSON ≤ 12 步；优先 `expect.appear` 正向断言；不把私有状态挂 `window`；单步最多等 14 秒。
> 目标/断言截图来自同一模拟器视口，单倍像素比例、每边 8–500 px；动态背景多时裁稳定文字/图标/控件部分。不确定能否唯一定位时用 `canvas_point`（归一化画布坐标 0–1）回退。

## 功能清单 → 用例 → 预期

| # | 功能/场景 | 触发操作 | 预期可见结果（正向断言） | 证据截图 |
| --- | --- | --- | --- | --- |
| F1 | Feed 首屏出画 | 启动即观察 | 标题「诗中有色」/ 一句诗 / 四个色块可见（非黑屏纯色） | `feed-start.png` |
| F2 | Feed 单击即时反馈 | 点一个色块 | 出现揭晓文字（色名/色值）或状态变化（`appear` 揭晓文案；旧提示变化用 `disappear`） | `feed-tap.png` |
| F3 | Feed → 详情 | 点平台主按钮 | 进入详情首题（出现题号/选项布局） | `detail-q1.png` |
| D1 | 答对一题 | 点正确色块 | 出现「正确/+1」与色名色值（`appear` 正确态文案） | `answer-right.png` |
| D2 | 答错一题 | 点错误色块 | 出现错误标记与正确答案色名（`appear` 错误态文案） | `answer-wrong.png` |
| D3 | 5 题到结算 | 依次答 5 题（每步点色块+下一题） | 结算页：猜中 x/5、评语、色卡缩略图、分享卡、再来一局（`appear` 结算元素） | `result.png` |
| D4 | 再来一局 | 点「再来一局」 | 回到第 1 题（`appear` 第 1 题元素；结算元素 `disappear`） | `replay.png` |
| D5 | 详情 → Feed 返回 | 点宿主返回 / 平台返回 | 回到 Feed 首屏（`appear` Feed 元素） | `back-feed.png` |

## 文件拆分（每份 ≤ 12 步，分别跑 DPR 1、2 与同实例往返）

1. `cases-flow.json`（feed 场景，F1→F2→…→D4→D5，约 10–12 步；一局 5 题每步「点色块（+下一题）」若超 12 步拆成两份：一局到结算一份 7–9 步，结算/再来一局/返回一份 3–4 步）。
2. 若「5 题 + 结算」超过 12 步，拆 `cases-settle.json`（前置到第 5 题）与 `cases-result.json`（结算→再来一局→返回）。
3. 另跑 `--scene detail` 详情冷启动（验证不依赖 Feed 初始化）。

## 待产物就绪后要做

- [ ] 从 `selftest` 首轮证据截图裁出目标 PNG（`target`）与 `expect.appear` 断言 PNG，放到 `selftest-actions/expected/`。
- [ ] 用画布布局核对 `canvas_point` 回退坐标（720×1560 设计坐标 → 0–1）。
- [ ] 跑 `web-preview.sh selftest dist-douyin --actions … --dpr both --evidence <工程外>/evidence` 与 `--scene detail`，把报告归档到 `artifacts/.../release/evidence/`（只存报告/哈希/截图路径，不往聊天窗发附件）。
- [ ] 记录产物 SHA-256、CLI 版本、用例版本、报告结论到 `release-progress.md` / `submission-materials-checklist.md` 进度表。
