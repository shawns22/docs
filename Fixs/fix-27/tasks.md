# fix-27 任务清单：判读情况跳转图标 + 规则详情工程名列与可缩放弹窗 + 执行预留按钮

> 状态：✅ 已闭环（2026-12-02）｜后端 `ec9f9db0` + 前端 `9437eec`

## §0 开工前基线

- 看板 §4.2 新增 fix-27 行，状态：立项（承接：前端 + 后端）
- 编号说明：fix-26 是最后一个已用编号，本任务取 **fix-27**
- 涉及文件：
  - **后端** `backend/flight-platform-backend/flight-platform-app/src/main/`
    - `resources/mapper/task/TaskFileJudgeMapper.xml`（快照 LEFT JOIN + 新增工程名批量查询）
    - `java/.../business/task/mapper/TaskFileJudgeMapper.java`（新增批量查询方法）
    - `java/.../business/task/mapper/dto/LatestCompletedTaskRow.java`（改持模板 id）
    - `java/.../business/task/mapper/dto/RuleProjectNameRow.java`（新建）
    - `java/.../business/task/controller/response/TaskFileItem.java`（改持工程名）
    - `java/.../business/task/service/TaskFileQueryService.java`（映射与赋值）
  - **前端** `frontend/flight-platform-frontend/src/renderer/src/pages/task/TaskFileManagementPage.vue`
  - 前端参考（只读）：`src/renderer/src/components/icd/RedundancyPeerMultiAddDialog.vue`
- 上游依据：用户 2026-12-02 会话三条需求 + D1~D3 拍板 + 第二轮四项反馈修正
- **本次是前后端双仓修复** —— 规则工程名在列表接口返回里当前不存在，必须后端下发
- 工作树中 `DrawingToolbar.vue` 有他人在途改动，**本任务未触碰**
- 禁区核对：Z1~Z7 均不涉及

## §1 流程 F1：后端下发规则工程名

| 步骤 | 内容 | → 期望 | 结果 |
|---|---|---|---|
| F1.1 | 查快照表 `judgement_template_name` / `judgement_template_revision` / `judgement_template_id` 的实际类型 | 确认字段与类型（非猜测） | ✅ 已完成 —— name 为 String、revision 为 Long、id 为 long；**后端 Long 全局序列化成字符串**（与雪花 taskId 同理） |
| F1.2 | `selectLatestCompletedTasks` 加 `LEFT JOIN fp_judgement_input_snapshot` 取模板 id | **必须 LEFT JOIN**（丢行会让已判读数据退回未判读） | ✅ 已完成 —— 实库已验证已判读行未丢行 |
| F1.3 | `LatestCompletedTaskRow` 改为持 `judgementTemplateId` | 承接 SQL 投影 | ✅ 已完成 |
| F1.4 | `TaskFileItem` 改为持 `ruleProjectName` | 接口对外字段 | ✅ 已完成 |
| F1.5 | 新增 `selectRuleProjectNames`：按模板 id **批量** JOIN `fp_rule_project → fp_rule_folder → fp_template` 取工程名 | 无 N+1；空集合短路 | ✅ 已完成 —— Service 层先收集去重后的模板 id 集合，空则直接返回空 map（`IN ()` 是非法 SQL） |
| F1.6 | `mvn -o -pl flight-platform-app -am compile` | EXIT=0 | ✅ 已完成 —— EXIT=0 |

## §2 流程 F2：规则详情列改版 + 规则明细弹窗可缩放

| 步骤 | 内容 | → 期望 | 结果 |
|---|---|---|---|
| F2.1 | 「规则详情」列：图标 + 规则工程名，列宽 95 → 200，无工程名时显示「—」 | 显示正确、可点 | ✅ 已完成 —— **第二轮修正**：由「模板名 + 版本号」改为「工程名」（用户改判，spec §9.1） |
| F2.2 | 点击改走 `openRuleModal(row)`（原为 `openTaskDetail`） | 弹规则明细 | ✅ 已完成 |
| F2.3 | 弹窗 `width` 改为绑定可调宽高、`style` 绑定可调高度 | 可缩放基础 | ✅ 已完成 |
| F2.4 | 加右缘 / 底缘 / 右下角三个缩放热区 + mousemove/mouseup 交互 | 三处都能拖 | ✅ 已完成 |
| F2.5 | 照搬 `RedundancyPeerMultiAddDialog.vue` 的清理逻辑（mouseup + onBeforeUnmount） | 关闭后不残留监听 | ✅ 已完成 —— 另在 `onBeforeUnmount` 里兜底调一次 `onRuleModalResizeEnd()` |
| F2.6 | 有最小宽高下限；默认 640×520 | 不会拖到不可用 | ✅ 已完成 |

## §3 流程 F3：判读情况跳转图标 + 执行预留按钮

| 步骤 | 内容 | → 期望 | 结果 |
|---|---|---|---|
| F3.1 | 「判读情况」列结论旁加详情图标（仅 judged，D6） | 图标出现 | ✅ 已完成 —— **第二轮修正**：图标移到文字**左侧**，且与文字合并为**一个** `span`，点文字或点图标都跳详情页 |
| F3.2 | 点击走 `openTaskDetail(row)` | 跳任务详情页 | ✅ 已完成 |
| F3.3 | 操作列加「执行」图标按钮，列宽 100 → 130 | 禁用且有提示 | ✅ 已完成 —— **第二轮修正**：改为**最左**、**蓝色**（与预览报告同款）、tooltip「执行（预留入口）」+ 点击有 `ElMessage.info` 反馈；**下载报告按钮一并改为蓝色** + 点击反馈（原为禁用态灰） |

## §4 流程 F4：验证与收口

| 步骤 | 内容 | → 期望 | 结果 |
|---|---|---|---|
| F4.1 | 后端 `mvn compile` + 实库 `GET /task-files/page` 核对 `ruleProjectName` | EXIT=0；已判读行有值、行未丢 | ✅ 已完成 —— EXIT=0；实测 `ruleProjectName = '测试工程'`，`rules`（1 条）与 `taskId` 均正常，`total` 不变 |
| F4.2 | 前端 `npm run lint` | EXIT=0，无**新增** error（存量 7 个需注明） | ✅ 已完成 —— 本次改动文件 0 error；全量 7 errors 全为存量 |
| F4.3 | 前端 `npm run build` | EXIT=0 | ✅ 已完成 —— EXIT=0（30.25s） |
| F4.4 | 人工眼验：spec §6 实测 1~7 + 回归 | 全部符合 | ✅ 已完成（用户验证通过；三轮反馈均已落实） |
| F4.5 | 双仓提交 + 文档回填 + 看板 §4.2 → §5 | 铁律：看板与文档同批 | ✅ 已完成 —— 后端 `ec9f9db0`（6 文件）/ 前端 `9437eec`（1 文件）；docs 见实施记录 |

## §未完成/移交项

| 项 | 原因 | 移交给 | 看板编号 |
|---|---|---|---|
| — | — | — | — |

## §决策记录

| ID | 决策 | 备选 | 结果 |
|---|---|---|---|
| D1 | 判读情况列图标点哪 | A 跳任务详情页；B 弹规则明细弹窗 | **用户选 A** —— 复用「规则详情」按钮功能；B 会让两入口同功能且跳详情页入口消失 |
| D2 | 规则详情列显示内容 | A 仅模板名；B 模板名 + 版本号；C 名称 + 版本 + 编码 | 用户先选 B（模板名 + 版本号），**第二轮反馈中改判为「工程名」** —— 后端取数路径随之整体更换，见 spec §9.1 |
| D3 | 「执行」按钮形态 | A 纯图标 + 预留提示；B 图标 + 文字链接 | **用户选 A** —— 第二轮进一步要求：置**最左**、**蓝色**（与预览报告同款）、悬浮有说明 |
| D4 | 弹窗缩放方式 | 三热区 / 仅右下角 / 标题栏可拖动移动 | 三热区（实现侧判定）—— fix-05 有同款实现可照搬，且「移动」不在本任务要求内 |
| D5 | 弹窗默认尺寸 | 沿用 640px / 放大 | 640px 宽 × 520px 高（实现侧判定）—— 缩放是增量，默认维持现状宽度 |
| D6 | 结论图标的显示状态 | 仅 judged / judged + judging | 仅 judged（实现侧判定）—— 只有 judged 行才有通过/未通过/异常结论 |
| D7 | 工程名取实时值还是判读时的冻结值 | 实时反查 / 冻结优先实时兜底 | **用户选实时反查** —— 与详情页工程树行为一致；冻结名对单任务判读无数据且 JSON 快照解析成本高 |
| D8 | 多个工程时显示哪个 | 只显示最新那个 / 全部列出 | **用户选只显示最新那个** —— 与 `taskId` 同源，列宽 200 一个名字刚好 |

## §关键证据

- `TaskFileManagementPage.vue:288-300`（改前）：「规则详情」列现为图标 + 「详情」文字，`@click="openTaskDetail(row)"`，宽 95
- `TaskFileManagementPage.vue:301-316`（改前）：操作列两个纯图标按钮（预览报告 / 下载报告 disabled + tooltip）
- `TaskFileManagementPage.vue:279-284`（改前）：判读情况的结论 span（`v-else-if="row.judgeStatus === 'judged'"`）
- `TaskFileManagementPage.vue:373-404`（改前）：`rule-modal` 弹窗（`el-dialog width="640px"` 固定）
- `TaskFileManagementPage.vue:504`：`judgeVerdict(summary)` —— 通过 / 未通过 / 异常 / —
- `TaskFileManagementPage.vue:854`：`openTaskDetail(row)` —— 跳 `/task-files/:taskId`，含 `taskId` 为空的提示守卫
- `TaskFileManagementPage.vue:898`：`openRuleModal(file)` —— 弹规则明细，含「未判读则提示」守卫
- `RedundancyPeerMultiAddDialog.vue:49-168`：fix-05 的缩放实现（`resizeDir` / `startResize` / `onResizeMove` / `onResizeEnd` + 三热区模板 `:291-293`）
- `RedundancyPeerMultiAddDialog.vue:223-224`：`:width="dialogWidthPx"` + `:style="{ height: dialogHeightPx }"`
- `TaskFileJudgeMapper.xml:12-18`（改前）：`selectLatestCompletedTasks` 查 `data_id, task_id, created_time`
- `LatestCompletedTaskRow.java` / `TaskFileItem.java`：字段集合
- `TaskFileQueryService.java:93`、`:104`、`:180-186`、`:223-244`：聚合入口、`toItem` 签名与赋值、`latestCompletedTaskByDataId`
- `JudgementInputSnapshot.java:13-15`：快照实体 —— `judgementTemplateId` 为 long、name 为 String、revision 为 long
- `RuleProjectMapper.xml:69-80`（`<sql id="templateProject">`）：模板→工程的既有三层 JOIN 写法（工程→文件夹→模板）
- `fp_judgement_task`：`input_snapshot_id` 列存在（`TaskManagementMapper` 的 `taskJoins` 用了它）
- **后端 Long 全局序列化成字符串**：实测 `taskId` 与 `ruleTemplateRevision` 都是字符串（雪花 ID 精度处理），`Long` 类型不受影响

## §实施记录

- 2026-12-02：立项。用户提三条需求 → 问清 3 项拍板（D1~D3）→ 调研确认「规则名需后端下发」（快照里已有模板名与 id，4~6 个后端文件即可）→ 写 spec/tasks，D4~D6 实现侧定案，docs 提交 `ebe88d8`
- 2026-12-02：F1 后端首版完成（快照直取模板名 + 版本号）—— `mvn compile` EXIT=0
- 2026-12-02：F2 / F3 前端首版完成；`npm run lint` 全量 7 errors 全为存量、`npm run build` EXIT=0
- 2026-12-02：**并发事件** —— 前端 build 首次失败，报错文件 `ruleProjectNodes.js` ∉ 本任务范围，属另一 Agent 的 fix-28 在途改动（引用了尚不存在的 `assets/common/校验.gif`）。当时以「临时补占位 gif」绕过（build 通过后对方创建真文件覆盖，未造成损失），**处置不合规** —— 按 2026-12-02 增补的 01 标准 §13.4-5 应**立即停止并汇报**。已回写标准并记入 spec §9.2，docs 提交 `bf36af3`
- 2026-12-02：**用户第二轮反馈四项修正** —— ①图标移到文字左侧且与文字合成一体可点；②规则详情列由「模板名+版本」改为**工程名**（D2 改判）；③执行按钮置最左 + 蓝色 + 悬浮说明；④下载报告按钮一并改蓝色 + 点击反馈。追问后 D7/D8 拍板（工程名实时反查、只显示最新那个）—— 后端取数路径整体更换为「模板 id + 批量反查工程名」
- 2026-12-02：修正后验证 —— 后端 `mvn compile` EXIT=0；实库接口返回 `ruleProjectName = '测试工程'`（行未丢）；前端 lint 0 error、build EXIT=0（30.25s）
- 2026-12-02：**第三轮微调** —— 用户要求「一行内的图标和文字保持一致的大小」。核实后只有判读情况列不一致（图标 14px / 结论文字 12px），规则详情列（图标 14px / 工程名 14px）与操作列（三个图标互为 14px）本就一致 ⇒ `.judge-detail-link .el-icon { font-size: 12px }`；lint 0 error、build EXIT=0（20.84s）
- 2026-12-02：**闭环** —— 后端提交 `ec9f9db0`（6 文件）、前端提交 `9437eec`（1 文件，仅 `TaskFileManagementPage.vue`；工作树中 fix-28 等他人在途改动全部未触碰）。验证：后端 compile EXIT=0 / 实库接口 `ruleProjectName='测试工程'`（行未丢）/ 前端 lint 7 errors 全存量 / build EXIT=0（18.91s）/ 用户眼验通过。看板 §4.2 → §5
