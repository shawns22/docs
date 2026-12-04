# fix-35 任务规格：数据列表「判读中」右侧阶段名可点击跳任务详情

状态：✅ 已闭环（2026-12-04，D1~D4 已拍板；用户实测功能通过；后端 `457dc701` / 前端 `cd1e277`）
关联：[issue.md](./issue.md) | [analysis.md](./analysis.md) | 代码基线：前端 `0d143a7` + 后端 `64599079`

---

## §0a 上游依据

- 看板：`docs/TASK-BOARD.md` §4.2 fix-35 行（本次立项）
- 用户 2026-12-04 会话需求（原文见 issue.md §1）
- 相关代码：
  - 前端 `src/renderer/src/pages/task/TaskFileManagementPage.vue`（判读情况列 + `openTaskDetail`）
  - 后端 `.../business/task/controller/response/TaskFileItem.java`（行 DTO）
  - 后端 `.../business/task/service/TaskFileQueryService.java`（`/task-files/page` 聚合）
- 禁区核对（Z1~Z7）：**均不涉及**

## §0b 接手的前置问题

- 看板 §4.2 现有待修项 fix-02 / fix-03 / fix-22 与本任务**无文件重叠**（fix-02 涉及应用数据目录、fix-03 涉及 package.json 与 TestBot.ico、fix-22 为 UI 视觉专项）
- ⚠ **与在途 task-02.3 的同文件命中（阻塞项）**：task-02.3 仍在 §3 执行中（第 14 轮 `57fc276`，待用户看效果），
  其提交历史已 **6 次**改动 `TaskFileManagementPage.vue`（`d2d0f86` / `892a333` / `41772bc` / `722fac3` / `57fc276` / `a4dbb66`），
  尽管其 spec §4 并未列该文件。
  按 01 标准 §13.4.1「同一文件被两个在途任务命中 ⇒ 不得并发开工」，
  **用户 2026-12-04 拍板 D4：先收口 task-02.3，再实施本任务**。
  ⇒ 本任务当前**只做立项（issue/analysis/spec/tasks + 看板行），代码零改动**；
  F2 及其后全部流程**待 task-02.3 闭环后**开工，并在 tasks.md §0 留痕。

---

## §1 任务目标

### 1.1 做什么

把数据列表页「判读情况」列中，**「判读中」状态下徽标右侧的阶段名**（如「阶段剖析」）改成可点击：

- 形态按 **D1**：阶段名前加 **📄 文档图标**，图标 + 文字一体，链接色（与「已判读」分支的「📄 未通过」形态对称）
- 点击跳转到**判读任务详情页**（`TaskJudgementDetail`），与「已判读」分支同一目的地
- 跳的目标按 **D2**：**当前正在跑的活跃任务**（不是「最新已完成」的那次）
  ⇒ 后端 `TaskFileItem` 新增 `activeTaskId` 字段（**零新增 SQL** 的纯透传）
- 顺带按 **D3** 修掉两处小瑕疵：`phaseMap` 注释与后端枚举写反、`getPhase(...) || '—'` 死代码

### 1.2 什么算成

- 数据列表里任一**判读中**的行，徽标右侧显示「📄 阶段剖析」，鼠标悬停呈链接态，点击进入**该行当前正在跑的**那个判读任务详情
- **首次判读**（此前从未判读过）的行也能点进去（`taskId=null` 的老坑被绕开）
- **重新判读**的行点进去看到的是**正在跑的那次**，不是上一次已完成的
- 「已判读」「未判读」两态行为**零变化**
- 后端 `mvn -o -pl flight-platform-app -am compile` EXIT=0；前端 `npm run lint` 0 error、`npm run build` EXIT=0；**人工眼验通过**

### 1.3 本任务不碰

- 不改「已判读」分支的结论配色与跳转逻辑（fix-27 / `a4dbb66` 已定稿）
- 不改判读状态的三态派生口径（`deriveJudgeStatus`）、进度口径（步骤简单平均）、阶段枚举与推进顺序（`TaskPhase`）
- 不改「规则详情」列（judging 时本就 `disabled`，本任务不动）
- 不改 `/task-files/page` 的接口路径、权限（`task:view`）、筛选 / 分页 / 排序参数
- 不动 task-02.3 的任何文件（`TaskFileDetailPage.vue`、`TaskJudgementWorkspace.vue`、`components/TaskStagePanel.vue` 等）
- 不接判读提交链路（与 fix-34 同口径：本任务只做跳转，不发任何写请求）

### 1.4 任务分解（流程 → 步骤）

| 流程 | 名称 | 目标 | 产物 | 验收判据 | 对应章节 |
|---|---|---|---|---|---|
| F1 | 决策拍板 | 明确 D1~D4 口径 | spec §3 回填 | 用户确认 | §3 |
| F2 | 后端补活跃任务 id | `TaskFileItem` 加 `activeTaskId` 并回填 | 后端 2 文件 | 编译 EXIT=0；`/task-files/page` 响应含该字段 | §5.1 |
| F3 | 前端判读中阶段名可点 | 图标+文字一体可点，跳活跃任务详情 | 前端 1 文件 | lint/build EXIT=0；眼验通过 | §5.2 |
| F4 | 顺带修两处瑕疵 | `phaseMap` 注释 + `getPhase` 死代码 | 前端 1 文件（同 F3） | lint 0 error；行为零变化 | §5.3 |
| F5 | 验证与收口 | 眼验 + 文档回填 + 看板 + 单任务单提交 | commit hash + 文档回填 | 眼验通过 + hash 回填 | §6、§7 |

> **F1 已完成**；**F2~F5 的开工前置条件 = task-02.3 收口**（§0b / D4）。

---

## §2 规格来源与出入

| 来源 | 原文 / 现状 | 仓库事实 | 本任务采用 |
|---|---|---|---|
| 用户需求 ① | 「判读中右侧也可点击跳任务详情页」 | 右侧 = 阶段名 `.phase-text`，纯文字不可点 | 改成可点（D1：📄 + 文字一体） |
| 用户需求 ② | 「跳任务详情页」 | 「已判读」分支跳 `TaskJudgementDetail` | 同一目的地，不新造路由 |
| 代码事实 | —— | `row.taskId` = **最新已完成**任务 id | 判读中另用 `activeTaskId`（D2） |
| 代码事实 | —— | `selectDataTaskProgress` 已 SELECT `t.task_id` | 零新增 SQL，纯透传 |
| 代码事实 | —— | `analysis()` 无结果时返回 null 不抛错 | 运行中任务可进详情页，无需额外兜底 |

**出入**：无。

---

## §3 决策点（已确认）

| ID | 决策 | 备选 | 结果 |
|---|---|---|---|
| D1 | 判读中右侧的可点击形态 | A 仅文字可点 / B 加 📄 图标、图标+文字一体 / C 徽标整体可点 | **用户拍板 B —— 加文档图标，图标 + 文字一体**（与「已判读」分支形态对称） |
| D2 | 判读中点击跳哪个任务 | A 跳当前活跃任务（后端补 `activeTaskId`）/ B 沿用 `taskId`（不改后端） | **用户拍板 A —— 跳当前正在跑的活跃任务**（B 会导致首次判读跳不过去、重新判读跳到旧任务） |
| D3 | 上一轮分析发现的两处小瑕疵 | 一并修 / 另立 fix | **用户拍板一并修**（纯注释 + 一处冗余表达式，行为零变化） |
| D4 | 与在途 task-02.3 的排期 | 并行实施（登记重叠）/ 先收口 task-02.3 | **用户拍板先收口 task-02.3 再实施**（§13.4.1 同文件命中） |

---

## §4 实施范围

### 新建

- `docs/Fixs/fix-35/{issue,analysis,spec,tasks}.md`

### 改动

**后端** `flight-platform-app/.../business/task/`

- `controller/response/TaskFileItem.java`
  - 新增字段 `private String activeTaskId;`
  - 注释口径：**当前活跃（PENDING/RUNNING/CANCELLING）判读任务 ID**，供「判读中」行跳转任务详情；无活跃任务时为 null
- `service/TaskFileQueryService.java`（`page()` 内 progress 回填处）
  - 把「活跃行」与「回退用的已完成行」分开取：`activeRow = activeProgress.get(dataId)`，
    `progressRow = activeRow != null ? activeRow : completedProgress.get(dataId)`
  - `activeRow != null` ⇒ `item.setActiveTaskId(activeRow.getTaskId())`
  - ⚠ **不改动** `progress` / `currentPhase` 的取值口径，也不改 `judgeStatus` 派生

**前端** `src/renderer/src/pages/task/TaskFileManagementPage.vue`

- 判读情况列 `judging` 分支（`:297-299`）：`.phase-text` 改为
  `<span class="judge-detail-link judging-phase" @click.stop="openJudgingDetail(row)">` +
  `<el-icon><Document /></el-icon>` + 阶段名文字（图标在左，与已判读分支同构）
- 新增 `openJudgingDetail(row)`：目标 id 取 `row.activeTaskId || row.taskId`；都为空 ⇒
  `ElMessage.warning('该文件暂无关联判读任务')`；否则 `router.push({ name: 'TaskJudgementDetail', params: { taskId }, query })`
  （query 沿用 `openTaskDetail` 的 `dataName` / `ruleProjectName`）
- 样式：新增 `.judge-detail-link.judging-phase`（链接色 + hover 底色），复用既有 `.judge-detail-link:hover`
- `phaseMap` 注释修正（D3）：现役四值按后端枚举写为 `STAGE_ANALYSIS / RULE_JUDGMENT / GRAPH_GENERATION / REPORT_GENERATION`；
  `RULE_JUDGEMENT`（英式）移入「历史/兼容值」分组
- `getPhase(...) || '—'` 冗余 `|| '—'` 去除（D3）：模板改为 `{{ getPhase(row.currentPhase) }}`

### 测试改动

- 无新增自动化测试。
  理由：后端改动是**已有查询结果的字段透传**（不新增 SQL、不改判定口径、不改权限）；
  前端为纯模板/样式改动，前端仓无测试框架。
  ⇒ 验证以「编译 + lint + build + 人工眼验」为准（§6）。

---

## §5 关键行为契约

### 5.1 F2 后端补 `activeTaskId`

1. `GET /task-files/page` 的每个 item 增加 `activeTaskId`（String，可空）
2. 口径 = **该 data_id 当前活跃判读任务**的 task_id（活跃 = PENDING / RUNNING / CANCELLING）
3. **零新增 SQL / 零新增查询** —— 取值来自 `selectDataTaskProgress` 已返回的 `t.task_id`
4. `judgeStatus = judging` 的行 ⇒ `activeTaskId` 必有值（judging ⇔ 存在活跃任务）
5. 非 judging 的行 `activeTaskId` 为 null（前端不使用）
6. **不改变** `taskId` 的现有口径（仍是最新已完成任务）—— 已判读分支继续用它

### 5.2 F3 前端判读中阶段名可点

1. `judging` 分支渲染：`📄` + 阶段名，整块是 `.judge-detail-link` 形态（链接色、hover 底色）
2. 点击 ⇒ `openJudgingDetail(row)`；目标 id = `row.activeTaskId || row.taskId`；都为空 ⇒ 提示「该文件暂无关联判读任务」且**不跳转**
3. 目的地路由 = `TaskJudgementDetail`（与 `openTaskDetail` 同一路由、同一 props 形态）
4. `@click.stop` —— 避免冒泡到行点击
5. `judged` / `unjudged` 分支**行为零变化**
6. 整格 `title`（`judgeCellTitle`）同步把阶段名带上（已有，`:648-656`），截断时可悬浮看全
7. 图标与文字一体 ⇒ 点图标或点文字都能跳

### 5.3 F4 顺带修两处瑕疵

1. `phaseMap` 注释与后端 `TaskPhase` 枚举对齐（`RULE_JUDGMENT` 为现役、`RULE_JUDGEMENT` 为历史兼容值）
2. 模板里 `getPhase(row.currentPhase) || '—'` 的冗余 `|| '—'` 去除（`getPhase` 恒返回非空）
3. **显示行为零变化**

### 5.4 异常与边界

- `activeTaskId` 为空（理论上仅出现在两次聚合查询之间的毫秒级竞态）⇒ 前端回退到 `row.taskId`；仍为空 ⇒ 提示不跳转
- 阶段名为空（`currentPhase` 为 null）⇒ `getPhase` 返回 `—`；此时不渲染可点链接（无可点语义）
- 点进去的任务**已被他人创建**（owner 不匹配）⇒ `analysis()` / `selectOwnedDetail` 按 owner 过滤 ⇒ 404。
  **与「已判读」分支同源的既有行为**，本任务不扩大处理（登记 §8）

---

## §6 验证方案

| 层级 | 做法 | 期望输出 |
|---|---|---|
| 编译 | 后端 `mvn -o -pl flight-platform-app -am compile` | EXIT=0 |
| 静态 | 前端 `npm run lint`（改动文件） | 0 error |
| 构建 | 前端 `npm run build` | EXIT=0 |
| 接口 | `GET /task-files/page` 返回体检查 | `items[].activeTaskId` 字段存在；判读中行取值为活跃任务 id |
| 眼验 1 | 数据列表任一**判读中**行 | 徽标右侧显示「📄 阶段剖析」，链接色，hover 有底色 |
| 眼验 2 | 点阶段名 / 点图标 | 都跳到判读详情页，URL 的 `taskId` = 当前活跃任务 id |
| 眼验 3 | 挑一个**首次判读**（此前无历史）的行 | 能跳进去（旧口径此处必失败） |
| 眼验 4 | 挑一个**重新判读**的行 | 跳进去看到的是**正在跑**的那次，不是上一次已完成 |
| 眼验 5 | 「已判读」行 | 结论图标/文字点击行为**与改动前完全一致** |
| 眼验 6 | 「未判读」行 | 右侧无内容，无变化 |
| 眼验 7 | 窄窗口下该列 | 阶段名截断，悬浮 title 显示完整文案 |

⚠ **必须人工眼验**：模板与样式改动静态检查看不出来。
⚠ 眼验 3 / 眼验 4 需真实存在「首次判读中」与「重新判读中」的数据行。

---

## §7 风险

| 风险 | 处置 |
|---|---|
| 与 task-02.3 同文件命中（§0b） | 用户已拍板 D4：**先收口 task-02.3 再实施**；实施前复核该文件是否又被改动 |
| 后端加字段影响既有响应消费方 | 字段为**新增且可空**，旧前端忽略未知字段 ⇒ 向后兼容；前端与后端同期上线 |
| `activeTaskId` 与 `taskId` 语义混淆 | 注释写明口径；`taskId` **不动**；前端 `activeTaskId \|\| taskId` 回退有注释 |
| owner 不匹配导致跳转 404 | 既有行为（已判读分支同款），不扩大处理，登记 §8 |
| 阶段名很长时点击区被压缩 | `.phase-text` 已有 `text-overflow: ellipsis`；点击区是文字本身，宽度不足时用户可能点不到 ⇒ 眼验 7 关注 |
| 两处「顺带修」被当作无关改动 | 同一文件、同一次提交，spec §4 已逐条列出 |

---

## §8 待澄清项

- **owner 不匹配导致点进详情 404** —— `analysis()` 与 `selectOwnedDetail` 按 owner 过滤，
  而 `/task-files/page` 的 SQL 不区分 owner ⇒ 他人创建的任务点进去 404。
  **与「已判读」分支同源的既有行为，本任务不扩大处理** ⇒ 登记为将来任务（看板编号待定）。
- **D4 阻塞解除的判据**：task-02.3 闭环（看板 §3 → §2）后，F2~F5 方可开工。
  若 task-02.3 的后续轮次又改了 `TaskFileManagementPage.vue`，实施前必须重新读该文件。

---

## §9 实施后差异

> 2026-12-04 实施完成（task-02.3 当日闭环，D4 阻塞解除）；用户实测通过，任务闭环。

### 9.1 后端改动（2 个文件，提交 `457dc701`）

| 文件 | 改动 | 对应 |
|---|---|---|
| `.../business/task/controller/response/TaskFileItem.java` | 新增 `private String activeTaskId;` + 口径注释（与 `taskId` 的区别写明） | F2.1 |
| `.../business/task/service/TaskFileQueryService.java` | `page()` 内把「活跃行」与「回退的已完成行」分开取：`activeRow = activeProgress.get(dataId)`，`progressRow = activeRow != null ? activeRow : completedProgress.get(dataId)`；`activeRow != null` ⇒ `item.setActiveTaskId(activeRow.getTaskId())` | F2.2 / F2.3 |

**零新增 SQL / 零新增查询** —— `activeTaskId` 取自 `selectDataTaskProgress` 已返回的 `t.task_id`（`DataTaskProgressRow.taskId`）。
`taskId` / `progress` / `currentPhase` / `judgeStatus` 的口径**一律未动**。

### 9.2 前端改动（1 个文件，提交 `cd1e277`）

| 改动 | 对应 |
|---|---|
| 判读情况列 `judging` 分支：`.phase-text` 改为 `<span class="judge-detail-link judging-phase" title="查看任务详情" @click.stop="openJudgingDetail(row)">` + `<el-icon><Document /></el-icon>` + 阶段名 | F3.1 / F3.4 / F3.5 |
| 新增 `openJudgingDetail(row)`：目标 id = `row.activeTaskId || row.taskId`；都为空 ⇒ `ElMessage.warning('该文件暂无关联判读任务')` 且不跳转；目的地路由 `TaskJudgementDetail`（与 `openTaskDetail` 同），query 沿用 `dataName` / `ruleProjectName` | F3.2 / F3.3 |
| 新增样式 `.judge-detail-link.judging-phase .phase-text { color: inherit; flex-shrink: 1; min-width: 0 }` —— 阶段名随链接走主色，窄列里可收缩出省略号 | F3.6 |
| `phaseMap` 注释按后端 `TaskPhase` 枚举对齐（`RULE_JUDGMENT` 列为现役、`RULE_JUDGEMENT` 移入历史兼容值分组） | F4.1 |
| 模板去掉 `getPhase(row.currentPhase) \|\| '—'` 的冗余 `\|\| '—'` | F4.2 |

`judged` / `unjudged` 两分支**零改动**（F3.7）。

### 9.3 验证结果（2026-12-04）

| 项 | 命令 / 做法 | 结果 |
|---|---|---|
| 后端编译 | `mvn -o -pl flight-platform-app -am compile` | **BUILD SUCCESS**（EXIT=0） |
| 前端静态检查 | `npx eslint src/renderer/src/pages/task/TaskFileManagementPage.vue` | **0 problems**（EXIT=0） |
| 前端构建 | `npm run build` | **EXIT=0**（17.05s） |
| **实库口径核对** | 只读 JDBC 探针 `docs/Fixs/fix-35/scripts/ProbeActiveTaskId.java` | `fp_judgement_task` 共 3 行（**COMPLETED ×2、FAILED ×1**），**活跃行 0**；唯一 data_id `b0c1d2e3-…6789` 有 completed=2 / active=0 ⇒ `judgeStatus=judged`（与 `GET /task-files/page` 返回一致） |
| 接口连通性 | 登录 admin 后调 `GET /task-files/page` | HTTP 200；返回 1 行 `judged`（dev 数据集），字段结构正常 |

⚠ **眼验的两个前置条件**（提交时后端未重启、实库无 `judging` 行）由**用户**补齐：
① 重启后端使 `activeTaskId` 生效；② 发起一次处于「判读中」的判读任务。
⇒ **2026-12-04 用户实测「功能没问题」，眼验通过，任务闭环。**

### 9.4 未做 / 移交

| 项 | 原因 | 移交给 |
|---|---|---|
| ~~眼验 7 项 + 回归~~ | ✅ 已由用户实测完成（2026-12-04） | — |
| owner 不匹配导致点进详情 404 | 与「已判读」分支同源的既有行为，本任务不扩大处理 | 将来任务（看板编号待定） |
