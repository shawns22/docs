# 飞参判读平台执行链路分析

分析日期：2026-12-05  
范围：数据列表的行内执行，以及规则列表中工程、文件夹和规则模板的运行入口。依据当前工作区代码，运行时行为仍需用实际数据验证。

## 1. 入口与实际执行方式

| 用户入口 | 判读范围 | 飞参数据来源 | 后端执行方式 | 提交后的界面 |
|---|---|---|---|---|
| 数据列表 → 规则详情 → 行内执行 | 已确认配置中的具体判读模板，逐条提交 `TEMPLATE` | 当前行的 `flightDataId` | `POST /judgement-task-submissions`，异步批次 | 收到批次回执后提示任务数，停留或返回数据列表 |
| 规则列表 → 工程或文件夹 → 运行 | `PROJECT` 或 `FOLDER`，提交时由服务端展开 | 弹窗选择一条飞参数据 | 同一个异步批次接口 | 有 `task:view` 时进入回执中首个任务的详情 |
| 规则列表 → 判读模板 → 运行 | 当前打开的单个判读模板 | 模板编辑器弹窗选择飞参数据 | `POST /judgement-tasks/execute`，服务端同步执行阶段分析与规则判定 | 前端发出请求后立即提示启动并跳转数据列表 |

两个界面入口对应三条实际路径。前两条共用批次提交和异步调度，单模板入口委托编辑器运行，使用独立的同步接口。

## 2. 数据列表先选数据再配规则

1. 打开「规则详情」时，页面优先读取该文件已确认的配置。未命中时尝试同机型上次使用的工程并预选其规则，最后按数据行提供的工程名尝试关联。回显与自动预选都发生在弹窗中。
2. 点击「确定」后，前端按用户和 `dataId` 将工程、勾选的模板 ID、生成报告选项写入本机 `localStorage`，同时保存机型级工程偏好。切换客户端或清除本地存储后，不能依赖这份配置继续执行。弹窗出现预选结果时，还需确认保存才能由行内按钮读取。
3. 点击行内执行，`onExecute` 检查已保存模板列表、当前行是否有登记后的 `flightDataId`，以及范围数量是否超过上限。请求携带 `flightDataId`、`generateReport` 和逐条 `{ type: 'TEMPLATE', templateId }`。后端按模板归属反查工程，配置中的工程 ID 不在请求里。文件夹的勾选结果最终体现为选中的模板 ID。
4. 每次点击生成新的幂等键，提交期间用页面级标记防止重复点击。收到回执后提示已提交数量，必要时清除处理状态筛选。列表按数据聚合任务状态，行上用于查看结果的 `taskId` 取最近完成的任务。

列表顶部的「批量执行」是独立入口，当前确认后提示「执行功能暂未开放」，没有提交请求。

代码定位：`TaskFileManagementPage.vue` 的 `applyAutoAssociation`、`confirmRuleScope`、`onExecute`，`stores/ruleScopeStore.js`，以及后端 `TaskFileQueryService`。

## 3. 规则列表先选范围再选数据

### 工程与文件夹

`RuleProjectWorkspace.runTreeNode` 将工程和文件夹交给 `RuleSubmissionDialog`。运行已纳入多选的节点时带入当前多选范围，运行其他节点时带入该节点。提交窗口可重新勾选工程和文件夹，要求所选工程的机型及 ICD 版本一致，再打开飞参数据选择器。报告选项默认关闭。

确认数据时，前端提交 `PROJECT + projectId` 或 `FOLDER + folderId`。同一个弹窗内对相同请求重试会复用幂等键。服务端展开整工程或文件夹子树，对被重叠范围命中的同一模板去重。批次回执包含批次 ID、任务数和首个任务 ID，页面用首个任务 ID 导航。

### 单个规则模板

`runTreeNode` 打开模板编辑标签，等待编辑器就绪，再调用 `CurrentTemplateEditor.run`，最终进入 `TemplateLogicTreeCanvas`。编辑器先走保存确认逻辑，再让用户选飞参数据。规则列表的这条入口调用普通「运行」，报告参数为 `false`。编辑器本身另有「运行并生成报告」入口。

确认数据后，前端发送 `{ flightDataId, judgementTemplateId, generateReport }`，随即提示启动并跳转数据列表。前端没有等待接口返回任务 ID，异步失败分支在此处仅记录日志，用户也可能经全局请求拦截器收到错误提示。后端同步接口权限为 `task:execute`，当前没有批次接口的请求幂等键。

`SynchronousJudgementService` 先准入、冻结输入并创建同步任务，在请求调用链中完成阶段分析和规则判定。需要生成图表和报告时，后续步骤由任务状态机推进。

代码定位：`RuleProjectWorkspace.vue`、`RuleSubmissionDialog.vue`、`FlightDataPickerDialog.vue`、`CurrentTemplateEditor.vue`、`TemplateLogicTreeCanvas.vue`、`SynchronousJudgementController` 和 `SynchronousJudgementService`。

## 4. 两个异步入口如何汇合

1. `TaskSubmissionController` 接收一个飞参数据 ID 和最多 100 条范围，接受 `task:execute` 或 `task:view`。规则列表的工程和文件夹入口额外在前端要求 `task:execute`、`ingestion:view` 和 `template:view` 同时具备。
2. `TaskSubmissionService` 规范化范围，展开工程和文件夹并合并显式模板，按模板 ID 去重。每个判读模板创建一个任务，展开后最多 100 个。准备过程中解析当前模板运行快照并准备数据输入。范围为空、模板不可用或准备失败会挡住整批提交。
3. 同一事务写入批次、选择和归属快照、任务输入快照及任务。服务端按用户和幂等键查重，相同请求重放原回执，同键不同请求报冲突。两个前端入口当前均直接提交。后端另有 `/preview`，请求带 `previewDigest` 时提交会校验预览与当前准备结果是否一致。
4. 异步任务经 Outbox、Kafka、Inbox 交给任务 worker。状态机按阶段分析、规则判定、图表生成、报告生成推进，报告开关决定是否继续到图表与报告。满足批次内阶段复用条件的任务可共享阶段计算。报告产物通过报告链路保存到对象存储。
5. 批次详情接口可按工程和文件夹归属还原该批任务。当前规则列表跳首个任务，数据列表按数据聚合，所以两种落点都需要区分「某个任务」和「本次提交的全部任务」。

代码定位：`TaskSubmissionController`、`SubmissionRequest`、`TaskSubmissionService`、`TaskStateService`、`TaskDispatchHandler`、`TaskWorker`、`TaskPhase`。

## 5. 差异对使用和排查的影响

| 现象 | 对应机制 |
|---|---|
| 同一个工程从两个入口执行，任务数可能不同 | 数据列表只提交已保存的模板 ID。工程或文件夹入口在提交时展开当时的目录，新增模板或移动目录会改变命中范围。 |
| 在另一客户端看不到规则配置，但可以查到任务 | 数据级规则配置在客户端本地保存。已经提交的任务和输入快照在服务端持久化。 |
| 单模板运行提示已启动，随后列表仍没有对应任务 | 提示在接口回执之前出现。排查应同时看 `/judgement-tasks/execute` 的实际响应、列表筛选及后端准入结果。 |
| 异步提交返回多个任务，页面只打开一个任务详情 | 规则列表使用回执中的首个任务 ID。完整范围和结果归属应按 `submissionId` 查看。 |
| 同一账号能在数据列表执行，却看不到规则列表的运行操作 | 两侧前端入口的权限条件不同，单模板同步接口还有独立的 `task:execute` 要求。 |

## 6. 联调核对场景

- 用同一个工程准备两条可执行模板。数据列表仅配置一条，预期请求为一个 `TEMPLATE`，回执任务数为 1。规则列表选择整个工程并使用同一份飞参数据，预期请求为一个 `PROJECT`，回执任务数为 2。
- 规则列表同时选中工程及其子文件夹。预期批次内每个模板只生成一个任务，使用批次详情核对全部任务及归属。
- 从规则列表运行单个模板。预期网络请求为 `/judgement-tasks/execute`，定位同步任务 ID，并区分立即出现的前端提示和实际接口响应。
- 使用非 admin 账号核对权限，然后在正常任务上核对列表状态、详情和报告开关。验证异步投递时跟踪 Outbox、Kafka、Inbox 到 worker 完成。
