# task-03.4 优化实施方案清单

**2026-12-18 · 本轮实施完成（R3 摘要投影 / R7 阶段与规则结果 gzip 存储 / R8 前端展示优化 / 左侧树状态方案 A）；自动化验证通过，用户重启后端后重跑验收正常；残余项后续再做（见 §13）**

> 依据：[Issue](./issue.md) · [分析报告](./analysis.md)

## §0 基线与决策

### 0.1 已确认决策

| 编号 | 决策 | 说明 |
|---|---|---|
| D1 | **本轮不按规则拆分 `/analysis-result` 返回** | 2026-12-18 用户决策；按规则渐进返回保留为后续多规则模板放大后的候选 |
| D2 | **不擅自改变窗口/判读语义** | 17,214 个 1ms 窗口是否合并为连续区间，必须先确认规则与 Keyword 配置及业务口径 |
| D3 | **先低风险止血，再结果结构与契约治理** | R1 日志 + R2 前端轮询优先；随后 R3/R4/R6；R7/R8 按实测后置 |
| D4 | **不就地改已发布结果 JSON Schema 字段** | 如需改结果结构或增加字段，按 Z4 升 `schemaVersion`，同步 `EngineResultDocumentFactory`、前端解析、报告与契约测试 |
| D5 | **本轮按推荐范围执行** | 2026-12-18 用户确认：1A 只读核查规则配置；2A 本轮不改结果文档结构/接口契约，先重跑大结果任务验证；3B 解析缓存收紧为 2 条/8M 字符且单条 >2M 字符不入缓存；4A 已完成本地 DM8 只读核查；5A 报告快照/存储优化后置 |
| D6 | **规则 `392250761217576960` 配置已查明** | 4 个 `AssertDifInRangeMultChn` 条件（`tolerance=0.02`、`durationMillis=0`、4 通道极差），1ms 窗口为孤立命中点的左闭右开表示；是否合并/调整容差仍需业务确认 |
| D7 | **R3 采用 `summary=true` 显式参数、默认接口保持完整兼容** | 2026-12-18 用户确认；判读详情结果请求携带 `summary=true`，阶段明细请求携带 `stageOnly=true`；默认接口仍返回完整结果；不改已发布结果 JSON Schema，不升 `schemaVersion` |
| D8 | **节点/规则窗口明细接口本轮暂不提供** | 摘要只给窗口计数；按需窗口明细接口留待后续 |
| D9 | **R7 本轮只处理阶段/规则结果存储，报告侧不动** | `fp_engine_result` 大载荷 gzip 写入 `result_payload_gzip`（阈值 64KB，原 CLOB 置 `{}`），读取侧统一解压；报告 `output_json`/快照与双序列化优化后置 |
| D10 | **R8 长结果详情默认截断 300 字，阶段识别窗口分页** | `message` 默认展示前 300 字，tooltip 显示总字数，支持「查看全部」弹窗与复制完整原文；阶段 `recognizedWindows` 默认展示 50 条，可「加载更多」 |
| D11 | **左侧树节点状态采用方案 A** | `taskTemplateStatus(node)` 在 `node.rules` 摘要存在时优先展示判读结论（失败/成功/异常/未知），不再被任务处于 `RUNNING/PENDING`（如图表/报告生成阶段）覆盖为「判读中/排队中」 |

### 0.2 基线数据（2026-12-18 日志）

| 指标 | 基线值 |
|---|---|
| 任务 | `392250891844980736` |
| 规则 | `392250761217576960`（仅 1 条规则） |
| 规则输入/输出窗口 | `inputWindowCount=1, outputWindowCount=17214`（多为 1ms 点状窗口） |
| `RuleRunner` 完整结果日志单行长度 | `840,696` 字符 |
| 规则结果预写耗时 | `prepareAndSerializeMs=7287`, `prewriteMs=5488` |
| `fp_engine_result` 插入慢 SQL | `4,331 ms` |
| 报告快照 | `payloadBytes=24,561,147`（stages=6, rules=1, readyGraphs=4） |
| `/analysis-result` 客户端中断 | 3 次（client abort / connection reset），后端 `Unhandled server failure` |
| 小结果对照任务 | `392250891371024384`（3 rules），`payloadBytes=141,834` |
| 阶段分析侧数据 | 本任务阶段提交日志未在附件中，各阶段 `recognizedWindows`/节点窗口数/阶段 payload 字节数待真实重跑补采（已新增阶段提交耗时日志） |

### 0.3 待确认项（不阻塞本轮实施）

1. ~~规则 `392250761217576960` 绑定的阶段/条件 Keyword 与参数配置~~ **已只读核查（D6）**；17,214 个 1ms 窗口是否符合业务预期、是否允许合并且阈值如何，留待后续确认。
2. 真实重跑后补采的 6 个阶段窗口数、阶段 payload 字节数、阶段提交耗时与慢 SQL（本轮已补阶段提交日志，待重跑）。
3. 是否允许合并相邻窗口及结果展示影响范围（后续业务决策）。
4. 节点/规则窗口明细按需接口是否以及何时提供（本轮 D8 暂不提供）。

---

## §1 流程 F0 基线补齐与可观测性

- [ ] F0.1 用只读方式（日志/查库/接口计时）补采任务 `392250891844980736` 阶段侧数据：6 个阶段的 `recognizedWindows` 数量、各节点窗口数、阶段结果 JSON 字节数、阶段提交耗时与慢 SQL 情况。
  - **部分完成**：规则配置只读核查已完成（见 D6/§3.1）；阶段侧数据未量化采集，本轮已在 `TaskPhaseResultCommitService.commitStageResult` 增加 `payloadChars/recognizedStageCount/stageIntervalCount/prepareAndSerializeMs/saveMs` 日志，后续可从重跑日志读取。
- [x] F0.2 固化复现基线：同数据/规则记录单行日志最大长度、阶段/规则结果与报告快照 `payloadBytes`、`prepareAndSerializeMs`/`prewriteMs`、`/analysis-result` 响应大小/耗时、前端轮询次数与是否出现超时/断连；同时保留小结果任务 `392250891371024384` 作正常对照。
  - 基线日志已固化于 §0.2；真实重跑后的对照指标归 F8.3。
- [x] F0.3 确认验收方法：日志检索、接口抓包/计时、只读 SQL、前端控制台/网络面板；涉及契约测试时按 AGENTS 规定执行。

---

## §2 流程 F1 日志止血（R1，P0，低风险）

- [x] F1.1 `RuleRunner.java:95` 删除或降级完整 `LogicTreeExecutionResult` 日志，只打印 `ruleId/rootNodeId/outcome/inputWindowCount/outputWindowCount/error` 计数与摘要。
  - 已删除完整结果 INFO 日志，保留计数日志；阶段不可用告警不再打印完整 stage 对象。
- [x] F1.2 排查 `judgement` / `task` 相关其他可能打印完整结果或窗口列表的日志，统一只保留计数/摘要（确认 `StageRunner` 无完整结果日志、`JudgementRunner` 已只打计数）。
- [ ] F1.3 验证：同任务重跑，单行日志最大长度从约 840KB 降到常规量级，且规则/阶段结果日志仍能定位问题。
  - 代码已完成；用户已重跑确认无异常（2026-12-18，未记录单行日志长度量化数值）。

---

## §3 流程 F2 前端轮询与超时止血（R2，P0，低风险）

- [x] F2.1 任务尚未产生最终可展示结果时，轮询只请求轻量任务 `detail`；仅在判读结果就绪/结果版本变化/进入已完成任务时拉取 `/analysis-result` 一次。
  - 阶段结果提前以 `stageOnly=true` 加载并与工作区/模板页签共享。
- [x] F2.2 保持报告等待阶段的 `reportOnly` 逻辑（已完成且报告未就绪时只轮询详情、跳过分析结果），并检查切换标签/页面激活时是否重复请求大结果。
- [x] F2.3 为 `/analysis-result` 单独设置合理的超时/取消策略（不沿用全局 10s 或允许长于 10s），避免每秒重复发起大请求；请求取消/超时错误提示收敛，不刷屏。
  - 已配置 `ANALYSIS_RESULT_TIMEOUT_MS=60000`、失败退避 `ANALYSIS_RETRY_BACKOFF_MS=30000`；未就绪/等待报告时只轮询详情（1s / 报告等待 5s）。
- [x] F2.4 检查 `pauseQueries()`/`AbortController` 的取消路径：正常轮询切换不应产生无意义的大响应中断；客户端主动取消时不污染任务状态。
- [ ] F2.5 验证：大结果任务执行期间不再出现每秒拉取 `/analysis-result`；日志无 client abort / `Unhandled server failure`；正常任务展示与结果一致；前端 lint/build + 人工眼验。
  - 前端 lint/build 已通过；用户重启后端后重跑验收正常（2026-12-18）。

---

## §4 流程 F3 结果载荷精简（R4，P1；R3 摘要/按需，不含按规则拆分）

- [ ] F3.1 拆解基线结果 JSON 字节占比：阶段/规则、规则 `inputWindows`、节点 `inputWindows/outputWindows`、`Detail`、`Variable` 证据窗口、`MessageDetail` 证据与 `message` 字符串各自占比（阶段与规则分开统计）。
- [ ] F3.2 明确各层级窗口字段的展示/报告/绘图实际用途，列出可去重或按需返回的字段，形成不破坏判读语义的最小保留集合。
- [x] F3.3 设计并确认精简方案（二选一或组合）：
  - 结果结构去重：同一窗口集合不在多个层级重复序列化；`ResultMessageEnricher` 不再把全部区间拼接进 `message`，限制消息长度或只保留摘要；
  - 接口层摘要 + 按需窗口明细：默认返回阶段/规则/节点摘要与窗口计数，窗口明细按节点/时间范围按需获取（**不按规则拆分**）。
  - **本轮落地**：`AnalysisSummaryProjector` 将规则/阶段节点 `execution` 的 `inputWindows/outputWindows/variableResults/jumpRecords` 投影为计数 `inputWindowCount/outputWindowCount/variableCount/jumpRecordCount`；规则加 `inputWindowCount/outputWindowCount`，阶段加 `recognizedWindowCount`；保留 `definition/judgmentStatus/message/children`、阶段 `recognizedWindows`、`schemaVersion`。**结果结构去重（R4）与按需窗口明细接口本轮不做（D4/D8）**。
- [x] F3.4 若改动结果文档结构：按 D4 升 `schemaVersion`，同步 `EngineResultDocumentFactory`、`ResultMessageEnricher`、`TaskAnalysisResultResp`、前端解析、报告快照/绘图/契约测试；若仅改接口返回内容则先确认前端与报告依赖。
  - 本轮未改已发布结果文档结构与 `schemaVersion`；摘要为接口层响应投影，默认接口保持完整兼容。
- [ ] F3.5 验证：基线大结果任务的载荷下降且阶段/规则窗口、判读结论、报告与绘图数据与改动前逐项一致；正常任务回归。
  - 单测 `TaskManagementQueryServiceAnalysisCacheTest#summaryProjectsWindowsButKeepsTreeDisplayFields` 覆盖摘要结构；用户重跑确认功能正常（2026-12-18），载荷前后量化对比未记录。

---

## §5 流程 F4 窗口语义与预算治理（R5，P1，需业务确认）

- [x] F4.1 查看规则 `392250761217576960` 的模板/阶段/条件 Keyword/参数配置，定位 17,214 个 1ms 窗口的具体来源（哪个 Keyword、是否持续命中）。
  - 已只读核查本地 DM8（见 analysis.md §3.1 / D6）。
- [x] F4.2 与用户确认窗口语义：是否保留逐点窗口；如允许合并相邻/连续命中窗口，明确采样间隔、间隙阈值、是否影响判读明细/报告/绘图。
  - 2026-12-18 用户决策：本轮保留逐点窗口语义，不合并/不改窗口口径（D2），后续再做业务确认。
- [ ] F4.3 核对现有结果预算：`JudgementResultBudget` / `JudgementResultDocumentBudget` 的条目上限配置为何允许 17k 窗口通过；评估增加窗口数/结果字节数告警或上限（仅监控告警，不擅自截断结果）。
- [ ] F4.4 如确认合并：单列实现与回归，必须对比改动前后窗口集合、结论、详情文本、报告和绘图数据。
  - 无需执行（本轮不合并，D2）。

---

## §6 流程 F5 接口解析缓存与响应优化（R6，P1）

- [x] F5.1 `/analysis-result` 按 `taskId + resultId + resultVersion + contentChecksum` 缓存解析结果或最终响应 JSON（阶段与规则分别缓存），避免每秒重复解析整份大 JSON；缓存需设置内存上限与失效策略。
  - 已实现有界 LRU：最多 2 条、总原始字符 8M、单条 >2M 字符不入缓存；缓存键 `resultId:resultType:payloadSchemaVersion:contentChecksum`，摘要模式追加 `:summary` 并以投影后字符数判断容量。
- [ ] F5.2 支持 `ETag` / `If-None-Match` 返回 304，或前端携带已加载版本号，结果未变化时不重复传输大响应（可选，按 F3 方案协同）。
- [x] F5.3 缓存键必须隔离任务/结果版本/用户权限；权限与归属校验每次请求仍执行，不能因缓存绕过。
  - `analysis(...)` 在命中缓存前始终执行 `selectOwnedDetail(taskId, ownerId)`。
- [x] F5.4 验证：同一结果连续多次请求的解析耗时/响应耗时下降；切换任务/版本不串数据；权限回归。
  - 已用 `TaskManagementQueryServiceAnalysisCacheTest`（5 用例）覆盖缓存复用、checksum 变化不串、超大不入缓存、`stageOnly` 不读规则 payload、摘要投影；真实接口耗时对比未记录。

---

## §7 流程 F6 提交与存储大 JSON 优化（R7，P2，可后置）

- [x] F6.1 评估规则结果预写慢 SQL（4,331ms）与报告快照组装耗时：核对 `EngineResultGzip`/结果存储是否已压缩，评估压缩、拆分或异步写入方案。
  - 已落地阶段结果 `saveOne` 与规则结果 `prewriteRule` 共用 gzip 压缩：阈值 64KB（UTF-8 原始字节比较），压后更小才写入 `result_payload_gzip`，原 `result_payload` 置 `{}`；读取侧 `EngineResultRow` 优先解压 `compressedResultPayload`，内容与校验和不变；写入日志记录 `rawBytes/compressedBytes/compressed`。**报告侧按 D9 暂不处理**。
- [ ] F6.2 评估阶段结果与规则结果在 `fp_engine_result` 和 `RESULT_READY` 报告快照中的重复存储/重复解析，避免同一窗口数据多份复制。
  - 报告快照侧按 D9 后置（`output_json`/快照未改）。
- [ ] F6.3 增加大结果监控指标（`payloadBytes`、窗口数、预写耗时、慢 SQL）及告警阈值。
  - 已补充阶段/规则提交耗时、`payloadChars` 与 gzip 字节数日志；独立监控指标与告警阈值未建。
- [ ] F6.4 验证：基线任务结果一致，慢 SQL 次数/耗时下降，存储占用与内存峰值记录在案。
  - 用户重跑确认功能正常（2026-12-18）；慢 SQL 次数/耗时、存储占用与内存峰值量化记录未采集。

---

## §8 流程 F7 前端渲染与观测（R8，P2）

- [x] F7.1 实测详情页结果树/阶段视图一次性展示 17k 窗口的渲染耗时与内存；如需优化，采用虚拟滚动、折叠或按需加载窗口。
  - 已做展示层优化：`TaskResultTree` 长 `message` 默认截断 300 字 + tooltip 总字数 +「查看全部」弹窗 + 复制完整原文；`TaskStagePanel` 阶段识别窗口默认 50 条分页 +「加载更多」；阶段行保留原始 `{start,end}` 延迟格式化。**17k 窗口真实渲染耗时/内存尚未实测**。
- [x] F7.2 统一结果日志规范：禁止打印完整窗口列表；为 `payloadBytes`、`windowCount`、单行日志长度增加可观测指标/告警。
  - 完整结果日志已删除；提交日志已带 `payloadChars`/窗口计数/压缩字节；独立指标与告警未建。
- [x] F7.3 验证：大窗口任务页面可用且交互不卡死；小结果任务体验不退化。
  - 自动化 lint/build 通过；用户重启后端后重跑验收正常（2026-12-18）。
- [x] F7.4（追加）左侧树节点状态方案 A：`taskResultModel.js` 的 `taskTemplateStatus(node)` 在 `node.rules` 摘要存在时优先展示判读结论（失败/成功/异常/未知），不被 `RUNNING/PENDING` 覆盖。

---

## §9 流程 F8 验证与交付

- [x] F8.1 后端：`mvn -o -pl flight-platform-app -am compile`；按改动范围执行定向回归测试（涉及错误码/事件/权限必须跑 `ErrorCodeCatalogTest`、`KafkaContractTest`、`BusinessPermissionContractTest`）；测试前记录存量基线。
  - 本次改动不涉及错误码/事件/权限串，未跑三件套契约测试；编译（949 个 main 源文件 + 52 个测试源文件）通过；定向测试 18 通过（见 §12）。
- [x] F8.2 前端：定向 ESLint + `npm run build`；界面改动必须人工眼验（单测绿不等于对）。
  - 7 个改动文件 ESLint exit 0；设置 `FLIGHT_BACKEND_ORIGIN` 后 `npm run build` exit 0；用户重启后端后重跑验收正常（2026-12-18）。
- [ ] F8.3 端到端：用同一飞行数据与规则重跑，记录优化前后对照：单行日志长度、阶段/规则/报告 `payloadBytes`、预写/提交耗时、慢 SQL、`/analysis-result` 响应与耗时、轮询次数、client abort / `Unhandled server failure` 次数。
  - 用户已重跑确认功能正常（2026-12-18）；改动前后量化指标对照未记录。
- [ ] F8.4 一致性：正常任务与基线任务窗口集合、判读结论、规则详情文本、阶段分析视图、报告与绘图数据保持一致。
  - 用户重跑确认功能正常（2026-12-18）；未做逐项一致性对比记录。
- [ ] F8.5 回填看板与过程稿，按仓库约定提交后端/前端/文档改动并记录 commit hash。
  - 看板/过程稿已同步；代码按用户要求先不提交，commit hash 待提交后回填。

---

## §10 验收指标矩阵

| 项 | 期望 | 截至 2026-12-18 状态 |
|---|---|---|
| `RuleRunner` 完整结果日志 | 不再出现 840KB 单行；只保留计数摘要日志，单行常规长度 | 代码完成；用户重跑确认正常（2026-12-18；未记录单行长度量化数值） |
| 任务执行中前端请求 | 不再每秒请求 `/analysis-result`；结果未变化不重复拉大响应 | 代码完成；用户重跑确认正常（未做抓包记录） |
| 客户端中断 | 基线场景 `/analysis-result` 不再因 10s 超时被 abort；后端无对应 `Unhandled server failure` | 代码完成（60s 超时 + 30s 退避 + 按需拉取）；用户重跑确认正常 |
| 阶段分析数据 | 补齐各阶段窗口数、payload 字节数、提交耗时，阶段与规则分开记录 | 已补阶段提交日志；量化数据未记录 |
| 结果载荷 | 阶段/规则/报告载荷较基线下降并记录前后数字；不改判读语义 | `summary=true` 摘要投影已实现（默认接口完整兼容）；用户重跑确认正常；前后字节数对比未记录；结果文档去重（R4）与报告侧后置 |
| 窗口治理 | 17k 1ms 窗口原因查明，合并与否由用户确认；如不做合并则保留原结果并完成展示/传输治理 | 原因已查明；用户确认暂不合并（D2）；展示治理（300 字截断 / 50 条分页）已做，传输治理（`stageOnly` + `summary` + 缓存 + gzip）已做 |
| 接口解析缓存 | 同结果重复请求耗时下降，无跨任务/版本串数据 | 有界 LRU 已实现并由 5 个单测覆盖；真实耗时对比未记录 |
| 结果一致性 | 正常任务与基线任务的窗口、结论、详情、报告、绘图一致 | 默认接口未改结构/语义；摘要投影由单测覆盖；用户重跑确认功能正常，未做逐项对比记录 |
| 测试与提交 | 后端 compile/定向测试通过、前端 lint/build 通过、眼验通过，文档与看板同步 | 后端 18 项定向测试通过、前端 lint/build 通过、用户重跑验收正常（2026-12-18）；代码未提交（用户要求先不提交）；文档/看板已同步 |

---

## §11 本轮实际改动清单（均未提交）

### 后端（`flight-platform-backend`）

| 文件 | 改动 |
|---|---|
| `business/task/result/AnalysisSummaryProjector.java`（新增） | 摘要投影：规则/阶段节点 execution 重字段转计数，规则加 `inputWindowCount/outputWindowCount`，阶段加 `recognizedWindowCount`，保留 `definition/judgmentStatus/message/children`、阶段 `recognizedWindows`、`schemaVersion` |
| `business/task/controller/response/TaskAnalysisResultResp.java` | 新增 `AnalysisPayload.fromSummary(row, rootUnwrapper)` |
| `business/task/service/TaskManagementQueryService.java` | `analysis(taskId, ownerId, stageOnly, summary)`；有界 LRU 2 条/8M/单条 >2M 不入；摘要键带 `:summary`，按投影字符数判容量；归属校验始终先行 |
| `business/task/controller/JudgementTaskController.java` | `/6`、`/12` 的 `analysisResult` 增加 `summary` 参数（默认 `false`） |
| `business/task/result/EngineResultPersistenceService.java` | 阶段 `saveOne` 与规则 `prewriteRule` 共用 64KB 阈值 gzip 压缩，写 `result_payload_gzip`、原 CLOB 置 `{}`，日志记录 `rawBytes/compressedBytes/compressed` |
| `business/task/mapper/EngineResultMapper.java`、`repository/EngineResultRepository.java`、`repository/impl/EngineResultRepositoryImpl.java`、`resources/mapper/task/EngineResultMapper.xml` | `findAcceptedHeader`/`selectAcceptedHeader` 轻量查询（`stageOnly` 不读规则大 payload）；结果读取映射 `result_payload_gzip` |
| `business/task/result/TaskPhaseResultCommitService.java` | 阶段提交耗时/窗口计数日志；规则预写日志增加 `payloadChars/ruleCount/faultCount` |
| `business/judgement/execution/RuleRunner.java` | 删除完整结果 INFO 日志；阶段不可用告警改为字段摘要 |
| `business/task/mapper/dto/EngineResultRow.java` | 读取侧优先解压 `compressedResultPayload`（此前已改） |
| `test/.../service/TaskManagementQueryServiceAnalysisCacheTest.java`（新增） | 缓存复用、checksum 变化、超大不入缓存、`stageOnly` 不读规则 payload、摘要投影 5 用例 |

### 前端（`flight-platform-frontend`）

| 文件 | 改动 |
|---|---|
| `src/renderer/src/api/task/task.js` | 新增 `getTaskSummaryAnalysisResultAPI`（`summary=true`）、`getTaskStageAnalysisResultAPI`（`stageOnly=true`） |
| `src/renderer/src/pages/task/TaskFileDetailPage.vue` | 阶段请求走 `stageOnly`、结果请求走 `summary`；轮询按结果就绪/版本变化拉取，60s 超时 + 30s 退避，`reportOnly` 保持；共享阶段结果；阶段行保留原始 `{start,end}` |
| `src/renderer/src/pages/task/TaskJudgementWorkspace.vue` | 共享阶段结果、阶段剖析进度条、自动打开已执行模板页签、底部常驻 `TaskDetailBottomPanel` 等 |
| `src/renderer/src/pages/task/components/TaskResultTree.vue` | 300 字截断、tooltip 字数提示、「查看全部」弹窗、复制完整原文 |
| `src/renderer/src/pages/task/components/TaskStagePanel.vue` | 阶段识别窗口 50 条分页「加载更多」、原始 `{start,end}` 延迟格式化 |
| `src/renderer/src/pages/task/components/TaskDetailBottomPanel.vue`（新增） | 底部常驻面板（飞行阶段/属性标签页） |
| `src/renderer/src/pages/task/components/taskDetailBottomPanel.css`（新增） | 底部面板样式 |
| `src/renderer/src/pages/task/components/taskResultModel.js` | 左侧树状态方案 A：`taskTemplateStatus` 优先判读结论 |

> 两仓均存在未跟踪的 `.openidea/` 目录，未在本轮改动范围内，提交时不要带入。

---

## §12 验证记录（2026-12-18）

### 12.1 后端

命令（cwd = `backend/flight-platform-backend`）：

```powershell
$env:MAVEN_OPTS="-Xmx1024m"
mvn -o -pl flight-platform-app -am "-Dtest=EngineResultMapperTest,TaskStateServiceTest,TaskManagementQueryServiceAnalysisCacheTest,TaskAnalysisResultRespTest" "-Dsurefire.failIfNoSpecifiedTests=false" "-Dspring.data.redis.port=6379" test
```

结果：`Tests run: 18, Failures: 0, Errors: 0, Skipped: 0`、`BUILD SUCCESS`（`EngineResultMapperTest` 1、`TaskManagementQueryServiceAnalysisCacheTest` 5、`TaskAnalysisResultRespTest` 1、`TaskStateServiceTest` 11）；main 949 个源文件与 test 52 个源文件编译通过。
另：此前仅跑 `TaskManagementQueryServiceAnalysisCacheTest,TaskAnalysisResultRespTest` 为 `Tests run: 6, Failures: 0, Errors: 0`、`BUILD SUCCESS`。

### 12.2 前端

命令（cwd = `frontend/flight-platform-frontend`）：

```powershell
npx eslint "src/renderer/src/api/task/task.js" "src/renderer/src/pages/task/TaskFileDetailPage.vue" "src/renderer/src/pages/task/TaskJudgementWorkspace.vue" "src/renderer/src/pages/task/components/TaskResultTree.vue" "src/renderer/src/pages/task/components/TaskStagePanel.vue" "src/renderer/src/pages/task/components/taskResultModel.js" "src/renderer/src/pages/task/components/TaskDetailBottomPanel.vue"
$env:FLIGHT_BACKEND_ORIGIN="http://localhost:8080"; npm run build
```

结果：ESLint exit 0（无告警/错误）；`electron-vite build` exit 0（main/preload/renderer 构建完成）。
注意：仓库没有 `.env.production.local`，`npm run build` 必须通过环境变量提供 `FLIGHT_BACKEND_ORIGIN`（不要为此提交 `.env` 文件）。

---

## §13 验收记录与残余项

### 13.1 验收记录（2026-12-18）

用户重启后端后使用同一飞行数据/规则重跑大结果任务，人工确认整体正常（反馈「没问题」）。以下细化项未单独留存截图与量化数值，后续需要时可按此清单补记：

1. 大结果任务 `summary=true` 响应只含计数摘要，默认接口仍返回完整结果；判读详情页结果树与阶段视图正常展示。
2. gzip 落库与读取：`fp_engine_result.result_payload_gzip` 非空且 `result_payload='{}'`；`/analysis-result`、绘图、报告仍能读取完整结果；日志出现 `rawBytes/compressedBytes/compressed`。
3. 长结果详情：默认 300 字截断、tooltip 字数提示、「查看全部」弹窗与复制完整原文；阶段识别窗口默认 50 条与「加载更多」；原始 `{start,end}` 时间格式化正确。
4. 左侧树状态：生成报告阶段模板节点显示已确定的判读结论，不再显示「排队中/判读中」。
5. 轮询与页面交互：任务执行期间不再每秒请求 `/analysis-result`；无 client abort / `Unhandled server failure`；阶段剖析进度条、自动打开已执行模板页签（含 4 个模板全显示）、底部常驻面板正常。
6. 优化前后对照指标（基线见 §0.2）未量化记录：单行日志长度、阶段/规则/报告 `payloadBytes`、预写/提交耗时、慢 SQL、`/analysis-result` 响应大小与耗时、前端轮询次数。

### 13.2 后续再做（用户明确本轮不做）

- 节点/规则窗口按需明细接口（D8）。
- R4 结果文档去重与契约升级（按 Z4 升 `schemaVersion`，同步 `EngineResultDocumentFactory`、`ResultMessageEnricher`、前端解析、报告快照/绘图与契约测试）。
- R5 窗口合并/容差业务口径确认与实现。
- R7 报告侧大 JSON 压缩、`RESULT_READY` 快照重复存储/重复解析、双序列化优化。
- R8 独立监控指标与告警、17k 窗口真实渲染实测、页签内存释放进一步优化。
- F0.1 阶段侧基线数据补采、F4.3 结果预算与告警阈值核对、F5.2 ETag/304（可选）、F8.3/F8.4 真实端到端指标与一致性对照。
- 代码提交：后端/前端/文档三个仓库分别按约定提交并回填 commit hash。

---

## 关联

- [Issue](./issue.md) · [分析报告](./analysis.md)
- 读取/内存链路：[task-03.3](../task-03.3/issue.md)
- 详情页前期首屏优化：[fix-43](../../Fixs/fix-43/tasks.md)
