# task-03.3 现场 Java 内存暴涨根因分析

**分析日期**：2026-12-17
**分析范围**：仅静态代码核查与本地样例推算；未连接现场环境，未修改代码。

---

## 1. 结论摘要

现场「只执行少量任务，Java 内存就超过 60 GB 并崩溃」不是单点内存泄漏，而是**一条早已存在的全量读取路径缺少任何预算/边界保护**，被 task-03.2 与 task-03.1 的改动放大到现场数据规模后集中爆发。

按置信度排序：

| 级别 | 结论 | 关键证据 |
|---|---|---|
| **P0（高）** | **判读输入预算完全失效**：`flight.judgement.max-input-rows` / `max-input-values` 两个配置项只声明未使用；采样收集器逐行 `new SignalPoint`，没有任何行数/值点数检查 | `JudgementRuntimeProperties.java:20-39`；`JudgementSampleCollector.java:55-97`；`a049acee` 将 `checkBatchBudget` 注释并移除 `ScopedJudgementDataProvider` 预检 |
| **P0（高）** | **读取层丢弃时间范围与行数上限**：`FIELD_READ_SQL` 只有 `data_id` + `pack_name` 条件，无 `milli_sec` 过滤、无 `LIMIT`；`readFields` 把整包物化为数组后才回调；`readFieldsForJudgement` 直接忽略 `maxRows`；`maxReturnPoints` 在 `readFields` 路径不生效 | `ClickHouseFlightDataQueryAdapter.java:35-44, 67-110, 115-166, 182-226`；`DefaultFlightDataAccessService.java:496-516, 607-639, 786-796, 814-838` |
| **P0（高）** | **异步任务整模板一次性准备**：阶段分析、规则判读、报告图生成都调用 `prepare(model.getDataRequirements(), snapshot, ...)`，一次把整个模板所有字段的 `SignalPoint` 序列装入内存并常驻 | `TaskPhaseExecutor.java:119, 140-143`；`GraphGenerationTaskLoader.java:87-89`；`GraphGenerationContext.java:25`；`GraphGenerationService.java:62-70` |
| **P1（中高）** | **task-03.2 扩大命中字段数**：跨 ICD 映射从名称匹配改为字节/位/位宽匹配，原先未命中（导致映射失败、字段不参与读取）的字段大量命中，直接放大「行数 × 字段数」 | `DefaultFlightDataAccessService.java:126-264`；对比 `0012f405^` 的旧名称匹配逻辑 |
| **P1（中）** | **task-03.1 路径的额外副本与二次物化**：打包读取仍整包分配；`preserve` 为每个异常字段再分配全量 `double[]` + `BitSet`；`getValuesByFieldId()` 每次重建全部 lane 的 `double[]`；`GraphQueryService` 保留整批 `batches` 并复制 `PackedGraphData`；报告路径逐节点把全部点打成 `List<double[]>` 后才降采样 | `PackedColumns.java:27-39`；`FlightFieldBatch.java:35-45`；`GraphQueryService.java:87-105`；`PackedGraphData.java:23-31`；`GraphRenderRequestAssembler.java:83-88`；`ChartRenderService.java:46` |
| **P1（中）** | **交互绘图链路多份复制与逐点装箱**：`GraphPoint` 的 `Long packIndex`/`Double` 装箱（约 90~110 B/点）；`FlightDataGraphDataAligner` 先全量 `sorted()`，再为每个点 `copyWithTimestamp` 或补位 `new GraphPoint`，且对齐发生在抽样之前（默认上限 20 万点/曲线）；`GraphSeriesVO` 再逐点 `BigDecimal`+`Integer` 并做 8 份列表副本（响应组装峰值约 200~250 B/点） | `GraphPoint.java:13-39`；`FlightDataGraphDataConverter.java:41-51, 76-86`；`FlightDataGraphDataAligner.java:55-149`；`GraphQueryService.java:180-202`；`GraphSeriesVO.java:35-55`；`GraphQueryProperties.java:20` |
| **P1（独立问题）** | **已发出的整包查询不响应租约失效/超时**：读取层（`DefaultFlightDataAccessService`、`ClickHouseFlightDataQueryAdapter`）不持有 `ExecutionControl`，普通/打包分支都先在 JDBC 循环读完整包并构建数组，交给 `JudgementSampleCollector` 时才检查；期间任务失效仍继续查询、解码与分配内存 | 见 §9；`ClickHouseFlightDataQueryAdapter.java:68-226`；`DefaultFlightDataAccessService.java:607-638`；`JudgementSampleCollector.java:64-66`；`TaskWorker.java:89-114` |
| **P2（已核查）** | **未发现经典资源泄漏**：无无界静态缓存；ThreadLocal/线程池/JDBC/S3/HTTP/Playwright 均正常释放。内存阶梯上涨来自单次任务多份大对象并存推高 committed 堆、GC 后不归还 OS（无 `-Xmx` 时默认上限 25% 物理内存）。次要风险：`RestTemplate` 无超时、`PageHelper.startPage` 缺 finally 清理、报告整文件 `byte[]` 与图片 base64、结果 JSON 压缩/缓存多份副本、遗留 `FlightDataSample` 路径 | 见 §8.1；`RenderConfig.java:17-20`；`ReportImageResolver.java:68-99`；`S3ObjectStorageAdapter.java:52-62`；`EngineResultGzip.java:20-39`；`TaskResultCacheService.java:52-63` |
| **P2（待核实）** | JVM 启动参数未限堆（默认 `MaxRAMPercentage=25%`，大内存机器堆上限可达数十 GB，进程先涨到 60 GB 再 OOM/崩溃）；交互绘图与判读线程并发；ClickHouse JDBC 缓冲；Node 渲染服务自身内存；非堆内存（Playwright Chromium 子进程等） | 仓库无 `-Xmx`；`application.yml:243-253, 334` |

**一句话解释**：现场每个任务把「整包全部行 × 整模板全部已映射字段」展开成对象常驻堆中，且预算检查被移除，单任务 live set 即可达数十 GB；JVM 默认堆上限足够大时表现为内存涨到 60 GB 后崩溃。task-03.2 让「字段数」从少量命中变成几乎全模板命中，task-03.1 让打包/绘图/报告链路同样整包物化并叠加副本，因此问题在两次修改后集中暴露。补充核查未发现经典内存泄漏；除读取路径外，交互绘图链路的多份复制与数据实体的装箱字段是主要峰值来源，列式数组/原始类型化可降低常驻占用与峰值（§8）。

---

## 2. 时间线与改动关系

| 提交 | 日期 | 内容 | 与本次问题的关系 |
|---|---|---|---|
| `a049acee` | 2026-11-26 | 「sql 读取优化」：新增 `FIELD_READ_SQL` / `readPackFields` / `readPacked` 底座（当时未打包），`read` 改为 `readFields` 整包批次，删除流式 `reader.read` + 判读预算检查 | **埋下根因**：时间范围、行数上限、判读预算全部丢失 |
| `0012f405` | 2026-12-15 | task-03.2 跨 ICD 按报文字节偏移映射 | **放大触发**：映射命中率提高，`coordinates` 数量级上升 |
| `3e45a68a` | 2026-12-16 | fix-63 跨 ICD 组合域坐标校验 | 基线，不单独引入内存放大 |
| `0f868ee9` | 2026-12-17 | task-03.1 Group 多位子字段打包与三链路优化 | **放大触发**：开启打包路径后整包物化 + 副本 + 判读展开 |
| 前端 `81ae638` | 2026-12-17 | 前端按位段恢复与开关 | 仅影响协议与显示，不改变 Java 侧内存量级 |

---

## 3. 证据链（逐层）

### 3.1 读取层：整包物化，时间窗 / LIMIT / maxRows 全部失效

**1）SQL 本身无时间过滤、无 LIMIT**

`ClickHouseFlightDataQueryAdapter.java:35-44`：

```sql
SELECT milli_sec,
       pack_index,
       toInt32(coalesce(length(pack_value), 0)),
       %s
FROM %s.%s
WHERE data_id = ?
  AND pack_name = ?
ORDER BY pack_index
```

- `readFields` 的普通分支（`:94-109`）与打包分支（`:72-93`）都复用这条 SQL。
- `validate()`（`:330-364`）检查了 `startMillis/endMillis` 必须同时提供、左小右大、跨度不超限，但 **`buildFieldReadSql()`（`:168-177`）与 `readPacked` 的 SQL 从未把 `startMillis/endMillis` 绑定进 WHERE**。
- 作为对照，流式路径 `readPackRows()`（`:252-268`）仍调用 `mapper.selectPackRows`，其 SQL（`ClickHouseFlightDataQueryMapper.xml:34-45`）包含 `AND milli_sec >= #{startMillis}` / `AND milli_sec < #{endMillis}` 与 `LIMIT` 参数，`consumeRow()`（`:280-288`）按 `maxPoints` 抛 `ROW_LIMIT_EXCEEDED`。也就是说旧的边界保护代码还在，但主链路已不再走它。

**2）整包进内存后才交付回调**

- `readPackFields()`（`:182-226`）：`long[] times`、`long[] indexes`、`double[fields.size()][capacity]`，按 `capacity` 翻倍扩容（初始 16，`:228-233`），读完 `ResultSet` 全部行才通过 `consumer.accept(batch)` 交付（`:97-106`）。
- `readPacked()`（`:115-166`）：初始 `capacity=4096`（`:118`），持续扩容 `times`（8B/行）、`indexes`（8B/行）、`PackedColumns.words`（4B/行/字）、`direct`（8B/行/字段），异常行还会触发 `PackedColumns.preserve`（见 3.5）。
- 单次读取内存 ≈ 行数 ×（16 + 8×字段数 或 16+4×字数+8×直读字段数），再加上下游消费侧对象。

**3）`readFieldsForJudgement` 忽略 maxRows**

`DefaultFlightDataAccessService.java:786-796`：

```java
public FlightDataReadSummary readForJudgement(... int maxRows, ...) {
    return readFieldsForJudgement(snapshot, range, maxRows, handler::handleFields);
}
public FlightDataReadSummary readFieldsForJudgement(... int maxRows, Consumer<FlightFieldBatch> handler) {
    return readFields(snapshot, range, handler);   // maxRows 完全未使用
}
```

**4）`maxReturnPoints` 在 `readFields` 路径失效**

`DefaultFlightDataAccessService.readFields`（`:496-516`）创建 `new MutableSummary()`，而 `MutableSummary`（`:814-838`）已没有 `maxRows` 字段；`acceptPoint` 注释（`:679`）仍写「行数上限由适配层（LIMIT maxPoints+1 探测）统一拦截」，但 `readFields` 并没有 LIMIT。`application.yml:307` / `application-prod.yml:24` 的 `max-return-points`（200 万 / 1000 万）在此路径形同虚设。

**5）历史对照（已由 git 核实）**

`a049acee` 的 diff 显示：
- `DefaultFlightDataAccessService.readPack` 由 `reader.read(query, deliver)`（流式 + `remaining` 额度 + `LIMIT maxPoints+1`）改为 `reader.readFields(query, batch -> ...)`；
- `MutableSummary` 由 `new MutableSummary(properties.getMaxReturnPoints())` 改为无参构造；
- `readForJudgement` 的 `maxRows` 校验入口被删除，改为直接委托 `readFields`。

### 3.2 判读输入预算失效

`JudgementRuntimeProperties.java:20-39` 声明并注释：

- `maxInputRows = 10_000_000`：单个 CONDITION 行数上限，「超限终止判读，不截断数据」；
- `maxInputValues = 10_000_000`：值点数上限，「超限终止判读，不降采样」。

但对整个 `flight-platform-app/src` 全量检索 `maxInputRows` / `maxInputValues`，**只有配置类这两行声明命中，没有任何使用点**。

`JudgementSampleCollector.java`：
- `handleFields`（`:55-73`）对每个字段、每行调用 `appendValue`；
- `appendValue`（`:89-97`）仅做质量统计，有效值就 `pointsByFieldId.get(fieldId).add(new SignalPoint(timestamp, value))`（`:95`），**没有任何行数/值点数检查**；
- `normalizeAndDrain`（`:104-115`）逐字段调用 `SignalSeriesNormalizer.normalizeOwned`。

`a049acee` 的 diff 显示：
- `JudgementSampleCollector.checkBatchBudget` 内两行预算判断被**注释掉**（`// if (rows > properties.getMaxInputRows() - inputRows)` / `// if (values > properties.getMaxInputValues() - inputValues)`），其余计数被删，类注释从「在追加每批数据前检查输入预算」改成不再提及；
- `ScopedJudgementDataProvider.load()` 中基于 pack 摘要的 `JudgementResourceLimitException` 预检被整段删除；
- `JudgementDataPreparationService.readPoints()` 删除了根据 `judgement` 标志选择 `readForJudgement(...)` 的分支，统一走 `read(...)`。

而 `JudgementDataPreparationService` 类注释（`:27-29`）与 `readPoints` 注释（`:296, :305`）仍声称「两种路径都在批次回调中检查行数和值点数预算」「超预算抛 `JudgementResourceLimitException`」——**注释与实现已脱节**，说明这是 `a049acee` 重构时遗留的缺口。

### 3.3 整模板一次性准备 + 逐点对象化 + 标准化副本

**整模板一次性加载点**：

- `TaskPhaseExecutor.analyzeStages`（`:103-127`），`:119`：`dataPreparation.prepare(requirements, input.getFlightDataSnapshot(), control)`，`requirements` 为 `model.getDataRequirements()`（全模板）；
- `TaskPhaseExecutor.judgeRules`（`:137-157`），`:140-143`：同样 `model.getDataRequirements()`；
- `GraphGenerationTaskLoader.load`（`:55-102`），`:87-89`：同样全模板 `prepare`，且返回值 `PreparedJudgementData` 放进 `GraphGenerationContext.preparedData`（`GraphGenerationContext.java:25`），在 `GraphGenerationService.generate`（`:62-70`）遍历所有候选节点期间**全程持有**；
- 同步判读走 `SynchronousJudgementService`（`:137, :167`）→ `createProvider` → `ScopedJudgementDataProvider.load`（`:42-74`）按 CONDITION 加载（相对轻），但每个单元内部仍走 3.1 的整包读取且无预算。

**对象体积与副本**：

- `prepared` 中每个合格 `(行, 字段)` 对应一个 `SignalPoint`：字段为 `Long beat`（引用）、`long timestampMillis`、`double value`、`long segmentId`（`SignalPoint.java:13-29`）；64 位压缩指针（堆 < 32 GB）下对象约 40 B，堆 > 32 GB 关闭压缩指针时约 48 B；
- `SignalSeriesNormalizer.normalizeOwned`（`:28-50`）第 46 行对每个点 `new SignalPoint(beat, timestamp, value, segment)`，`beat` 为 `long` 形参、构造器形参为 `Long`（`SignalPoint.java:51-62`），**每个点额外装箱一个 `Long`（约 24 B）**；
- 第 49 行 `List.copyOf(sorted)` 再复制一份引用数组；归一化期间新旧 `SignalPoint` 短暂共存，GC 压力叠加；
- 稳定归一化后单点常驻约 40/48 + 24 + 4~8（列表槽位）≈ **68~80 B**，标准化过程峰值更高。

**量级估算**（`采样点数 = 行数 × 本次 prepare 的字段数`，仅对象本身，不含读取批次数组、规则执行中间结果）：

| 行数 | 字段数 | 采样点数 | 归一化后常驻估算 |
|---:|---:|---:|---:|
| 141,439（本地样例） | 32 | 4.5 M | ≈ 0.3 GB |
| 1,000,000 | 100 | 100 M | ≈ 7 GB |
| 2,000,000 | 200 | 400 M | ≈ 28 GB（峰值含读取批次与标准化新旧点可超 40 GB） |
| 5,000,000 | 200 | 1,000 M | ≈ 70 GB |

> 说明：`max-variables` 为单次读取 200（`FlightDataQueryProperties.java:18`、`application.yml:305`），但 `prepare` 会按 pack 依次读取并汇总到同一个 `collector`，总字段数不受 200 限制；现场 `pack` 行数与模板字段数需按第 5 节取证确认。

### 3.4 绘图 / 报告链路

- `GraphGenerationService.generate`（`:62-70`）遍历每个候选节点时都持有 `context.preparedData`（全模板 `SignalPoint`）；
- `GraphNodeProcessor.assembleStorageRequest`（`:135-155`）为每个节点构造 `ChartRenderRequest`；
- `GraphRenderRequestAssembler.series`（`:83-88`）把每个节点的**每一个点**转成 `new double[]{timestamp, value}` 的 `List<double[]>`（每条曲线 `Stream...toList()` 全量物化），`yRange`（`:73-81`）再次全量遍历；
- 降采样 `chartSeriesSampler.sample(chartData)` 发生在 `ChartRenderService.renderChart`（`:46`），**在完整请求构造之后**；`ChartSeriesSampler` 默认 `maxPointsPerSeries=50000`、`maxTotalPoints=200000`（`:26-31`），对内存只降低了最终 Node 载荷，没降低构造阶段峰值；
- task-03.1 新增：`GraphGenerationTaskLoader`（`:98-100`）把 `packingMembers` 写入上下文，`GraphNodeProcessor`（`:145-150`）设置 `packingWidths`，`ChartRenderService`（`:51-54`）在 Node 声明 `X-Group-Packing: 1` 时改发 `PackedChartPayload`；`PackedChartPayload.encode` 会再按 `rows` 分配 `times`（double[]）+ `words`（int[][]）副本。它降低了网络载荷，但**没有减少 Java 侧在 `assemble` / `sample` 之前的全量点数组物化**。

### 3.5 task-03.1 打包路径的直接内存开销

- `readPacked`（`ClickHouseFlightDataQueryAdapter.java:115-166`）：
  - 整包分配 `times`、`indexes`、`words[w][capacity]`、`direct` 列；
  - 逐行 `rs.getString(col++)` 读取每字的原始十六进制串（仅异常行非空，但驱动层逐行创建 String 对象）；
- `PackedColumns.preserve`（`PackedColumns.java:32-39`）：只要该字出现任意一个非法值（bool 仅接受位模式 0/1；enum 要求有限、≥0、≤mask、整数、非负零），就为这个 lane `new double[words[0].length]` + `new BitSet()`；`resize`（`:27-30`）每次扩容再复制全部异常数组。若现场数据大量越界/非整数/负零，异常列数量 ≈ 字段数，行数大时与旧路径的全量 `double[][]` 等价；
- `FlightFieldBatch.getValuesByFieldId()`（`FlightFieldBatch.java:35-45`）：packed 批次上**每次调用**都会为所有 lane 重新分配 `double[rowCount]` 并逐行解包；`toSampleBatch()`（`:110-122`）也会触发；
- `GraphQueryService.query`（`GraphQueryService.java:87-105`）：
  - 新分支判定只看 `acceptPackedV1 && snapshot.isPackingEnabled() && 单 pack`，**没有检查 `snapshot.getPackingMembers()` 非空或是否真的产生了打包字**；
  - `batches::add`（`:89-90`）把整包批次存进列表，`PackedGraphData.from`（`PackedGraphData.java:11-33`）会再复制 `timestamps`→`double[]`、`counts`→`int[]`、`words`→`int[][]`；
  - 走不到 `packedV1` 时（例如同版本直读快照 `packingMembers` 为空但个人开关为开，或混合直接列/存在异常值），`batches.forEach(collector::handleFields)`（`:102`）→ `FlightDataGraphDataConverter.Collector.handleFields` 调 `getValuesByFieldId()`，把全部 lane 再摊平成 `double[]` 后构造 `GraphPoint`，并与仍存活的 `batches` 并存；
  - `toResponse`（`:180-201`）再为每个点创建 `BigDecimal` + `Integer` + `Double` + `Double` 四个平行列表，峰值进一步放大。
- `GraphFlightDataResolver.withDiagnostics`（`:181-184`）：
  ```java
  boolean enabled = packingPreferences != null && packingPreferences.forNewRead();
  var readSnapshot = snapshot.isPackingEnabled() == enabled
          ? snapshot : snapshot.withPacking(snapshot.getPackingMembers(), enabled);
  ```
  对**冻结任务快照**（来自 `frozenData(taskId)`，`:91-102`）也按当前登录用户偏好覆盖 `packingEnabled`，与 task-03.1 规格中「任务创建时固定本轮策略直至报告结束」不一致（行为缺陷，非内存主因，但会让旧快照意外切入新分支）。
- `TaskInputPreparationService.prepare`（`:33-43`）在人工提交任务时按个人偏好设置 `packingEnabled`。

### 3.6 task-03.2 的放大作用

对比 `0012f405^` 的 `resolveJudgement` 与当前版本（`DefaultFlightDataAccessService.java:126-264`）：

- 旧逻辑按 `（blockName，messageId，fieldName）` 分组匹配，且 `matches.get(0)` 直接取第一条；只要现场 ICD 字段名与飞参参数名不一致或 block 名缺失，就写入 `errors`，字段不进入 `coordinates`，下游 `readPoints` 不读取该字段；映射错误还会生成条件节点级 `problems`，可能使整条判读单元提前失败、根本不触发大规模读取；
- 新逻辑按 `messageId + targetByte + bitOffset` 匹配，并以 `bitLength` 消歧（`:208-239`），不再依赖变量名。原先未命中的字段如今大量进入 `coordinates`，并在 `:253-261` 为每个符合条件的子字段生成 `PackingMember`；
- 结果：同一个模板、同一个现场架次，进入 `prepare` 的字段数可能从「少量/零」跃升到「整模板」，内存随字段数线性放大。**这解释了「为什么是这次修改后爆发」**。

另外，`resolveJudgement` 新增的祖先链遍历（`:164-172`）与 `catalog.judgementRoutes`（`:160-162`）只处理元数据，量级有限，不是内存主因。

### 3.7 其他待现场核实的因素

- **JVM 堆上限**：仓库内无 `-Xmx` / `JAVA_OPTS` 配置；若现场启动脚本未设置，JVM 默认最大堆为物理内存的 1/4，大内存服务器上可达 60 GB+，与「涨到 60 GB 后崩溃」的现象一致（实际是堆持续扩张直到 OOM 或触发 OOM Killer）。
- **并发叠加**：`flight.judgement.max-concurrent-executions` 默认 1（`JudgementRuntimeProperties.java:48`），但 `flight.kafka.inbox.judgement-concurrency: 2`（`application.yml:334`）；交互绘图 `GraphQueryService` 不经过判读闸门，可能同时有多个大查询与判读任务并行。
- **Native 还是 Heap**：需现场 `jcmd`/`GC.heap_info`/`jmap` 区分；ClickHouse JDBC 驱动若整包缓冲结果，会进一步抬高峰值。
- **Node 渲染服务**：Web 文档风险登记曾记录过 page 泄漏，当前 `node-renderer/src/services/chartRenderer.js` 已改为 try 外声明 page 并关闭；该进程不是 Java 进程，但需同时确认 Node 侧内存是否上涨以排除混淆。

---

## 4. 为什么是「这两次修改」后暴露

1. 单看本地样本（141,439 行 × 32 字段 = 4.5 M 个点 ≈ 0.3 GB），全量读取与无预算的问题不易触发 OOM，因此 task-03.1 本地验收只记录了耗时与结果体积（未测 JVM 峰值，见 task-03.1 issue「JVM 峰值尚未测量」）。
2. task-03.2 上线后，跨 ICD 匹配从「名称匹配易失败」变成「按字节位置基本都能命中」，单任务实际读取字段数激增，把 3.3 节的 `行数 × 字段数` 直接放大到现场量级；
3. task-03.1 让 Group 打包/绘图/报告路径也进入读取层，并在绘图/报告中引入额外副本，与 3.1/3.2/3.4 节所述既有缺口叠加；
4. 由于 3.1/3.2 两条路径**都没有出现异常退出**，任务会“正常”运行并持续分配，直到堆被打满导致 JVM 崩溃/被杀。

---

## 5. 现场取证清单（用于坐实上述判断）

1. **JVM 与进程**（在任务执行前后各取一次）：
   - `jcmd <pid> VM.flags`（确认 `-Xmx`/`MaxRAMPercentage`）
   - `jcmd <pid> GC.heap_info`
   - `jmap -histo:live <pid> | head -40`，重点关注 `[D`、`[I`、`[J`、`SignalPoint`、`Long`、`ArrayList`、`LinkedHashMap$Node`、`BigDecimal`
   - 必要时 `jmap -dump:format=b,file=java-heap.hprof <pid>`（先确认磁盘余量；只在离线分析使用）
2. **GC 日志**：确认是堆 OOM 还是容器 OOM Kill。
3. **后端日志关键字**（均为现有代码已有日志）：
   - `飞参读取 dataId=`（`DefaultFlightDataAccessService.java:506`）：查看 `groupPacking`、`members` 数量；
   - `read fields points length =`（同文件 `:513`）：**每次读取的实际采样行数**；
   - `Group PACKED pack=... fields=... words=... direct=... rows=...`（`ClickHouseFlightDataQueryAdapter.java:87-88`）：确认打包路径是否命中、行数规模；
   - `readFields: pack=..., rowsRead=...`（同文件 `:109`）：普通路径读取行数；
   - `Group LEGACY`（同文件 `:92`）与 `Group 优化读取失败`（同文件 `:83`）。
4. **业务侧数据**：触发崩溃的任务类型（同步判读 / 异步任务 / 报告 / 交互绘图）、模板字段数、该飞参数据 `data_id` 对应 pack 的总行数、是否勾选「Group 域读取优化」。
5. **并发情况**：当时是否有多个任务/绘图请求同时执行；是否出现任务超时后重复领取/重试（`task-timeout: 10m`）。

---

## 6. 修复候选（待用户确认后实施）

> 本阶段不改代码。以下为候选方案，按优先级排列：

- **R1 恢复读取层边界（P0）**：
  - `FIELD_READ_SQL` 增加可选时间条件 `AND milli_sec >= ? AND milli_sec < ?`（无范围时不拼），并在 SQL 中增加可配置上限（或读取前先 `summarize` 行数并拒绝超限）；
  - `readFields` / `readPacked` 需要按 `maxReturnPoints` / `maxRows` 做上限保护，超限抛 `ROW_LIMIT_EXCEEDED`（恢复旧语义），同时更新 `acceptPoint` 的过期注释。
- **R2 恢复判读预算（P0）**：
  - 在 `JudgementSampleCollector` 的批次追加前恢复 `maxInputRows` / `maxInputValues` 累加和检查；恢复 `ScopedJudgementDataProvider` 的摘要预检；恢复 `JudgementDataPreparationService.readPoints` 对 `judgement` 入口的区分（或等价预算参数）；
  - 同步修正类注释与配置注释，避免再次脱节。
- **R3 降低峰值 live set（P0/P1）**：
  - 异步任务 `TaskPhaseExecutor` / `GraphGenerationTaskLoader` 改为按阶段/单元/字段分批准备，避免整模板 `PreparedJudgementData` 跨节点常驻；报告图生成按节点或少量字段分页准备；
  - `SignalSeriesNormalizer.normalizeOwned` 避免为每个点新建对象和装箱 `beat`（可延迟拍数或在原对象上处理）；
  - `GraphRenderRequestAssembler` 在构造 `double[]` 前/过程中抽样，或采用流式写入，避免先全量物化再降采样。
- **R4 打包与绘图路径收敛（P1）**：
  - `GraphQueryService` 新分支判定补充 `!snapshot.getPackingMembers().isEmpty()` 等条件；及时释放 `batches`；避免 `PackedGraphData.from` 无谓复制（可考虑返回视图）；
  - `FlightFieldBatch.getValuesByFieldId()` 仅对真正请求的字段解包，或缓存解包结果；
  - `GraphFlightDataResolver.withDiagnostics` 不再按当前用户偏好覆盖冻结任务快照的 `packingEnabled`。
- **R5 运行期护栏与验证（P1）**：
  - 生产启动参数明确 `-Xmx` 与 OOM 诊断（如 `-XX:+HeapDumpOnOutOfMemoryError` 到独立目录，注意磁盘）；
  - 构建与现场同量级的「大行数 × 大字段数」样本做内存回归；回归 `ErrorCodeCatalogTest` 等契约测试与 task-03.1 的开关四态对照。
- **R6 交互绘图链路（P1，详见 §8.3）**：
  - `GraphPoint` 去 `Long packIndex` / `Double` 装箱，曲线改列式原始数组；`GraphSeriesVO` 改原始数组 + 自定义 Jackson 数字序列化，去掉逐点 `BigDecimal`/`Integer` 与 8 份列表副本；
  - `FlightDataGraphDataAligner` 去掉每曲线 `sorted()` 全量复制与逐点 `copyWithTimestamp`/占位对象，避免先全量对齐再抽样（默认 20 万点/曲线）；`GraphSeries` 构造器避免重复 `List.copyOf`。
- **R7 判读序列列式化（P1，详见 §8.2/§8.3，与 R3 合并）**：
  - `SignalPoint.beat` 改原始类型（`-1` 表示无拍）或整条序列改原始列数组（`long[]` 时间戳 + `double[]` 值 + `int[]` beat/segment）；
  - `SignalSeriesNormalizer` 原地标准化，去掉每点 `new SignalPoint`、`Long` 装箱与 `List.copyOf`；保持排序、拍数递增、5 秒断段与无效值过滤语义。
- **R8 资源与峰值护栏（P2，详见 §8.1/§8.3）**：
  - `RestTemplate` 补连接/读取超时；`PageHelper.startPage` 统一 finally 清理；
  - 报告下载/转换改流式并限制并发，避免整文件 `byte[]`、图片 base64、Playwright Chromium 并发叠加；结果文档避免压缩/缓存时的多份整串副本；确认无调用后删除 `FlightDataSample`/`openWriter`/`readIfPresent` 遗留路径。
- **R9 异步读取取消 / 超时中断（P1，详见 §9）**：
  - 读取层接入取消检查（每 pack 查询前/后、循环每固定行数、`summarize` 逐 pack），取消异常原样透传，不被包装成 ClickHouse 读取失败；
  - 配合 JDBC 查询超时 / ClickHouse `max_execution_time` / `Statement.cancel()` 等手段并实测，确保租约失效或超时后已发出的整包查询能提前退出。

---

## 7. 待确认问题

1. 现场崩溃时执行的是哪类任务（异步任务 / 同步判读 / 报告生成 / 交互绘图）？模板有多少字段、涉及几个 pack？
2. 现场该飞参数据每个 pack 大约多少行？`application-*.yml` 中的 `max-return-points` 实际取值？
3. 现场是否开启「Group 域读取优化」开关？崩溃前日志中 `Group PACKED` 与 `read fields points length` 分别是什么量级？
4. JVM 启动参数（`-Xmx` / 容器内存 limit）是多少？崩溃是 `OutOfMemoryError` 还是被系统/容器 OOM Killer 杀掉？
5. 是否同时在运行绘图/报告请求（`GraphQueryService` 不经过判读闸门）？

---

## 8. 补充分析：资源释放与实体字段类型（2026-12-17 追加）

### 8.1 资源释放 / 泄漏核查结论

逐项核查了静态集合、ThreadLocal、线程池、JDBC、S3、HTTP、Playwright、Redis 临时键，**没有发现会导致 60 GB 级持续增长的经典泄漏**：

| 检查项 | 结论 | 证据 |
|---|---|---|
| 无界静态缓存 / 静态集合 | 未发现。全仓 `static` 集合均为只读常量或 `Set.of/List.of` | `BusinessPermission.ALL`、`ConditionMessageFormatter` 等 |
| ThreadLocal 清理 | 正常 | `JudgementResultBudget.close()` 执行 `CURRENT.remove()`（`:153-156`）；`JudgementExecutionGate` 以 `held::remove` 清理（`:60, :105`）；`TraceIdProvider.TraceScope`、`JudgementExecutionGate.AutoCloseablePermit` 均 try-with-resources |
| 线程池 | 正常 | `TaskWorker` 每阶段新建心跳线程，`finally` 中 `heartbeat.shutdownNow()`（`:76-146`）；`InboxWorker.heartbeatExecutor` 为单例字段，`@PreDestroy` 关闭（`:53-57, :248`）；`scheduledJudgements` 在 `finally` 移除（`:95-113`） |
| JDBC | 正常 | `ClickHouseFlightDataQueryAdapter` 全部走 `JdbcTemplate.query`（自动关闭 Statement/ResultSet）；MyBatis 走 Spring 管理会话 |
| S3 / 流 / 压缩 | 正常 | S3 SDK 内部关闭响应流；`S3ClientProvider` `@PreDestroy close`；`LocalIcdXmlImportService`、`EngineResultGzip`、`PlaywrightHtmlToPdfConverter` 均 try-with-resources；`Playwright`、`Browser`、`Page` 全部在 try 括号内 |
| Redis 缓存 | 未启用泄漏 | `FlightDataSampleCache.openWriter` / `readIfPresent` 全仓**无调用方**；`Writer.close` 清理 staging 键，Redis 键均带 5 分钟 TTL；结果缓存 TTL 24h（Redis 侧非 Java 堆） |

因此「内存不断增长」的真实机制不是对象没释放，而是：**大对象图在单次请求 / 任务内多份并存 + 并发叠加，每次大任务都把堆已提交（committed）水位推高；GC 后 JVM 通常不把 committed 内存立即还给操作系统（且未设 `-Xmx` 时默认上限可达物理内存 25%），所以进程 RSS 呈阶梯上涨直至 60 GB / OOM。**

仍需注意的次要资源风险（单独不会造成 60 GB，但会放大峰值或拖住线程）：

1. **`RestTemplate` 无超时**：`RenderConfig` 直接 `new RestTemplate()`（`:17-20`），调用 Node 渲染无连接/读取超时；渲染卡住时请求线程、整份 `ChartRenderRequest`（含全部点位数组）、响应 `base64` 字符串长期驻留。
2. **`PageHelper.startPage` 缺少 finally 清理**：`ReportController`、`IcdVersionController`、`FlightDataController` 等多处在 `startPage` 后若在查询前抛异常，`Page` ThreadLocal 会残留在线程上（对象小，但会污染后续分页）。
3. **遗留 `FlightDataSample` 路径**：`Map<Long, Double>` × 2 / 行（`:16-22`），`toSampleBatch()`（`FlightFieldBatch:110-122`）会为每行构造两个 `LinkedHashMap` 并装箱全部字段值；当前主干走 `FlightFieldBatch` 列式批次，需确认无调用回退后删除或改原始数组。
4. **报告链路整文件进出内存**：`S3ObjectStorageAdapter.get` 用 `getObjectAsBytes` 整对象读入 `byte[]`（`:52-62`）；`ReportDownloadController` 返回 `ResponseEntity<byte[]>`（`:96-111`）；`ReportImageResolver` 把每张图读成 `byte[]` 再转 base64 存进 `Map` 与 HTML（`:68-99`）；PDF 转换每次新起 `Playwright` + Chromium（`:45-53`，属于进程/非堆内存）。并发预览/下载时 HTML 字符串、图片字节、base64 字符串、PDF/DOCX `byte[]` 与浏览器进程叠加，是报告链路的瞬时峰值来源。
5. **结果文档多份副本**：`EngineResultGzip` 压缩/解压整份 JSON 字符串与 `byte[]`（`:20-39`）；`TaskResultCacheService.database` 读取整份 payload 字符串、计算哈希、序列化 `CachedResult`（内嵌同一个 JSON 字符串）再写 Redis（`:52-63`）。结果预算 `maxResultEntries` 只限制条目数（默认 100 万条）不限制字节数，证据点数组大时单份 JSON 可达数百 MB，提交、压缩、详情轮询会同时持有 2~4 份副本。

### 8.2 数据实体字段类型优化（按收益排序）

> **列式数组（SOA）说明与兼容性**：把 `List<SignalPoint>` 这类「每点一个对象」的序列拆成平行原始数组（如 `long[] timestamps` + `double[] values` + `int[] beats` + `int[] segmentIds`），下标 i 对应第 i 个采样点。节省来自去掉对象头、装箱对象（`Long`/`Double`/`Integer`）、列表引用槽位与 8 字节对齐填充，并消除标准化/对齐/响应组装中的多份副本；GC 只需扫描大数组、遍历更连续。**对外契约不变**：`GraphSeriesVO` 仍输出 4 个平行 JSON 数组（空位仍为 `null`），判读结果 JSON、数据库表、任务快照、Kafka 消息均不变。**内部语义须保真**：有效值过滤（`null`/`NaN`/无穷大不进入判读序列）、时间戳稳定排序、拍数从 0 连续递增、5 秒断段、`beat == null`（算法不需要拍数）语义、对齐缺失/UNALIGNED 点序列化为 `null`。**安全落地顺序**：① `SignalPoint.beat` 原始化并原地标准化（低风险，约 10 处 `getBeat()==null` 判断改哨兵值）→ ② 判读内部改列式数组，仅在结果组装边界按需构造 `SignalPoint`（受结果预算限制）→ ③ 绘图链路列式化 + 自定义 Jackson 序列化，并对同一批样本做新旧响应 JSON 对照。列式数组只降低对象占用与峰值，**不能替代 R1/R2 的读取上限与预算修复**。

**1）`SignalPoint` 与判读序列（收益最大，可直接压低判读常驻内存）**

当前（`SignalPoint.java:13-29`）：`Long beat`（引用）+ `long timestampMillis` + `double value` + `long segmentId`。压缩指针（堆 < 32 GB）下对象约 40 B，但 `SignalSeriesNormalizer.normalizeOwned` 每个点 `new SignalPoint(beat, ...)`（`:46`）会触发 `Long` 装箱，每个点额外 24 B；堆 > 32 GB 时压缩指针关闭，对象 48 B + `Long` 24 B，再加列表槽位 4~8 B，即前面测算的约 70~80 B/点。

- 最小改动：`Long beat` → 原始类型 `long beat`（用 `-1` 表示无拍数），并去掉 `getBeat() == null` 的语义（`KeywordVariable`、`AssertHeartbeatKeywordExecutor`、`SignalOperations`、`MatchedSampleAggregator` 等约 10 处判断改为 `< 0`）。对象大小变为 48 B / 48 B，但不再产生每点 24 B 的 `Long` 对象，**每点净省约 16~24 B（约 25%~30%）**。
- 进一步：把 `List<SignalPoint>` 改为原始列数组（`long[] timestamps` + `double[] values` + `int[] beat` + `int[] segmentId`，`beat/segmentId` 受 `maxInputRows` 限制可用 `int`）并在标准化时原地回填，不再为每点创建新对象、不再 `List.copyOf(sorted)` 复制数组。**每点从约 70~80 B 降到 24 B 左右（约 3 倍）**，且消除标准化期间新旧对象并存的峰值。`KeywordVariable` 的 `List.copyOf(points)` 对不可变列表会返回原实例，无需改；但 `validatePoints` 会逐点遍历，改数组后可一并化简。

**2）`GraphPoint` / 绘图链路（交互绘图占用的大头，且当前有多次复制与全量对齐）**

- `GraphPoint`（`GraphPoint.java:13-39`）：`Long packIndex`（每点装箱 24 B）、`Double value` / `Double rawValue`（每点在 `FlightDataGraphDataConverter.handleFields` 由 `double` 自动装箱，`fillQuality` 中两者共享同一个 `Double` 实例，约 24 B）、`GraphPointQuality quality` 引用；对象本身约 40 B，列表槽位 4~8 B，合计约 **90~110 B/点**。改为 `long` 或 `int packIndex`、`double value`、`GraphPointQuality`（缺失用 `quality` 判断，不必用 `Double null`），对象约 40~48 B，**每点省 48 B 左右**；更彻底的做法是整条曲线用列式原始数组，避免逐点对象。
- `FlightDataGraphDataAligner`（`:55-149`）：对每条曲线 `sorted()` 先复制一份列表；对齐输出又对每个点 `copyWithTimestamp` 新建 `GraphPoint`，对缺失时刻新建占位 `GraphPoint(..., null, UNALIGNED)`（`:141-142`）；当多条曲线时间戳错开时，输出点数为「时间戳并集 × 曲线数」，可能远大于输入点数。而抽样 `FlightDataGraphDataSampler.sample`（`:38-50`）发生在对齐**之后**，且默认 `maxPointsPerSeries = 200,000`（`GraphQueryProperties:20`）。结果是：原始采集点 + 排序副本 + 对齐副本三份 `GraphPoint` 同时存活，之后才抽样。建议对齐改为列式/原地或先抽样再对齐，至少避免 `sorted()` 全量复制和缺失点对象化。
- `GraphSeriesVO`（`GraphSeriesVO.java:35-55`）：每条曲线把点同时存成 `List<BigDecimal> timestamps`、`List<Integer> counts`、`List<Double> values`、`List<Double> rawValues`；`GraphQueryService.toSeriesVO`（`:180-202`）逐点 `BigDecimal.valueOf(...)`、`point.packIndex().intValue()` 自动装箱 `Integer`，然后构造器再对 3 个列表做 `new ArrayList<>` 防御性复制（时间戳 `List.copyOf` 也复制）。一条曲线转换阶段同时存在：原 `GraphPoint` 列表（约 90~110 B/点）+ 4 个临时 `ArrayList`（约 16 B/点）+ 4 个防御副本列表（约 16 B/点）+ `BigDecimal`（约 32 B/点）+ `Integer`（约 16 B/点）+ 共享 `Double`（约 24 B/点），**峰值可达 200~250 B/点**，并且 `GraphSeries` 构造器本身还有一次 `List.copyOf`（`GraphSeries.java:19-22`）。
  - 优化：`timestamps`、`counts`、`values`、`rawValues` 改为原始数组（`long[]`/`int[]`/`double[]`，允许空位时再用标记值或并行 `boolean[]`），用自定义 Jackson `JsonSerializer` 直接写数字 token（避开全局 Long 转字符串问题，也避开每点 `BigDecimal`）；响应组装直接遍历原始数组，去掉临时列表与防御性复制。**该阶段内存可降至约 30~50 B/点**。

**3）读取批次与打包结构**

- `FlightFieldBatch.getValuesByFieldId()`（`:35-45`）：对 packed 批次每次调用都为所有 lane 分配 `double[rowCount]` 并逐行解包；`FlightDataGraphDataConverter.Collector.handleFields`（`:41-51`）就是通过它拿值。改为只解包请求字段或按批次缓存一次，消费者优先用 `directColumn`/`packed.lane`（判读侧已如此）。
- `PackedColumns.exceptions`（`:14, :27-39`）：只要某 lane 出现一个非法值，就为该 lane 分配全量 `double[rows]` + `BitSet`，`resize` 再逐个 `Arrays.copyOf`；异常列多时与旧 `double[][]` 等价。建议改为稀疏存储（仅存异常行下标与值）或在异常列多时整体回退为直接列，避免每字一份全量数组。
- `FlightDataBatchHandler.handleFields` 默认实现与 `FlightFieldBatch.toSampleBatch()` 会走 `FlightDataSample`（每行两个 `HashMap<Long, Double>`）；主干 `JudgementSampleCollector`、`FlightDataGraphDataConverter.Collector` 已重写 `handleFields`，需确认无入口回退到默认实现。

**4）报告与结果文档**

- `ChartRenderRequest.Series.data` 为 `List<double[]>`（每点一个 2 元素 `double[]`，约 32~40 B/点），是报表图生成在 `GraphRenderRequestAssembler` 阶段的主要内存；`PackedChartPayload.encode` 还会在原始请求仍存活时再分配 `times` + `words` 副本。若要做大改，可把渲染请求改为列式数组（时间戳组 + 值组）并在编码后及时丢弃原始请求。
- `PackedGraphData.from`（`:23-33`）把 `timestamps`/`counts`/`words` 复制一遍，而调用方 `GraphQueryService`（`:89-102`）的 `batches` 列表还持有原批次，应先把 `batches` 引用置空或直接返回视图。
- `LogicNodeResponse.Point`（`LogicNodeResponse.java:155-159`）的 `Long beat` 可改原始 `long`；结果文档有 100 万条上限，装箱字段在大结果时是数千万字节级增量，属于次要优化。
- 元数据实体（`IcdField`、`IcdBlock`、`ExternalIcdRuleRow` 等）的 `Integer/Long/Double` 包装字段数量在万级以内、生命周期短，对内存问题可忽略，不建议为它们改契约。

### 8.3 建议追加的修复项（并入 §6 候选）

- **R6（P1，交互绘图链路）**：`FlightDataGraphDataAligner` 去全量 `sorted()` 复制与逐点对象复制；`GraphSeriesVO` 改原始数组 + 自定义序列化，去掉 `BigDecimal`/`Integer` 与多层防御性复制；`GraphPoint` 去 `Long/Double` 装箱；对齐前或对齐中限制点数（当前先全量对齐再按 20 万点抽样）。
- **R7（P1，判读序列）**：`SignalPoint` 的 `beat` 原始类型化或改原始列数组；`SignalSeriesNormalizer` 原地标准化，去掉每点新建对象与 `Long` 装箱、`List.copyOf`；与 R3 一并实施。
- **R8（P2，资源与峰值护栏）**：`RestTemplate` 补连接/读取超时；`PageHelper.startPage` 统一 finally 清理；报告下载/转换改流式并限制并发；结果文档避免压缩/缓存时的多份整串副本；确认无调用后删除 `FlightDataSample`/`openWriter`/`readIfPresent` 遗留路径。

> 非堆内存提醒：若现场 `jcmd GC.heap_info` 显示堆远小于 60 GB 而进程 RSS 仍持续上涨，应排查 ClickHouse JDBC 驱动缓冲/LZ4 解压、Playwright 启动的 Chromium 子进程（按进程统计，不在 Java 堆内）以及容器/系统内存统计口径；此时 Java 堆字段优化只能降峰值，需单独处理非堆部分。

---

## 9. 补充分析：异步读取取消缺口（2026-12-18 追加）

> 本节为代码核查结论，**尚未实测失效后停止延迟**。与 §3 / R1、R2 是独立问题：R1/R2 限制读取规模与入口，本节描述的是**已经发出的 ClickHouse 整包查询在任务租约失效或执行超时后仍可能继续读完整个报文**。

### 9.1 结论与证据链

**结论**：当前代码会在开始取数前和整包交给采样收集器时检查任务是否有效，但普通读取和打包读取都先在 JDBC 循环里读完整个报文、构建批次数组，循环中间没有任何检查。更基础的是，读取层（`DefaultFlightDataAccessService`、`ClickHouseFlightDataQueryAdapter`）根本不持有 `ExecutionControl`，`FlightDataReadQuery` 也没有取消字段——不是"循环里少一行检查"，而是读取边界没有取消通道。

- **执行控制与租约状态**：`TaskWorker.run`（`TaskWorker.java:73-114`）创建 `ExecutionControl`（`:89`），`valid` 由独立心跳线程每 10 秒调用一次 `taskStateService.heartbeat` 决定，返回 false 或异常时置 `false`（`:92-106`）；心跳只置状态，不中断计算线程。`ExecutionControl.check()`（`ExecutionControl.java:27-33`）同时判断线程中断、`valid` 与本地 `timeoutNanos`。
- **准备层检查点**：`JudgementDataPreparationService.collectAsync` 读取前一次 `control.check()`（`:315`），`flightDataAccessService.read(...)` 返回后再一次（`:320`）；`readPoints` 同样只有读前、读后（`:407-416`）。`createProvider` 的 `summarize` 在所有 pack 循环后检查一次（`:115-116`）。
- **读取层调用链**：`DefaultFlightDataAccessService.read`（`:492-494`）→ `readFields`（`:497-516`）→ `readPacks` → `readPack`（`:607-638`）；`reader.readFields` 的回调中，只有整包 `FlightFieldBatch` 交给 `handler.accept(...)` 后才会进入收集器。
- **两条读取分支均为整包物化后回调**：
  - 打包分支：`ClickHouseFlightDataQueryAdapter.readFields`（`:72-90`）用 `JdbcTemplate.query` 调 `readPacked`（`:115-166`），`do...while(rs.next())` 读完整个结果集并完成数组扩容后，才 `consumer.accept(batch)`（`:89`）；
  - 普通分支：`readFields`（`:94-109`）的 `ResultSetExtractor` 先调 `readPackFields`（`:182-226`）读完整个结果集，才 `consumer.accept(batch)`（`:103`）。
- **唯一读取中检查点**：`JudgementSampleCollector.handleFields` 首行 `control.check()`（`JudgementSampleCollector.java:64-66`）。因此任务在读取过程中失效后，当前报文仍会继续查询、解码、数组扩容与分配内存，直到整包交给收集器才停止。

### 9.2 补充发现

1. **后续报文通常不再发起，但有两个例外**：
   - 当前包在收集器抛出 `ExecutionControlException` 后沿 `readPacks.forEach` 传播，后续 pack 不会再查询；
   - 空 pack 不会回调 consumer（普通分支 `if (!rs.next()) return 0`，打包分支 `batch == null` 不 `accept`），连续空包不触发任何检查；
   - `createProvider` 的 `summarize` 是遍历全部 pack 的循环，结束后才检查一次（`JudgementDataPreparationService.java:115-116`），大表 `count/min/max` 扫描期间同样无中途检查。
2. **停止延迟（未实测）由三部分构成**：
   - 租约失效发现延迟：最多约一个心跳周期（10 秒）+ 一次心跳事务；本地超时在下一个 `check()` 才被发现；
   - 当前包的 JDBC 读取、解码与扩容耗时：判读入口 `FIELD_READ_SQL` 无时间过滤、无 `LIMIT`（`ClickHouseFlightDataQueryAdapter.java:35-44`），`readFieldsForJudgement` 忽略 `maxRows`（`DefaultFlightDataAccessService.java:786-796`），整包行数直接决定时长；
   - JDBC 阻塞时无主动取消：`clickHouseJdbcTemplate` 未设 `queryTimeout`（`DataSourceConfig.java:62-65`），数据源仅配置 `connect-timeout` 5 秒、`socket-timeout` / native `query_timeout` 30 秒（`ClickHouseProperties.java:27-28`、`DataSourceConfig.java:35-46`）。HTTP 的 `socket_timeout` 是单次读超时，ClickHouse 持续返回数据时不会触发；native 的 `query_timeout` 是否作为服务端执行超时还是读超时生效，需实测确认。
3. **取消异常语义陷阱**：若直接把 `control.check()` 加进 `readPacked` 循环，打包分支的 `catch (RuntimeException)`（`ClickHouseFlightDataQueryAdapter.java:80-86`）会把取消异常包装成 `CLICKHOUSE_QUERY_FAILED`（"Group 域优化读取失败。请关闭个人读取优化并保存……"），丢失取消/超时语义并可能被 `TaskFailurePolicy` 当普通读取失败分类、甚至触发重试。`DefaultFlightDataAccessService.executeRead` 的 `DataAccessException` 翻译与 `DataAccessFailureTranslator` 同样需放行取消异常。
4. **影响范围**：异步任务 `STAGE_ANALYSIS` / `RULE_JUDGMENT` / `GRAPH_GENERATION` 阶段（`TaskPhaseExecutor.java:120-145`、`GraphGenerationTaskLoader.java:87-89`）共用 `prepareStage` / `prepareRules` / `prepare` → 上述读取链路，租约与超时均生效；同步判读 `valid` 恒为 `true`（`SynchronousJudgementService.java:119`），只受 `sync-timeout`（10m）约束；交互绘图 `GraphQueryService` 走同一读取路径但没有 `ExecutionControl`，属于请求取消的另一问题。
5. **后果**：不会产生错误结果（`TaskWorker` 提交前 `control.check()` 与 `TaskStateService` 的租约/状态校验会拦住过期提交），但失效后仍继续占用线程、内存与同步判读的 `maxConcurrentExecutions=1` 判读闸门许可（`JudgementExecutionGate.java:45-73`），并可能与重新派发的执行叠加，放大内存峰值。

### 9.3 修复候选 R9（异步读取取消 / 超时中断，P1）

- **读取 API 增加取消检查通道**：在 ingestion 层定义与 judgement 解耦的检查接口（或回调）传入 `FlightDataReadQuery`，由准备层传入 `control::check`；
- **检查点**：
  - 每个 pack 查询前及整包回调前后（同时覆盖空包）；
  - `readPacked` / `readPackFields` 循环每固定行数（可配置，例如 4096 / 8192 行）；
  - 流式 `consumeRow` 同类路径同规则；`summarize` 每个 pack 前检查一次；
- **取消异常原样透传**：适配器打包分支 `catch (RuntimeException)`、`DefaultFlightDataAccessService.executeRead`、`DataAccessFailureTranslator` 均不得把取消异常翻译为 ClickHouse 读取失败 / Group 优化失败，保证 `TaskFailurePolicy` 仍识别为租约丢失或超时；
- **JDBC 侧退出机制**：`rs.next()` 被网络或服务端卡住时，仅靠 Java 轮询无法及时退出。候选手段：
  - `Statement.setQueryTimeout`；
  - ClickHouse SQL 追加 `SETTINGS max_execution_time`（需同时覆盖 `FIELD_READ_SQL` 和 `mapper/clickhouse/ClickHouseFlightDataQueryMapper.xml` 的 `selectPackRows`）；
  - 保留 Statement 句柄调用 `cancel()`（需评估驱动支持与线程安全）。
  需在 native（housepower 2.7.1）与 HTTP（clickhouse-jdbc 0.8.6）两种 transport 下实测终止效果与延迟。
- **验收**：
  - 单测：假 ResultSet / 假 reader + 可控 `ExecutionControl`，验证读取中失效时停止行数小于整包行数、后续 pack 不再查询、异常类型保持为取消/超时；正常任务逐批结果与改造前一致；
  - 实测：真实 ClickHouse 大报文，在读取中使任务租约失效或执行超时，确认当前读取提前结束、日志不再出现整包完成记录，并分别覆盖"持续出数"和"`rs.next()` 长时间阻塞"两种场景。
