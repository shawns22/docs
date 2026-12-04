# fix-35 调研分析：数据列表「判读中」右侧阶段名可点击跳任务详情

> 调研基线：前端 `0d143a7`、后端 `64599079`
> 全部结论来自实际读码。关键出处见文末「§6 关键证据」。

---

## 1. 「判读情况」列的三态结构

`TaskFileManagementPage.vue:268-315` 一列三态，共用一个 `.judge-cell` 容器（`:275`）：

| 状态 | 徽标 | 徽标右侧 | 可点？ |
|---|---|---|---|
| `judging`（判读中） | `.status-badge.judging.is-progress`（`:279-296`） | `.phase-text` = 阶段名（`:297-299`） | ❌ **不可点** |
| `judged`（已判读） | `.status-badge.judged` | `.judge-detail-link` = 📄 + 结论（`:301-312`） | ✅ 点图标或文字都跳详情 |
| `unjudged`（未判读） | `.status-badge.unjudged` | 无 | — |

**「判读中」的右侧其实有两段信息**，位置不同：

1. **徽标内右端**：进度百分比 `50%`（`.badge-progress`，`:292-295`）—— 徽标背景按同一数值渐变填充（`.status-badge.is-progress`，`:1861`）
2. **徽标外右侧**：阶段名 `.phase-text`（`:297-299`）—— 灰色 `#475569`、caption 字号、超长省略号

本任务要动的就是第 2 段。

## 2. 关键根因：`taskId` 是「最新已完成」任务，不是「当前正在跑」的任务

`openTaskDetail(row)`（`:1096-1110`）跳转用 `row.taskId`：

```js
function openTaskDetail(row) {
  if (!row.taskId) {
    ElMessage.warning('该文件暂无关联判读任务')
    return
  }
  router.push({ name: 'TaskJudgementDetail', params: { taskId: row.taskId }, query })
}
```

而 `row.taskId` 的后端口径（`TaskFileQueryService.java:263`）：

```java
item.setTaskId(latestCompleted == null ? null : String.valueOf(latestCompleted.getTaskId()));
```

`latestCompleted` = **data_id 维度最新已完成（COMPLETED）判读任务**。⇒ 判读中时：

| 场景 | `row.taskId` | 直接复用 `openTaskDetail` 的后果 |
|---|---|---|
| 首次判读（从无到有） | `null` | 弹「该文件暂无关联判读任务」，**根本跳不过去** |
| 重新判读（有历史） | 上一次**已完成**的任务 id | 跳进去看到的是**旧任务**，不是正在跑的那个 |

⇒ **本需求不是纯前端改动**：必须先让前端拿到「当前活跃任务的 id」。

## 3. 后端补 `activeTaskId` 是零新增查询的纯透传

活跃任务的信息**已经查到了，只是没往前端传**：

- `TaskFileJudgeMapper.xml:45-60` 的 `selectDataTaskProgress` **已经 SELECT 了 `t.task_id`**（`:48`）
- `DataTaskProgressRow.taskId`（`DataTaskProgressRow.java:14`）**已有值**
- 服务层 `aggregateLatestProgress`（`TaskFileQueryService.java:219-228`）把活跃行（`isActive`：PENDING/RUNNING/CANCELLING，`:246-248`）与已完成行分装进两个 Map

当前只回填了 `progress` 与 `currentPhase`（`:113-114`），**没回填 `taskId`**：

```java
DataTaskProgressRow progressRow = activeProgress.getOrDefault(
        file.getDataId(), completedProgress.get(file.getDataId()));
if (progressRow != null) {
    item.setProgress(progressRow.getProgress());
    item.setCurrentPhase(progressRow.getCurrentPhase());
}
```

⇒ 补一个 `activeTaskId` 字段 + 一行 `item.setActiveTaskId(...)` 即可，**不新增任何 SQL、不新增任何查询**。

**口径安全性**：`judgeStatus = judging` ⇔ 存在活跃任务（`deriveJudgeStatus`，`:236-244`）⇒ 对 judging 行而言 `activeTaskId` 必有值。

**唯一的理论空窗**：`aggregateJudgeStatus`（`:164`，走 `selectAllDataTaskStatuses`）与 `aggregateLatestProgress`（走 `selectDataTaskProgress`）是**两条独立查询**，中间存在毫秒级竞态。若任务恰在两次查询之间由 RUNNING 变为 COMPLETED，则可能出现 `judgeStatus=judging` 而 `activeTaskId=null`。
⇒ **前端兜底顺序**：`activeTaskId` → `taskId` → 都没有才提示「该文件暂无关联判读任务」。

## 4. 详情页对「运行中任务」的兼容性（已核对，无需额外改动）

| 环节 | 行为 | 结论 |
|---|---|---|
| 路由 `TaskJudgementDetail` | `task-files/:taskId/judgement`（`routes.js:46`），props 收 `taskId` | ✅ 与「已判读」分支同目的地 |
| `GET /judgement-tasks/{id}` | `TaskManagementQueryService.selectOwnedDetail` | ✅ 运行中任务有记录，可查 |
| `GET /judgement-tasks/{id}/analysis-result` | `analysis()`（`TaskManagementQueryService.java:90-104`）在**无已接纳结果时返回 `stage=null, rule=null`，不抛异常** | ✅ 运行中任务不会 404，页面不塌 |
| 详情页内层 `TaskFileDetailPage.vue` | 已有 `isActive`（含 `WAITING_START/PENDING/RUNNING/CANCELLING`）与轮询 | ✅ 运行中任务本就支持展示 |

⚠ **既有行为提示（非本任务引入）**：`analysis()` 与 `selectOwnedDetail` 都按 **owner** 过滤，
而 `/task-files/page` 的 SQL **不区分 owner** ⇒ 若某行的任务由**他人**创建，点进去会 404。
「已判读」分支点同一行也是同样结果 ⇒ 属**既有行为**，本任务不扩大处理（登记到 spec §8）。

## 5. 并发分析（task-02.3 同文件命中）

| 事实 | 证据 |
|---|---|
| task-02.3 仍在看板 §3 执行中 | 第 14 轮 `57fc276`，待用户看效果 |
| 它**6 次**改过 `TaskFileManagementPage.vue` | `d2d0f86` / `892a333` / `41772bc` / `722fac3` / `57fc276` / `a4dbb66` |
| 但其 spec §4 并未列该文件 | `Tasks/task-02.3/spec.md §4` 只列 `TaskFileDetailPage.vue` + 新增 `TaskStagePanel.vue` ⇒ 实施时溢出 |
| 代码已全部提交、工作区干净 | 前端 `git status --short` 无输出 ⇒ 无人在途写该文件 |

⇒ 物理上没有写冲突，但按 01 标准 §13.4.1「同一文件被两个在途任务命中 ⇒ 不得并发开工」，
**用户拍板 D4：先收口 task-02.3 再实施本任务**。本任务当前只做立项。

## 6. 顺带发现的两处瑕疵（D3 的由来）

| # | 位置 | 现象 | 影响 |
|---|---|---|---|
| 1 | 前端 `phaseMap` 注释（`:623`） | 注释写「后端 TaskPhase 现役四值（英式拼写 JUDGEMENT，勿写成 JUDGMENT）」，而后端枚举 `TaskPhase.java:13-16` 实际是 **`RULE_JUDGMENT`（美式）**；前端 map 把 `RULE_JUDGMENT` 归进了「历史/兼容值（后端枚举已移除）」分组 | **显示行为无差异**（两个码都映射成「规则判读」），但注释的「现役 / 历史」归类是反的，且 `RULE_JUDGEMENT`（英式）被误标为现役 |
| 2 | 前端 `:297-299` | `{{ getPhase(row.currentPhase) \|\| '—' }}` —— `getPhase`（`:636`）内部已是 `phaseMap[phase] \|\| phase \|\| '—'`，**永远返回非空字符串** ⇒ 外层 `\|\| '—'` 是死代码 | 无行为影响，纯冗余 |

## 7. 关键证据

**前端**（`src/renderer/src/pages/task/TaskFileManagementPage.vue`）

- 判读情况列整段：`:268-315`
- 状态徽标 + 进度百分比：`:277-296`；`.badge-progress` 样式 `:1799`
- `.phase-text`（阶段名，本任务目标）：`:297-299`；样式 `:1802-1809`
- `.judge-detail-link`（已判读分支的可点参照物）：`:301-312`；样式 `:1768-1800`
- `.status-badge` 家族样式：`:1832-1873`
- `openTaskDetail`：`:1096-1110`
- `statusLabel` / `STATUS_LABELS`：`:839` / `:583`
- `progressValue` / `progressText`：`:617-622`
- `phaseMap` / `getPhase`：`:624-636`
- `judgeVerdict` / `judgeCellTitle`：`:639-656`

**后端**（`backend/flight-platform-backend/`）

- `TaskFileItem.taskId` 字段与其口径注释：`business/task/controller/response/TaskFileItem.java:35-36`
- `taskId` 赋值（最新已完成）：`business/task/service/TaskFileQueryService.java:263`
- `progress` / `currentPhase` 回填：同上 `:110-115`
- `aggregateLatestProgress`（活跃 / 已完成分装）：同上 `:219-228`
- `deriveJudgeStatus`（三态派生）：同上 `:236-244`；`isActive`：`:246-248`
- `selectDataTaskProgress`（**已 SELECT `t.task_id`**）：`resources/mapper/task/TaskFileJudgeMapper.xml:45-60`
- `DataTaskProgressRow.taskId`：`business/task/mapper/dto/DataTaskProgressRow.java:14`
- `analysis()`（无结果返回 null 不抛错）：`business/task/service/TaskManagementQueryService.java:90-104`
- `TaskPhase` 枚举（四值，`RULE_JUDGMENT` 美式）：`business/task/model/TaskPhase.java:13-16`

**其他**

- 路由 `TaskJudgementDetail`：`src/renderer/src/router/routes.js:46`
- 详情页内层：`src/renderer/src/pages/task/TaskFileDetailPage.vue`（`isActive`、轮询）
- 并发证据：task-02.3 的 6 个提交 + `Tasks/task-02.3/spec.md §4`
