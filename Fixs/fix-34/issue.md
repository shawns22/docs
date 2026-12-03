# fix-34 问题登记：数据列表「规则详情」弹窗改造为「选规则 + 生成报告」

状态：🔨 实施中（D1~D4 已拍板，F1 完成，可开工）
关联：[analysis.md](./analysis.md) | [spec.md](./spec.md) | [tasks.md](./tasks.md)

---

## 1. 用户需求原文（2026-12-03）

> 对这个规则详情页弹出的对话框改造，不再显示执行结果，改为主体左右结构，左边是列表，展示规则列表的全部工程节点，
> 选中其中一个节点，右边树形结构显示这个 project 的全部规则节点，包括文件夹节点，每个节点前有一个复选框，
> 支持多选，并且顶部有全选/取消全选按钮，主体下方有生成报告的一个开关，以及确定按钮

配图：现状是「数据判读测试专用数据-260323-V1.dat」的判定清单（0 通过 / 6 未通过 / 0 异常 + Rule 1~6 逐条）。

## 2. 需求拆解

- **R1 去执行结果**：弹窗不再显示判读统计（通过/未通过/异常）与逐条规则判定清单
- **R2 主体左右结构**
  - 左：**规则列表的全部工程节点**（列表）
  - 右：**选中 project 的全部规则节点**（树形，**含文件夹节点**）
- **R3 每节点复选框 + 多选**
- **R4 顶部**：全选 / 取消全选按钮
- **R5 主体下方**：生成报告开关 + 确定按钮

## 3. 用户拍板结论（D1~D4）

| ID | 决策点 | 结论 |
|---|---|---|
| D1 | 点「确定」后做什么 | **只回传选择，暂不提交**（本任务不接提交链路） |
| D2 | 右侧树里的模板节点要不要带复选框 | **能勾选**（后端 scope 加 TEMPLATE 属于将来接提交时的事，本任务不落库） |
| D3 | 与现有「规则详情」弹窗的关系 | **就是改造现有那个弹窗**（完全替换判定清单） |
| D4 | 规则工程列表接口要 `template:view`、数据列表页只要 `task:view`，权限落差怎么处理 | **后端放宽**：`task:view` 也能读工程列表 |
| D5 | 左侧工程列表默认选中哪个 | **预选当前行关联的工程**（按 `row.ruleProjectName` 匹配） |

## 4. 现状与差距（详见 analysis.md）

| 维度 | 现状 | 目标 |
|---|---|---|
| 内容 | 判读统计条 + 逐条规则判定清单 | 工程列表 + 规则节点树（复选多选） |
| 布局 | 单列 | 左右两栏 |
| 树 | 无 | `GET /rule-projects/{id}/tree`（含文件夹与模板） |
| 复选 | 无 | 每节点复选框 + 全选/取消全选 |
| 底部 | 无 | 生成报告开关 + 确定按钮 |
| 确定 | 无（只读弹窗） | 回传 `{ projectId, projectName, keys, generateReport }` |

## 5. 涉及文件

**后端（`backend/flight-platform-backend/`）**

- `flight-platform-app/.../business/ruleproject/controller/RuleProjectController.java`（`list` / `tree` 两个只读端点的权限放宽）

**前端（`frontend/flight-platform-frontend/`）**

- `src/renderer/src/api/template/ruleProject.js`（新建：工程列表 / 工程树两个接口封装）
- `src/renderer/src/pages/task/TaskFileManagementPage.vue`（弹窗改造主体）

## 6. 禁区与并发核对

- 禁区 Z1~Z7：**均不涉及**
- 并发：fix-33（前端 5 文件）尚未提交，本任务在同一工作区叠加；
  工作区里还有**他人在途改动** `src/renderer/src/pages/task/TaskFileDetailPage.vue`（移除任务概览卡片）⇒ **不得触碰**
- 权限端点改动 ⇒ 按 AGENTS.md §5「涉及权限的端点必须用非 admin 账号复测」
