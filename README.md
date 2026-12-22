# shizhongyouse--acw

「诗中有色（shizhongyouse）」游戏项目的 AI Context Workspace（ACW）。工作区承载知识、约定、任务上下文和状态；`projects/` 只承载具体业务交付物。

## 工作单元

| 工作单元 | 路径 | 说明 |
| --- | --- | --- |
| game | [projects/game](projects/game/) | 「诗中有色」竖屏 H5 游戏：Vite + TypeScript + Vitest 脚手架（移动端优先，只做抖音小站；草案与源数据已放入 `background/`） |

- 抖音小站子工程以后放在 `projects/game/douyin/`（尚未创建）。
- 工作区绝对路径：`/Users/zweizhao/project/self/shizhongyouse--acw`

## 目录

| 目录 | 用途 |
| --- | --- |
| [background](background/) | 稳定且可刷新的工作区背景 |
| [conventions](conventions/) | 长期约定、工作流规范与对话规则 |
| [artifacts](artifacts/) | 任务上下文、计划、进度与检查证据；活跃索引见 `artifacts/index.json` |
| [projects](projects/) | 具体业务交付物根目录 |
| `.agents/` | 动作清单 `recipes.json` 与运行期 Skills |

## 运行期 Skills

`$an-task`、`$an-task-split`、`$an-recipes`、`$an-refresh`、`$an-review`、`$an-archive`。修改工作区后，新启动的会话会自动加载这些 Skills。

## 快速开始

```bash
cd projects/game
npm install --registry=https://registry.npmmirror.com
npm run dev
```
