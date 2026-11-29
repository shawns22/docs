# task-01.3 分析：任务管理界面多视图模式（树形工作区 / 列表）

立项日期：2026-11-27  
过程稿：docs/Tasks/task-01.3/  
状态：🟡 分析中（analysis.md 已落地）

---

## 1. 问题描述

6 部与 12 部在任务管理、数据组织及查询方式上存在差异，现有任务管理界面无法同时满足两个部门的使用需求。  
需提供两种任务管理视图，**复用统一的任务数据及业务接口**，支持用户自由切换，并记忆上一次使用的视图模式。

---

## 2. 现状分析（基于代码事实）

### 2.1 前端现有任务管理页面

| 项 | 路径 | 说明 |
|---|---|---|
| 默认路由 | `routes.js` L12-14 | `path: ''` → `TaskListPage`，即主页 `/`，未登录会被路由守卫跳转到 Login |
| 任务创建 | `routes.js` L17-19 | `tasks/create` → `TaskCreatePage` |
| 任务详情 | `routes.js` L22-26 | `tasks/:taskId` → `TaskDetailPage` |
| 页面文件 | `src/renderer/src/pages/task/TaskListPage.vue` | 主页，使用 `splitpanes` 做左右分栏（统计区 + 表格区 + 属性面板） |
| API 封装 | `src/renderer/src/api/task/task.js` | `listTaskPageAPI`（`GET /judgement-tasks/page`）、`getTaskDetailAPI`、`updateTaskNameAPI`、`controlTaskAPI`、`forceStopTaskAPI`、`createTaskAPI` 等 |
| 状态记忆 | `src/renderer/src/utils/listViewState.mjs` | `saveListViewState` / `takeListViewState`，已用于记忆 `task-management:view-state`（分页、页码、关键词、机型、状态） |
| 权限工具 | `src/renderer/src/utils/permission.js` | `checkPermi('task:view')` 查询列表，`checkPermi('task:execute')` 控制任务 |
| 路由守卫 | `src/renderer/src/router/guards.js` | 未登录跳转 Login，登录态失效清除 token |

`TaskListPage.vue` 现有特征：
- 已实现：**分页、筛选（任务ID/机型/状态）、排序、轮询（1秒间隔）、上下文菜单（查看详情/启动/取消/停止/重试/强制停止/预览报告）、统计区、属性面板、任务名称编辑**
- 已实现：`splitpanes` 左右分栏（表格区 + 属性面板），但**没有按「机型/架次」的左右分栏**
- 已实现：列表字段包含 任务编号、任务名称、机型、飞行记录、规则模板/版本、阶段模板/版本、任务进度、当前状态、创建时间
- 未实现：**树形资源树**、**视图模式切换**、**机型/架次层级组织**

### 2.2 后端现有任务接口

| 接口 | 路径 | 权限 | 说明 |
|---|---|---|---|
| 分页查询任务管理列表 | `GET /judgement-tasks/page` | `task:view` | 返回 `TaskPageResp`（items/total/statistics/planeTypes） |
| 查询异步判读任务列表 | `GET /judgement-tasks` | `task:view` | 返回 `List<TaskSummaryResp>` |
| 查询任务详情 | `GET /judgement-tasks/{id}` | `task:view` | 返回任务详情 |
| 任务控制 | `POST /judgement-tasks/{id}/{operation}` | `task:execute` | start/cancel/retry/force-stop |
| 创建任务 | `POST /judgement-tasks` | — | HTTP 202 |

关键响应对象 `TaskListItemResp` 字段（源自 `TaskManagementRow`）：
- `taskId`、`taskName`、`planeTypeCode`（机型代码）、`planeCode`（飞机号/出厂编号？）、**`recordName`（文件名称）**、**`ruleTemplate.templateName`**（规则/ICD 版本名称）、**`stageTemplate.templateName`**、**`status`**（处理状态）、**`statusMessage`**（故障信息）、**`createdTime`**（上传/创建时间）、**`reportId`/`reportStatus`**（报告状态，支撑预览报告入口）

### 2.3 字段差距对照

需求要求的列表字段 vs 现有 `TaskListItemResp`：

| 需求字段 | 现有后端字段 | 状态 | 备注 |
|---|---|---|---|
| 机型 | `planeTypeCode` | ✅ 已有 | |
| 出厂编号 | `planeCode` | ⚠️ 存疑 | 字段名为 planeCode，语义需确认是否为出厂编号 |
| 飞机号 | `planeCode` 或 `recordName` | ⚠️ 存疑 | 无专门字段，需确认 |
| 文件名称 | `recordName` | ✅ 已有 | |
| 文件大小 | ❌ 无 | 缺失 | `TaskManagementRow` 与 `TaskListItemResp` 均无 fileSize |
| ICD 版本名称 | `ruleTemplate.templateName` / `stageTemplate.templateName` | ✅ 已有 | 需确认哪个对应「ICD 版本」 |
| 任务类型 | ❌ 无 | 缺失 | 无 `taskType` 字段，需确认来源 |
| 处理状态 | `status` | ✅ 已有 | |
| 故障信息描述 | `statusMessage` | ✅ 已有 | |
| 上传时间 | `createdTime` | ✅ 已有 | |

### 2.4 接口差距

| 需求 | 现有接口 | 状态 | 备注 |
|---|---|---|---|
| 列表模式：分页、筛选、排序 | `GET /judgement-tasks/page` | ✅ 已支持 | `TaskPageQueryReq` 已含 pageNum/pageSize/taskIdKeyword/planeTypeCode/statusGroup |
| 树形工作区：按机型、架次层级组织 | ❌ 无 | 缺失 | 现有接口返回平面分页列表，无按机型/架次分组的查询接口 |
| 视图模式记忆 | `listViewState.mjs` | ⚠️ 部分 | 已有分页/筛选状态记忆，无「视图模式」字段记忆，需扩展 |

---

## 3. 设计方案（拟）

### 3.1 前端视图切换（核心）

在 `TaskListPage.vue` 或新建视图容器组件，增加：
- **视图模式状态**：`viewMode`（`tree` / `list`），默认读取本地记忆，首次默认 `list`
- **切换控制器**：页面顶部增加视图切换按钮（如 Segmented / 按钮组），切换时写入本地记忆并重新渲染
- **两种布局互斥渲染**：
  - `tree` 模式：左右分栏（左侧机型资源树 + 右侧架次任务列表），分栏宽度可调
  - `list` 模式：全宽列表（复用现有 `TaskListPage.vue` 主体）

### 3.2 树形工作区模式（6 部）

| 子模块 | 设计 |
|---|---|
| 左侧机型资源树 | 按 `planeTypeCode`（机型）→ `recordName`/`flightDataId`（架次）两级展开；节点支持展开/折叠/选中；点击架次节点，右侧列表过滤为该架次下的任务 |
| 右侧架次任务列表 | 复用现有任务列表组件（分页、排序、筛选、操作入口），数据来源为选中架次下的任务 |
| 分栏宽度调整 | 复用 `splitpanes`（现有页面已引入） |

### 3.3 列表模式（12 部）

- 全宽列表，无左侧资源树
- 直接展示用户有权访问的架次及关联任务信息（复用现有 `TaskListPage.vue` 主体）
- 支持机型、架次、任务类型、处理状态、上传时间条件查询；分页、排序

### 3.4 组件复用（通用设计要求）

- 两种模式复用同一套任务领域模型及 `/judgement-tasks/page` 接口
- 公共列表、状态徽标、进度条、任务操作菜单（预览报告/启动/取消/停止/重试/强制停止）组件复用
- 权限控制统一：`task:view` 查看，`task:execute` 操作

### 3.5 视图模式记忆

- 复用 `src/renderer/src/utils/listViewState.mjs` 的 `saveListViewState` / `takeListViewState` 机制，新增 `viewMode` 字段（`tree`/`list`），切换时持久化，页面加载时恢复

---

## 4. 接口变更建议（后端，需单独确认）

### 4.1 字段补充（建议后端评估）

`TaskListItemResp` / `TaskManagementRow` 建议补充：
- **文件大小**（fileSize）：现行缺失，需后端从飞行数据表关联获取
- **任务类型**（taskType）：现行缺失，需确认来源（模板类型？任务来源？）
- **出厂编号/飞机号**语义确认：`planeCode` 是否即出厂编号，是否还需单独「飞机号」字段

### 4.2 树形查询接口（建议后端评估）

树形工作区模式需按「机型 → 架次」层级组织数据，现有 `GET /judgement-tasks/page` 返回平面列表，不足以直接驱动树形展示。建议后端评估以下两种方案之一：
- **方案 A**：新增接口 `GET /judgement-tasks/tree`，返回按机型分组的架次列表，每个架次带关联任务数（或任务ID列表）
- **方案 B**：在现有 `/judgement-tasks/page` 响应中新增 `planeTypes` 与分组元数据，前端在本地完成分组（适合数据量较小场景）

> 最终由后端评估是否需要新增接口，前端按约定好的契约对接。

---

## 5. 验收标准映射

| 验收标准 | 实现方式 |
|---|---|
| 支持树形工作区模式与列表模式自由切换 | 页面顶部视图切换控制器 + 布局互斥渲染 |
| 支持记忆并恢复用户上一次使用的视图模式 | 复用 `listViewState.mjs` 持久化 `viewMode` |
| 树形工作区能够正确展示机型及架次层级结构 | 左侧资源树按 `planeTypeCode`→架次两级渲染 |
| 切换架次节点时，右侧任务列表能够正确加载对应数据 | 左侧节点点击 → 右侧列表按架次过滤（复用 `/judgement-tasks/page` 筛选） |
| 任务列表完整展示所要求的数据字段 | 9 列字段（机型/出厂编号/飞机号/文件名称/文件大小/ICD 版本名称/任务类型/处理状态/故障信息/上传时间），其中文件大小/任务类型需后端补充 |
| 列表模式支持独立查询、筛选、排序及分页 | 复用现有 `TaskListPage.vue` 能力 |
| 完成报告预览及下载操作入口预留 | 上下文菜单保留「预览报告」入口（已有），下载报告入口预留不实现 |
| 两种视图模式的数据访问权限保持一致 | 统一走 `task:view` / `task:execute`，不新增单独权限 |
| 不影响现有任务创建、调度、执行及状态更新功能 | 仅改动列表页面展示层，不改 TaskCreate/TaskDetail/控制接口 |

---

## 6. 风险

| 风险 | 处置 |
|---|---|
| 后端 `TaskListItemResp` 缺少文件大小、任务类型字段 | 前端先按现有字段渲染，缺失字段显示「—」，等后端补充后再对齐；或先由后端评估是否加字段 |
| 树形工作区数据量大时，按机型/架次分组查询性能 | 优先用现有平面列表接口 + 前端本地分组；若数据量大，需后端新增树形聚合接口 |
| 视图模式切换与现有轮询（1秒）交互 | 切换模式后重置轮询基线，避免新旧视图数据混杂；属性面板打开时暂停轮询（现有逻辑已支持） |
| 分栏宽度调整与 `splitpanes` 现有属性面板分栏冲突 | 树形模式左侧为资源树、右侧为任务列表，属性面板可保留或在树形模式下折叠，需布局协调 |

---

## 7. 待确认项

1. **后端是否补充 `fileSize`、`taskType` 字段**？若不补充，前端如何展示（显示「—」或隐藏列）？
2. **`planeCode` 语义**是「出厂编号」还是「飞机号」？是否还需单独字段？
3. **树形工作区数据接口**：是新增 `GET /judgement-tasks/tree`，还是由前端基于现有平面列表接口本地分组？
4. **视图模式切换后**，现有轮询、属性面板、上下文菜单是否需要特殊处理？

---

> 本文档为分析阶段产出，不代表代码已改动。后续实施需按 `docs/Refs/01-飞参判读平台后端AI协作工作流程与标准-20261125.md` 编写 `spec.md` 与 `tasks.md`，并按 F1~Fn 流程逐条推进。**所有提交均需您亲自确认后执行。**
