# task-01.5 任务清单：软件左边栏默认展开 + ICD 页面左侧树默认收起

状态：✅ 已闭环（2026-11-27，前端提交 f5e8636）

## §0 开工前基线
- 前端 git 仓库：`main` 分支
- 现状确认（已核对代码）：
  - `src/renderer/src/data/perspective/perspectiveOptions.js:23`：默认透视图 `FlightParamsJudgment` 的 `sidebar.isMinimized: true`，即左边栏默认**收起**
  - `src/renderer/src/components/icd/ICDProjectTree.vue`：`computeExpandedKeys()` 默认返回全部节点ID，ICD 左侧树默认**全部展开**

## §任务步骤（简化，共 3 步）

| 步骤 | 内容 | → 期望 | 状态 |
|---|---|---|---|
| S1 | `perspectiveOptions.js`：默认透视图的 `sidebar.isMinimized` 从 `true` 改为 `false` | 软件启动后左边栏默认展开 | ✅ 已完成 |
| S2 | `ICDProjectTree.vue`：ICD 左侧树默认收起（`expandedKeys` 初始为空，不全量展开） | 打开 ICD 页面时，左侧树所有节点收起；用户手动展开的节点刷新后保持展开 | ✅ 已完成 |
| S3 | `npm run lint` + `npm run build` | lint 0 errors，build EXIT=0 | ✅ 已完成 |


## §未完成/移交项
| 项 | 原因 | 移交给 | 看板编号 |
|---|---|---|---|
| 无 | — | — | — |

## §决策记录
| ID | 决策 | 备选 | 结果 |
|---|---|---|---|
| — | 简单任务，无决策点，按 01 §3.1.5 简化流程直接生成 tasks.md | — | — |

## §关键证据
- 前端 lint：`npx eslint src/renderer/src/data/perspective/perspectiveOptions.js src/renderer/src/components/icd/ICDProjectTree.vue` → 0 errors，EXIT=0（3 个 prettier warning 不影响功能）
- 前端构建：`npm run build` → `✓ built in 42.34s`，EXIT=0
- 提交 hash：前端 `f5e8636`

## §实施记录
- 跨仓提交：前端 `f5e8636`（frontend 仓库，单独一次提交）
- 提交前 `git add` 仅 2 个目标文件，未带入其他未提交改动
