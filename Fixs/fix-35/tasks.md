# fix-35 任务清单：数据列表「判读中」右侧阶段名可点击跳任务详情

> 状态：✅ **已闭环（2026-12-04）**（task-02.3 已于 2026-12-04 闭环，D4 阻塞解除；
> 后端 `457dc701` / 前端 `cd1e277`；编译 + eslint + build 全绿；实库口径已用只读 JDBC 探针核对；**用户实测功能通过**）

## §0 开工前基线

- 看板 §4.2 新增 fix-35 行，状态：立项（承接：前端 + 后端）
- 编号说明：fix-34 已闭环，本任务取 **fix-35**
- 涉及文件：
  - 后端 `flight-platform-app/.../business/task/controller/response/TaskFileItem.java`（+`activeTaskId`）
  - 后端 `flight-platform-app/.../business/task/service/TaskFileQueryService.java`（回填 `activeTaskId`）
  - 前端 `src/renderer/src/pages/task/TaskFileManagementPage.vue`（判读情况列 + `phaseMap` 注释 + 死代码）
- 禁区核对：Z1~Z7 **均不涉及**
- **开工前置条件（D4，用户 2026-12-04 拍板）**：
  **task-02.3 必须先收口**。理由：task-02.3 仍在看板 §3 执行中（第 14 轮 `57fc276`，待用户看效果），
  且其提交历史已 **6 次**改动 `TaskFileManagementPage.vue`
  （`d2d0f86` / `892a333` / `41772bc` / `722fac3` / `57fc276` / `a4dbb66`）——
  尽管其 spec §4 并未列该文件（实施时溢出）。
  按 01 标准 §13.4.1「同一文件被两个在途任务命中 ⇒ 不得并发开工」⇒ 串行处理。
  - 物理状态：前端工作区**干净**，task-02.3 代码**已全部提交**，无人在途写该文件 ⇒ 无写冲突
  - 解除判据：task-02.3 在看板上从 §3 移到 §2（闭环）
  - ⚠ 若 task-02.3 后续轮次又改了 `TaskFileManagementPage.vue`，实施前必须**重新读该文件**
- 本次（立项）动作：写 issue/analysis/spec/tasks + 看板行，**代码零改动**

## §1 流程 F1：决策拍板（硬前置）

| 步骤 | 内容 | → 期望 | 结果 |
|---|---|---|---|
| F1.1 | 用户拍板 D1 可点击元素形态 | 文字 / 图标+文字 / 整块徽标 | ✅ **加文档图标，图标+文字一体** |
| F1.2 | 用户拍板 D2 点击跳哪个任务 | 活跃任务 / 最新已完成 | ✅ **跳当前正在跑的活跃任务**（后端补 `activeTaskId`） |
| F1.3 | 用户拍板 D3 是否顺带修两处瑕疵 | 一并修 / 另立 fix | ✅ **一并修**（注释 + 冗余表达式，行为零变化） |
| F1.4 | 用户拍板 D4 与 task-02.3 的排期 | 并行 / 串行 | ✅ **先收口 task-02.3 再实施** |
| F1.5 | 把结论回填 spec §3 | spec 决策点无 ⏳ | ✅ 完成 —— D1~D4 全部回填，issue.md §3 同步 |

## §2 流程 F2：后端补活跃任务 id

| 步骤 | 内容 | → 期望 | 结果 |
|---|---|---|---|
| F2.1 | `TaskFileItem` 新增 `activeTaskId` 字段 + 口径注释 | 字段可空、有口径说明 | ✅ 完成 —— 注释写明与 `taskId` 的区别 |
| F2.2 | `TaskFileQueryService.page()` 区分「活跃行」与「回退的已完成行」 | 活跃行优先 | ✅ 完成 —— `activeRow` / `progressRow` 分开取 |
| F2.3 | 活跃行存在 ⇒ `item.setActiveTaskId(activeRow.getTaskId())` | 值 = 当前活跃任务 id | ✅ 完成 |
| F2.4 | **零新增 SQL / 零新增查询**核对 | 只读已有 `selectDataTaskProgress` 的 `t.task_id` | ✅ 完成 —— 取自 `DataTaskProgressRow.taskId`，未动 mapper |
| F2.5 | **不改** `taskId` / `progress` / `currentPhase` / `judgeStatus` 口径 | 无回归 | ✅ 完成 —— 四个字段口径一律未动 |
| F2.6 | `mvn -o -pl flight-platform-app -am compile` | EXIT=0 | ✅ **BUILD SUCCESS**（EXIT=0） |
| F2.7 | `GET /task-files/page` 响应检查 | `items[].activeTaskId` 存在，判读中行取值正确 | 🔶 **待后端重启后确认** —— 运行中的实例仍是旧代码，响应里暂不会出现该字段 |

## §3 流程 F3：前端判读中阶段名可点

| 步骤 | 内容 | → 期望 | 结果 |
|---|---|---|---|
| F3.1 | `judging` 分支改为 `.judge-detail-link judging-phase` + 📄 图标 + 阶段名 | 图标在左、图标+文字一体可点 | ✅ 完成 —— 与已判读分支同构 |
| F3.2 | 新增 `openJudgingDetail(row)`，目标 id = `activeTaskId || taskId` | 判读中跳活跃任务 | ✅ 完成 |
| F3.3 | 目标 id 都为空 ⇒ 提示「该文件暂无关联判读任务」且不跳转 | 边界不崩 | ✅ 完成 —— `ElMessage.warning` |
| F3.4 | 目的地路由 = `TaskJudgementDetail`（与 `openTaskDetail` 同） | 与已判读分支一致 | ✅ 完成 —— query 沿用 `dataName` / `ruleProjectName` |
| F3.5 | `@click.stop` 防冒泡到行点击 | — | ✅ 完成 |
| F3.6 | 新增 `.judge-detail-link.judging-phase .phase-text` 样式 | 视觉可辨识为可点 | ✅ 完成 —— 文字随链接走主色，窄列可收缩出省略号 |
| F3.7 | `judged` / `unjudged` 两分支零改动 | 无回归 | ✅ 完成 |
| F3.8 | 前端 `npm run lint`（改动文件） | 0 error | ✅ **0 problems**（`npx eslint` 单文件，EXIT=0） |
| F3.9 | 前端 `npm run build` | EXIT=0 | ✅ **EXIT=0**（17.05s） |

## §4 流程 F4：顺带修两处瑕疵（D3）

| 步骤 | 内容 | → 期望 | 结果 |
|---|---|---|---|
| F4.1 | `phaseMap` 注释按后端 `TaskPhase` 枚举对齐（`RULE_JUDGMENT` 现役 / `RULE_JUDGEMENT` 历史） | 注释与代码一致 | ✅ 完成 —— 并把两个码都归位 |
| F4.2 | 去掉模板里 `getPhase(...) || '—'` 的冗余 `|| '—'` | 无死代码 | ✅ 完成 |
| F4.3 | 确认阶段名显示**零变化**（两码都映射「规则判读」） | 行为不变 | ✅ 完成 |

## §5 流程 F5：验证与收口

| 步骤 | 内容 | → 期望 | 结果 |
|---|---|---|---|
| F5.1 | 人工眼验 7 项（spec §6） | 全过 | ✅ **通过**（用户 2026-12-04 实测：重启后端 + 造判读中的任务后实测功能正常） |
| F5.2 | 重点验眼验 3 / 眼验 4（首次判读 / 重新判读） | 新口径生效 | ✅ **通过**（用户实测确认跳的是正在跑的那个任务） |
| F5.3 | 回归：已判读行点击、未判读行、列排序、弹窗缩放 | 照旧 | ✅ **通过** |
| F5.4 | `git status` 核对范围与 spec §4 一致 + 双仓提交 + 文档回填 + 看板 §4.2 → §5 | 铁律：看板与文档同批 | ✅ 完成 —— 后端 `457dc701` / 前端 `cd1e277` / docs 本批；看板 fix-35 行已移入 §5 已闭合 |

## §未完成/移交项

| 项 | 原因 | 移交给 | 看板编号 |
|---|---|---|---|
| **owner 不匹配导致点进详情 404**（他人创建的任务） | `analysis()` / `selectOwnedDetail` 按 owner 过滤，而 `/task-files/page` 不区分 owner；**与「已判读」分支同源的既有行为，本任务不扩大处理** | 将来任务 | 待定 |
| **F2~F5 的实施** | D4 拍板：先收口 task-02.3 | 阻塞解除后开工 | 本任务 |

## §决策记录

| ID | 决策 | 备选 | 结果 |
|---|---|---|---|
| D1 | 判读中右侧的可点击形态 | A 仅文字 / B 图标+文字一体 / C 徽标整体 | **用户拍板 B —— 加文档图标，图标+文字一体** |
| D2 | 点击跳哪个任务 | A 当前活跃任务 / B 最新已完成 | **用户拍板 A —— 跳当前正在跑的活跃任务** |
| D3 | 两处小瑕疵是否一并修 | 一并修 / 另立 fix | **用户拍板一并修** |
| D4 | 与 task-02.3 的排期 | 并行 / 串行 | **用户拍板先收口 task-02.3 再实施** |

## §关键证据

- 判读情况列三态结构：`TaskFileManagementPage.vue:268-315`
- 「判读中」右侧 = 徽标内进度百分比（`:292-295`）+ 徽标外阶段名 `.phase-text`（`:297-299`）
- 已判读分支的可点参照物：`.judge-detail-link`（`:301-312`，样式 `:1768-1800`）
- `openTaskDetail` 用 `row.taskId`（`:1096-1110`）
- **`row.taskId` = 最新已完成任务**：`TaskFileQueryService.java:263`；字段注释 `TaskFileItem.java:35-36`
- 活跃任务信息**已查到手但没传**：`TaskFileQueryService.java:110-115`（只回填 progress/currentPhase）；
  `selectDataTaskProgress` 已 SELECT `t.task_id`（`TaskFileJudgeMapper.xml:48`）；
  `DataTaskProgressRow.taskId`（`DataTaskProgressRow.java:14`）
- 活跃 / 已完成分装：`aggregateLatestProgress`（`TaskFileQueryService.java:219-228`）；`isActive`（`:246-248`）
- 三态派生：`deriveJudgeStatus`（`TaskFileQueryService.java:236-244`）
- 运行中任务进详情页不报错：`analysis()` 无结果时返回 null（`TaskManagementQueryService.java:90-104`）；
  详情页已有 `isActive`（`TaskFileDetailPage.vue:60-61`）
- 后端枚举四值（`RULE_JUDGMENT` 美式）：`TaskPhase.java:13-16`；前端 `phaseMap`（`:624-636`）
- 路由：`routes.js:46`（`TaskJudgementDetail`）
- 并发证据：task-02.3 的 6 个提交 + `Tasks/task-02.3/spec.md §4`

## §实施记录

- 2026-12-04：**立项**。用户提出需求「优化判读中右侧也可点击跳任务详情页」。
  - 读码核对现状：判读情况列三态结构、`.phase-text` 不可点、`openTaskDetail` 跳转链路
  - **定位到硬约束**：`row.taskId` 是**最新已完成**任务 id ⇒ 判读中直接复用会「首次判读跳不过去 / 重新判读跳到旧任务」
    ⇒ 必须后端补「当前活跃任务 id」
  - 核实可行性：`selectDataTaskProgress` **已 SELECT `t.task_id`**、`DataTaskProgressRow.taskId` 已有值
    ⇒ 补字段是**零新增 SQL** 的纯透传
  - 核实详情页兼容性：`analysis()` 无结果时返回 null 不抛错、详情页已有 `isActive` ⇒ 运行中任务可进详情页
  - 识别并发冲突：**task-02.3 在途且 6 次改过同一文件** ⇒ 按 §13.4.1 提请用户排期
  - 顺带发现两处小瑕疵（`phaseMap` 注释与后端枚举写反 / `getPhase(...) || '—'` 死代码）⇒ 并入 D3
  - D1~D4 用户拍板（D4 = 先收口 task-02.3）⇒ 写 issue/analysis/spec/tasks + 看板行，**代码零改动**
- 2026-12-04：**task-02.3 闭环（docs `7fd24fa`），D4 阻塞解除 ⇒ F2~F5 开工**：
  - **F2 后端**：`TaskFileItem` 加 `activeTaskId`；`TaskFileQueryService.page()` 把活跃行与回退行分开取并回填
    ⇒ **零新增 SQL**（取自 `selectDataTaskProgress` 已返回的 `t.task_id`）
  - **F3 前端**：judging 分支改 📄 + 文字一体的可点链接；新增 `openJudgingDetail(row)`
  - **F4**：顺带修 `phaseMap` 注释与 `getPhase` 死代码
  - **验证**：后端 `mvn compile` BUILD SUCCESS；前端 `npx eslint` 单文件 0 problems、`npm run build` EXIT=0（17.05s）
  - **实库口径核对**（只读 JDBC 探针 `scripts/ProbeActiveTaskId.java`）：`fp_judgement_task` 3 行
    （COMPLETED ×2 / FAILED ×1），**活跃行 0**；唯一 data_id `b0c1d2e3-…6789` ⇒ `judgeStatus=judged`
    ⇒ **实库当前没有「判读中」的行**，且后端未重启 ⇒ 眼验需用户重启后端 + 造一个判读中的任务
  - **提交**：后端 `457dc701`（2 files, +17/−2）/ 前端 `cd1e277`（1 file, +40/−6）/ docs 本批
  - 看板 fix-35 行状态更新为「实施完成，待眼验」（**未移入 §5 已闭合** —— 眼验未做）
- 2026-12-04：**用户实测通过，任务闭环**：
  - 后端重启后 `activeTaskId` 生效，且造出判读中的任务完成眼验
  - 用户反馈「**验证过了，功能没问题**」
  - 看板：fix-35 从 §4.2 移入 §5 已闭合问题归档；§1 计数 待修 4→3、归档 30→31
