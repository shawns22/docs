# task-03.5 报告图生成整模板数据常驻与判读标准化序列列式化内存优化

**已实施，自动验证完成；待用户人工验收与提交**（2026-12-18）

> 2026-12-18 用户确认：D1~D6、Q1~Q5 均按推荐方案；**值窄类型压缩确认不做**；不单独补 `spec.md`，已补 [tasks.md](./tasks.md) 流程清单。随后已按降级口径完成代码实施与自动验证，详见 [verification.md](./verification.md)；代码未提交，人工眼验与严格 CPU 基等待用户执行。

## 背景

task-03.3 已完成的三批内存优化（`SignalPoint`/`GraphPoint` 原始类型化、判读采样列化、`prepareStage`/`prepareRules` 按阶段与规则释放）经真实基线对照验证，采集/标准化存活堆下降 33.6%～37.6%，绘图查询保留堆下降 54.4%～57.7%（见 [task-03.3 验证记录](../task-03.3/verification-20261218.md)）。

但全链路复核发现，仍有两处结构性的常驻/峰值内存占用未被上述优化覆盖，且彼此相对独立：

1. **报告图生成阶段仍整模板 `prepare` 全程持有**，并且组装阶段先为每个点创建 `double[]`、在渲染服务入口才抽样；
2. **判读标准化后的序列仍为 `List<SignalPoint>`**（约 44 B/点），且规则执行对整条序列反复复制、排序。

两项适合作为独立任务推进，与 task-03.3 中尚未实施的根因项（R1 时间窗/`LIMIT`、R2 判读预算、R9 读取取消）协同但互不替代。

## 现状与问题（详见 analysis.md）

### 一、报告图生成

- `GraphGenerationTaskLoader.load()` 在候选节点过滤之前调用 `dataPreparation.prepare(model.getDataRequirements(), snapshot, control)`，一次性读取并标准化整个模板的全部字段，构造全模板 `List<SignalPoint>`（`GraphGenerationTaskLoader.java:86-90`）。
- 准备好的 `PreparedJudgementData` 被放入 `GraphGenerationContext`（`GraphGenerationContext.java:25`），由 `GraphGenerationService.generate()` 在整个候选节点循环期间持续持有（`GraphGenerationService.java:54-70`）；即使节点的输出配置为 `NEVER`、不满足 `failureOnly` 或配置非法、无需绘图，整模板数据也已准备完毕。
- 单节点组装时，`GraphRenderRequestAssembler.series()` 为每个点创建 `new double[]{timestamp, value}`（约 36～40 B/点，含数组头与列表槽），此时整模板 `SignalPoint` 仍然存活；差值曲线还会先复制第一通道点、构造 `List<List<SignalPoint>>` 对齐结果，再转成 `double[]` 列表（`GraphRenderRequestAssembler.java:83-114`、`MultiChannelAlignment.java:40-65, 110-116`）。
- `yRange` 在全量数据上扫描两遍；降采样直到 `ChartRenderService.renderChart()` 才执行（`ChartRenderService.java:46`），默认单曲线 50,000 点、全图 200,000 点，但此时全量点阵与抽样副本同时存活。
- 以 24 字段 × 141,439 点（约 339 万点）估算：整模板标准化序列常驻约 150 MiB；单节点请求 `List<double[]>` 约 120～135 MiB；提前抽样后请求点最多 200,000 点（约 7 MiB）。

### 二、判读标准化序列

- `SignalSampleColumns` 采集阶段已使用 `long[] timestamps + double[] values`，但 `normalize()` 仍逐点构造 `SignalPoint` 对象并包成 `List.of(points)`（`SignalSampleColumns.java:29-44`）。
- 标准化序列的元数据完全可推导：`beat` 等于排序后下标 `0..size-1`；`segmentId` 由 `>5000 ms` 断点递增（含时间戳相减溢出视为断段）；值均已在 `SignalQualityCollector.recordAndAccept` 过滤为有限数；相同时间戳保留读取层顺序（稳定排序）。
- 当前每点约 44 B（对象头 12 + 字段 24 + 对齐填充 4 = 40 B，列表引用槽 4 B）；实测 339 万点标准化序列 153.7 MiB（约 47.5 B/点）。
- 规则执行期还有大量整序列临时副本：`SignalOperations.selectUsablePoints` 每次新建 `ArrayList<SignalPoint>`；`buildContinuousWindows`、`calculateSegmentDurationsMillis`、`MatchedSampleAggregator.aggregate` / `calculateCumulativeDurationMillis` 各自复制并排序（`aggregate` 路径实际复制排序两次）。
- 迁移面：`SignalPoint` 出现在主代码 37 个文件、293 处；测试 3 个文件、40 处。`KeywordResult`/`VariableMetric`/`JumpRecord`/`LogicNodeResponse` 等结果边界仍应保留 `SignalPoint`（均为小集合证据/续接点）。

## 目标

### 方案 A：报告图生成去整模板 prepare、组装阶段提前抽样

- 先按输出配置与判读结果预过滤出真正需要绘图的候选节点，只对它们的字段做数据准备；跳过节点不读取、不标准化。
- 将整模板 `PreparedJudgementData` 从 `GraphGenerationContext` 中移除，改为按规则/字段引用计数按需准备、用后释放；节点组装并提前抽样后、在调用 `staticGraphStorageService.store(request)` 之前释放该节点原始序列引用。
- 组装阶段改为流式统计点数与 `yRange`，按 `ChartSeriesSampler` 同一套配置与桶算法提前只物化最终抽样点；差值曲线改为流式对齐/计算，不再构造全量 `List<List<SignalPoint>>`。
- 输出 `ChartRenderRequest`（series 顺序、点坐标、`xRange`、`yRange`、`bands`）与现有实现逐字节一致。

### 方案 B：判读标准化序列列式数组与断点

- 引入只读 `SignalSeries` 抽象：`size()`、`timestampMillis(i)`、`value(i)`、`hasBeat()`、`beatIndex(i)`、`segmentId(i)`；基础实现为 `long[] timestamps`（精确长度）+ `double[] values` + 段断点元数据（`int[] segmentStarts`，极端多段退化为位图 + 前缀秩），不再存 `beat`/`segmentId` 数组。
- 提供 O(1) 视图：连续区间、时间窗口范围视图（二分定位，全范围直接返回原序列）、值筛选视图（`int[]` 基列下标，保持原 beat/segment）、时间偏移视图；不再为每次关键词筛选复制整条 `List<SignalPoint>`。
- `KeywordVariable` 改持有 `SignalSeries`；`SignalPoint` 仅保留在证据、续接点、结果映射等小集合边界；迁移 `SignalOperations`、`SignalWindowSelector`、`SignalWindowProcessor`、`MatchedSampleAggregator`、比较/窗口/跳变类执行器与绘图组装。
- 预期 339 万点标准化序列从约 153.7 MiB 降到约 52 MiB（约 -66%）。值列窄类型压缩已确认不做（D5），值列统一使用 `double[]`。结果 JSON（含证据点）保持字节一致。

## 范围与非目标

### 本任务范围

- 方案 A：候选预过滤、字段需求统计、按规则/字段引用计数按需准备与释放、时间范围来源调整、组装阶段流式提前抽样（含差值曲线流式对齐）。
- 方案 B 第 1 期：`SignalSeries`/`ColumnarSignalSeries`/区间与筛选视图、`KeywordVariable`、数据准备与核心信号/聚合算法迁移、主要执行器与 `GraphRenderRequestAssembler` 迁移。
- 方案 B 第 2 期（可后续拆分）：`MultiChannelAssertionEvaluator`/`MultiChannelAlignment` 流式化与热点 CPU 优化（不含值列窄类型压缩）。

### 非目标

- 不修改判读结论、窗口/拍号/5 秒断段/排序稳定性等业务语义。
- 不修改已发布的 JSON Schema / 结果文档 / 绘图请求契约（Z4）；证据点、续接点、窗口的顺序与数值保持逐字节一致。
- 不把 task-03.3 的 R1（SQL 时间窗 + `LIMIT`）、R2（`maxInputRows`/`maxInputValues` 预算）、R9 读取取消合并进本任务。
- **不做值列窄类型压缩**（bool/4bit/16bit/32bit 等编码）；值列统一 `double[]`。
- 当前仅补全 issue/analysis/tasks 文档与决策记录，不修改代码、配置或数据库；待改前基线与差分测试固化后再实施。

## 已确认决策（2026-12-18，按推荐方案）

| 编号 | 决策项 | 已确认结论 |
|---|---|---|
| D1 | 报告图生成数据准备粒度 | **采用方案 A**：loader 阶段一次读取并在紧凑列（`SignalSampleColumns`）收集，按规则/字段引用计数懒 `normalize`、用后释放；不采用按节点重复读取 ClickHouse 的方案 B |
| D2 | 报告图生成时间范围来源 | **保持旧口径优先**：先用冻结任务对比整模板 `summarize` 与原 `prepare` 读取摘要，口径不一致时保留原范围来源；不用裁剪字段读取摘要替代整模板范围 |
| D3 | `yRange` 口径 | **保持基于抽样前全量有效值计算**，不改为基于抽样点 |
| D4 | 判读列式化分期 | **分两期**：第 1 期列式类型/标准化层/信号工具/主要执行器；第 2 期多通道流式对齐与 CPU 热点优化 |
| D5 | 值窄类型压缩 | **确认不做**；值列统一 `double[]`，不引入 bool/4bit/16bit/32bit 窄列编码及对应语义风险 |
| D6 | 两项实施顺序 | **先方案 A（报告图生成），后方案 B（判读列式化）**；保持同一个 `task-03.5` |
| Q1 | 全部节点跳过/无可绘图候选 | **保持旧校验与失败语义**：`validateIcd`、`expectedValue` 预校验及数据源异常语义不变（不因全跳过而把原会失败的任务变为成功）；仅不物化整模板 `SignalPoint` |
| Q2 | 快照缺失字段 | **保持现状**：裁剪前按旧规则过滤缺失字段/映射错误，让变量缺失走到原节点失败路径（`GRAPH_REQUEST_INVALID` 等），不新增 `selectFields` 的 `frozen snapshot is missing required fields` 异常 |
| Q3 | 跨版本 ICD 回退 | **首期保持原 `prepare` 回退路径不动**，不纳入本轮优化，避免扩大风险面 |
| Q4 | 内部 API 签名与懒适配 | 允许修改 `KeywordVariable`/`SignalOperations`/`SignalWindowSelector`/`MatchedSampleAggregator` 等内部签名并全量迁移；生产路径**禁止保留懒生成 `List<SignalPoint>` 的适配方法**，`PointListSeries` 仅用于测试/旧数据解码 |
| Q5 | CPU 性能接受度 | 以旧基线为对照，内存优先，耗时相对基线不明显回退（建议阈值 **≤ +10%**；超出则对 `double[]` 基列做特化或优化后再验收，具体以实测评审） |
| Q6 | 文档与流程 | 一致性保障分析已补入 [analysis.md §6](./analysis.md#6-一致性与防报错保障分析)；不单独补 `spec.md`，已补 [tasks.md](./tasks.md) 流程清单；当前仅补全文档，暂不改代码 |

## 验收口径（建议）

- **报告图生成**：
  - 优化前后 `ChartRenderRequest` JSON（series 顺序、点坐标、`xRange`、`yRange`、`bands`）SHA-256 完全一致，覆盖 `VARIABLES`、`COMPARISON_WITHOUT_DIFFERENCE`、`COMPARISON_WITH_DIFFERENCE`；
  - 覆盖未触发抽样（总点数 ≤ 20 万）与触发抽样两种场景，以及自定义 `graph.render.max-points-per-series/max-total-points`；
  - 覆盖节点跳过、`failureOnly`、配置非法、字段缺失、跨版本回退、packing 开关；渲染 PNG SHA 与 graphId/失败登记一致；
  - 内存探针：GRAPH_GENERATION 阶段 GC 后存活堆与峰值堆下降，节点跳过场景不再物化整模板 `SignalPoint`（保留既有校验/数据源失败语义）。
- **判读列式化**：
  - 新增等价性单元测试：乱序/重复/5 秒边界/溢出时间戳/负值/零值/无拍号等样本，新旧实现逐点比较 timestamp/value/beat/segment 与所有视图运算结果；偏移溢出异常时机一致；
  - 现有后端测试通过；
  - 3 个冻结任务真实探针：阶段结果/规则结果 canonical JSON（去 `startedAt`/`finishedAt`）大小与 SHA-256 一致；`ChartRenderRequest` JSON/PNG SHA 一致；
  - 内存探针：标准化序列存活堆由约 153.7 MiB 降到约 52 MiB 量级；过滤/聚合分配下降；CPU 耗时不出现明显回退（Q5：建议 ≤ +10%，超阈值需特化/优化后复验）。

## 关联

- [分析报告](./analysis.md) · [一致性与防报错保障分析](./analysis.md#6-一致性与防报错保障分析) · [流程清单](./tasks.md)
- [task-03.3 现场 Java 内存暴涨](../task-03.3/issue.md) · [task-03.3 验证记录](../task-03.3/verification-20261218.md)
- [task-03.4 判读结果载荷优化](../task-03.4/issue.md)
- 代码基线：后端 `b9a2e557`（2026-12-18）
