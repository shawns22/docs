# task-01.10 新任务管理视图详情按钮跳转执行情况

> 状态：✅ 已闭环（2026-11-30）
> 提交 hash：前端 b521c2b + 后端 889be0c4 + docs 8d36245

## §0 开工前基线

- 看板 §4.1 新增 task-01.10 行，状态：立项（承接：前端+后端），待看板同步提交
- 编号：task-01.10（用户指定，沿用看板现有 task-01.x 格式）
- 上游依据：TaskFileManagementPage.vue（新视图）/ TaskListPage.vue（旧视图）/ TaskDetailPage.vue（详情页）/ routes.js / taskFile.js / 后端 /task-files/page 接口
- 决策点 D1~D4 已用户拍板（详见 spec §3）：
  - D1 后端 `/task-files/page` 返回 items 补充 taskId 字段，新视图传 row.taskId
  - D2 表格列「规则详情」→「详情」按钮改为跳转执行情况
  - D3 同页 router.push 跳转 TaskDetail（离开任务管理页）
  - D4 编号 task-01.10
- 已完成部分：无（尚未编码）
- 待实施：F1 后端 taskId 字段；F2 前端详情按钮跳转；F3 验证与提交

## §1 流程 F1：后端补充 taskId 字段

| 步骤 | 内容 | → 期望 |
|---|---|---|
| F1.1 | 后端 `TaskFileItem.java` 新增 `taskId` 字段（String，无任务时 null） | TaskFileItem 含 taskId 字段| 后端 `/task-files/page` 接口返回的 `items` 每项补充 `taskId` 字段（实体/VO/Mapper/controller，按实际层级落地） | 接口返回 items[0] 含 taskId，非空 |
| F1.2 | 后端编译 `mvn -o -pl flight-platform-app -am compile` | EXIT=0 |
| F1.3 | 后端接口实测 `/task-files/page`，贴出响应片段 | items[0].taskId 有值 |

## §2 流程 F2：前端详情按钮跳转执行情况

| 步骤 | 内容 | → 期望 |
|---|---|---|
| F2.1 | TaskFileManagementPage.vue 表格列「详情」按钮 `` 从 openRuleModal(row) 改为 router.push({ name: 'TaskDetail', params: { taskId: row.taskId } })；导入 useRouter；保留 judgeStatus !== 'judged' 时的禁用/提示逻辑 | 点击详情同页跳转 TaskDetail，带 taskId| TaskFileManagementPage.vue 表格列「详情」按钮 `@click` 从 openRuleModal(row) 改为 router.push({ name: 'TaskDetail', params: { taskId: row.taskId } })；导入 useRouter；保留 judgeStatus !== 'judged' 时的禁用/提示逻辑 | 点击详情按钮同页跳转 TaskDetail，带 taskId |
| F2.2 | 校验 row.taskId 存在，缺失则提示并不跳转（参考旧视图 openDetail） | taskId 缺失时不跳转并提示 |
| F2.3 | `npm run lint` | EXIT=0，0 errors |
| F2.4 | `npm run build` | EXIT=0 |

## §3 流程 F3：验证与提交（紧邻提交之前集中执行）

| 步骤 | 内容 | → 期望 |
|---|---|---|
| F3.1 | 前后端编译+lint+build 全绿（F1.2/F1.3/F2.3/F2.4 复用） | EXIT=0，0 errors |
| F3.2 | 人工眼验：新视图点击表格行「详情」按钮，跳转到 TaskDetail 并显示执行情况 | 跳转成功，显示判读状态/进度/规则结果树 |
| F3.3 | `git add` 具体文件 + 单任务单提交（跨仓分两次提交：后端仓 + 前端仓，不用 git add -A） | 提交成功，得两个 hash |
| F3.4 | 回填 spec §9、tasks 勾选；看板：task-01.10 行状态/ hash / 日期，§1 未处理计数同步；同一次 docs 提交 | 看板与文档一致 |

## §未完成/移交项

| 项 | 原因 | 移交给 | 看板编号 |
|---|---|---|---|
| — | — | — | — |

## §决策记录

| ID | 决策 | 备选 | 结果 |
|---|---|---|---|
| D1 | 详情入参：taskId 从哪里来 | 新视图行无 taskId 只有 dataId | 后端给 /task-files/page 返回 items 补充 taskId 字段，新视图传 row.taskId |
| D2 | 哪个详情入口改 | 右键「查看详情」/ 表格列「详情」/ 都改 | 表格列「规则详情」→「详情」按钮（openRuleModal 处）改为跳转执行情况 |
| D3 | 跳转展示方式 | 同页 router.push / 弹窗 / 新开标签页 | 同页 router.push 跳转 TaskDetail（和旧视图 openDetail 一致） |
| D4 | 任务编号 | task-02 / task-01.10 / 其他 | task-01.10（沿用看板现有 task-01.x 格式，用户指定） |

## §关键证据

- 旧视图 TaskListPage.vue:505-508 `openDetail`：`router.push({ name: 'TaskDetail', params: { taskId: row.taskId } })` —— 新视图复用此模式
- 新视图 TaskFileManagementPage.vue:824-825 `runCtxOp('detail')` 是预留入口，本期未实现（不在本轮范围）
- 新视图表格行无 taskId 只有 dataId（mock/dataFileMock.js 证实），故需 D1 后端补充

## §实施记录

- 2026-11-30：创建 docs/Tasks/task-01.10/，写入 spec.md（9 节 + §0a/§0b）与 tasks.md
- 2026-11-30：D1~D4 决策点已用户拍板（见 §决策记录）
- 2026-11-30：编码完成——后端 TaskFileItem 加 taskId 字段，TaskFileQueryService toItem 赋值；前端 TaskFileManagementPage.vue 详情按钮改 router.push
- 2026-11-30：提交——后端 889be0c4，前端 51a7232；docs 本次提交
- 提交：已执行（跨仓分两次提交）

> C4-3：tasks.md 写完后，**必须停止，等待用户明确下达「开始实施」指令，才进入 C5；不得自行改动代码或资源文件。**
