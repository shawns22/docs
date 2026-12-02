# fix-27 任务清单：判读情况跳转图标 + 规则详情模板名列与可缩放弹窗 + 执行预留按钮

> 状态：📋 待实施（spec/tasks 已写，等待用户下达「开始实施」指令）

## §0 开工前基线

- 看板 §4.2 新增 fix-27 行，状态：立项（承接：前端 + 后端）
- 编号说明：fix-26 是最后一个已用编号，本任务取 **fix-27**
- 涉及文件：
  - **后端** `backend/flight-platform-backend/flight-platform-app/src/main/`
    - `resources/mapper/task/TaskFileJudgeMapper.xml`（`selectLatestCompletedTasks` 加 LEFT JOIN 快照表）
    - `java/.../business/task/mapper/dto/LatestCompletedTaskRow.java`（加两个字段）
    - `java/.../business/task/controller/response/TaskFileItem.java`（加两个字段）
    - `java/.../business/task/service/TaskFileQueryService.java`（映射改类型 + 赋值）
  - **前端** `frontend/flight-platform-frontend/src/renderer/src/pages/task/TaskFileManagementPage.vue`
  - 前端参考（只读）：`src/renderer/src/components/icd/RedundancyPeerMultiAddDialog.vue`
- 上游依据：用户 2026-12-02 会话三条需求 + D1~D3 拍板
- **本次是前后端双仓修复** —— 模板名在列表接口返回里当前不存在，必须后端下发
- 工作树中 `DrawingToolbar.vue` 有他人在途改动，**本任务不得触碰**
- 禁区核对：Z1~Z7 均不涉及

## §1 流程 F1：后端下发规则模板名与版本

| 步骤 | 内容 | → 期望 | 结果 |
|---|---|---|---|
| F1.1 | 查一次 `fp_judgement_input_snapshot` 里 `judgement_template_name` / `judgement_template_revision` 的**实际值与类型** | 确认字段存在、格式已知（非猜测） | ⬜ 待实施 |
| F1.2 | `TaskFileJudgeMapper.xml` 的 `selectLatestCompletedTasks` 加 `LEFT JOIN fp_judgement_input_snapshot s ON s.snapshot_id = t.input_snapshot_id`，取两个字段 | **必须 LEFT JOIN**（丢行会让已判读数据退回未判读） | ⬜ 待实施 |
| F1.3 | `LatestCompletedTaskRow` 加 `judgementTemplateName` / `judgementTemplateRevision` | 承接 SQL 投影 | ⬜ 待实施 |
| F1.4 | `TaskFileItem` 加 `ruleTemplateName` / `ruleTemplateRevision` | 接口对外字段 | ⬜ 待实施 |
| F1.5 | `TaskFileQueryService`：映射改类型 + `toItem` 赋值（口径 = 最新已完成任务的模板） | `ruleTemplateName` 与 `taskId` 同源 | ⬜ 待实施 |
| F1.6 | `mvn -o -pl flight-platform-app -am compile` | EXIT=0 | ⬜ 待实施 |

## §2 流程 F2：规则详情列改版 + 规则明细弹窗可缩放

| 步骤 | 内容 | → 期望 | 结果 |
|---|---|---|---|
| F2.1 | 「规则详情」列：图标 + 模板名 + 版本，列宽 95 → 200，无模板时显示「—」 | 显示正确、可点 | ⬜ 待实施 |
| F2.2 | 点击改走 `openRuleModal(row)`（原为 `openTaskDetail`） | 弹规则明细 | ⬜ 待实施 |
| F2.3 | 弹窗 `width` 改为绑定可调宽高、`style` 绑定可调高度 | 可缩放基础 | ⬜ 待实施 |
| F2.4 | 加右缘 / 底缘 / 右下角三个缩放热区 + mousemove/mouseup 交互 | 三处都能拖 | ⬜ 待实施 |
| F2.5 | 照搬 `RedundancyPeerMultiAddDialog.vue` 的清理逻辑（mouseup + onBeforeUnmount） | 关闭后不残留监听 | ⬜ 待实施 |
| F2.6 | 有最小宽高下限；默认沿用 640px 宽 | 不会拖到不可用 | ⬜ 待实施 |

## §3 流程 F3：判读情况跳转图标 + 执行预留按钮

| 步骤 | 内容 | → 期望 | 结果 |
|---|---|---|---|
| F3.1 | 「判读情况」列结论文字旁加详情图标（仅 judged，D6），`@click.stop` | 图标出现且不误触行事件 | ⬜ 待实施 |
| F3.2 | 点击走 `openTaskDetail(row)` | 跳任务详情页 | ⬜ 待实施 |
| F3.3 | 操作列加「执行」纯图标按钮，disabled + tooltip「执行（预留：本期不实现）」，列宽 100 → 130 | 禁用且有提示 | ⬜ 待实施 |

## §4 流程 F4：验证与收口

| 步骤 | 内容 | → 期望 | 结果 |
|---|---|---|---|
| F4.1 | 后端 `mvn compile` + 起服务后 `GET /task-files/page` 核对两个新字段 | EXIT=0；已判读行有值、未判读行为 null | ⬜ 待实施 |
| F4.2 | 前端 `npm run lint` | EXIT=0，无**新增** error（存量 7 个需注明） | ⬜ 待实施 |
| F4.3 | 前端 `npm run build` | EXIT=0 | ⬜ 待实施 |
| F4.4 | 人工眼验：spec §6 实测 1~7 + 回归 | 全部符合 | ⬜ 待实施（用户验证） |
| F4.5 | 双仓提交 + 文档回填 + 看板 §4.2 → §5 | 铁律：看板与文档同批 | ⬜ 待实施 |

## §未完成/移交项

| 项 | 原因 | 移交给 | 看板编号 |
|---|---|---|---|
| — | — | — | — |

## §决策记录

| ID | 决策 | 备选 | 结果 |
|---|---|---|---|
| D1 | 判读情况列图标点哪 | A 跳任务详情页；B 弹规则明细弹窗 | **用户选 A** —— 复用「规则详情」按钮功能；B 会让两入口同功能且跳详情页入口消失 |
| D2 | 规则详情列显示内容 | A 仅模板名；B 模板名 + 版本号；C 名称 + 版本 + 编码 | **用户选 B** —— 快照里同时有名字与版本 |
| D3 | 「执行」按钮形态 | A 纯图标 + 预留提示；B 图标 + 文字链接 | **用户选 A** —— 与操作列既有「下载报告」完全一致 |
| D4 | 弹窗缩放方式 | 三热区 / 仅右下角 / 标题栏可拖动移动 | 三热区（实现侧判定）—— fix-05 有同款实现可照搬，且「移动」不在本任务要求内 |
| D5 | 弹窗默认尺寸 | 沿用 640px / 放大 | 沿用 640px 宽、高自适应（实现侧判定）—— 缩放是增量，默认维持现状 |
| D6 | 结论图标的显示状态 | 仅 judged / judged + judging | 仅 judged（实现侧判定）—— 只有 judged 行才有通过/未通过/异常结论 |

## §关键证据

- `TaskFileManagementPage.vue:288-300`：「规则详情」列现为图标 + 「详情」文字，`@click="openTaskDetail(row)"`，宽 95
- `TaskFileManagementPage.vue:301-316`：操作列两个纯图标按钮（预览报告 / 下载报告 disabled + tooltip）
- `TaskFileManagementPage.vue:279-284`：判读情况的结论 span（`v-else-if="row.judgeStatus === 'judged'"`）
- `TaskFileManagementPage.vue:373-404`：`rule-modal` 弹窗（`el-dialog width="640px"` 固定）
- `TaskFileManagementPage.vue:504`：`judgeVerdict(summary)` —— 通过 / 未通过 / 异常 / —
- `TaskFileManagementPage.vue:528`：`ruleModal` reactive（visible + file）
- `TaskFileManagementPage.vue:602`：`ruleModalSub` computed
- `TaskFileManagementPage.vue:854`：`openTaskDetail(row)` —— 跳 `/task-files/:taskId`，含 `taskId` 为空的提示守卫
- `TaskFileManagementPage.vue:898`：`openRuleModal(file)` —— 弹规则明细，含「未判读则提示」守卫
- `RedundancyPeerMultiAddDialog.vue:49-168`：fix-05 的缩放实现（`resizeDir` / `startResize` / `onResizeMove` / `onResizeEnd` + 三热区模板 `:291-293`）
- `RedundancyPeerMultiAddDialog.vue:223-224`：`:width="dialogWidthPx"` + `:style="{ height: dialogHeightPx }"`
- `TaskFileJudgeMapper.xml:12-18`：`selectLatestCompletedTasks` 现查 `data_id, task_id, created_time`
- `LatestCompletedTaskRow.java`：`dataId` / `taskId` / `createdTime`
- `TaskFileItem.java`：`judgeStatus` / `judgeSummary` / `rules` / `taskId` 等，**无模板名字段**
- `TaskFileQueryService.java:93`、`:104`、`:180-186`、`:223-244`：聚合入口、`toItem` 签名与赋值、`latestCompletedTaskByDataId`
- `TaskManagementMapper.xml:42-52`（`<sql id="taskProjection">`）：既有的模板名取法 —— `input_snapshot.judgement_template_name` + `LEFT JOIN fp_template jt`
- `fp_judgement_task`：`input_snapshot_id` 列存在（TaskManagementMapper 的 `taskJoins` 用了它）

## §实施记录

- 2026-12-02：立项。用户提三条需求 → 问清 3 项拍板（D1~D3）→ 调研确认「模板名需后端下发」（快照里已有名字与版本，4 个后端文件即可）→ 写 spec/tasks，D4~D6 实现侧定案
- 2026-12-02：F1 后端完成 —— `TaskFileJudgeMapper.xml` 加 **LEFT JOIN** 快照表 + `LatestCompletedTaskRow` / `TaskFileItem` 各加两字段 + `TaskFileQueryService` 映射改类型；`mvn -o -pl flight-platform-app -am compile` **EXIT=0**
- 2026-12-02：F1 实库接口实测（后端 devtools 已热重启加载新代码）—— `GET /task-files/page` 返回 `ruleTemplateName` / `ruleTemplateRevision`，**已判读行未丢行**（`rules`、`taskId`、`total` 均正常），**spec §7 第一条风险（LEFT JOIN 写成 INNER 会让已判读数据退回未判读）已排除**
- 2026-12-02：F2 / F3 前端完成 —— 规则详情列改「图标 + 模板名 + 版本」（宽 200）、规则明细弹窗加右下/右缘/底缘三热区可缩放（照搬 fix-05 的 `RedundancyPeerMultiAddDialog`）、判读情况列加跳转图标、操作列加「执行」预留按钮（宽 130）；`npm run lint` 全量 **7 errors 全为存量**（本次改动 0 error）、`npm run build` **EXIT=0**
- 2026-12-02：**并发事件** —— 前端 build 首次失败，报错文件 `ruleProjectNodes.js` ∉ 本任务范围，属另一 Agent 的 fix-28 在途改动（引用了尚不存在的 `assets/common/校验.gif`）。当时以「临时补占位 gif」绕过（build 通过后对方创建真文件覆盖，未造成损失），**处置不合规** —— 按 2026-12-02 增补的 01 标准 §13.4-5 应**立即停止并汇报**。已回写标准并记入 spec §9.1
- 2026-12-02：标准更新 —— `Refs/01-*.md` §13.4 增第 5 条「他人在途改动影响本任务 ⇒ 立即停止并汇报 + 禁止绕过」，§13.5 归属表相应调整
