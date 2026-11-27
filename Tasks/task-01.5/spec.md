# task-01.5 任务规格：软件左边栏默认展开 + ICD 页面左侧树默认收起

状态：**✅ 已闭环**（2026-11-27，提交 hash：前端 f5e8636）

> 本文档为执行前快照，内容未随实施改动；实际落地与本文的差异见文末「§9 实施后差异」。

## 0a 上游依据
- `docs/Refs/01-飞参判读平台后端AI协作工作流程与标准-20261125.md`：§3.1.5 简单任务简化规则（需求明确、无决策性，可直接生成 tasks.md）；§4 代码改动边界；§6 验证标准
- `docs/Refs/03-flight-platform-frontend-项目结构分析报告-20261125.md`：§4 Electron 约定（主进程与预加载、包与构建约定）、§11 验证命令（`npm run lint`、`npm run build`）
- 代码事实：
  - `src/renderer/src/data/perspective/perspectiveOptions.js:23`：默认透视图 `FlightParamsJudgment` 的 `sidebar.isMinimized: true`，左边栏默认**收起**
  - `src/renderer/src/components/icd/ICDProjectTree.vue`：`computeExpandedKeys()` 默认返回全部节点ID，ICD 左侧树默认**全部展开**

## 0b 接手的前置问题
| 看板项 | 判定 | 理由 |
|---|---|---|
| — | 无适用 | `TASK-BOARD.md` 为空看板，历史任务已清零，无与本任务相关的待处理 fix |

## 1. 任务目标
- 做什么：软件启动时左边栏默认展开；ICD 页面左侧树首次加载时所有节点默认收起，用户手动展开的节点刷新后保持展开。
- 什么算成：软件启动后左边栏展开（`isMinimized: false`）；ICD 左侧树首次加载不展开任何节点；用户手动展开的节点刷新后仍展开；`npm run lint` 0 errors；`npm run build` EXIT=0。
- 本任务不碰什么：不碰后端任何代码、不碰 `ruoyi-*` 框架模块、不改路由/路由守卫、不改登录页业务逻辑。

## 1.3 任务分解（简化，共 3 步）
| 步骤 | 内容 | → 期望 | 对应章节 |
|---|---|---|---|
| S1 | `perspectiveOptions.js`：默认透视图的 `sidebar.isMinimized` 从 `true` 改为 `false` | 软件启动后左边栏默认展开 | §4、§5 S1 |
| S2 | `ICDProjectTree.vue`：ICD 左侧树默认收起（仅展开用户手动展开的节点，刷新后保持） | 打开 ICD 页面时左侧树所有节点收起；用户手动展开的节点刷新后保持展开 | §4、§5 S2 |
| S3 | `npm run lint` + `npm run build` | lint 0 errors，build EXIT=0 | §6 |

## 2. 规格来源与出入
| 来源 | 原文 | 仓库事实 | 本任务采用 |
|---|---|---|---|
| issue.md | 左边栏默认展开，ICD 左侧树默认收起 | `perspectiveOptions.js` `sidebar.isMinimized: true`；`ICDProjectTree.vue` `computeExpandedKeys()` 返回全部节点ID | 改为 `false`；仅展开用户手动展开的节点 |
| 01 §3.1.5 | 简单任务可直接生成 tasks.md，无需 spec.md | 任务明确、无决策点 | 简化流程，但为完整性仍补写 spec.md |
| 01 §6 | 验证需可执行命令 + 期望输出 | 后端 `mvn compile`，前端 `lint`/`build` | 纳入 §6 |

## 3. 决策点（无）
本任务需求明确、无决策性，按 01 §3.1.5 简化流程，无需决策点。

## 4. 实施范围
### 新建
- 无

### 修改
前端（独立仓库，单独提交）：
1. `frontend/flight-platform-frontend/src/renderer/src/data/perspective/perspectiveOptions.js`：默认透视图的 `sidebar.isMinimized` 从 `true` 改为 `false`
2. `frontend/flight-platform-frontend/src/renderer/src/components/icd/ICDProjectTree.vue`：引入 `userExpandedKeys` 记录用户手动展开的节点；`computeExpandedKeys` 仅返回用户手动展开的节点；`node-expand`/`node-collapse` 改为正向记录；`handleExpandAll`/`handleCollapseAll` 相应调整

### 测试改动
- 无（纯 UI 默认状态改动，无单测）

### 禁区外存量改动
- 无（不改后端，不改 `ruoyi-*`，不新增依赖）

## 5. 关键行为契约
- 软件启动后，左边栏（sidebar）默认处于展开状态（`isMinimized: false`），不被收起
- ICD 页面左侧树首次加载时，所有节点默认收起（`expandedKeys` 初始为空）
- 用户手动展开的节点，刷新后保持展开（复用 `userExpandedKeys` 集合）
- ICD 左侧树「全部展开 / 全部收起」菜单功能正常
- 不影响现有任务创建、调度、执行及状态更新功能

## 6. 验证方案
| 层级 | 可执行命令 | 期望输出 |
|---|---|---|
| 静态检查（前端） | `npm run lint`（cwd=`frontend/flight-platform-frontend`） | 改动文件 0 errors，EXIT=0 |
| 构建（前端） | `npm run build` | EXIT=0 |
| 实测左边栏 | 启动前端 `npm run dev`，打开窗口 | 左边栏默认展开，不被收起 |
| 实测 ICD 树 | 打开 ICD 页面 | 左侧树所有节点默认收起；手动展开节点后刷新，该节点仍展开 |

> 涉及错误码/权限/事件契约时需跑 `ErrorCodeCatalogTest` / `KafkaContractTest` / `BusinessPermissionContractTest`：本任务不新增错误码、不改事件、不改权限，故不强制。

## 7. 风险
| 风险 | 处置 |
|---|---|
| 左边栏默认展开后，用户习惯收起状态可能需要重新适应 | 用户手动收起后状态由 `panelStore` + localStorage 记忆，下次启动保持收起 |
| ICD 左侧树默认收起后，用户需要手动点开机型节点 | 属预期行为，符合「默认收起」需求；用户可点击「全部展开」菜单快速展开 |

## 8. 待澄清项
- 无（需求明确，无决策点）

## 9. 实施后差异
前端（提交 f5e8636）：
- `src/renderer/src/data/perspective/perspectiveOptions.js`：默认透视图 `FlightParamsJudgment` 的 `sidebar.isMinimized` 从 `true` 改为 `false`，软件启动后左边栏默认展开
- `src/renderer/src/components/icd/ICDProjectTree.vue`：引入 `userExpandedKeys` 记录用户手动展开的节点；`computeExpandedKeys` 仅返回用户手动展开的节点；`node-expand`/`node-collapse` 改为正向记录；`handleExpandAll`/`handleCollapseAll` 相应调整；ICD 左侧树默认收起

与 spec §4 计划一致，未新增文件，未碰后端，未碰 `ruoyi-*`，未新增依赖，未改路由/路由守卫，未改登录页业务逻辑。
