# task-03.4 判读结果窗口爆炸相关问题与优化项分析

**分析日期**：2026-12-18
**分析范围**：基于 2026-12-18 执行日志与静态代码核查；未修改代码，未做真实性能压测。

---

## 1. 结论摘要

本次问题不是判读失败：任务 `392250891844980736` 的规则、绘图和报告阶段均成功完成。真正的问题是**单条规则产生了 17,214 个 1ms 点状窗口，结果文档又在多处重复嵌入窗口列表**，使规则/报告载荷达到约 24.5MB；前端 10 秒超时 + 1 秒轮询不断中断大响应，后端表现为客户端断连的 `Unhandled server failure`。

| 级别 | 结论 | 关键证据 |
|---|---|---|
| **P0（直接触发）** | **前端轮询与大结果响应不匹配**：全局 axios 超时 10s；详情页每 1s 以 `Promise.all` 同时请求任务详情和 `/analysis-result`，24.5MB 响应超时被中断，下一轮继续重试 | `http.js:29-34`；`TaskFileDetailPage.vue:408-453, 471-514`；日志 17:45:35/17:45:40/17:46:18 三次 client abort 与 `Unhandled server failure` |
| **P0（体量根因）** | **窗口数量爆炸**：规则 `392250761217576960` 输入仅 1 个窗口，输出 `17214` 个 1ms 窗口，属于逐点/高频命中结果 | 日志：`rule tree completed ... inputWindowCount=1, outputWindowCount=17214`（17:45:15） |
| **P0（体量放大）** | **结果文档重复携带窗口**：规则级 `inputWindows`、节点 `NodeExecution.inputWindows/outputWindows`、`Detail.inputWindows/outputWindows`、变量 matched/violation 窗口、`MessageDetail` 证据窗口均各自序列化；`ResultMessageEnricher` 还把全部区间拼接进明细 `message` 字符串 | `EngineResultDocument.java:297-371, 606-699`；`EngineResultDocumentFactory.java:84-171`；`ResultMessageEnricher.java:74-97, 180-253` |
| **P0（日志）** | **完整结果对象打 INFO 日志**：`RuleRunner.java:95` 打印 `LogicTreeExecutionResult`，本次单行 840,696 字符；日志量随窗口数线性膨胀，并额外执行一次全树 `toString` | 附件首行；`RuleRunner.java:95` |
| **P1（存储/提交）** | **大 JSON 预写慢**：规则结果 `prepareAndSerializeMs=7287`、`prewriteMs=5488`，`fp_engine_result` 插入慢 SQL 4,331ms；报告快照再次组装约 24.5MB，存在重复存储与 I/O | 日志 17:45:27、17:46:12；`TaskPhaseResultCommitService.java:145-184`；`EngineResultPreparationService.java:138-154` |
| **P1（接口解析）** | **`/analysis-result` 每次请求重复解析完整 JSON**：从 DB 取 `result_payload` → `JsonUtil.read` 成 `JsonNode` → `RuleRootUnwrapper.unwrap` → `stringifyNodeIds` 递归整棵树，再同时返回阶段与规则完整载荷；无摘要、分页、版本缓存或 ETag | `TaskManagementQueryService.java:90-100`；`TaskAnalysisResultResp.java:41-66` |
| **P1（阶段剖析结果）** | **阶段分析结果存在同构的窗口重复与重复解析**：阶段级 `recognizedWindows`、节点 `inputWindows/outputWindows`、变量证据窗口、`MessageDetail` 证据与格式化消息字符串都会序列化；阶段结果与规则结果一起被 `/analysis-result` 返回、被报告快照重新组装。附件日志从 17:45:14 开始，未包含本任务阶段提交日志，具体阶段 payload 大小与各阶段窗口数待补测 | `EngineResultDocument.java:101-129, 237-295`；`EngineResultDocumentFactory.stage`；`ResultMessageEnricher.java:38-72`；`TaskPhaseResultCommitService.java:117-134`；见 §3.7 |
| **P1（报告链路）** | **报告阶段重复解析规则结果并组装大快照**：报告准备读取完整规则 JSON 再生成 `payloadBytes=24.5MB` 的快照；大对象多份并存增加峰内存与耗时 | `ReportResultPreparationService.java`（日志 17:46:03、17:46:12） |
| **P2（前端渲染）** | 详情页/结果树若一次性渲染 17,214 个窗口，可能产生大量 DOM/列表项与解析耗时，需实测确认；本次日志只能证明请求超时 | 待实测；`TaskFileDetailPage.vue` |

---

## 2. 日志时间线（2026-12-18）

| 时间 | 事件 |
|---|---|
| 17:45:15.048 | 规则 `392250761217576960` 完成：`inputWindowCount=1, outputWindowCount=17214`；`RuleRunner` 打印完整结果对象（840,696 字符单行） |
| 17:45:15.055 | 准备提交 `RULE_JUDGMENT` 结果 |
| 17:45:27.830 | `INSERT INTO fp_engine_result` 慢 SQL 4,331ms |
| 17:45:27.844 | 规则结果预写耗时：`prepareAndSerializeMs=7287, prewriteMs=5488` |
| 17:45:35 / 17:45:40 / 17:46:18 | `/analysis-result` 客户端中断（client abort / connection reset），后端 `GlobalExceptionHandler` 记录 `Unhandled server failure`，根因 `AsyncRequestNotUsableException` |
| 17:46:03.341 | 报告阶段加载规则结果 `stageResultId=392250923717496832, ruleResultId=392250953849376768` |
| 17:46:12.076 | 报告结果快照组装完成：`rules=1, stages=6, items=4, readyGraphs=4, payloadBytes=24561147` |
| 17:46:14 ~ 17:46:16 | `RESULT_READY` 契约校验通过并提交 |

同时段另一个任务 `392250891371024384`（3 条规则）正常，报告快照仅 `payloadBytes=141834`，可作小结果对照。

---

## 3. 详细问题分解

### 3.1 窗口数量爆炸（已查明规则配置，是否合并仍待业务确认）

- 规则输入窗口只有 1 个，但逻辑树输出 17,214 个 1ms 窗口（如 `1787760734880 ~ 1787760734881`）。
- **2026-12-18 本地 DM8 只读核查结果**：
  - 任务 `392250891844980736` 使用判读模板 `392250760911392768`（`用例集合2 (2)` revision 1）、阶段模板 `392250699083157504`；
  - 规则 `392250761217576960`（`Rule 1`）根节点为 `ROOT`（`and`），下挂 4 个条件节点，Keyword 全部为 `AssertDifInRangeMultChn`（多通道差值范围判读），信号分别为真实空速、校准空速、马赫数、垂直速度；
  - 每个条件绑定 4 个冗余通道变量，参数均为 `differenceMode=DIFFERENCE`、`tolerance=0.02`、`cycle=0`、`dataOffsetMillis=0`、`durationMillis=0`；
  - 规则绑定 5 个阶段（`392250756977135616`、`392250757165879296`、`392250757165879305`、`392250757170073601`、`392250757170073610`）。
- **1ms 窗口产生机制**：`MultiChannelAssertionEvaluator.differenceInRange` 按对齐帧计算 4 通道差值（极差），每帧差值 `<= 0.02` 归为命中点、`> 0.02` 归为违例点；`durationMillis=0` 不启用短时违例容忍。`multiResult` 对每个变量的命中点调用 `SignalOperations.buildContinuousWindows`，左闭右开窗口右边界为末点时间戳 `+1`。当命中帧与违例帧交替/命中点节拍不连续时，每个孤立命中点就形成 `[t, t+1)` 的 1ms 窗口；本次 17,214 个窗口即由大量孤立命中点聚合而来，且规则整体 `ABNORMAL` 来自存在违例帧。
- **业务判断**：该规则配置下 1ms 窗口是“离散单点命中”的既定时间语义，并非窗口计算错误；但 0.02 容差是否导致差值在阈值附近频繁抖动、是否应允许合并为连续区间，需要结合飞行数据/业务口径确认。**不能在未确认语义前改窗口合并规则**。

### 3.2 结果文档重复携带窗口

以 `EngineResultDocument` 为例：

- `Rule` 顶层有 `inputWindows`（`EngineResultDocument.java:310`）；
- `Rule.root` 下每个节点 `NodeExecution` 都有 `inputWindows`、`outputWindows`（`:607-634`）；
- `Rule.detail`（`Detail`）再有 `inputWindows`、`outputWindows`、`variableResults`（`:682-699`）；
- `Variable` 有 matched/violation 等窗口列表（`:701+`）；
- `ResultMessageEnricher` 生成 `MessageDetail` 时：`variableEvidence` 返回合并后的全部证据窗口（`:180-184`），`detail()` 会再次 `merge(evidence)` 并把每个区间格式化成字符串用分隔符拼成 `message`（`:220-253`），同时把 `merged` 窗口列表再写入 `MessageDetail`（`:249-252`）。
- 因此 17,214 个窗口会在多个层级被复制、序列化、落库；这解释了为什么单个规则结果与报告快照会到 24.5MB 量级（具体各字段字节占比需实际拆解验证）。

### 3.3 预写与报告阶段开销

- `TaskPhaseResultCommitService.prewriteRuleResult`（`:145-184`）会读取阶段结果 JSON 并解析、`prepareJudgement` 组装规则文档并 `JsonUtil.write` 生成完整 JSON 字符串（日志实测 `prepareAndSerializeMs=7287`），再执行 `fp_engine_result` 插入（`prewriteMs=5488`，慢 SQL 4,331ms）。
- `EngineResultPreparationService.prepareJudgement`（`:138-154`）把整个 `RuleResultDocument` 序列化成 `String` 存入 row，期间内存至少同时存在执行结果树、文档树、JSON 字符串。
- 报告阶段 `ReportResultPreparationService` 再次读取规则结果 JSON 并组装 `RESULT_READY` 快照（`payloadBytes=24,561,147`），等于再产生一份同样量级的结果载荷并写入结果/报告存储；同时 `GRAPH_GENERATION` 还要从规则结果里解析节点窗口来生成图。

### 3.4 查询接口每次重复解析完整 JSON

- `TaskManagementQueryService.analysis`（`:90-100`）每次调用：
  1. 校验任务归属；
  2. 查当前已接纳的 `RULE_JUDGMENT` 结果和对应阶段结果；
  3. `TaskAnalysisResultResp.AnalysisPayload.from`（`:41-54`）把 `resultPayload` 整段 JSON 解析成 `JsonNode`；
  4. 规则结果执行 `rootUnwrapper.unwrap(payload)` 和递归 `stringifyNodeIds`；
  5. 响应同时返回 `stageAnalysis` 和 `ruleJudgement` 两个完整载荷。
- 前端每秒轮询都会重复这整套流程，24.5MB JSON 的读取、解析、遍历与序列化成本 × 轮询次数。

### 3.5 前端轮询与超时

- `http.js:29-34`：全局 axios `timeout: 10000`，对 `/analysis-result` 没有单独放宽。
- `TaskFileDetailPage.vue`：
  - `POLL_INTERVAL_MS = 1000`（`:409`）；
  - `schedulePolling` 每秒执行 `loadPage`（`:430-453`）；
  - `loadPage` 在**每次**轮询用 `Promise.all` 同时请求任务详情和 `/analysis-result`（`:482-485`）；
  - `pauseQueries()` 会 `pendingRequest?.abort()`（`:419-423`），超时也会触发 abort；客户端取消后后端写响应失败，记 `Unhandled server failure`。
- 结果：大响应在 10 秒内无法完成 → 超时取消 → 每秒重发 → 后端解析/序列化/传输反复重做，页面结果加载失败或长时间无法就绪。

### 3.6 日志与可观测性

- `RuleRunner.java:95` 完整打印 `LogicTreeExecutionResult`（包含全部 `outputWindows`、`rootExecutionResult` 及每个节点输入/输出窗口），17,214 窗口产生 840KB 单行日志。
- 该行只在规则执行完成时打印一次，但每次判读都会触发，且 `toString` 本身遍历全部窗口；日志落盘/采集也会被超大单行拖慢。
- 其他同类日志（如 `JudgementRunner`）已只打印计数，可作为统一规范参照。

### 3.7 阶段分析结果（阶段剖析）链路

用户关注「阶段剖析（阶段分析）结果」部分。附件日志起始于 17:45:14 的规则执行完成时刻，**未包含本任务的阶段分析执行/提交日志**（日志中可见 `stageResultId=392250923717496832` 被规则结果和报告引用），因此下结论以静态代码链路与已知报告快照为据，具体阶段 payload 大小需补采日志或查库确认。

**1）阶段结果与规则结果同构，存在同样的窗口重复：**

- `StageResultDocument`（`EngineResultDocument.java:101-129`）包含多个 `Stage`；
- 每个 `Stage` 有顶层 `recognizedWindows`（`:237-295`）、`root` 节点树；
- 节点 `NodeExecution` 携带 `inputWindows`、`outputWindows`、`variableResults`（`:606-680`）；
- `ResultMessageEnricher.enrichStage`（`:38-72`）为每个阶段/条件节点生成 `message` 和 `MessageDetail`；`detail()` 对证据窗口执行 `merge`、写入 `evidenceWindows` 列表并把全部区间拼成 `message` 字符串（与规则共用同一 `detail()` 方法，`:220-253`）；
- 因此如果某阶段识别出大量窗口或某条件节点逐点输出窗口，阶段结果也会像规则结果一样膨胀，且在 `/analysis-result` 中与规则结果一起返回。

**2）阶段提交、报告与接口的重复处理：**

- 阶段提交走 `TaskPhaseResultCommitService.commitStageResult`（`:117-134`）→ `resultPreparation.prepareStage`（`EngineResultPreparationService.java:120-136`）把完整 `StageResultDocument` 序列化成 JSON 存入 `fp_engine_result`；该路径没有像规则预写那样的耗时日志（`prewriteRuleResult` 才有 `prepareAndSerializeMs`），因此日志里无法直接看到阶段序列化/写入耗时。
- 报告阶段 `ReportResultPreparationService.prepare`（`:94-96`）重新从数据库读出阶段结果 JSON 和规则结果 JSON，解析后又调用 `messages.enrich(...)` 再构建 `ReportResultSnapshot`（其中 `Stage` 也保留 `recognizedWindows` 与节点 `inputWindows/outputWindows`、`evidenceWindows`，见 `ReportResultSnapshot.java:216-311, 586-690`）。因此阶段结果也会被复制进报告快照并再次序列化，报告快照 `payloadBytes=24,561,147` 中规则与阶段各自占比需实际拆解。
- `/analysis-result` 的 `TaskAnalysisResultResp`（`:17-54`）同时返回 `stageAnalysis` 和 `ruleJudgement`：二者都经过 `AnalysisPayload.from` 解析完整 JSON；阶段结果虽然不需要 `rootUnwrapper`，但仍会被 `JsonUtil.read` 整体解析成 `JsonNode` 并随响应一起序列化、传输，所以阶段结果大时也会同样触发前端超时/轮询重试。

**3）当前日志缺失的阶段侧证据（待补）：**

- 本任务各阶段（报告快照显示 `stages=6`）的 `recognizedWindows` 数量、节点窗口数、阶段结果 JSON 字节数；
- 阶段分析提交耗时与是否触发慢 SQL；
- 是否存在类似 `RuleRunner:95` 把完整阶段结果对象打日志的路径（当前 `StageRunner` 未见日志，`JudgementRunner` 只打计数）。

---

## 4. 优化项建议（待确认后立项实施）

| 编号 | 优先级 | 方向 | 内容 | 风险/边界 |
|---|---|---|---|---|
| **R1** | P0 | 日志止血 | 删除或降级 `RuleRunner.java:95` 的完整结果日志，只保留 `ruleId/outcome/inputWindowCount/outputWindowCount/error`；排查其他打印完整结果/窗口列表的日志，统一只打计数 | 低风险，不改业务 |
| **R2** | P0 | 前端止血 | 任务执行中只轮询轻量 `detail`，`COMPLETED`/结果版本变化后再拉一次 `/analysis-result`；为 `/analysis-result` 单独配置较长超时或支持取消/分片；避免 1 秒级重复拉大结果；错误提示避免每轮刷屏；阶段分析结果与规则结果一并控制加载时机 | 低风险；需确认结果刷新时机（判读完成→报告等待阶段） |
| **R3** | P1 | 接口瘦身/懒加载 | 详情页默认只返回摘要（阶段/规则/节点状态、结论、消息、窗口数量、关键统计），阶段 `recognizedWindows`、规则/节点窗口明细按节点/时间范围分页或按需拉取；或保留接口但增加 `summary` 模式。**决策（2026-12-18）：本轮暂不按规则拆分接口/结果，按规则渐进返回作为后续候选** | 中风险：涉及已有 JSON Schema 契约（Z4：须升 `schemaVersion` 并同步前端解析与报告） |
| **R4** | P1 | 结果文档去重 | 梳理阶段 `recognizedWindows`、`Rule.inputWindows`、`NodeExecution.inputWindows/outputWindows`、`Detail`、变量证据窗口与 `MessageDetail` 的重复字段，只保留各层级展示/报告真正需要的窗口；去掉 `message` 中全量区间字符串或限制长度；阶段与规则共用去重与精简规则 | 中高风险：影响报告、绘图、前端解析；需契约升级与逐项对照 |
| **R5** | P1 | 窗口语义/合并 | 确认 17,214 个 1ms 窗口是否应合并为连续区间（如相邻窗口间隔不超过采样周期时合并），或对输出窗口设置业务上限/分段汇总 | 高风险：可能改变判读/展示语义，必须先由用户/业务确认规则与 Keyword 行为 |
| **R6** | P1 | 接口解析缓存 | `/analysis-result` 按 `taskId + resultId + resultVersion + contentChecksum` 缓存已解析/已 unwrap/已字符串化的结果或最终 JSON 字符串；阶段结果与规则结果分别缓存；支持 `ETag`/`If-None-Match` 返回 304，避免每秒重复解析大 JSON | 低中风险；需确认缓存失效与内存上限 |
| **R7** | P2 | 提交/存储优化 | 评估规则结果与报告快照的存储格式（压缩/复用引用/避免同一份窗口在两份结果重复落库）；大 JSON 预写慢 SQL 可考虑异步/压缩/分块；监控 `payloadBytes` 与预写耗时阈值 | 中风险；与 Z4/报告链路耦合，需单独设计 |
| **R8** | P2 | 渲染与观测 | 实测详情页/结果树渲染 17k 窗口的耗时与内存，必要时虚拟滚动/截断/按需展开；对 `payloadBytes`、`windowCount`、单行日志长度加监控告警 | 低风险；前端改动需眼验 |

### 建议推进顺序

1. 先做 **R1 + R2** 作为低风险止血（消除 840KB 日志与前端每秒重复拉大响应/超时风暴）。
2. 再确认 **R5** 窗口语义与规则配置，决定是否从源头减少窗口。
3. 随后做 **R3 + R4 + R6**（精简载荷/去重/缓存，涉及契约要按 Z4 升版本并同步前端）；**按规则拆接口/结果本轮不做**（2026-12-18 用户决策），作为后续多规则模板放大后的候选。
4. 最后按实测决定 **R7 + R8**。

---

## 5. 待确认问题

1. 规则 `392250761217576960` 对应的模板/条件 Keyword 配置是什么？17,214 个 1ms 窗口是否符合业务预期？相邻命中点是否允许合并为连续区间？
2. 本任务 6 个阶段的 `recognizedWindows` 与节点窗口数、阶段结果 payload 字节数、阶段提交耗时分别多少（需补日志/查库）？阶段侧是否也存在大量 1ms 窗口？
3. 是否先按 R1 + R2 做低风险修复，还是直接推进需要升契约版本的结果文档改造（R3/R4）？
4. `/analysis-result` 是否可改为「摘要 + 按需窗口明细」？需要确认前端结果树、阶段分析视图、绘图、报告是否依赖当前完整字段结构。
5. 是否需要在本次任务里顺带处理 `TaskPhaseResultCommitService`/报告快照的大 JSON 存储优化，或拆成独立任务。

## 6. 验证口径（实施阶段）

- 用同一任务数据与规则重跑，记录改动前后：
  - 补采阶段分析结果：各阶段 `recognizedWindows`/节点窗口数、阶段结果 JSON 字节数与提交耗时；
  - 单行日志最大长度、阶段/规则结果/报告快照 `payloadBytes`；
  - `prepareAndSerializeMs`、`prewriteMs`、慢 SQL 次数；
  - `/analysis-result` 单次响应大小、耗时、解析耗时；
  - 前端首屏/结果可用时间、轮询期间请求次数与是否出现 client abort / `Unhandled server failure`。
- 若涉及窗口合并或结果结构变更：必须对比改动前后窗口集合、判读结论、规则详情文本、报告输出与绘图数据一致性；正常任务结果保持一致。
- 契约改动须跑 `ErrorCodeCatalogTest`、`KafkaContractTest`、`BusinessPermissionContractTest` 及相关结果契约测试。

---

## 7. 实施进展（2026-12-18）

本轮按用户确认范围完成 R1/R2/R3 摘要/R6/R7 非报告压缩/R8 展示优化与左侧树状态方案 A，详细决策、改动文件、验证记录与残余项见 [tasks.md](./tasks.md)：

- **已完成代码**：删除 `RuleRunner` 完整结果日志；`/analysis-result` 支持 `stageOnly=true` 与 `summary=true`（默认接口完整兼容），有界解析缓存（2 条/8M/单条 >2M 不入）；阶段/规则结果 ≥64KB gzip 写入 `result_payload_gzip`；前端按需拉取 + 60s 超时 + 30s 退避、长 `message` 300 字截断/查看全部/复制全文、阶段识别窗口 50 条分页、左侧树优先展示判读结论。
- **自动化验证**：后端定向测试 18 项通过（`EngineResultMapperTest`、`TaskStateServiceTest`、`TaskManagementQueryServiceAnalysisCacheTest`、`TaskAnalysisResultRespTest`）；前端 7 个改动文件 ESLint exit 0、`npm run build` exit 0。
- **人工验收（2026-12-18）**：用户重启后端后重跑大结果任务，反馈整体正常；量化前后指标与逐项一致性对比未记录。
- **未做（后续）**：结果文档去重（R4，需按 Z4 升 `schemaVersion`）、窗口合并（R5，待业务确认）、报告快照/报告侧大 JSON 优化（R7 报告侧）、节点窗口明细接口、监控指标与告警、量化指标与逐项一致性对照、代码提交。
- 分析结论与 D2/D6 保持不变：17,214 个 1ms 窗口是规则配置下孤立命中点的 `[t,t+1)` 表示，本轮不改窗口语义。
