# fix-35 问题登记：数据列表「判读中」右侧阶段名可点击跳任务详情

状态：✅ 已闭环（2026-12-04，D1~D4 已拍板；用户实测功能通过；后端 `457dc701` / 前端 `cd1e277`）
关联：[analysis.md](./analysis.md) | [spec.md](./spec.md) | [tasks.md](./tasks.md)

---

## 1. 用户需求原文（2026-12-04）

> 立项新的fix任务；优化判读中右侧也可点击跳任务详情页

配图：数据列表「判读情况」列的一行 —— 徽标 `● 判读中 50%`（背景按 50% 渐变填充），
其右侧是灰色文字「阶段剖析」。

## 2. 需求拆解

- **R1**：「判读中」状态下，徽标右侧的**阶段名**（如「阶段剖析」）可点击
- **R2**：点击后跳转到**判读任务详情页**（与「已判读」分支同一目的地 `TaskJudgementDetail`）

## 3. 用户拍板结论（D1~D4）

| ID | 决策点 | 结论 |
|---|---|---|
| D1 | 可点击的元素形态 | **加文档图标，图标 + 文字一体**（与「已判读」分支的「📄 未通过」形态对称） |
| D2 | 判读中点击跳哪个任务 | **跳当前正在跑的活跃任务** ⇒ 后端 `TaskFileItem` 补 `activeTaskId`（**零新增 SQL**） |
| D3 | 上一轮分析发现的两处小瑕疵 | **一并修**（① `phaseMap` 注释与后端枚举写反；② `getPhase(...) \|\| '—'` 是死代码） |
| D4 | 与在途 task-02.3 的排期 | **先收口 task-02.3 再实施**（§13.4.1 同文件命中）⇒ 本任务当前**只做立项，不动代码** |

## 4. 现状与差距（详见 analysis.md）

| 维度 | 现状 | 目标 |
|---|---|---|
| 判读中徽标右侧 | 灰色纯文字 `.phase-text`，**不可点** | 可点：📄 图标 + 文字一体，链接色 |
| 判读中点击目标 | —— | 跳**当前活跃**任务的判读详情 |
| 行内 `taskId` 口径 | **最新已完成**任务 id（`TaskFileQueryService:263`） | 另加 `activeTaskId` = 当前活跃任务 id |
| 判读中时 `taskId` 的实际值 | 首次判读 = `null`；重新判读 = **上一次已完成**的任务 | ——（这正是必须补字段的原因） |
| `phaseMap` 注释 | 写「英式 JUDGEMENT」，而后端枚举是 `RULE_JUDGMENT`（美式），且被归进「历史/兼容值」分组 | 注释与实际枚举对齐 |
| `getPhase(...) \|\| '—'` | 死代码（`getPhase` 内部已保证非空） | 去掉冗余 `\|\| '—'` |

## 5. 涉及文件

**后端**（`backend/flight-platform-backend/`）

- `flight-platform-app/.../business/task/controller/response/TaskFileItem.java`（新增 `activeTaskId` 字段）
- `flight-platform-app/.../business/task/service/TaskFileQueryService.java`（回填 `activeTaskId`）

**前端**（`frontend/flight-platform-frontend/`）

- `src/renderer/src/pages/task/TaskFileManagementPage.vue`
  （判读情况列 `judging` 分支可点 + 新增跳转函数 + `phaseMap` 注释 + `getPhase` 死代码）

## 6. 禁区与并发核对

- 禁区 Z1~Z7：**均不涉及**（不碰 ClickHouse 配置、Keyword 注册、JSON Schema、错误码台账、消息幂等、时间窗语义）
- **并发（D4 的由来）**：~~**task-02.3 仍在看板 §3 执行中**（第 14 轮 `57fc276`，待用户看效果），~~
  且其提交历史已 **6 次**改动 `TaskFileManagementPage.vue`
  （`d2d0f86` / `892a333` / `41772bc` / `722fac3` / `57fc276` / `a4dbb66`）—— 尽管其 spec §4 并未列该文件（实施时溢出）。
  按 01 标准 §13.4.1「同一文件被两个在途任务命中 ⇒ 不得并发开工」，
  **用户拍板（D4）：先收口 task-02.3 再实施本任务**。
  ⇒ 本次**只写 issue / analysis / spec / tasks + 看板行，代码零改动**。
- 不涉及权限端点改动（`activeTaskId` 挂在既有 `GET /task-files/page` 响应里）⇒ 无需非 admin 账号权限复测。
