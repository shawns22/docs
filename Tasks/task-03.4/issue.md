# task-03.4 判读结果窗口爆炸导致载荷/日志膨胀与详情接口请求超时

**2026-12-18 已实施本轮范围（R3 摘要投影 / R7 阶段与规则结果 gzip 存储 / R8 前端展示优化 / 左侧树状态方案 A），自动化验证通过，用户重启后端后重跑验收正常；残余项后续再做，见 [tasks.md](./tasks.md) §13**

## 背景

2026-12-18 本地执行一次判读后，界面侧出现 `/analysis-result` 请求超时/失败，后端日志出现多次 `Unhandled server failure`（客户端中断连接）。日志显示任务本身执行成功，但该规则产生了 17,214 个 1ms 窗口，结果载荷膨胀到约 24.5MB，并伴随单行 840KB 日志与慢 SQL。需要立项梳理这一链路上的相关问题与优化项。

## 现象

- 任务 `392250891844980736`：`RULE_JUDGMENT`、`GRAPH_GENERATION`、`REPORT_GENERATION` 均完成，结果契约校验通过。
- 规则 `392250761217576960`：`inputWindowCount=1, outputWindowCount=17214`，窗口大多为 1ms 点状窗口。
- `RuleRunner` 一条 INFO 日志输出完整 `LogicTreeExecutionResult`，单行长度 **840,696 字符**（附件日志首行）。
- 规则结果预写：`prepareAndSerializeMs=7287`、`prewriteMs=5488`；`fp_engine_result` 插入慢 SQL 4,331ms。
- 报告结果快照：`payloadBytes=24,561,147`（约 24.5MB）。
- 前端 `/analysis-result` 请求被客户端中断 3 次（`client abort` / `connection reset`），后端记录 `GlobalExceptionHandler : Unhandled server failure`，根因为客户端断开连接（`AsyncRequestNotUsableException`）。
- `/analysis-result` 同时返回阶段分析（`stageAnalysis`）与规则判读（`ruleJudgement`）两份完整载荷；附件日志从 17:45:14 开始，未覆盖本任务的阶段分析提交过程，因此本任务阶段结果的具体 payload 字节数、各阶段窗口数尚待补采，但阶段结果存在与规则结果同构的窗口重复与重复解析问题（详见 analysis.md §3.7）。

## 初步判断（详见 analysis.md）

1. 前端全局 axios `timeout: 10000`，详情页每 1 秒轮询详情 + `/analysis-result`；24.5MB 响应无法在 10 秒内完成传输，客户端超时/取消，后端在写响应时感知连接断开并记错，随后前端下一轮重试继续拉大响应。
2. `/analysis-result` 每次请求都从数据库读出并解析完整 JSON，返回阶段与规则的完整结果（无摘要/分页/版本缓存）。
3. 结果文档在规则级、节点执行级、变量证据和格式化消息等多处重复嵌入窗口列表，17,214 个窗口被多层复制；`ResultMessageEnricher` 还会把全部时间区间拼进明细 `message` 字符串。
4. `RuleRunner.java:95` 的 `log.info("rule execution result :{}", result)` 打印完整结果对象，日志 I/O 与 `toString` 成本随窗口数线性增长。
5. 阶段分析结果与规则结果共用同一套结构：阶段 `recognizedWindows`、节点 `inputWindows/outputWindows`、变量证据窗口与 `MessageDetail` 均会重复序列化；阶段结果同样在 `/analysis-result` 每次轮询时被重新解析，并被报告快照再次组装。
6. 17,214 个 1ms 窗口来自规则/Keyword 的实际执行输出；是业务预期还是逐点匹配未合并，需要结合规则配置确认。

## 目标

- 分析窗口产生、结果文档、预写/报告快照、日志、查询接口、前端轮询与渲染整条链路的问题与证据（[分析报告](./analysis.md)）。
- 给出分优先级、低风险优先的优化项（R1~R8）与验证口径，经用户确认后再进入实施。

## 非目标

- 本阶段只立项与分析，不修改代码、配置、数据库或已有结果契约（Z4：已发布 JSON Schema 字段不能就地修改，需升 `schemaVersion` 并同步前端解析）。
- 不擅自合并窗口或改变判读结论语义。
- 本轮暂不按规则拆分 `/analysis-result` 返回（按规则渐进返回列为后续候选，2026-12-18 用户决策）。

## 实施进展（2026-12-18）

本轮按用户确认范围落地（决策与验证记录见 [tasks.md](./tasks.md)）：

- **R3 摘要投影**：`/analysis-result` 新增 `summary=true` 显式参数（默认仍返回完整结果）；规则/阶段节点 execution 的窗口明细投影为计数，保留结论/消息/阶段 `recognizedWindows`/`schemaVersion`；不升 `schemaVersion`。
- **R6 解析缓存**：有界 LRU（最多 2 条、总原始字符 8M、单条 >2M 不入缓存），摘要键带 `:summary`；归属校验每次请求照常执行。
- **R1 日志止血**：删除 `RuleRunner` 完整结果日志，保留计数摘要；阶段不可用告警改为字段摘要；补充阶段/规则提交耗时与压缩字节日志。
- **R2 前端止血**：阶段结果走 `stageOnly=true`，结果拉取走 `summary=true`；60s 超时、30s 失败退避、`reportOnly` 保持；阶段结果提前加载并与工作区共享。
- **R7 非报告存储压缩**：阶段 `saveOne` 与规则 `prewriteRule` 在 ≥64KB 时 gzip 写入 `result_payload_gzip` 并将原 CLOB 置 `{}`，读取侧统一解压；报告侧按决策暂不做。
- **R8 前端展示**：长 `message` 默认截断 300 字 + tooltip 总字数 +「查看全部」弹窗 + 复制完整原文；阶段识别窗口默认 50 条分页「加载更多」；阶段行原始 `{start,end}` 延迟格式化。
- **左侧树状态方案 A**：`taskTemplateStatus` 在规则摘要存在时优先展示判读结论，不再被 `RUNNING/PENDING` 覆盖。
- **验证**：后端定向测试 18 项通过；前端 7 个改动文件 ESLint 通过、`npm run build` 通过；用户重启后端后重跑大结果任务验收正常（2026-12-18）；代码按用户要求暂未提交。

**本轮不做（用户确认后续再做）**：按规则拆分结果、节点/规则窗口明细接口、R4 结果文档去重与契约升级、R5 窗口合并/容差调整、R7 报告侧压缩、进一步监控指标与渲染实测、端到端指标对照。

## 关联

- [分析报告](./analysis.md)
- [实施清单](./tasks.md)
- [task-03.3](../task-03.3/issue.md)（判读读取与结果内存链路，可协同优化）
- 判读详情页前期优化：[fix-43](../../Fixs/fix-43/tasks.md) · [task-02.3](../task-02.3/issue.md)
