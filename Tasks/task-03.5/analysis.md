# task-03.5 报告图生成与判读标准化序列内存优化分析

**分析日期**：2026-12-18
**分析基线**：后端最新提交 `b9a2e557`（2026-12-18，含 task-03.3 三批内存优化、task-03.4 载荷优化）
**分析范围**：静态代码核查 + 基于 [task-03.3 验证记录](../task-03.3/verification-20261218.md) 既有实测数据推算；未修改代码、未新增实测。
**决策状态**：2026-12-18 用户已确认 D1~D6、Q1~Q5 按推荐方案；**值窄类型压缩确认不做**；`spec.md` 不单独补；当前仅补全文档，暂不修改代码。

---

## 1. 结论摘要

task-03.3 已完成的三批优化解决了「单点对象/装箱字段变紧凑」与「驻留范围收窄」，但全链路复核后仍有两处独立的常驻/峰值内存占用值得单独立项：

| 项目 | 级别 | 核心问题 | 量化估算 |
|---|---|---|---|
| **A. 报告图生成** | **高** | GRAPH_GENERATION 阶段仍在候选过滤前对整模板执行 `prepare`，标准化后的全部字段 `List<SignalPoint>` 随 `GraphGenerationContext` 存活整轮候选循环；单节点组装又为每个点创建 `double[]`，且降采样直到渲染服务入口才执行；差值曲线还会构造 `List<List<SignalPoint>>` 对齐帧 | 24 字段 × 141,439 点（339 万点）：整模板序列约 150 MiB（实测同规模 153.7 MiB）；单节点请求 `List<double[]>` 约 120～135 MiB；提前抽样后请求点数上限 200,000 点（约 7 MiB） |
| **B. 判读标准化序列** | **高** | `SignalSampleColumns.normalize()` 仍逐点构造 `SignalPoint` 并包成 `List.of`，每点约 44 B；标准化后 `beat` 等于下标、`segmentId` 由 >5000 ms 断点推导、值均有限，元数据可完全由列式数组 + 断点元数据推导；规则执行还反复复制/排序整条序列 | 339 万点标准化序列实测 153.7 MiB → 列式 `long[]`+`double[]`+断点约 52 MiB（约 -66%）；值列窄类型压缩已确认不做（D5）；过滤器全范围场景可由每次 13.6 MB 复制降为 O(1) |
| **协同关系** | — | 两项与 task-03.3 尚未实施的 R1/R2/R9（根因边界）独立；本任务属于常数因子与生命周期优化，不改变 60 GB 级根因是否受控 | 方案 A 与 B 可以独立拆分实施；建议先 A 后 B |

---

## 2. 方案 A：报告图生成去整模板 prepare、组装阶段提前抽样

### 2.1 现状链路

```
TaskPhaseExecutor（GRAPH_GENERATION）
  └─ GraphGenerationService.generate(task, input, control)
       ├─ GraphGenerationTaskLoader.load(...)
       │    ├─ 读取 RULE_JUDGMENT 结果 JSON、追溯 stageSource 并读取 StageResultDocument
       │    ├─ JudgementModel model = judgementModelBuilder.build(runtimeSnapshots)
       │    ├─ PreparedJudgementData data =
       │    │      dataPreparation.prepare(model.getDataRequirements(), flightDataSnapshot, control)
       │    ├─ TimeWindow range = ExecutionTimeRangeResolver.resolve(data)
       │    ├─ candidates = graphGenerationQuery.candidates(runtimeSnapshots, rule.getRules())
       │    └─ new GraphGenerationContext(..., data, stagePayload.getStages(), candidates)
       └─ for (candidate : context.getCandidates()):
            GraphNodeProcessor.process(context, candidate)
              ├─ readConfig(node) / NEVER / merge / redundancy / failureOnly 过滤
              └─ assembleStorageRequest(...)
                   ├─ new GraphRenderContext(..., context.getPreparedData().variablesFor(nodeId), ...)
                   ├─ GraphRenderRequestAssembler.assemble(renderContext)
                   │    ├─ series() 每个点 new double[]{ts, value}
                   │    ├─ difference()（若 COMPARISON_WITH_DIFFERENCE）
                   │    └─ yRange(series) 全量扫描两遍
                   └─ staticGraphStorageService.store(request)
                        └─ renderChart(request) → chartSeriesSampler.sample(request) → Node HTTP / S3
```

### 2.2 内存放大点与证据

#### (1) 整模板 `prepare` 在候选过滤之前完成，并被上下文全程持有

- `GraphGenerationTaskLoader.java:86-90`：

```java
JudgementModel model = judgementModelBuilder.build(input.getRuntimeSnapshots());
PreparedJudgementData data = dataPreparation.prepare(
        model.getDataRequirements(), input.getFlightDataSnapshot(), control
);
TimeWindow range = ExecutionTimeRangeResolver.resolve(data);
```

- `JudgementDataPreparationService.prepare(requirements, snapshot, control)`（`:178-231`）在快路径下走 `readPoints`（`:407-417`）→ `JudgementSampleCollector.normalizeAndDrain()`（`JudgementSampleCollector.java:124-134`）→ `SignalSampleColumns.normalize()`，把所有字段一次性构造成 `SignalPoint` 对象序列并放入 `PreparedJudgementData`。
- `GraphGenerationContext.java:25, 45` 强引用 `PreparedJudgementData`；`GraphGenerationService.java:54-70` 在 `for (GraphGenerationCandidate candidate : context.getCandidates())` 整轮循环期间都持有 `context`。期间还包含每个节点的 Node HTTP 渲染与 S3 上传等待，原始点序列一直无法回收。
- 候选节点是否需要绘图、是否为 `NEVER`、是否满足 `failureOnly`、配置是否非法，均在 `GraphNodeProcessor.java:71-96` 的循环内判断；即使节点全部跳过，整模板 `prepare` 也已执行完毕。

以 24 字段 × 141,439 点（3,394,536 点）为例：标准化序列按约 44 B/点计约 142 MiB，加上列表/映射开销与 task-03.3 实测 153.7 MiB 同量级。

#### (2) 单节点组装全量构造 `List<double[]>`

- `GraphRenderRequestAssembler.java:83-89`：

```java
series.setData(points.stream().filter(point -> Double.isFinite(point.getValue()))
        .map(point -> new double[]{point.getTimestampMillis(), point.getValue()}).toList());
```

  每个点一个 `double[2]`：数组头 16 B + 两个 double 16 B = 32 B，加上外层列表引用槽约 4 B，合计约 36～40 B/点。24 变量 × 141,439 点约 339 万点 → 约 120～135 MiB；而此时整模板 `SignalPoint` 仍然存活。
- `GraphRenderRequestAssembler.java:73-81` 的 `yRange` 对 `series` 两次全量流式扫描（min/max），本身不新增大数组，但意味着若要在组装阶段提前抽样，必须保留「全量数据上计算 yRange」的口径，不能只在抽样点上算。

#### (3) 降采样位置靠后

- `ChartSeriesSampler.java:16-31`：默认配置 `graph.render.max-points-per-series:50000`、`graph.render.max-total-points:200000`，单条下限 `MIN_POINTS_PER_SERIES = 2000`。
- `ChartSeriesSampler.java:50-61`：先统计所有曲线 `data` 的 `drawable` 与 `total`，只有 `total > maxTotalPoints` 时才分配 `cap = max(2000, min(50000, 200000 / drawable))` 并逐曲线调用 `samplePoints`（`:94-156`，min-max 桶 + 首尾保留）。
- 调用点在 `ChartRenderService.java:46`（在 Node 健康检查之后、POST 之前）。抽样替换旧 `data` 引用期间，全量 `List<double[]>` 与新抽样列表同时存活；若走 packing，还会再由 `PackedChartPayload.encode`（`ChartRenderService.java:52-54`）复制 `times` 与 `words`。

#### (4) 差值曲线额外展开与多处对象/数组复制

- `GraphRenderRequestAssembler.java:99-104`：当第一通道 `dataOffsetMillis != 0` 时，对第一通道每个点 `new SignalPoint(Math.addExact(ts, offset), value)` 整条复制并放入 `List`。
- `MultiChannelAlignment.findTimestampAlignedPointGroups`（`MultiChannelAlignment.java:40-65`）：
  - `collectCurrentPoints`（`:110-116`）为每个匹配帧创建 `new ArrayList<>(channelCount)` 再 `List.copyOf(points)`，即**每帧 2 个数组对象**；
  - 百万级帧时 `List<List<SignalPoint>>` 仅外层列表 + 每帧两份数组的头部/引用开销就非常可观，随后 `GraphRenderRequestAssembler.java:106-112` 再把它 stream 成 `double[]` 列表；
  - 帧数为 0 时抛 `comparison variables have no aligned samples` 的语义需保留。
- `MultiChannelAssertionEvaluator` 也复用同一对齐器并保存 matched/violated 组（见 §3.3 迁移面）。

#### (5) 附带观察（非本次主项）

- `GraphGenerationTaskLoader.load()` 除 `preparedData` 外，还把完整 `RuleResultDocument` 解析为对象树（`:63-64`）；`GraphGenerationQuery.candidates` 生成的每个 `GraphGenerationCandidate.resultNode` 会引用该对象树中的节点（`:36-38`），并在整轮循环中保存在 `context.getCandidates()` 内。若结果文档含大量窗口/证据字段，这部分树会额外驻留；后续可只投影候选需要的 `nodeId/judgmentStatus/matched/violation windows`。建议先完成主项后再评估。

### 2.3 优化方案设计

#### A1. 候选预过滤与字段需求统计（不依赖飞行数据）

- `GraphGenerationQuery` 生成候选时记录所属规则：`GraphGenerationCandidate` 增加 `ruleId` 字段（当前 `candidates()` 按 `RuntimeTemplateSnapshot.Rule` 顺序遍历，天然可得，`GraphGenerationQuery.java:23-28`）。
- 在读取飞参之前，用一个纯内存 planner 处理候选：
  - `readConfig(node)`；
  - `config == null || mode == NEVER` → 跳过；
  - `mode.isMergeMode()` / `type.isRedundancyType()` → 仍需按原逻辑登记失败（`recordFailure`），但不需要读取飞行数据；
  - `mode.isFailureOnly() && !failed(resultNode)` → 跳过。
- 对「确定会绘图」的候选统计字段：`model.getDataRequirements().forCondition(nodeId).getFieldIds()`（`JudgementDataRequirements.java:59-68` 已提供按条件节点取变量需求）。节点跳过时字段完全不出现在读取/标准化范围。
- 注意：预过滤只决定准备哪些字段，**不提前跳过 `GraphNodeProcessor.process` 的原有分支**；跳过/失败/非法配置的日志与失败登记顺序保持。读取/校验仍在 loader 阶段并传播整阶段失败，不能把数据访问异常挪进 `process` 的 `try/catch` 变成 `GRAPH_REQUEST_INVALID` 节点失败（详见 §6.2、§6.4）。

#### A2. 按规则/字段引用计数按需准备、用后释放

目标：保留「一次 ClickHouse 读取」，去掉整模板标准化对象常驻，并让每个字段在最后一次使用后立即释放。

1. `GraphGenerationService.generate()` 按规则分组处理候选：`GraphGenerationQuery.candidates()` 的输出顺序本来就是按规则连续排列（`GraphGenerationQuery.java:23-43`），按 `candidate.ruleId` 分组不改变既有候选顺序。
2. 复用/抽取 `JudgementDataPreparationService.prepareRules`（`:246-307`）的模式为通用 `prepareConsumers(readRequirements, groups, snapshot, control)`：
   - 只读取「将要绘图候选」的字段并集（非整模板字段），收集进 `SignalSampleColumns`；
   - 统计每个字段的剩余引用次数（按将要使用该字段的候选数/节点数计数）；
   - 第一次被节点使用时才 `normalize()` 为序列；引用计数归零后立即释放；
   - 同一节点多个变量/别名引用同一字段共享同一序列实例。
3. `GraphGenerationContext` 不再持有 `PreparedJudgementData`：改为持有数据 provider（或按规则范围提供的 `PreparedJudgementData` 工厂）；`GraphNodeProcessor` 在节点组装时获取当前节点的 `variablesFor(nodeId)`；规则处理完即释放该规则数据作用域。
4. 生命周期进一步收紧：`GraphNodeProcessor.process` 内 `assembleStorageRequest` 完成（请求已提前抽样、只保留 ≤20 万点）后，在调用 `staticGraphStorageService.store(request)` 之前让当前节点原始序列引用失联，避免 Node 渲染 HTTP 等待与 S3 上传期间仍持有百万点对象。
5. 读取快照裁剪（Q2 已确认）：
   - `collectAsync`（`JudgementDataPreparationService.java:313-327`）当前直接把完整模板 `snapshot` 传给 `flightDataAccessService.read(...)`，没有 `snapshot.selectFields(...)`；`FlightDataSnapshot.selectFields` 注释本身写明用于「选出当前 stage/rule 需要的读取坐标，避免每个单元读取整个模板的数据」。
   - 图生成不写回 `DataQualitySummary`，可按「将要绘图候选的字段并集」裁剪读取坐标；但 `FlightDataSnapshot.selectFields()` 对快照中缺失字段会抛 `IllegalArgumentException("frozen snapshot is missing required fields")`（`FlightDataSnapshot.java:80-99`），而现状 `createPreparedData` 是先按完整坐标映射过滤缺失字段的变量。因此裁剪前必须按现状规则过滤缺失字段/映射错误，禁止把缺失字段直接送入 `selectFields`；`expectedValue` 非法仍按原逻辑抛出。
6. 跨 ICD 版本分支（Q3 已确认）：
   - `prepare` 在 `flightSnapshot.ruleVersion() != flightSnapshot.getIcdVersionId()` 时（`JudgementDataPreparationService.java:186-222`）有专门回退路径；首期保持该回退路径不动，不纳入本轮优化，避免扩大风险面。

#### A3. 时间范围来源调整

- `GraphGenerationTaskLoader.java:90` 目前用 `ExecutionTimeRangeResolver.resolve(data)` 从整模板 `PreparedJudgementData.minTimestampMillis/maxTimestampMillis` 取范围；`ExecutionTimeRangeResolver.java:19-27` 在无样本且有映射错误时返回 `TimeWindow(0, 0)`，否则要求 min/max 非空并 `end = max + 1`。
- 已确认 D2：**保持旧口径优先**，不用裁剪字段读取摘要直接替代整模板范围。去掉整模板 `prepare` 后，先验证整模板 `summarize` 与原 `prepare` 读取摘要（`FlightDataReadSummary` 按 pack 批次行累计 min/max）在正常/空数据/映射错误/跨版本样本下是否完全一致；一致才可用 `summarize`，不一致则保留原范围来源。
- Q1 已确认：即使所有节点跳过/无可绘图候选，也保持旧校验与数据源失败语义，不因跳过读取把原会失败的任务变为成功；全跳过场景仅避免物化整模板 `SignalPoint`。
- 上线前用冻结任务对比 `startMillis/endMillis` 与当前实现完全一致。

#### A4. 组装阶段流式统计 + 提前抽样

核心要求：**与现有 `assemble + yRange + ChartSeriesSampler.sample` 的最终结果逐字节一致**，只是中间不再物化全量 `double[]`。

1. 从 `ChartSeriesSampler` 提取可复用的纯采样策略（或直接注入 `ChartSeriesSampler`），不要在 Assembler 里复制 50,000/200,000/2,000 常量。
2. 第一遍流式扫描（不分配 `double[]`）：
   - 对每个 `KeywordVariable` 的点序列按 `Double.isFinite` 口径统计有效点数与该曲线 min/max；
   - 差值曲线通过游标遍历对齐帧，统计帧数与差值 min/max（不保存帧 List）；
   - 汇总得 `drawable` 曲线数、`total` 有效点数；
   - 按现有 `yRange` 口径计算 `min/max`（若 `Double.compare(min,max)==0` 则 `min -= 1; max += 1`；空序列 min=0/max=1）。
3. 依据 `drawable`/`total` 与 `maxTotalPoints` 决策：
   - `total <= maxTotalPoints`：直接物化全量 `double[]`（此时总量 ≤ 20 万点，约 7 MiB，与现状一致）；
   - `total > maxTotalPoints`：`cap = perSeriesCap(drawable)`；对每条 `count > cap` 的曲线，按 `samplePoints` 相同逻辑在源序列的「有效点序号流」上执行桶遍历：
     - `buckets = max(1, (limit - 2) / 2)`，`limit = max(4, cap)`；
     - `bucketSize = (double) size / buckets`；
     - `start = (int) Math.floor(bucket * bucketSize)`、`end = min(size, (int) Math.floor((bucket + 1) * bucketSize))`；
     - `bucket == 0` 时 `start = max(start, 1)`，`bucket == buckets - 1` 时 `end = min(end, size - 1)`；
     - 桶内跳过非有限值，记录 `minIndex/maxIndex`（严格 `<` / `>` 更新，保留最早命中），按 `minIndex < maxIndex` 顺序输出、单点只输出一次；
     - 始终保留首点（有效点序号 0）与尾点（有效点序号 size-1）。
   - 仅将最终选中的点实例化为 `double[]` 写入对应 `Series`；未超过 cap 的曲线直接物化（每条 ≤ cap）。
4. 差值曲线流式化：
   - 第一通道 offset 不再对应复制 `SignalPoint`：用偏移访问（读取时 `Math.addExact(ts, offset)`）或 `SignalSeries` 偏移视图；
   - 将 `MultiChannelAlignment` 扩展为游标流式 API：按当前游标直接计算帧差值，不分配每帧 `ArrayList`/`List.copyOf`；
   - 保留现有对齐规则：所有通道当前点最大最小时间差严格 `< 8` ms 才成帧；若 `max - earliest >= 8` 只推进最早通道游标；不需要帧时直接 `List.of()`；保留 `Math.addExact` 溢出与 `DifferenceMode`（COORDINATE_DIFFERENCE / VARIANCE / STANDARD_DEVIATION / BASE_VALUE_DIFFERENCE / DIFFERENCE）逐位计算语义。
   - 注意差值系列当前不经过 `Double.isFinite` 过滤就直接进入 `series` 列表与 `yRange`（`calculateCoordinateDistanceMeters` 在通道数不为 4 时返回 `POSITIVE_INFINITY`）；流式实现必须保持 `drawable/total` 的计数与 `yRange`/sampling 对首尾点、非有限桶值的现有处理。
5. 双层兜底：
   - `ChartRenderService.renderChart()` 的 `chartSeriesSampler.sample(chartData)`（`:46`）保留，用于前端直传 `/graph/static-graph-store` 路径与防御；
   - Assembler 提前抽样后的请求总点数已 ≤ `maxTotalPoints`，`sample()` 会直接返回原请求（`ChartSeriesSampler.java:59-61` 的 `total <= maxTotalPoints` 短路），幂等无副作用。
6. 节点处理顺序：`GraphNodeProcessor.process` 中先完成 `requestAssembler.assemble`，再调用 `store`；释放当前节点原始序列引用后执行慢速 HTTP/S3 操作，减少峰值持续窗口。

### 2.4 实施要点与风险

| 风险/边界 | 说明 |
|---|---|
| `yRange` 口径 | 现 `yRange` 基于抽样前全量有效值计算；提前抽样必须保留流式全量 min/max，否则图形坐标范围会变。D3 已确认保持全量口径（详见 §6.2） |
| 抽样算法一致性 | 桶边界/浮点计算顺序/严格比较方向/首尾点/非有限值处理必须与 `samplePoints` 逐行等价；建议将逻辑抽到一个公共类，新旧路径共用 |
| 绘图请求顺序与 bands | `ChartRenderRequest` 的 series 顺序、`name`/`color`/`delta`、`ChartConfig`、`Preferences`、`bands`、`xRange` 不变 |
| 跳过/失败节点行为 | 预过滤后仍需对非法配置/不支持的 merge/redundancy 登记失败；数据准备失败的传播语义（整阶段中止 vs 单节点失败）不能意外改变；Q1 已确认全跳过时也保持旧校验与数据源失败语义（详见 §6.2） |
| 时间范围边界 | 候选字段裁剪后的读取 summary min/max 需在正常数据、空数据、映射错误数据、跨版本数据下与原口径一致；D2 已确认不一致时保留原始快照/整模板范围来源，不用裁剪摘要替代 |
| 跨版本 ICD 分支 | Q3 已确认：首期保持原 `prepare` 回退路径不动，不破坏映射校验与回退行为 |
| 生命周期 | `GraphGenerationContext` 去掉强引用 `preparedData` 后，要确认没有其它字段/匿名类/日志闭包间接持有整模板序列；节点处理完后显式清理 provider 中的当前节点变量 |
| ClickHouse 读取次数 | D1 已确认采用方案 A（一次读取 + 按规则/字段引用计数懒标准化与释放），不采用按节点重复读取的方案 B |
| 兼容性 | 不改任何结果 JSON/图请求 JSON 契约；`PackedChartPayload.encode` 继续在 `ChartRenderService` 中对抽样后的请求执行 |

### 2.5 验证设计

1. **请求字节级对比**：对同一任务/节点分别运行优化前与优化后，抓取 `ChartRenderRequest` 序列化 JSON（`chartId/config/data.series/data.xRange/data.yRange/bands`）比较 SHA-256。
2. **覆盖矩阵**：
   - 图类型：`VARIABLES`、`COMPARISON_WITHOUT_DIFFERENCE`、`COMPARISON_WITH_DIFFERENCE`（含 `dataOffsetMillis=0` 与非 0、各 `DifferenceMode`、通道数≠4 返回 Infinity 等）；
   - 抽样：`total <= maxTotalPoints` 不抽样、`total > maxTotalPoints` 抽样、自定义 `max-points-per-series/max-total-points`、单条曲线点数恰好等于/略大于 cap；
   - 节点状态：`NEVER`、`failureOnly` 通过/失败、配置非法、merge/redundancy 不支持、字段缺失（映射错误）、无变量；
   - 数据边界：空数据、仅少量点、时间戳相同/乱序（标准化后）、跨版本 ICD 回退；
   - packing：`isPackingEnabled=true/false`、`PackedChartPayload.encode` 结果一致。
3. **渲染结果**：`staticGraphStorageService.store` 返回的 graphId/失败登记状态与优化前一致；渲染 PNG SHA 一致（Node 渲染可用时）。
4. **内存探针**：在现有 `task033-final-verify` 探针体系上增加 GRAPH_GENERATION 阶段采样（GC 前后存活堆、峰值堆、线程累计分配）；重点观测：
   - 整模板字段全部被标准化的情况（改动前后对比）；
   - 多数节点为 `NEVER` 的场景（验证不再读取/标准化）；
   - 单节点多变量大点数的组装阶段（验证提前抽样消除全量 `double[]`）。
5. **回归**：后端相关单测（`mvn -pl flight-platform-app -am test`）+ 手工触发报告/图生成端到端链路，确认生成的 graph 可被前端/报告正常消费。

---

## 3. 方案 B：判读标准化序列从 `List<SignalPoint>` 改列式数组与断点

### 3.1 现状与容量核算

#### (1) 当前对象模型与占用

- `SignalPoint.java:14-28` 字段：

```java
private final int beat;              // 4 B
private final long timestampMillis;  // 8 B
private final double value;          // 8 B
private final int segmentId;         // 4 B
```

  对象布局：对象头 12 B + 24 B 字段 + 对齐填充 4 B = **40 B/对象**；`List.of(points)` 底层的 `Object[]` 引用槽 4 B（压缩指针），合计约 **44 B/点**。
- task-03.3 验证实测：339 万点标准化序列 GC 后存活堆 **153.7 MiB**（约 47.5 B/点，含列表/映射与分配余量），与 44 B/点理论值吻合。

#### (2) 标准化产物语义

`SignalSampleColumns.java:15-44`：

- `add(timestamp, value)` 只接收 `SignalQualityCollector.recordAndAccept` 判定有效的值；`recordAndAccept` 仅接受非空且有限值（`null/NaN/Infinity` 被过滤，`SignalQualityCollector.java:60-68`），重复/逆序时间戳记录质量问题但采样仍保留；
- `normalize()`：若乱序则生成 `order` 做稳定归并排序（相同时间戳取左半边，保留读取顺序，`SignalSampleColumns.java:55-77`）；按排序后顺序：
  - `beat` 从 0 开始逐点 +1（恒等于下标）；
  - `segmentId` 初始 0，若 `startsNewSegment(previousTimestamp, timestamp)` 成立则 +1；
  - `startsNewSegment` 判定 `Math.subtractExact(timestamp, previousTimestamp) > 5000`（溢出视为断段，`SignalSeriesNormalizer.java:52-59`）；
  - 输出 `new SignalPoint(beat, timestamp, value, segment)` → `List.of(points)`。

因此标准化序列的 `beat`、`segmentId` **不需要按点存储**：

- `beat(i) = i`，`hasBeat = true`；
- `segmentId(i)`：由 timestamps 中 >5000 ms 断点位置累计得到；视图筛选后必须返回原段号，不能按视图内相邻点重新分段（例如筛选掉中间点后相邻点时间差变大，但原 segmentId 不变）；
- 值列均为有限数（标准化路径）；
- 时间戳允许重复，顺序必须稳定。

#### (3) 规则执行期的整序列复制/排序

| 代码位置 | 现状 | 内存影响 |
|---|---|---|
| `SignalOperations.selectUsablePoints`（`:47-58`） | 每次调用新建 `ArrayList<>` 并遍历全部点（有限性 + 窗口过滤），每点 `control.check()` | 339 万点一次约 13.6 MB 引用数组；每个关键词/变量重复执行 |
| `SignalOperations.buildContinuousWindows`（`:88-109`） | `new ArrayList<>(points)` 后 `sort(comparingLong(ts))` | 再复制 1 份 + 排序工作区 |
| `SignalOperations.calculateSegmentDurationsMillis`（`:139-160`） | 复制 + 排序后逐段累加，结果用 `List<Long>` 装箱收集 | 再复制 + 排序；`List<Long>` 装箱 |
| `MatchedSampleAggregator.aggregate`（`:41-57`） | 复制 + 排序 `sortedPoints`，随后调用 `calculateCumulativeDurationMillis(sortedPoints)`（`:55`），而后者（`:99-107`）**又复制 + 排序一次** | 同一次 `aggregate` 实际复制排序两次 |
| `SignalWindowSelector.select`（`:39-65`） | 排序窗口副本 + 遍历所有点写入 `ArrayList` + `List.copyOf`（再复制一次引用） | 又一份 4 B/点 ×2 |
| `MultiChannelAssertionEvaluator.prepareChannelSeries`（`:296-316`） | 第一通道 offset 时逐点 `new SignalPoint` + `IdentityHashMap` 记录映射 | 整条序列对象复制 |
| `MultiChannelAssertionEvaluator.multiResult`（`:198-230`） | `channelPoints(matched/violated, index)` 为每变量生成代表点列表并送 `buildContinuousWindows` | 匹配帧多时大量引用数组/对象列表 |

### 3.2 目标列式数据结构设计

#### 3.2.1 `SignalSeries` 只读接口

```java
public interface SignalSeries {
    int size();
    long timestampMillis(int index);
    double value(int index);
    boolean hasBeat();
    long beatIndex(int index);   // hasBeat() 为 true 时有效
    int segmentId(int index);
}
```

定位：

- 替代 `KeywordVariable.points`（全量标准化序列）与信号工具类的入参/返回；
- **不**替代 `SignalPoint` 在结果/证据边界的使用（`KeywordResult.continuationPoints`、`VariableMetric.evidencePoints`、`JumpRecord.points`、`LogicNodeResponse.Point`），这些集合规模小（每变量 0~1 个续接点、指标证据点少量），保留对象可避免结果映射大改并保持 JSON 字节一致；
- 可在接口外提供 `pointAt(int index)` 默认方法，仅用于把单个点转换为 `SignalPoint` 证据。

#### 3.2.2 基础列式实现 `ColumnarSignalSeries`（标准化产物）

| 组成 | 存储设计 | 每点/元数据成本 |
|---|---|---|
| 时间戳 | `long[] timestamps`，精确长度 `size`（若 `SignalSampleColumns` 容量大于 `size` 超过阈值，normalize 时截断一次） | 8 B/点 |
| 值 | `double[] values`（精确长度）；值窄类型压缩已确认不做（D5），不引入 bool/4bit/16bit/32bit 编码 | 8 B/点 |
| 断点 | 第 1 期 `int[] segmentStarts`（首个元素 0，之后每段起始下标）；段数 S 通常远小于 N，占 4S 字节。若 S 过多（例如每点一段）则退化为 `long[] breakBits`（1 bit/点）+ `int[] rankPrefix`（每 64 点一个 4B 前缀计数），`segmentId(i)` = 至下标 i 的断点 rank（0 基） | 通常极小；最坏位图+秩约 0.1875 B/点 |
| beat | 不存储；`hasBeat=true`，`beatIndex(i)=i` | 0 |
| `segmentId(i)` | `segmentStarts` 上二分，或位图 rank O(1) | 0（元数据） |

基础总量：**16 B/点 + 断点元数据**。

- 339 万点：3,394,536 × 16 B = 54,312,576 B ≈ 51.8 MiB；
- 相对对象模型理论 44 B/点下降约 **64%**；相对 task-03.3 实测标准化存活堆 153.7 MiB 下降约 **66%**；
- 值列窄类型压缩确认不做（D5），值列统一 `double[]`，不纳入首期或第 2 期。

字段可退回通用 `PointListSeries`（包装不可变/防御性复制的 `List<SignalPoint>`）用于：

- 测试构造；
- `StageAnalysisResultDecoder` 解码出的历史结果点（可能无 beat 或 beat/segment 不连续）；
- 其它非标准化输入；
- 该实现保留完整 `hasBeat`/任意 `beat`/`segmentId` 语义，排序校验可延迟。

#### 3.2.3 视图设计（避免整序列复制）

| 视图 | 表示 | 内存 | 语义要点 |
|---|---|---|---|
| 连续切片 `RangeSeries` | `(base, from, to)` | O(1) | 返回原始 `timestamp/value/beat/segment`；不重新编号 |
| 时间窗口筛选 `RangesSeries` | `(base, int[] ranges)`，ranges 为按 (`from,to`) 成对出现的已排序不相交区间 | O(窗口数) | 因 `timestamps` 有序，窗口先排序合并后二分定位起止下标；输入窗口覆盖全范围时直接返回 base；保留 `[start, end)` 语义与边界相等处理 |
| 值/条件筛选 `SelectedSeries` | `(base, int[] baseIndexes)` | 4 B/选中点 | 如 `ComparisonPointMatcher` 分类的命中/未命中；`beatIndex` 返回原始 base 下标，`segmentId` 经 base 断点计算，**不得重新编号/分段** |
| 偏移 `OffsetSeries` | `(base, offsetMillis)` | O(1) | 对应 `copyWithTimestampOffset` / 差值曲线第一通道偏移；**构造时即预检并抛 `Math.addExact` 溢出异常**（匹配旧实现立即抛错时机）；保留 beat/segment；评估器匹配/违例组按通道 0 原始基列下标恢复原始点（详见 §6.3） |
| 有限值过滤 | 标准化 base 可携带 `allFinite=true` 标志（因 `SignalQualityCollector` 已过滤）；`PointListSeries` 动态扫描一次确定标志；`selectUsablePoints` 对 `allFinite=true` 跳过逐点有限性判断 | — | 值为 `NaN/Infinity` 的旧数据仍需过滤 |

视图嵌套（例如先窗口再值筛选）在创建时把选择下标映射到根 base 的 `int[]`，避免多层间接寻址；区间视图与筛选视图的 `beatIndex(i)` 统一通过根 base 下标返回原始拍号。

#### 3.2.4 `KeywordVariable` 与数据准备层改造

- `KeywordVariable.java:40-43, 45-70`：
  - `points` 字段改为 `SignalSeries series`；
  - 新增生产构造器 `KeywordVariable(..., SignalSeries series, String unit)`；
  - 保留 `KeywordVariable(..., List<SignalPoint> points, String unit)` 重载，内部包装 `PointListSeries`（用于测试/旧调用），并保留 `validatePoints` 的顺序/拍号一致性检查；
  - **不要**在生产路径提供懒生成 `List<SignalPoint>` 的 `getPoints()` 适配器：一旦某个未迁移执行器调用它，就会把百万点物化为对象，静默抵消内存收益。迁移方式应是编译期删除 `getPoints()` 或改名为明确的 `toPointList()` 仅供少量边界使用。
- `SignalSampleColumns.normalize()` 改为返回 `SignalSeries`：
  - `ordered == true`：直接基于 `timestamps/values` 构建（容量可截断或按逻辑 size 持有；若按逻辑 size 持有最多多 50% 容量即 18 B/点，截断后为 16 B/点；建议仅在 `length > size * 1.1` 时截断，控制瞬时副本）；
  - `ordered == false`：按现有稳定归并 `order` 重排到新数组，再构建；保留重复时间戳顺序；
  - 同一次遍历生成 `segmentStarts`（按 `startsNewSegment`）。
- `JudgementSampleCollector.java:124-134` `normalizeAndDrain()` 返回 `Map<Long, SignalSeries>`；`removeColumn` 保持列删除语义；`JudgementDataPreparationService.ReadPointsResult`（`:480-508`）`pointsByFieldId` 类型改为 `Map<Long, SignalSeries>`；`createPreparedData`（`:432-452`）给 `KeywordVariable` 传 `SignalSeries`。
- `prepareRules`（`:246-307）的 `sharedPoints` 改为 `Map<Long, SignalSeries>`；`prepareStage`、`prepare`、`createProvider` 各路径统一通过 `SignalSeries`。
- `KeywordVariable` 顺序校验：对 `ColumnarSignalSeries` 与视图由构造不变量保证，无需 O(N) 逐点验证；对 `PointListSeries` 保留原校验逻辑与错误信息（`signal points must be ordered by timestamp` / `signal points must either all have beat or all omit beat` / `signal points must be ordered by beat`）。

### 3.3 核心算法与迁移面

统计（`src/main/java/com/huike/flight/platform/business`）：`SignalPoint` 出现在 **37 个文件、293 处**；测试仅 3 个文件、40 处（`SignalSampleColumnsTest`、`SampleStorageTest`、`WindowEvidenceTest`）。按依赖分两期：

#### 第 1 期（核心类型与热路径）

1. **新增类型**：`SignalSeries`、`ColumnarSignalSeries`、`PointListSeries`、`RangeSeries`/`RangesSeries`/`SelectedSeries`/`OffsetSeries`（可合并为少量类）、`SignalSeriesNormalizer` 或 `SignalSampleColumns` 内构建逻辑。
2. **标准化与准备层**：
   - `SignalSampleColumns`、`JudgementSampleCollector`、`JudgementDataPreparationService`、`SignalSeriesNormalizer`（现有 `normalize(List<SignalPoint>)` 可保留兼容或改为序列化实现）；
   - `KeywordVariable`。
3. **信号工具层**：
   - `SignalWindowSelector.select(...)`：基于有序时间戳二分定位窗口区间；返回 `SignalSeries`（输入窗口覆盖全范围直接返回原序列，零分配）；保留 `checkpoint` 调用与空集合语义；
   - `SignalOperations`：
     - `selectUsablePoints` 返回 `SignalSeries`（有限值 + 窗口组合视图；全有效+全范围返回 base）；
     - `buildContinuousWindows`、`totalSegmentDurationMillis`、`maxSegmentDuration`、`calcSegmentDurationsMillis`：直接遍历序列，去掉复制/排序；有序时无需排序，仅对 `PointListSeries` 且无序时才排序；累计时长/最长可直接返回原始 `long`，减少 `List<Long>` 装箱（若仍有测试要求返回列表，可保留兼容重载）；
     - `areAdjacent` 保留三重条件：时间差 ≤5000 ms 且 `segmentId` 相同且（无拍号或当前 beat = 前一 beat + 1）；
     - `copyWithTimestampOffset` 返回偏移视图（`Math.addExact` 语义）；
     - `windowForPoint` 保留（`timestamp == Long.MAX_VALUE` 时 `Math.addExact` 抛异常）。
   - `SignalWindowProcessor`：`restrictToWindows`、`toContinuousWindows`、`calculateCumulativeDurationMillis` 改接 `SignalSeries`；
   - `MatchedSampleAggregator`：
     - `aggregate` 一次遍历同时生成连续窗口与累计时长（`sortedPoints` 不再二次复制排序）；
     - 保留无拍号时 `buildBeatWindows` 抛 `signal point beat is required to build continuous windows` 的语义；
     - `areContinuous` 保留 `segmentId` 相同、`Math.subtractExact` >5000 断段、beat 相邻三项。
   - `ComparisonPointMatcher` / `ComparisonPointClassification`：
     - `partitionByMatch` 返回 `SignalSeries matched / mismatched`（`SelectedSeries`，共享 base 下标数组；或按实现为两段 `int[]`），不再构造 `List<SignalPoint>`；
     - `hasValidPoints()` / `isEmpty()` 等由 `size()` 提供；
     - `ComparisonKeywordEvaluator.java:73-85` 改接：`windowSelector.select(series, windows, checkpoint)` → 分类 → 取首命中点（序列有序，首个即最小时间，无需 stream min）→ `sampleAggregator.aggregate` → `variableResults`；`continuationPoints` 仅保留首点 `SignalPoint`。
4. **执行器迁移（编译器驱动）**：
   - 高频文件：`LogValueKeywordExecutor`（23 处）、`MultiChannelAssertionEvaluator`（39 处）、`LogJumpSignalAnalysisKeywordExecutor`（12 处）、`LogJumpIntervalKeywordExecutor`（10 处）；
   - 其余：`AssertHeartbeatKeywordExecutor`、`AssertInRangeKeywordExecutor`、`WindowStatisticEvaluator`、`ExtremumEvaluator`、`JumpEventOperations`、`LogDurationKeywordExecutor`、`LogValueChangeKeywordExecutor`、`LogValueJudgeKeywordExecutor`、`LogValueJumpTimeKeywordExecutor` 等；
   - 大多数改造模式：`List<SignalPoint> selected = selectUsablePoints(...)` → `SignalSeries selected`；`for (SignalPoint p : selected)` → 按索引/游标访问；需要 evidence 的小集合才 `selected.pointAt(i)` 生成 `SignalPoint`；结果仍写入 `KeywordResult`/`VariableResult`/`VariableMetric`/`JumpRecord` 原有对象结构。
   - `ContinuationPointSelector`、`ConditionNodeRunner`/`LogicTreeRunner` 仅把 `predecessorPoints`/`continuationPoints` 保持 `List<SignalPoint>`（小集合），若传入 `SignalPoint` 的 `segmentId/beat/timestamp/value` 与旧实现完全一致即可。
5. **绘制与图生成消费**：
   - `GraphRenderRequestAssembler` 接收 `SignalSeries`（通过 `KeywordVariable.series`），与 §2.3 A4 流式组装合并实现；
   - `JudgementResultAssembler.point(SignalPoint)` 保持（`LogicNodeResponse.Point` 仍 `beat` 为 `Long`，由 `SignalPoint.getBeat()` 产生，保持 JSON 字段与空/非空一致）；
   - `StageAnalysisResultDecoder`：解码得到的 `List<SignalPoint>` 包成 `PointListSeries`（不丢 beat/segment 差异）；后续执行器使用同一接口。

#### 第 2 期（复杂执行器与 CPU 热点）

1. `MultiChannelAssertionEvaluator`：
   - `prepareChannelSeries` 用 `OffsetSeries` 替代第一通道逐点复制 + `IdentityHashMap` 恢复映射；对齐使用偏移后时间戳，匹配/违例组按通道 0 原始基列下标恢复原始点（窗口、续接、`maxSegmentDuration` 使用原始时间戳；见 §6.3）。
   - `MultiChannelAlignment` 增加面向游标的流式对齐/差值计算，直接返回匹配帧结果/按需回调；`MultiChannelAssertionEvaluator` 边对齐边分类 matched/violated、直接构建连续窗口与续接点，不再保留所有 `List<List<SignalPoint>>` 帧列表（匹配帧可能达数十万/百万）；
   - 保留 `MultiChannelAlignment` 现有公开方法供测试或其他调用方，或同步迁移并保持结果逐帧一致；保留 8ms 严格边界、游标平局选最小通道、浮点求和顺序与异常消息。
2. CPU 热点优化：
   - 按实测耗时定位虚调用/视图索引/分支解码热点，为 `double[]` 基列提供直接循环分支或 final 类特殊化；
   - 满足 Q5：相对旧基线耗时建议 ≤ +10%，超出则先优化再验收。
3. 值列窄类型压缩：**已确认不做（D5）**。值列统一 `double[]`，不做 bool/4bit/16bit/32bit 窄列编码或位级压缩。

### 3.4 预期收益

| 指标 | 现状 | 列式后（估算） |
|---|---|---|
| 标准化序列存活堆（339 万点） | 实测 153.7 MiB（约 47.5 B/点） | 约 51.8 MiB（16 B/点 + 极小断点元数据），约 -66%；值列窄压缩不做 |
| `SignalOperations.selectUsablePoints` 每次调用 | 约 13.6 MB 引用数组（339 万点）/变量/关键词 | 全窗口且有效时 O(1) 返回原序列；部分窗口为窗口数级区间视图；值筛选仅 4 B/选中点 |
| `SignalWindowSelector.select` | 排序窗口 + 全量复制 `ArrayList` + `List.copyOf` | 二分定位区间，通常 O(窗口数)，零复制点数据 |
| `MatchedSampleAggregator.aggregate` | 复制 + 排序 2 次 | 有序视图直接 1 次遍历，0 次复制/排序 |
| `buildContinuousWindows` / `calculateSegmentDurationsMillis` | 各复制 + 排序 | 直接遍历，0 次复制/排序 |
| `prepareRules` 阶段常驻 | 每个活跃字段 `List<SignalPoint>`（44 B/点） | 每个活跃字段 `SignalSeries`（16 B/点），字段归零即释放 |
| 多通道偏移（第 2 期） | 第一通道逐点 `new SignalPoint` 整条复制 | 偏移视图 O(1)，对齐帧无逐帧 List 分配 |

### 3.5 正确性约束（必须逐条测试保护）

1. **排序稳定性**：标准化时相同时间戳保持读取顺序（`SignalSampleColumns` 归并排序 `<=` 取左半边），列式重排必须保持；
2. **拍号**：标准化后 `beat == 下标`（0 基递增）；筛选/窗口/偏移视图返回**原始拍号**，聚合或窗口计算中 beat 缺口不能合并连续窗口；无拍号序列 `hasBeat=false` 时 `beatIndex` 不可被误用，`buildBeatWindows` 仍抛原异常；
3. **分段**：`segmentId` 由原始序列按 `>5000 ms` 断点（含 `Math.subtractExact` 溢出断段）生成；视图内不得重算；`areContinuous` 同时要求 `segmentId` 相同、时间差 ≤5000 ms、beat 相邻三条件；
4. **有限值**：标准化只含有限数；`PointListSeries` / 阶段解码路径可能含非有限值，`selectUsablePoints` 的过滤语义不能丢；
5. **重复/乱序时间戳**：重复时间戳保留且稳定排序；乱序输入由标准化排序处理；窗口 `[start,end)` 的边界包含语义与原 `TimeWindow.contains` 一致；
6. **异常语义**：`SignalPoint` 对负 beat/segment、超 int 范围的 `IllegalArgumentException`，偏移加法溢出 `ArithmeticException`，end=Long.MAX 时右边界溢出，均需在新实现中等价触发；
7. **不可变与共享**：同一字段被多变量引用共享同一不可变序列；视图不可变、无共享可变游标，多线程读取安全；状态 `Control` 的检查点保持足够频率，避免取消响应变慢（当前 `selectUsablePoints` 逐点 `control.check()`；返回视图不扫描时需在后续聚合/执行遍历中保留检查或采用周期检查，确保行为可接受）；
8. **结果/接口字节一致**：证据点、续接点、窗口、排序、数值精度、`LogicNodeResponse.Point.beat` 的可空 `Long` 语义（无拍号输出 null）均保持一致。

### 3.6 验证设计

1. **等价性单元测试**（建议新增 `SignalSeriesEquivalenceTest` 等）：
   - 构造样本：空序列、单点、乱序时间戳、重复时间戳、恰好 5000 ms / 5001 ms 间隔、时间戳相减溢出（`Long.MIN_VALUE`/`Long.MAX_VALUE`）、负值/零值/`-0.0`、无拍号、任意 beat/segment、极大索引边界；
   - 对新旧实现逐点比较 `timestampMillis/value/beat/segment`；
   - 对 `SignalWindowSelector`（空窗口、重叠窗口、排序后窗口、全范围窗口、边界点）、`selectUsablePoints`（非有限值、窗口外、全有效）、`buildContinuousWindows`、`calculateSegmentDurationsMillis`、`MatchedSampleAggregator.aggregate`（含无拍号异常）、`ComparisonKeywordEvaluator`、`GraphRenderRequestAssembler`（含差值）做结果全量比对；
   - 偏移视图 overflow 异常类型/抛出时机与 `copyWithTimestampOffset` 一致。
2. **现有测试回归**：后端相关模块测试；按项目约定注意 Maven 增量构建假错误与测试模块编译。
3. **真实任务字节级回归**：
   - 使用 task-03.3 验证探针的 3 个冻结任务（小 `391478388600082432`、大 `391478388323258368`、中 `391478388033851392`，141,439 行 × 4 pack）；
   - 比较优化前后阶段结果/规则结果 canonical JSON（剔除 `startedAt`/`finishedAt`）的字节大小与 SHA-256，必须一致；
   - 比较 `ChartRenderRequest` JSON / 渲染 PNG SHA；
   - 内存探针：标准化序列存活堆、采集阶段存活堆、整阶段峰值与累计分配；目标标准化序列降到约 52 MiB 量级、累计分配下降；同时记录耗时防止 CPU 回退（若虚调用开销明显，为 `double[]` 基列提供直接循环分支或 final 类特殊化）。
4. **并发/长期运行检查**：连续多次任务执行观察 GC/堆是否回收；确认共享列式序列没有残留引用。

### 3.7 迁移面与风险控制

- 迁移范围较大（37 个主文件、293 处引用），但大部分引用是执行器内的小集合（证据/跳变记录）与工具签名；建议按「编译错误驱动」分小批提交，每批保持测试通过：
  1. 新增列式类型 + 标准化层 + `KeywordVariable` + 工具层；
  2. 比较/窗口/极值/跳变/日志类执行器；
  3. 多通道执行器 + `GraphRenderRequestAssembler` 适配；
  4. CPU 热点实测与优化（值列窄压缩已确认不做）。
- 禁止用懒 `List<SignalPoint>` 适配器覆盖整条序列，避免某处仍触发全量对象化；临时适配只允许小集合/测试/解码旧数据。
- 与方案 A 的协同：`GraphRenderRequestAssembler` 在方案 A 里改流式组装时，若直接定义基于 `SignalSeries` 的输入，则方案 B 可少改一次；两项可合并为同一实现批次，但文档/验收建议分开记录。

---

## 4. 实施顺序与依赖

| 顺序 | 内容 | 依赖 | 说明 |
|---|---|---|---|
| 1 | 方案 A：报告图生成预过滤 + 按规则/字段引用计数按需准备与释放 | D1~D3 确认 | 改动集中、可用请求 JSON/PNG SHA 严格验收；直接消除整模板 `SignalPoint` 常驻与单节点全量 `double[]` |
| 2 | 方案 A：组装阶段流式提前抽样 + 差值曲线流式对齐 | 步骤 1 | 保留 `ChartSeriesSampler` 兜底与 `yRange` 全量口径；同一批完成 |
| 3 | 方案 B 第 1 期：`SignalSeries`/列式 base/视图 + 标准化层 + 工具层 + 主要执行器 | D4~D6 确认 | 需要同步迁移全部编译受影响文件；按真实任务字节级回归验收 |
| 4 | 方案 B 第 2 期：`MultiChannelAssertionEvaluator` 流式化、CPU 热点优化 | 步骤 3 | 值列窄压缩已确认不做（D5）；按实测耗时决定热点优化 |

与 task-03.3 的关系：R1/R2/R9 是根因边界（决定现场 60 GB 上限）；本任务属于常数因子与生命周期优化。即使本任务完成，未补 R1/R2 时大报文仍可能导致内存线性增长，但峰值/常驻会更低。

---

## 5. 已确认决策（2026-12-18，同 issue.md）

| 编号 | 决策点 | 已确认结论 |
|---|---|---|
| D1 | 报告图生成数据准备粒度 | **方案 A**：loader 一次读取到紧凑列，按规则/字段引用计数懒 `normalize`、用后释放；不采用按节点重复读取 ClickHouse |
| D2 | 报告图生成时间范围来源 | **保持旧口径优先**：先用整模板 `summarize` 与原 `prepare` 摘要对比，不一致则保留原范围来源；不用裁剪字段读取摘要替代整模板范围 |
| D3 | `yRange` 口径 | **保持基于抽样前全量有效值计算**，不改为基于抽样点 |
| D4 | 判读列式化分期 | **两期**：第 1 期核心类型/标准化层/工具/主要执行器；第 2 期多通道流式对齐与 CPU 热点优化 |
| D5 | 值窄类型压缩 | **确认不做**；值列统一 `double[]`，不引入 bool/4bit/16bit/32bit 窄列编码 |
| D6 | 两项实施顺序 | **先方案 A（报告图生成），后方案 B（判读列式化）**；保持同一 `task-03.5` |
| Q1 | 全部节点跳过/无可绘图候选 | **保持旧校验与失败语义**：`validateIcd`、`expectedValue` 预校验与数据源异常传播不变；仅不物化整模板 `SignalPoint` |
| Q2 | 快照缺失字段 | **保持现状**：裁剪前按旧规则过滤缺失字段/映射错误，不新增 `selectFields` 的 `frozen snapshot is missing required fields` 异常 |
| Q3 | 跨版本 ICD 回退 | **首期保持原 `prepare` 回退路径不动** |
| Q4 | 内部 API 签名与懒适配 | 允许改内部签名并全量迁移；**禁止生产路径保留懒生成 `List<SignalPoint>` 的适配方法**；`PointListSeries` 仅用于测试/旧数据解码 |
| Q5 | CPU 性能接受度 | 内存优先，耗时相对旧基线建议 **≤ +10%**；超出则特化/优化后再验收（实测评审） |
| Q6 | 文档与流程 | 一致性保障分析见 §6；不单独补 `spec.md`，已补 [tasks.md](./tasks.md) 流程清单；当前仅补全文档，暂不改代码 |

---

## 6. 一致性与防报错保障分析

> 2026-12-18 已确认：本节行为契约作为改动硬约束；实现前先固化改前基线，按本节矩阵做差分验证；任何无法证明等价的改动不落地。

### 6.1 判定标准与验证方法

| 维度 | 基线/判定 |
|---|---|
| 判读结果 | 3 个冻结任务（小 `391478388600082432`、大 `391478388323258368`、中 `391478388033851392`）阶段/规则结果 canonical JSON（去 `startedAt`/`finishedAt`）大小与 SHA-256 一致 |
| 报告图请求 | 所有候选节点 `ChartRenderRequest` JSON（series 顺序、点坐标、`xRange`、`yRange`、`bands`、config）SHA-256 一致 |
| 报告图产物 | 渲染 PNG SHA-256 一致；graphId、成功/失败/跳过状态与失败登记一致 |
| 错误行为 | 异常类型、错误码、消息、触发阶段一致（见 §6.4） |
| 性能 | 标准化/图生成存活堆、峰值、累计分配下降；CPU 耗时按 Q5 阈值评审 |

验证方法：改前用当前 `b9a2e557` 固化 golden 快照；旧实现仅保留在**测试作用域**作为差分 oracle；按小批次改造，每批通过现有单测 + 差分测试 + 冻结任务 SHA 后才进入下一批。

### 6.2 方案 A 一致性保障

#### (1) `yRange` 与抽样算法（D3）

- 当前 `GraphRenderRequestAssembler.series()` 对变量先 `Double.isFinite` 过滤再生成 `double[]`，空数据曲线仍保留在 `series` 列表中；差值曲线**不经过** `isFinite` 过滤就进入 `yRange` 与抽样计数（`calculateCoordinateDistanceMeters` 通道数≠4 返回 `POSITIVE_INFINITY`）。
- `yRange` 基于抽样前全量数据，使用 `DoubleStream.min/max` 语义；`Double.compare(min,max)==0` 时 `min-=1, max+=1`；空数据 min=0/max=1。`NaN`/`Infinity` 等边界不可用「近似最小值比较」替代。
- `ChartSeriesSampler.sample` 门槛：`total <= maxTotalPoints` 直接原样返回；`drawable` 只统计非空 data；`cap = max(2000, min(maxPointsPerSeries, maxTotalPoints / max(drawable,1)))`；`samplePoints` 中 `limit = max(4,cap)`、`buckets = max(1,(limit-2)/2)`、`bucketSize=(double)size/buckets`、桶内跳过非有限值、`minIndex/maxIndex` 严格 `<`/`>` 更新、首尾点无条件保留、输出保持时间顺序。Assembler 与 Service 必须复用同一 `ChartSeriesSampler` 配置（不能写死 50000/200000/2000）。
- 保护：把抽样决策/桶算法抽成公共纯逻辑；第一遍流式同时统计有效点数与全量 min/max；保留 `ChartRenderService.renderChart()` 的 `sample()` 兜底（提前抽样后总点数 ≤ `maxTotalPoints` 时为幂等短路；注意曲线数 >100 时 `MIN_POINTS_PER_SERIES=2000` 可能使总点数仍超过 `maxTotalPoints`，但每条已 ≤cap，二次抽样不再改动，需专项用例）。

#### (2) 差值曲线（offset、恢复、对齐、浮点顺序）

- 两处 offset 语义不同：`GraphRenderRequestAssembler` 第一通道偏移用 `new SignalPoint(ts+offset, value)`（丢 beat/segment，仅用 ts/value），差值点时间戳为 `firstChannelTs - offset` 且用 `Math.subtractExact`（offset=0 也执行）；`MultiChannelAssertionEvaluator.prepareChannelSeries` 用 `copyWithTimestampOffset` **保留 beat/segment**，对齐后对 matched/violated 组 `restoreOriginalPoints`，窗口、续接、`maxSegmentDuration` 使用**原始未偏移**第一通道时间戳。
- 对齐规则：`earliest` 使用严格 `<`（平局选最小通道下标）；匹配条件 `latest - earliest < 8L` 为普通减法；方差/标准差求和顺序与逐帧比较顺序不可重排（影响 double 位模式）；空帧抛 `comparison variables have no aligned samples`；`difference curve is only supported for AssertDifInRangeMultChn`、`missing keyword argument: <code>`、`DifferenceMode.valueOf`/数字解析异常原样抛出。
- 保护：流式对齐按通道游标复刻原循环；差值组装仍使用同一偏移/恢复语义；保留所有错误消息与异常类型；用带 offset、各 `DifferenceMode`、通道数 2/4/5、空通道、无对齐帧、恰好 8ms 差等矩阵做请求 JSON SHA 对比。

#### (3) 失败/跳过语义与异常边界（Q1、Q2、Q3）

- 当前 `GraphNodeProcessor.process` 的分支：
  - `readConfig` 异常 → `OUTPUT_CONFIG_INVALID`；
  - merge / redundancy → `GRAPH_MODE_UNSUPPORTED` / `GRAPH_TYPE_UNSUPPORTED`；
  - `assembleStorageRequest` 的**任何 RuntimeException** → `GRAPH_REQUEST_INVALID`（代码注释明确包含 `staticGraphStorageService.store` 写出的 `GraphPersistenceException`）；
  - `failed(resultNode)`：`resultNode == null` 视为失败，仅 `FAILED`/`EXCEPTION` 为真失败。
- 当前数据准备 `dataPreparation.prepare(...)` 在 `GraphGenerationTaskLoader.load` 中执行，异常直接向上传播使 GRAPH_GENERATION **整阶段失败**，且发生在任何节点绘图/失败登记之前。若把读取/校验延迟到节点循环内，会被 `process` 的 catch 转成节点 `GRAPH_REQUEST_INVALID`，并出现前面节点已落库的部分副作用，属于行为变化。
- 保护：
  1. 读取、`validateIcd`、`expectedValue` 预校验、数据源异常仍放在 loader（循环前）；懒 `normalize` 只做纯内存转换且放在 `nodeProcessor.process` 的 try/catch 之外；不得新增「第一规则成功、第二规则读取失败」的部分失败。
  2. 预过滤只用于决定准备哪些字段，不提前跳过 `GraphNodeProcessor.process`：非绘图节点仍走原分支，保留日志、失败登记顺序与消息。
  3. Q1：即使全部节点跳过，也保持旧校验与数据源失败语义（不把原失败任务变成功）；全跳过时仅避免物化整模板 `SignalPoint`（仍可用紧凑列收集/等价校验）。
  4. Q2：`FlightDataSnapshot.selectFields()` 对缺失字段抛 `IllegalArgumentException("frozen snapshot is missing required fields")`，现状 `createPreparedData` 是过滤缺失坐标的变量；裁剪前须按现状过滤缺失字段/映射错误，禁止把缺失字段送入 `selectFields`；变量缺失继续走原节点失败路径。
  5. Q3：跨版本 `ruleVersion != icdVersionId` 的回退路径首期保持原样（`prepare` 会走 `createProvider`/按 condition 读取并捕获 `PACK_VALUE_OUT_OF_BOUNDS` 回退包裹 `VariableMappingException`）；不要切换到新路径改变异常类型/错误码/回退行为。

#### (4) 时间范围（D2、Q1）

- 现 `ExecutionTimeRangeResolver.resolve(data)` 使用整模板 `prepare` 摘要 min/max，`end = max + 1`；`FlightDataReadSummary` 的 min/max 来自 `readPack` 实际批次行。
- 裁剪字段后读取的 pack 集合/行可能不同，`ScopedJudgementDataProvider.getMin/Max` 按选中快照 pack 摘要聚合，均不能直接保证与整模板范围一致。
- 保护：先对比「整模板 `summarize`」「整模板原 `prepare` 读取摘要」「裁剪字段读取摘要」在正常/空数据/映射错误/跨版本样本下的 min/max；一致才用 `summarize`，否则保留原范围来源；冻结任务 `startMillis/endMillis` 必须完全一致。

#### (5) 引用计数与生命周期（D1）

- 只对将读取字段的节点建立引用计数；同一节点多变量/别名引用同一字段只按节点/字段去重后扣减一次，避免提前归零；不绘图节点不进入计数、也不访问 provider；若仍走原 `process` 跳过分支，确保不对其扣减。
- 节点组装完成并提前抽样后，在 `staticGraphStorageService.store(request)` 前释放当前节点原始序列引用；检查 `GraphGenerationContext`、日志参数、匿名类、渲染上下文缓存没有间接持有整模板序列；字段引用归零立即 `removeColumn`/释放映射。
- 同字段共享同一不可变序列对象；视图不复制底层数组。

### 6.3 方案 B 一致性保障

#### (1) 必须冻结的语义

| 语义点 | 当前行为（必须保持） |
|---|---|
| 排序稳定性 | 乱序输入稳定排序，相同时间戳保留读取顺序（`SignalSampleColumns` 归并 `<=` 取左半边） |
| 拍号 | 标准化后 `beat = 0..n-1`；`KeywordVariable.validatePoints` 有拍号时 `previous.beatIndex() < current.beatIndex()` 严格递增；筛选/窗口/偏移视图保留原拍号，不重编号；无拍号统一 `hasBeat=false` 且 `beatIndex` 不可误用 |
| 分段 | 标准化 `segmentId` 初值 0，`startsNewSegment` 用 `Math.subtractExact(ts, prevTs) > 5000`（溢出视为断段）；视图内保留原段号，不按视图内相邻差重算 |
| 非有限值 | `SignalQualityCollector.recordAndAccept` 过滤 `null/NaN/Infinity`；`PointListSeries`/阶段解码旧数据可能含非有限值，`selectUsablePoints` 过滤语义不能丢 |
| 连续性判定 | **`SignalOperations.areAdjacent` 与 `MatchedSampleAggregator.areContinuous` 不完全等价**：前者普通减法（`current - previous > 5000`），无拍号条件为 `!previous.hasBeat() || ...`；后者用 `subtractExact` 捕获溢出返回 false，且无拍号时要求双方都无拍号。不要为了统一而替换任一方法 |
| 窗口/边界 | `TimeWindow` 左闭右开 `[start,end)`；`buildContinuousWindows`/`windowCovering` 右边界 `Math.addExact(last,1)`，`last==Long.MAX_VALUE` 抛 `ArithmeticException`；空集合返回空列表 |
| 窗口筛选 | `SignalWindowSelector.select`：先检查 `checkpoint`/`points`/`windows` 非 null；`points` 或 `windows` 为空直接返回空且**不检查元素 null**；窗口按 `start` 再 `end` 排序，不合并、不改变点顺序 |
| 聚合 | `MatchedSampleAggregator.aggregate` 复制排序并支持调用方传入无序列表，元素含 null 抛 `NullPointerException("points must not contain null")`；无拍号抛 `IllegalArgumentException("signal point beat is required to build continuous windows")`；内部两次复制排序合并为一次遍历时结果必须等值 |
| 偏移异常 | `copyWithTimestampOffset` 用 `Math.addExact` **立即**抛 `ArithmeticException`；无拍号走精简构造器（segment=0），有拍号保留原 beat/segment；`OffsetSeries` 须在构造时预检 |
| 结果边界 | `LogicNodeResponse.Point.beat` 为 `Long`（无拍号输出 null）；`StageAnalysisResultDecoder` 反序列化旧 stage JSON 时要求 `beat == null` 时 `segmentId == 0`，否则抛 `IllegalArgumentException("unnumbered signal point must use the default segment")`；`SignalPoint` 构造器校验负 beat/segment、`Math.toIntExact` 溢出异常；**不修改 `SignalPoint` 类字段/getter/序列化形态** |

#### (2) 对象身份与去重语义

- `LogValueKeywordExecutor` 的 `pointMatches.stream().flatMap(Optional::stream).distinct()` 是**按对象引用去重**；最近点比较器 `thenComparing(SignalPoint::getBeat, Comparator.nullsLast(Long::compareTo))` 依赖拍号并列规则与 null 排最后。视图访问不得每次生成新 `SignalPoint`，否则重复引用不再去重、证据/指标变化。
- `MultiChannelAssertionEvaluator` 用 `IdentityHashMap` 把第一通道偏移点恢复为原始点，匹配/违例组及 `firstChannelPoints(violated)`（喂 `maxSegmentDuration`）依赖恢复后的点；列式后用「通道 0 原始基列下标」恢复原始点，不能恢复成偏移视图点。
- 保护：视图对外提供稳定身份键 `(根 base, 原始基列下标)`；去重改为按稳定键；证据/续接/结果边界才物化 `SignalPoint`，逻辑点在小结果列表内缓存复用，避免逐次创建对象。

#### (3) 取消、CPU 与内存峰值

- `selectUsablePoints` 原来逐点 `control.check()`，`SignalWindowSelector` 的 `checkpoint.run()` 每点调用；全范围返回原序列会减少检查次数，需在后续聚合/执行器遍历保留相同或更密检查点，确保取消/超时响应不延迟；`ExecutionControlException` 原样透传，不吞不包装。
- 视图虚调用/索引解码可能增加 CPU；基础值列用 `double[]` 直读，热点为有序基列提供直接循环分支/特化，按 Q5 实测耗时验收。
- `normalize()` 从旧列到新列短暂双份数组；`int[] segmentStarts` 在每点一段极端时 4 B/点，需按阈值退化为位图 + 前缀秩（约 0.1875 B/点）；`double[]` 容量超 1.1× 才截断，避免长期 18 B/点。
- 生产 `KeywordVariable` 禁止保留懒 `List<SignalPoint>` 适配方法；`PointListSeries` 仅测试/`StageAnalysisResultDecoder` 等旧数据边界；迁移按编译错误逐文件完成。

### 6.4 错误用例矩阵（改前记录、改后逐条一致）

| 场景 | 期望一致的行为 |
|---|---|
| 模板无候选节点/全被跳过 | Q1：不因跳过改变校验/数据源失败语义；不物化整模板 `SignalPoint`；原阶段失败/输出保持一致 |
| 节点无 `outputConfig` / `NEVER` / 非法配置 JSON | 分别跳过或登记 `OUTPUT_CONFIG_INVALID`，消息一致 |
| merge 模式 / 冗余图类型 | 分别登记 `GRAPH_MODE_UNSUPPORTED` / `GRAPH_TYPE_UNSUPPORTED`，不接触数据/原失败登记一致 |
| `failureOnly` 且结果非失败/结果缺失 | `failed()` 口径一致（缺失视为失败）；跳过/失败一致 |
| 节点变量为空 | `IllegalArgumentException("condition has no drawable variables")` 并登记 `GRAPH_REQUEST_INVALID` |
| 差值节点非 `AssertDifInRangeMultChn` / 缺参数 / 非法 `differenceMode` / 数字解析失败 | 对应异常消息一致并登记 `GRAPH_REQUEST_INVALID` |
| 对齐后无帧 / 通道不足 2 / 任一通道为空 | `comparison variables have no aligned samples` |
| 数据源读取异常 / `PACK_VALUE_OUT_OF_BOUNDS` / ICD 不匹配 / 缺字段 | 保持原阶段失败/回退路径、错误码/异常类型/日志阶段一致；不得新增 `selectFields` 的 `frozen snapshot is missing required fields` |
| 空数据 / 无样本 / 映射错误无样本 | `ExecutionTimeRangeResolver` 输出与异常一致 |
| 判读：重复时间戳 / 乱序 / 恰好 5000/5001 ms / 时间戳差溢出 | 排序结果、segment、beat、窗口、持续时间、异常完全一致 |
| 判读：无拍号 / 拍号混用 / 拍号非递增 | `KeywordVariable`、`MatchedSampleAggregator`、`buildBeatWindows` 异常类型和消息一致 |
| 判读：`Long.MAX_VALUE` 末点 / 偏移溢出 | `Math.addExact` 的 `ArithmeticException` 类型与触发时机一致（`OffsetSeries` 构造时预检） |
| 判读：空输入/单点/全非有限值/窗口为空/重叠窗口 | 结论（`UNKNOWN`/`ABNORMAL`/`NORMAL`）、窗口、续接点、证据顺序一致 |

### 6.5 实施前前置验证与门禁

1. **固化改前基线**：用当前 `b9a2e557` 对 3 个冻结任务生成阶段/规则结果 canonical JSON SHA、全部候选节点 `ChartRenderRequest` JSON SHA、渲染 PNG SHA、异常用例期望，作为差分 oracle。
2. **实测时间范围口径**：整模板 `summarize` / 裁剪字段读取摘要 / 原 `prepare` 摘要对比（D2）；不一致则保持原范围来源。
3. **检查历史解码路径**：确认 `StageAnalysisResultDecoder` 解码的 `SignalPoint` 哪些会进入 `KeywordVariable`，`PointListSeries` 覆盖无 beat/任意 beat/segment 约束。
4. **确认测试影响面**：现有直接引用 `SignalPoint` 的测试 3 个文件/40 处，但需要回归全部 keywords/judgement/graph/task 相关测试；旧实现仅在测试作用域保留 oracle。
5. **门禁**：每批改动必须编译通过、现有单测全绿、差分等价测试全绿、冻结任务 SHA 一致；最后做内存/CPU 探针与人工眼验报告/图消费；不满足则停止并修正，不进入下一批。

---

## 7. 关键参考文件

### 报告图生成链路

- `business/graph/service/GraphGenerationTaskLoader.java`（`:55-101`）
- `business/graph/service/GraphGenerationService.java`（`:54-70`）
- `business/graph/service/GraphGenerationContext.java`（`:25, 45`）
- `business/graph/service/GraphNodeProcessor.java`（`:71-96, 135-155`）
- `business/graph/service/GraphGenerationQuery.java`（`:17-43`）
- `business/graph/service/GraphRenderRequestAssembler.java`（`:34-114`）
- `business/render/ChartSeriesSampler.java`（`:16-156`）
- `business/render/ChartRenderService.java`（`:31-77`）
- `business/keywords/execution/executor/MultiChannelAlignment.java`（`:40-155`）
- `business/judgement/data/JudgementDataPreparationService.java`（`:178-231, 234-307, 313-327, 390-417, 432-508`）
- `business/judgement/model/JudgementDataRequirements.java`（`:53-68`）
- `business/judgement/service/ExecutionTimeRangeResolver.java`（`:19-27`）

### 判读标准化与信号链路

- `business/judgement/data/SignalSampleColumns.java`（`:9-77`）
- `business/judgement/data/JudgementSampleCollector.java`（`:29-52, 72-90, 106-138`）
- `business/judgement/data/SignalQualityCollector.java`（`:60-84`）
- `business/judgement/data/SignalSeriesNormalizer.java`（`:24-59`）
- `business/keywords/execution/signal/SignalPoint.java`（`:14-77`）
- `business/keywords/execution/signal/KeywordVariable.java`（`:40-87`）
- `business/keywords/execution/executor/SignalOperations.java`（`:47-216`）
- `business/keywords/execution/signal/SignalWindowSelector.java`（`:39-65`）
- `business/keywords/execution/signal/SignalWindowProcessor.java`（`:39-76`）
- `business/keywords/execution/signal/MatchedSampleAggregator.java`（`:41-165`）
- `business/keywords/execution/executor/ComparisonKeywordEvaluator.java`（`:58-135`）
- `business/keywords/execution/executor/MultiChannelAssertionEvaluator.java`（`:198-230, 296-343`）
- `business/judgement/result/JudgementResultAssembler.java`（`:118-127`）
- `business/keywords/execution/result/VariableMetric.java`（`:34-46`）
- `business/keywords/execution/result/KeywordResult.java`（`:42, 57-82`）
- `business/task/result/StageAnalysisResultDecoder.java`

### 任务关联文档

- [task-03.5 issue](./issue.md)
- [task-03.3 issue](../task-03.3/issue.md) · [task-03.3 验证记录](../task-03.3/verification-20261218.md) · [task-03.3 分析](../task-03.3/analysis.md)
- [task-03.4 issue](../task-03.4/issue.md)
