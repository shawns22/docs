# task-03.5 实施流程清单

**2026-12-18 · 已按 F0~F5 实施并完成自动验证；代码未提交，人工眼验与严格 CPU 基准待用户确认；`spec.md` 不单独补（用户确认）**

> 依据：[Issue](./issue.md) · [分析报告](./analysis.md) · [一致性与防报错保障分析](./analysis.md#6-一致性与防报错保障分析) · [验证报告](./verification.md)

## §0 已确认决策与范围

### 0.1 已确认决策（2026-12-18）

| 编号 | 决策 | 确认结论 |
|---|---|---|
| D1 | 报告图生成数据准备粒度 | 方案 A：loader 一次读取到紧凑列（`SignalSampleColumns`），按规则/字段引用计数懒 `normalize`、用后释放；不采用按节点重复读 ClickHouse |
| D2 | 报告图生成时间范围来源 | 保持旧口径优先：先对比整模板 `summarize` 与原 `prepare` 摘要，不一致则保留原范围来源；不用裁剪字段摘要替代 |
| D3 | `yRange` 口径 | 保持基于抽样前全量有效值计算，不改为基于抽样点 |
| D4 | 判读列式化分期 | 分两期：第 1 期核心类型/标准化层/工具/主要执行器；第 2 期多通道流式对齐与 CPU 热点优化 |
| D5 | 值窄类型压缩 | **确认不做**；值列统一 `double[]` |
| D6 | 两项实施顺序 | 先方案 A（报告图生成），后方案 B（判读列式化）；保持同一个 `task-03.5` |
| Q1 | 全部节点跳过/无可绘图候选 | 保持旧校验与数据源失败语义（`validateIcd`、`expectedValue` 预校验、数据源异常传播不变）；仅不物化整模板 `SignalPoint` |
| Q2 | 快照缺失字段 | 保持现状：裁剪前按旧规则过滤缺失字段/映射错误，不新增 `selectFields` 的 `frozen snapshot is missing required fields` 异常 |
| Q3 | 跨版本 ICD 回退 | 首期保持原 `prepare` 回退路径不动 |
| Q4 | 内部 API 签名与懒适配 | 允许修改内部签名并全量迁移；生产路径禁止保留懒生成 `List<SignalPoint>` 的适配方法；`PointListSeries` 仅用于测试/旧数据解码 |
| Q5 | CPU 性能接受度 | 内存优先，耗时相对旧基线建议 ≤ +10%；超出则对 `double[]` 基列特化/优化后再验收，实测评审 |
| Q6 | 文档与流程 | 一致性保障分析见 analysis.md §6；不单独补 `spec.md`，本清单即流程依据；当前暂不改代码 |

### 0.2 明确不做 / 非目标

- 不做值列窄类型压缩（bool/4bit/16bit/32bit 等编码）。
- 不将 task-03.3 的 R1（SQL 时间窗 + `LIMIT`）、R2（`maxInputRows`/`maxInputValues` 预算）、R9 读取取消合并进本任务。
- 不改已发布的 JSON Schema / 结果文档 / 绘图请求契约（Z4）；证据点、续接点、窗口、顺序与数值保持逐字节一致。
- 不改判读结论、窗口/拍号/5 秒断段/排序稳定性等业务语义；不修改 `SignalPoint` 类的字段/getter/序列化形态。
- 当前文档阶段不修改代码、配置、数据库，也不执行提交。

---

## §1 流程 F0：改前基线与差分准备

- [ ] F0.1 用当前 `b9a2e557` 固化 3 个冻结任务（小 `391478388600082432`、大 `391478388323258368`、中 `391478388033851392`）的阶段/规则结果 canonical JSON（去 `startedAt`/`finishedAt`）字节大小与 SHA-256。
- [ ] F0.2 固化这 3 个任务所有候选节点的 `ChartRenderRequest` JSON（series 顺序/点坐标/`xRange`/`yRange`/`bands`/config）SHA-256、渲染 PNG SHA-256、graphId/成功失败跳过状态。
- [ ] F0.3 固化错误用例矩阵的旧期望（异常类型、错误码、消息、触发阶段）：按 analysis.md §6.4 逐条记录。
- [ ] F0.4 实测时间范围口径（D2）：对比整模板 `summarize`、整模板原 `prepare` 读取摘要、裁剪字段读取摘要在正常/空数据/映射错误/跨版本样本下的 min/max；确定可否使用 `summarize`。
- [ ] F0.5 检查 `StageAnalysisResultDecoder` 解码点的实际消费路径与旧数据约束（`beat==null` 时 `segmentId==0`），确认 `PointListSeries` 边界。
- [ ] F0.6 整理受影响测试集与差分测试方案：旧实现仅保留在测试作用域作 oracle；不把旧 `List<SignalPoint>` 路径带回生产。

---

## §2 流程 F1：方案 A 报告图生成按需准备与释放

- [ ] F1.1 `GraphGenerationCandidate` 增加 `ruleId`；实现纯内存候选 planner（`readConfig`、`NEVER`、merge/redundancy、`failureOnly && !failed(resultNode)`），复用 `failed()` 现有口径；预过滤仅决定字段需求，不提前跳过 `GraphNodeProcessor.process` 的原有分支。
- [ ] F1.2 `GraphGenerationTaskLoader` 改为一次读取并在紧凑列（`SignalSampleColumns`）收集目标字段：
  - 保留 `validateIcd`、`expectedValue` 预校验、数据源读取异常在 loader 阶段传播整阶段失败语义；
  - Q1：全部节点跳过时不改变旧校验与数据源失败语义；仅不物化整模板 `SignalPoint`；
  - Q2：裁剪快照前按现状过滤缺失字段/映射错误，绝不把缺失字段直接送入 `selectFields` 触发新异常；
  - Q3：跨版本 `ruleVersion != icdVersionId` 保持原 `prepare` 回退路径不动。
- [ ] F1.3 实现按规则/字段引用计数懒 `normalize` 与释放：
  - 只对将读取字段的节点建计数，同节点多变量/别名引用同一字段只扣一次；
  - 不绘图节点不进入计数、不访问 provider；
  - `GraphGenerationContext` 移除整模板 `PreparedJudgementData` 强引用，规则处理完释放作用域；
  - 同字段共享同一不可变序列对象。
- [ ] F1.4 时间范围按 D2 结论实现：优选整模板 `summarize`，验证不一致时保留原来源；冻结任务 `startMillis/endMillis` 必须完全一致。
- [ ] F1.5 节点组装完成并提前抽样后，在 `staticGraphStorageService.store(request)` 前释放当前节点原始序列引用；检查上下文/日志/匿名类无间接持有。

---

## §3 流程 F2：方案 A 组装阶段流式提前抽样

- [ ] F2.1 从 `ChartSeriesSampler` 抽取公共纯抽样逻辑/共用 Spring 配置，禁止在 Assembler 写死 50,000/200,000/2,000。
- [ ] F2.2 组装第一遍流式统计（不分配全量 `double[]`）：变量曲线 `Double.isFinite` 过滤后的点计数与全量 min/max；差值曲线按其原口径（不过滤非有限值）统计帧数与 min/max；保持 `yRange` 全量口径（D3，含 `Infinity`/`NaN`/空数据/等值 ±1 边界）。
- [ ] F2.3 按 `total <= maxTotalPoints` 门槛提前物化最终抽样点或全量点；复刻桶边界、严格 `<`/`>`、首尾点、非有限值跳过；覆盖曲线数 >100 时 `MIN_POINTS_PER_SERIES=2000` 导致总点数仍超 `maxTotalPoints`、二次 `sample()` 幂等的边界。
- [ ] F2.4 差值曲线流式化：
  - 第一通道 offset 语义与旧实现一致（差值组装仅用 timestamp/value；`firstChannelTs - offset` 使用 `Math.subtractExact`）；
  - 游标对齐复刻 8ms 严格边界、平局选最小通道、浮点求和顺序与顺序比较；
  - 保留异常消息（`difference curve is only supported for AssertDifInRangeMultChn`、`missing keyword argument: ...`、`comparison variables have no aligned samples` 等）；
  - 不再构造全量 `List<List<SignalPoint>>` 帧列表。
- [ ] F2.5 保留 `ChartRenderService.renderChart()` 的 `chartSeriesSampler.sample()` 兜底（前端直传路径）；抽样后请求送达 Node/S3 前仅保留抽样点。
- [ ] F2.6 执行方案 A 验证矩阵：`VARIABLES`/`COMPARISON_WITHOUT_DIFFERENCE`/`COMPARISON_WITH_DIFFERENCE`、抽样/不抽样、自定义采样参数、offset/各 `DifferenceMode`/通道数 2/4/5、空通道/无对齐帧、`NEVER`/`failureOnly`/非法配置/merge/冗余/字段缺失/无变量、空数据/跨版本、packing 开关；请求 JSON/PNG SHA 与内存探针（GRAPH_GENERATION 阶段）。

---

## §4 流程 F3：方案 B 第 1 期 列式类型与标准化层

- [ ] F3.1 新增 `SignalSeries`、`ColumnarSignalSeries`、`PointListSeries` 及 `RangeSeries`/`RangesSeries`/`SelectedSeries`/`OffsetSeries` 视图：
  - 基础列式：精确长度 `long[] timestamps` + `double[] values`（值列不压缩，D5）+ 段断点元数据（`int[] segmentStarts`，极端每点一段退化为位图 + 前缀秩）；
  - `OffsetSeries` 构造时即预检 `Math.addExact` 溢出，匹配旧实现立即抛错时机；保留 beat/segment；
  - 视图不可变、无共享可变游标，提供稳定身份键 `(根 base, 原始基列下标)`；
  - 嵌套视图映射到根 base 下标，`beat`/`segmentId` 始终返回原始值、不重编号/不重算。
- [ ] F3.2 标准化与数据准备层改造：
  - `SignalSampleColumns.normalize()` 返回 `SignalSeries`：保持稳定归并排序（相同时间戳左半边优先）、断点用 `subtractExact > 5000` 语义、容量超 1.1× 才截断；
  - `JudgementSampleCollector.normalizeAndDrain()`/`removeColumn`、`JudgementDataPreparationService` 的 `ReadPointsResult`、`sharedPoints`、`prepareStage`/`prepareRules`/`prepare`/`createProvider` 统一改接 `SignalSeries`；
  - 旧 `List<SignalPoint>` 构造仅保留测试/旧数据边界。
- [ ] F3.3 `KeywordVariable` 改持 `SignalSeries`：
  - 保留 `List<SignalPoint>` 测试重载与原有校验顺序/异常消息（引用 ID、字段 ID、别名、`expectedValue` 有限性、`points` null、时间顺序、拍号全体一致与严格递增）；
  - 生产路径禁止提供懒生成 `List<SignalPoint>` 的 `getPoints()` 适配方法；
  - `StageAnalysisResultDecoder` 解码点包装为 `PointListSeries`（不丢无拍号/任意 beat/segment 差异）。
- [ ] F3.4 信号工具与聚合算法等价改造：
  - `SignalWindowSelector.select`（保持先判非 null、空集合短路不检查元素 null、按 start/end 排序、不合并、保序）；
  - `SignalOperations.selectUsablePoints`（全范围且有效时 O(1) 返回 base；返回视图不复制整序列；有限性过滤保留）；
  - `buildContinuousWindows`/`calculateSegmentDurationsMillis`/`totalSegmentDurationMillis`/`maxSegmentDuration` 去复制排序，保留右边界 `Math.addExact` 溢出异常；
  - `SignalOperations.areAdjacent` 与 `MatchedSampleAggregator.areContinuous` 保持各自原有边界/异常语义，不强行统一；
  - `MatchedSampleAggregator.aggregate` 一次遍历等价合并原两次复制排序；保留无序列表排序、null 元素 NPE、无拍号异常；
  - 保留或补足 `control.check()` 检查点频率，确保取消/超时响应不延迟；`ExecutionControlException` 原样透传。
- [ ] F3.5 编译器驱动迁移执行器（37 个主文件、293 处引用）：
  - 高频：`LogValueKeywordExecutor`、`LogJumpSignalAnalysisKeywordExecutor`、`LogJumpIntervalKeywordExecutor`、`MultiChannelAssertionEvaluator`；
  - 其余窗口/极值/心跳/区间/跳变/日志类执行器与 `JumpEventOperations`/`ContinuationPointSelector` 等；
  - `LogValueKeywordExecutor` 去重按稳定身份键而非临时对象，最近点并列按 `beat` 且无拍号 null 排最后；
  - 证据点/续接点/跳变记录/指标等小集合边界继续使用 `SignalPoint`，保持 `LogicNodeResponse.Point.beat` 可空 `Long` 与 JSON 字节形态。
- [ ] F3.6 `GraphRenderRequestAssembler` 改接 `SignalSeries` 与 F2 流式组装合并；`ComparisonPointMatcher`/`ComparisonPointClassification` 返回基于 base 下标的命中/未命中视图；`ComparisonKeywordEvaluator` 取首个命中点等语义保持一致。

---

## §5 流程 F4：方案 B 第 2 期 多通道流式与 CPU 热点

- [ ] F4.1 `MultiChannelAssertionEvaluator`：
  - `prepareChannelSeries` 用 `OffsetSeries` 替代第一通道逐点复制 + `IdentityHashMap`；
  - 对齐使用偏移后时间戳；匹配/违例组按通道 0 原始基列下标恢复原始点，保证窗口/续接/`maxSegmentDuration` 使用原始时间戳；
  - `MultiChannelAlignment` 新增游标流式对齐/差值接口，保留旧公开方法或全量迁移，逐帧结果、异常与顺序一致；
  - 不再保留所有 `List<List<SignalPoint>>` 帧列表。
- [ ] F4.2 CPU 热点实测与优化：测量新旧耗时，若超过 Q5 阈值（≤ +10%）对 `double[]` 基列提供直接循环分支/final 类特殊化后再验。
- [ ] F4.3 明确不做值列窄类型压缩（D5），不在代码或测试中引入相关分支。

---

## §6 流程 F5：验证与收尾

- [ ] F5.1 新增列式等价性/差分单测（旧实现仅测试作用域 oracle）：乱序/重复时间戳、恰好 5000/5001ms、时间戳差溢出、无拍号/拍号混用/非递增、负值/零值/`-0.0`、空输入/单点、窗口空/重叠/全范围、Long 边界、偏移溢出；逐点比较 timestamp/value/beat/segment 与各工具输出。
- [ ] F5.2 现有后端测试全绿（注意 `mvn test` 编译测试模块、Redis 端口、devtools 等既有约定）；涉及错误码/契约时不新增错误码，按需跑契约测试。
- [ ] F5.3 3 个冻结任务真实回归：阶段/规则结果 canonical JSON 大小与 SHA-256 一致；`ChartRenderRequest` JSON/PNG SHA 一致；graphId/失败登记一致。
- [ ] F5.4 内存/CPU 探针：标准化序列存活堆由约 153.7 MiB 降到约 52 MiB 量级；图生成阶段整模板 `SignalPoint` 常驻与全量 `double[]` 峰值下降；累计分配下降；CPU 耗时按 Q5 评审。
- [ ] F5.5 人工眼验报告/图生成端到端消费结果（前端/报告正常展示，无新增错误弹窗/日志异常）。
- [ ] F5.6 验证通过后按项目约定整理提交（一个任务一次提交；当前文档阶段不做代码改动、不提交）。

---

## §7 当前状态

- 立项、决策确认、方案与一致性分析、流程拆解文档均已完成；`spec.md` 按用户确认不单独补。
- **2026-12-18 已实施**：方案 A（图生成按需准备/释放 + 流式提前抽样）与方案 B（`SignalSeries` 列式化 + 多通道流式）均已完成；自动验证结果、逐项结论及未自动执行项见 [verification.md](./verification.md)。
- 自动验证摘要：后端全量测试 249 项（248 通过 / 1 既有跳过 / 0 失败）；3 个冻结任务判读输出 6/6 字节一致；图生成 15/15 节点 JSON/PNG 哈希与基线一致；图 loader 存活堆下降 10.1%~24.6%，规则判读累计分配下降 19.6%~31.9%。
- 未自动执行/偏离项：F1.1 未新增 `GraphGenerationCandidate.ruleId`（字段级引用计数无需规则分组）；F4.2 严格 CPU 基准、F2.6/F0.3 全量错误注入矩阵、F5.3 真实 `store` 写库 graphId/失败登记、F5.5 前端/报告人工眼验留待用户；F5.6 按用户要求**未提交**。
- 上述复选框保留立项时的计划清单形态，实际完成情况以本节与验证报告为准。
