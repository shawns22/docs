# task-03.5 改动前后验证报告

**日期**：2026-12-18  
**代码基线**：`b9a2e557`（当前改动均未提交）  
**验证环境**：本机 Windows + JDK 17；达梦 DM8（`192.168.2.201:5237`）、ClickHouse（`192.168.2.201:9000`）、Redis（`192.168.2.201:6379`）、Kafka（`192.168.2.201:29092`）、MinIO（`http://192.168.2.201:9001`）、node-renderer（`localhost:19876`，系统 Chrome/Edge）均可用。  
**验证口径**：按用户确认的降级口径执行：自动可验证项全部执行；依赖人工眼验、严格 CPU 基准或真实存储副作用的部分在 §6 明确列出留给用户。

---

## 1. 范围与已确认口径

本次实施内容：

- **方案 A**：报告图生成按需准备与释放（loader 一次读取紧凑列，按可绘图节点/字段引用计数懒 `normalize`、用后释放；`yRange` 保持抽样前全量有效值口径；整模板 `summarize` 作为时间范围来源）。
- **方案 B**：判读标准化序列 `List<SignalPoint>` → `SignalSeries` 列式数组/只读视图；第 2 期多通道流式对齐/差值/容差归并与 CPU 相关空实现优化。
- **未做**：值列窄类型压缩（D5）；未改 `SignalPoint` 字段/getter/序列化形态；未改 yml 顶层配置段；未改结果 JSON Schema/错误码；未提交 git。

已确认决策：D1（方案 A 引用计数懒处理）/ D2（整模板 summarize 优先）/ D3（yRange 抽样前全量）/ D4（分两期）/ D5（不做窄类型压缩）/ D6（先 A 后 B）；Q1~Q6 同 [tasks.md](./tasks.md) §0.1。

---

## 2. 改动清单

### 2.1 新增主代码（9 个）

| 文件 | 作用 |
|---|---|
| `business/keywords/execution/signal/SignalSeries.java` | 只读序列接口、稳定排序、`startsNewSegment`、`PointKey` 身份 |
| `.../signal/ColumnarSignalSeries.java` | 列式主实现：`long[]`+`double[]`、段起点/位图+前缀秩两种段表示、有限性校验 |
| `.../signal/PointListSeries.java` | 旧列表/测试边界实现，保留原始点对象身份 |
| `.../signal/SelectedSeries.java` | 下标选择视图 |
| `.../signal/RangeSeries.java` | 连续区间视图 |
| `.../signal/RangesSeries.java` | 多段不重叠区间视图（offsets 二分） |
| `.../signal/OffsetSeries.java` | 时间戳平移视图，构造预检 `Math.addExact` 溢出、保留 beat/segment |
| `business/render/SeriesSamplePlan.java` | 与 `ChartSeriesSampler.samplePoints` 共用的桶边界计划 |
| `business/judgement/data/GraphGenerationDataScope.java` | 图生成按需数据作用域接口 |

### 2.2 修改主代码（31 个）

- **判读数据准备/序列化**：`SignalSampleColumns`、`JudgementSampleCollector`、`JudgementDataPreparationService`（新增 `prepareGraph`、全跳过紧凑读取、`LazyGraphDataScope`、整模板 `summarizeTemplateRange`）、`KeywordVariable`（改持 `SignalSeries`，保留 `List<SignalPoint>` 测试构造器）。
- **判读执行器与工具**：`SignalOperations`、`SignalWindowSelector`、`SignalWindowProcessor`、`MatchedSampleAggregator`、`ComparisonPointMatcher`、`ComparisonPointClassification`、`ComparisonKeywordEvaluator`、`JumpEventOperations`、`ContinuationPointSelector`、`ExtremumEvaluator`、`AssertHeartbeatKeywordExecutor`、`AssertInRangeKeywordExecutor`、`LogDurationKeywordExecutor`、`LogValueKeywordExecutor`、`LogValueJudgeKeywordExecutor`、`LogValueChangeKeywordExecutor`、`LogJumpSignalAnalysisKeywordExecutor`、`LogJumpIntervalKeywordExecutor`、`LogValueJumpTimeKeywordExecutor`、`WindowStatisticEvaluator`、`MultiChannelAlignment`、`MultiChannelAssertionEvaluator`。
- **图生成/渲染**：`ChartSeriesSampler`（公开 `maxTotalPoints()`、复用 `SeriesSamplePlan`）、`GraphRenderRequestAssembler`（两遍流式 + 提前抽样 + 差值流式对齐/统计）、`GraphGenerationContext`、`GraphGenerationTaskLoader`（纯内存可绘图节点预判 + `prepareGraph`）、`GraphNodeProcessor`（改用 `context.variablesFor(nodeId)`）。

### 2.3 测试改动（2 新增 + 2 修改）

- 新增 `business/graph/service/GraphRenderRequestAssemblerTest.java`（3 项）：变量曲线流式抽样与全量 `yRange`、再次 `sample()` 幂等；差值曲线流式对齐 + 偏移 + 桶抽样 + `yRange`；非有限值变量曲线先过滤再统计/抽样。
- 新增 `business/keywords/execution/signal/SignalSeriesViewsTest.java`（5 项）：高频断点位图分支、无序稳定排序与非有限标记、各视图 root/rootIndex/beat/segment/点身份、offset 溢出构造预检、重复时间戳稳定下标。
- 修改 `SignalSampleColumnsTest`、`CrossIcdJudgementTest` 适配 `SignalSeries` 断言。

---

## 3. 改动前后自动验证结果

### 3.1 编译与全量单测

**改动后命令**（cwd = `backend/flight-platform-backend/`）：

```powershell
mvn -o -pl flight-platform-app -am test "-Dsurefire.failIfNoSpecifiedTests=false" "-Dspring.data.redis.port=6379"
```

**结果**：`BUILD SUCCESS`（33.1 s）

| 模块 | 结果 |
|---|---|
| `ruoyi-framework` | 11 tests, 0 failures, 0 errors |
| `flight-platform-app` | **238 tests, 0 failures, 0 errors, 1 skipped** |
| 合计 | 249 项测试：248 通过 / 1 既有跳过 / 0 失败 |

> 既有跳过项位于 `LocalIcdXmlImportTest`（22 tests 中 1 skipped），与本次改动无关。

**改动前基线**：仓库原有测试未包含本次新增的 2 个测试类；本次修改的既有断言仅 `SignalSampleColumnsTest`、`CrossIcdJudgementTest` 因 `getPoints()→getSeries()` 类型变化适配，其余既有测试沿用原断言。全量测试编译本任务测试模块通过（满足 `mvn compile` 不编 test 的仓库约定）。

### 3.2 冻结任务判读回归（阶段分析 + 规则判读）

基线由改动前 `b9a2e557` 运行探针固化，改动后用同一 `Probe`/同一冻结任务重跑，输出**原始文件逐字节一致**（未做 JSON 重排）。

| 任务 ID | 阶段 | 结果状态 | 字节数（前/后） | 基线 SHA-256 | 改后 SHA-256 | 一致性 |
|---|---|---|---|---|---|---|
| `391478388600082432` | STAGE_ANALYSIS | stage | 186 / 186 | `6856bfcfd860b407de208caaeb6c3ca91448936fabff0fa8bbab1f036221930c` | 同左 | 一致 |
| `391478388600082432` | RULE_JUDGMENT | `SUCCEEDED/businessSucceeded=true` | 3,416 / 3,416 | `46a0d7134f2bd562dfb74c45cf03554bdebd2330b71dd1502219ce548155c676` | 同左 | 一致 |
| `391478388323258368` | STAGE_ANALYSIS | stage | 186 / 186 | `0c3f9c3bb3e99a3ec268af9fa4d45d573645b98b3c0eee80694fdb018e6ee72e` | 同左 | 一致 |
| `391478388323258368` | RULE_JUDGMENT | `SUCCEEDED/businessSucceeded=true` | 16,401,316 / 16,401,316 | `2a6406da060903210b31c56aabeedc358ad0648bb6df9a3950aa9e6135bed6db` | 同左 | 一致 |
| `391478388033851392` | STAGE_ANALYSIS | stage | 9,599 / 9,599 | `a565f05c583eafa42af137c9026a95db068f9def07e8c3e2bc7190d7c66d117e` | 同左 | 一致 |
| `391478388033851392` | RULE_JUDGMENT | `SUCCEEDED/businessSucceeded=true` | 25,213 / 25,213 | `fad5f28c7509c1c0d205877bd2fdaf34204c3d7ca929387e67d01f3d1b7bf101` | 同左 | 一致 |

**结论：6/6 输出文件字节级一致（SHA-256 全等）**，验证了列式序列、窗口筛选、拍号/分段、证据点/续接点/窗口/记录顺序、多通道差值/容差归并等业务语义未变。

#### 判读探针存活堆/分配/耗时（单次观测，非严格 CPU 基准）

| 任务 | 阶段 | 峰值堆 MiB 前→后 | 累计分配 MiB 前→后 | 耗时 ms 前→后 |
|---|---|---|---|---|
| `391478388600082432` | STAGE | 80.5 → 80.4 | 7.1 → 7.1 | 352.4 → 342.3 |
| `391478388600082432` | RULE | 218.3 → 201.3 | 219.2 → 207.2 | 693.1 → 500.8 |
| `391478388323258368` | STAGE | 76.7 → 75.7 | 1.5 → 1.5 | 59.2 → 42.0 |
| `391478388323258368` | RULE | 571.5 → 513.9 | 1,759.3 → 1,414.3 | 1,992.5 → 1,020.5 |
| `391478388033851392` | STAGE | 411.1 → 379.1 | 642.0 → 615.9 | 695.2 → 730.0 |
| `391478388033851392` | RULE | 269.7 → 212.3 | 928.6 → 632.2 | 1,128.2 → 988.2 |

- 规则判读累计分配：大任务 `-19.6%`、中任务 `-31.9%`；峰值：大任务 `-10.1%`、中任务 `-21.3%`。
- 该结果来自单次 JVM 探针，GC 时点会影响峰值/耗时，不作为 Q5 严格基准结论（见 §6）。

### 3.3 冻结任务图生成回归（15 个候选节点）

探针使用真实 Spring 上下文中的 `GraphGenerationTaskLoader`、`GraphGenerationContext`、`GraphRenderRequestAssembler`、`ChartRenderService` 与真实 node-renderer 渲染 PNG；分支判定复刻 `GraphNodeProcessor` 的逻辑。

| 任务 ID | 候选/生成节点数 | 结果 | 点数/JSON/PNG 对比 |
|---|---|---|---|
| `391478388600082432` | 1 / 1 | 全部 `GENERATED code=OK` | 节点 1：1 序列、141,439 点、4,336,718 B；JSON SHA 与 PNG（87,768 B，`9ee63819…2ca7b81a`）前后一致 |
| `391478388323258368` | 5 / 5 | 全部 `GENERATED code=OK` | 5 个节点全部一致（例：节点 1 为 4 序列/198,496 点/19,280,461 B，PNG 105,372 B，`0e275316…5615490e`） |
| `391478388033851392` | 9 / 9 | 全部 `GENERATED code=OK` | 9 个节点全部一致（均为 4 序列/192,280 点/5,922,384 B，PNG 89,509 B，`a3a8edda…532c860a`） |
| 合计 | **15 / 15** | 全部成功 | **15/15 节点的序列数、点数、JSON 字节数/SHA-256、PNG 字节数/SHA-256 与基线逐项相同** |

> 说明：基线来自 `task035-verify\graph-f0b-f0bbase.log`（改动前 `b9a2e557`），改后来自 `task035-verify\graph-finalgraph-finalGraph.log`。中间一次重复探针曾观察到 `ChartRenderRequest.Preferences` 字段序列化顺序抖动（`yaxisPrecision`/新字段并存，且改动前基线重复运行也可出现）；最终复验 15/15 JSON SHA 与 PNG SHA 均与固化基线一致，该抖动为改动前既有 Jackson 反射顺序现象，不影响渲染结果。

#### 图生成 loader 阶段存活堆/耗时

| 任务 ID | loader 后存活堆 MiB 前→后 | 变化 | loader 耗时 ms 前→后（单次） |
|---|---|---|---|
| `391478388600082432` | 88.33 → 79.43 | **-10.1%** | 580.5 → 634.3 |
| `391478388323258368` | 212.15 → 159.87 | **-24.6%** | 1,218.6 → 1,232.6 |
| `391478388033851392` | 107.78 → 91.57 | **-15.0%** | 630.2 → 906.0 |

- 说明：loader 阶段只读取紧凑列 + 整模板 `summarize`，不再常驻整模板 `SignalPoint`/全量 `double[]`；存活堆稳定下降。
- 耗时单次样本受 JVM/GC/远端读取波动影响明显（任务 3 本次 +43.8%，任务 1/2 约 +1%~+9%），不能据此判定 Q5 超限；严格 CPU 基准留给用户复测。

### 3.4 F0.4 时间范围口径实测（D2 依据）

改动前在三个冻结任务上对比整模板 `summarize`、原 `prepare` 摘要与逐字段 `summarize`：

```text
RANGE task=391478388600082432 nodeCount=7 fieldCount=2 params=2 prepared=[1787760000000,1787762121571) summarize=[1787760000000,1787762121571] summarizeSamples=141439 equal=true
RANGE_FIELDS task=391478388600082432 perFieldMin=1787760000000 perFieldMaxPlusOne=1787762121571 equalFull=true
RANGE task=391478388323258368 nodeCount=11 fieldCount=20 params=20 prepared=[1787760000000,1787762121571) summarize=[1787760000000,1787762121571] summarizeSamples=565756 equal=true
RANGE_FIELDS task=391478388323258368 perFieldMin=1787760000000 perFieldMaxPlusOne=1787762121571 equalFull=true
RANGE task=391478388033851392 nodeCount=15 fieldCount=5 params=5 prepared=[1787760000000,1787762121571] summarize=[1787760000000,1787762121571] summarizeSamples=565756 equal=true
RANGE_FIELDS task=391478388033851392 perFieldMin=1787760000000 perFieldMaxPlusOne=1787762121571 equalFull=true
```

结论：3/3 任务整模板 `summarize` 与原 `prepare` 摘要一致，逐字段也一致；partial 路径采用整模板 `summarize` 作为 `min/max` 来源，冻结任务图生成 `startMillis/endMillis` 与基线一致（见 §3.3）。

### 3.5 新增针对性单测结果

```text
GraphRenderRequestAssemblerTest : 3 tests, 0 failures
SignalSeriesViewsTest           : 5 tests, 0 failures
SignalSampleColumnsTest         : 2 tests, 0 failures
CrossIcdJudgementTest           : 13 tests, 0 failures
WindowEvidenceTest              : 5 tests, 0 failures
```

覆盖点：

- 列式/视图：乱序稳定排序（相同时间戳左半边优先）、5000/5001ms 分段边界、时间戳相减溢出分段、高频断点位图+前缀秩分支、无拍号/旧列表点身份、`OffsetSeries` 构造溢出、嵌套视图 root/rootIndex/beat/segment。
- 抽样/组装：>200k 总点数触发抽样、桶边界/首尾点/非有限跳过与 `ChartSeriesSampler.samplePoints` 逐点按位一致、`yRange` 基于全量有效值、等值 ±1、再次 `sample()` 幂等；差值曲线流式对齐、`dataOffsetMillis` 偏移、差值全量 `yRange` 与抽样。
- 判读回归：`CrossIcdJudgementTest`、`WindowEvidenceTest` 覆盖证据点/续接点对象身份、窗口与统计指标。

---

## 4. 对应 tasks.md 的逐项结论

| 流程项 | 结论 | 证据/说明 |
|---|---|---|
| F0.1 判读基线 | 完成 | §3.2 基线固化于 `task033-final-verify\f0base-judge-*.json` |
| F0.2 图生成基线 | 完成（探针范围） | §3.3 `graph-f0b-f0bbase.log`，15 节点 JSON/PNG 哈希 |
| F0.3 错误用例矩阵旧期望 | 部分/分析定义 | 以 `analysis.md` §6.4 为基线；本轮未逐条在真实 DB/S3 构造全部失败场景（见 §6） |
| F0.4 时间范围口径 | 完成 | §3.4 `range-f0.log`，3/3 一致 |
| F0.5 `StageAnalysisResultDecoder` 检查 | 完成（无需改码） | 核实解码结果仅用于结果反序列化展示，不进入 `KeywordVariable`/执行器；不新增生产适配 |
| F0.6 测试方案 | 完成 | §2.3、§3.5 |
| F1.1 候选预判 | 完成（未加 `ruleId` 字段） | 纯内存 `isDrawable` 与 `GraphNodeProcessor` 跳过/失败分支一致；采用字段级引用计数，无需按规则分组，故未新增未使用字段（见 §6 偏离说明） |
| F1.2 一次紧凑读取 + Q1/Q2/Q3 | 完成 | `prepareGraph`：全跳过仍全字段读取+校验；裁剪前按坐标可用性过滤缺失字段；跨版本回退原 `prepare` |
| F1.3 懒 normalize 与释放 | 完成 | `LazyGraphDataScope.variablesFor` 节点内去重引用、`remainingUses` 归零即释放；同字段共享同一 `SignalSeries` |
| F1.4 时间范围 | 完成 | §3.4 + §3.3 `start/end` 一致 |
| F1.5 组装后释放引用 | 完成（代码路径核查） | `GraphGenerationContext` 不再持有 `PreparedJudgementData`；`GraphNodeProcessor` 在 `assembleStorageRequest` 后调用 `store`，节点变量列表随局部 `renderContext` 生命周期结束；无额外持有引用 |
| F2.1 共用抽样配置 | 完成 | `GraphRenderRequestAssembler` 注入 `ChartSeriesSampler`，使用 `maxTotalPoints()`/`perSeriesCap()`；`SeriesSamplePlan` 共用桶计划 |
| F2.2 两遍流式统计 | 完成 | 变量曲线有限过滤统计；差值不过滤非有限值；`yRange` 抽样前全量 + 等值 ±1/空值 0,1 保持 |
| F2.3 抽样/物化/幂等 | 完成 | §3.5 + frozen PNG；`ChartRenderService.renderChart()` 保留兜底 `sample()` |
| F2.4 差值流式化 | 完成 | `DifferenceSeriesPlan` + `MultiChannelAlignment.forEachAlignedFrame`；溢出预检/异常消息保持 |
| F2.5 兜底抽样保留 | 完成 | `ChartRenderService` 未移除 `chartSeriesSampler.sample(chartData)` |
| F2.6 方案 A 验证矩阵 | 部分 | 冻结任务覆盖 VARIABLES/COMPARISON_WITHOUT_DIFFERENCE 多种节点+抽样/不抽样+PNG；单测覆盖 COMPARISON_WITH_DIFFERENCE/offset/DIFFERENCE 模式/非有限值；其余模式与失败节点矩阵未全自动执行（§6） |
| F3.1 列式类型与视图 | 完成 | §2.1、§3.5 |
| F3.2 标准化/数据准备改接 | 完成 | `SignalSampleColumns`/`JudgementSampleCollector`/`JudgementDataPreparationService` |
| F3.3 `KeywordVariable` 改持 `SignalSeries` | 完成（解码器无需包装） | 保留 `List<SignalPoint>` 测试重载；生产无 `getPoints()`；解码点不进执行器，`PointListSeries` 仅测试/旧列表边界 |
| F3.4 工具与聚合等价 | 完成 | §3.2 6/6 字节一致 + `WindowEvidenceTest`/`SignalSeriesViewsTest` |
| F3.5 编译器驱动迁移执行器 | 完成 | 全模块编译通过、全量 238 测试通过、冻结任务规则结果逐字节一致 |
| F3.6 组装器接列式 | 完成 | `GraphRenderRequestAssembler` 已合并 F2 流式实现 |
| F4.1 多通道流式 | 完成 | `MultiChannelAlignment`、`MultiChannelAssertionEvaluator` 不再构造全量帧列表；重复时间戳容差路径保持旧“命中优先、时间戳稳定排序”归并顺序 |
| F4.2 CPU 热点实测 | 未完成严格基准 | 探针观测规则判读耗时多数下降（中/大任务约 -12%~-49%，小任务 -28%），但为单次样本；Q5 正式基准留用户复测 |
| F4.3 不做窄类型压缩 | 遵守 | 值列全程 `double[]` |
| F5.1 等价性/差分单测 | 完成（覆盖矩阵按新增测试范围） | §3.5 |
| F5.2 现有后端测试全绿 | 完成 | 249 项测试：248 通过 / 1 既有跳过 / 0 失败（§3.1） |
| F5.3 3 冻结任务真实回归 | 完成（探针范围；未写库） | 判读 6/6 字节一致；图 15/15 JSON/PNG 一致（§3.2/§3.3） |
| F5.4 内存/CPU 探针 | 完成观测 | §3.2/§3.3 数据；未单独复现设计估算的“153.7 MiB→52 MiB”数值（见 §6） |
| F5.5 人工眼验报告/图生成端到端 | **留给用户** | 需前端/报告页面实际展示确认，无新增错误弹窗/日志异常 |
| F5.6 提交整理 | **按要求未提交** | 后端与 docs 均保持未提交状态 |

---

## 5. 内存收益摘要

1. **图生成 loader 阶段存活堆**：三个冻结任务分别下降 **10.1% / 24.6% / 15.0%**；原因是整模板 `PreparedJudgementData` 不再常驻，只读取可绘图节点字段紧凑列，且节点组装时按引用计数懒标准化并在最后一次使用后释放。
2. **规则判读阶段累计分配**：大任务 **-19.6%**、中任务 **-31.9%**，峰值堆分别下降 **10.1% / 21.3%**；原因是标准化序列由每点 `SignalPoint` 对象改为 `long[]`+`double[]` 列式 + 只读视图，窗口/匹配/统计路径避免反复复制与排序。
3. **组装阶段峰值**：冻结任务中 `VARIABLES`/对比图均走流式统计 + 提前抽样，15 个节点 JSON 与 PNG 和基线完全一致；`COMPARISON_WITH_DIFFERENCE` 由新增单测验证不会物化整帧 `List<List<SignalPoint>>` 和全量 `double[]`。

---

## 6. 偏离、未自动执行项与留给用户的事项

### 6.1 实现偏离/说明

1. **未新增 `GraphGenerationCandidate.ruleId`**：原分析设想按规则分组释放数据作用域；实际实现为字段级引用计数懒标准化与释放（最后一次节点使用后立即释放），无需按规则分组，因此未引入未使用字段，行为与内存目标一致。
2. **未修改 `StageAnalysisResultDecoder`**：核查其输出仅作为结果反序列化展示对象消费，不进入判读 `KeywordVariable`/执行器；按 Q4“生产禁止懒适配”保持原样，未包装 `PointListSeries`。
3. **F1.5 释放验证方式**：通过代码路径核查（`GraphGenerationContext` 去 `PreparedJudgementData`、`GraphNodeProcessor` 局部 `GraphRenderContext` 生命周期、`LazyGraphDataScope` 用完移除 `sharedPoints`），未做 JVM 引用链 heap dump 级断言。
4. 验证过程中修正两处边界：
   - `MultiChannelAssertionEvaluator.differenceInRange` 容忍短时违例时，合并顺序改为按通道 0 原始时间戳稳定归并、时间戳相同命中在前，严格复刻旧 `matched + violated` 拼接后稳定排序行为；
   - `ColumnarSignalSeries.allFinite` 在构造时按值列计算，避免非有限值输入被误判为全有限。

### 6.2 未自动执行/留给用户

| 项 | 原因/建议 |
|---|---|
| 前端、报告页面、桌面端人工眼验（F5.5） | 本仓仅后端与 docs 改动，无前端/Node 渲染逻辑改动；需启动应用实际打开报告/图生成结果确认展示与无异常日志 |
| Q5 严格 CPU 基准（F4.2） | 探针单次耗时波动大且非 JMH 级；建议在目标机器上用固定数据集多次采样对比旧/新版本；当前规则判读样本未见劣化，图 loader 单次耗时波动需复测 |
| F2.6/F0.3 全量错误矩阵 | 全跳过、空数据、映射错误、跨版本 ICD、非法配置/merge/redundancy/failureOnly 等分支已按代码与 analysis §6.4 对齐，但未逐条在真实 DB/S3 上做失败注入；可后续补自动化或手工用例 |
| `DifferenceMode` 全模式与 4 通道坐标、无对齐帧异常消息 | 新增单测覆盖 `DIFFERENCE` 模式；其余模式复用相同 `MultiChannelAlignment.calculateDifferenceByMode` 分支且旧公式已逐项对照，但未逐模式写独立断言，可补测 |
| 真实 `StaticGraphStorageService.store` 写库/图 `graphId` 与失败登记对比（F5.3 残余） | 探针调用真实 loader/assembler/renderer 并渲染 PNG，但未写入 DB/S3；冻结任务 15 节点全部成功，无失败登记样本；端到端存储可在测试环境用人工任务验证 |
| 153.7 MiB → 52 MiB 估算值复现 | 实际探针以 `GRAPH_LOAD` 存活堆和判读累计分配/峰值为准，未单独做 339 万点标准化序列单对象 heap 测量 |
| Git 提交（F5.6） | 用户明确“先不提交”，后端与 docs 的未提交改动均保留在工作区 |

---

## 7. 复现命令与探针位置

以下探针与日志当前位于本机临时目录，未纳入仓库：

```powershell
# 后端全量测试
cd backend/flight-platform-backend
mvn -o -pl flight-platform-app -am test "-Dsurefire.failIfNoSpecifiedTests=false" "-Dspring.data.redis.port=6379"

# 冻结任务判读回归（探针位于 C:\Users\sheng\AppData\Local\Temp\task033-final-verify）
python run.py final finaljudge judge 1
# 输出：final-finaljudge.log / finaljudge-judge-<task>-<phase>.json
# 基线：f0-f0base.log / f0base-judge-<task>-<phase>.json

# 冻结任务图生成回归（探针位于 C:\Users\sheng\AppData\Local\Temp\task035-verify）
python run_graph.py finalgraph finalGraph true 1536
# 输出：graph-finalgraph-finalGraph.log
# 基线：graph-f0b-f0bbase.log

# 时间范围口径（改动前 F0.4）
# C:\Users\sheng\AppData\Local\Temp\task035-verify\range-f0.log
```

**结论**：自动可执行验证项全部通过：判读结果 6/6 字节一致、图生成 15/15 JSON/PNG 一致、全量 249 项测试（248 通过、1 既有跳过、0 失败）、图 loader 存活堆下降 10.1%~24.6%、规则判读累计分配下降 19.6%~31.9%。人工眼验、严格 CPU 基准及未覆盖失败注入矩阵已按降级口径留待用户确认；改动未提交。
