# task-01.5 任务需求：软件左边栏默认展开 + ICD 页面左侧树默认收起

立项日期：2026-11-27  
过程稿：docs/Tasks/task-01.5/  
状态：🟡 立项（待开发）

---

## 背景

软件启动时，左边栏（sidebar）与 ICD 页面左侧的树形组件（ICDProjectTree）的默认展开/收起状态与两个部门的使用习惯不一致，需要统一调整为：

1. 软件左边栏默认展开；
2. ICD 页面左侧树默认收起。

---

## 现状分析（基于代码事实）

### 1. 软件左边栏（sidebar）

| 文件 | 关键代码 | 现状 |
|---|---|---|
| `src/renderer/src/data/perspective/perspectiveOptions.js:23` | 默认透视图 `FlightParamsJudgment` 的 `sidebar.isMinimized: true` | 默认**收起** |
| `src/renderer/src/stores/layout/perspectiveStore.js:82-88` | `layoutToPanelSnapshot()` 兜底默认值 `sidebar: { isMinimized: false, ... }` | 仅作为兜底，实际以 localStorage 快照或透视图配置为准 |
| `src/renderer/src/stores/layout/panelStore.js:21` | `panelStates.sidebar = { isMinimized: false, ... }` | 初始值，会被 `initPerspective()` 覆盖 |
| `src/renderer/src/components/layout/MainLayout.vue:72-78` | 侧边窗格大小由 `isMinimized ? 0 : savedSize` 控制 | `isMinimized` 为 true 时大小为 0（收起） |

结论：软件启动时，默认透视图 `FlightParamsJudgment` 的 `sidebar.isMinimized: true` 被 `perspectiveStore.initPerspective()` 应用，**左边栏默认收起**。用户需求是确保软件启动时左边栏保持展开，即将默认透视图的 `sidebar.isMinimized` 改为 `false`。

### 2. ICD 页面左侧树（ICDProjectTree）

| 文件 | 关键代码 | 现状 |
|---|---|---|
| `src/renderer/src/components/icd/ICDProjectTree.vue:104-113` | `computeExpandedKeys(nodes)` 返回 `allIds.filter((id) => !collapsedKeys.has(id))`，初始 `collapsedKeys` 为空 `new Set()` | 默认**全部展开** |
| `src/renderer/src/components/icd/ICDProjectTree.vue:631-639` | `<el-tree :default-expanded-keys="expandedKeys" :auto-expand-parent="false" ... />` | `expandedKeys` 初始为 `[]`，但在 `fetchTree` 成功后立即被 `computeExpandedKeys` 赋值为全部节点ID，导致首次加载即全展开 |

结论：ICD 左侧树当前默认全部展开。用户需求是默认收起（即 `expandedKeys` 初始为空，或仅展开第一级机型节点）。

---

## 需求

### 1. 软件左边栏默认展开

- 修改默认透视图配置 `perspectiveOptions.js`，将 `sidebar.isMinimized` 从 `true` 改为 `false`，使软件启动时左边栏保持展开。
- 不新增交互，仅确保默认状态为展开；用户手动收起后的状态由现有 `panelStore` + localStorage 记忆逻辑保持。

### 2. ICD 页面左侧树默认收起

- 修改 `ICDProjectTree.vue`，使左侧树首次加载时所有节点默认收起（`expandedKeys` 初始为空）。
- 用户手动展开的节点，刷新后保持展开（复用现有 `collapsedKeys` 逻辑，从展开列表中排除已折叠节点）。
- 支持现有「全部展开 / 全部收起」菜单操作。

---

## 验收标准

- [ ] 软件启动后，左边栏（sidebar）默认处于展开状态，不被收起
- [ ] ICD 页面左侧树首次加载时，所有节点默认收起
- [ ] ICD 左侧树用户手动展开的节点，刷新后保持展开状态
- [ ] ICD 左侧树「全部展开 / 全部收起」菜单功能正常
- [ ] 左边栏展开/收起、ICD 树展开/收起不影响现有任务创建、调度、执行及状态更新功能

---

> 注：本 issue 为任务立项需求文档，后续开发需按 `docs/Refs/01-飞参判读平台后端AI协作工作流程与标准-20261125.md` 编写 spec.md 与 tasks.md，并按 F1~Fn 流程逐条推进。所有提交均需您亲自确认后执行。

