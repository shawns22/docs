# task-03.7 分析：后台绘图整包读取问题与 SQL 时间桶聚合方案

> 2026-12-19 立项分析。讨论对象仅为**后台绘图（报告图生成）**：判读完成后生成条件节点图片并写入报告。
> 现场数据频率 15ms/点，单报文包可达 50 万 ~ 100 万行。本文说明现状耗时/内存、根因证据，以及经用户确认的 SQL 时间桶聚合方案。

## 1. 问题与数据规模

- **数据频率**：15ms/点 ≈ 66.7 点/秒；100 万行 ≈ 15,000 秒 ≈ 4.17 小时。
- **报告图产物**：`GraphRenderRequestAssembler` 固定设置 `width=1200, height=800`（`GraphRenderRequestAssembler.java:118-119`），绘图区约 1100px 宽。
- **问题**：报告图生成阶段对每个报文包做**整包读取**（无时间窗、无 LIMIT、无库内聚合），100 万行经 JDBC 逐行传回 Java 后才在内存中抽样，最终只画 ≤ 5 万点/曲线。读取耗时与内存随行数线性增长，而 PNG 像素能表达的信息量远小于此。

## 2. 现状链路与开销

```
判读结果（已提交）→ GraphGenerationTaskLoader.load()
  → prepareGraph：按可绘图候选节点裁剪字段（task-03.5）
  → collectAsync → flightDataAccessService.read(snapshot, FlightDataTimeRange.all(), collector)
       └ ClickHouse FIELD_READ_SQL：WHERE data_id=? AND pack_name=? ORDER BY pack_index
         整包 100 万行经 JDBC 逐行返回 Java，原始列常驻
  → LazyGraphDataScope：按节点引用计数懒标准化（全量序列）
  → GraphNodeProcessor → GraphRenderRequestAssembler.assemble
       └ 流式 yRange + 流式 min-max 桶抽样（单曲线 ≤ 5 万点、整图 ≤ 20 万点）
  → ChartRenderService.renderChart → node-renderer 渲染 1200×800 PNG
```

### 2.1 读取阶段

- `GraphGenerationTaskLoader.load()` 调用 `dataPreparation.prepareGraph(model.getDataRequirements(), drawableNodeIds, snapshot, control)`（`GraphGenerationTaskLoader.java:100-102`）。
- `prepareGraph`（`JudgementDataPreparationService.java:358-434`）：
  - 先裁剪字段：只保留可绘图候选节点引用的字段并集（404-428 行），这是 task-03.5 已完成的优化；
  - 随后 `collectAsync(...)`（318-333 行）调用 `flightDataAccessService.read(snapshot, FlightDataTimeRange.all(), collector)`（325 行）——**全量读取**；
  - `summarizeTemplateRange`（447-466 行）走轻量 `summarize`（count/min/max），耗时毫秒级，不是瓶颈；
  - `validateExpectedValues`（338-343 行）只依赖 ICD 元数据，不依赖原始采样。
- SQL 层 `FIELD_READ_SQL`（`ClickHouseFlightDataQueryAdapter.java:39-48`）只有 `data_id`、`pack_name` 过滤，**没有 `milli_sec` 时间条件、没有 `LIMIT`、没有 `GROUP BY`**；即使传入时间范围也不会下推到 SQL。
- 读取结果由 `JudgementSampleCollector` 以原始列存储（时间戳 `long[]` + 每字段 `double[]`），该路径没有按图生成做行数截断，100 万行会完整读入。

**100 万行单包估算**：JDBC 传输约 4~10 秒（内网 10~25 万行/秒）；原始列约 8MB 时间戳 + 8MB/字段；叠加标准化序列与组装对象，形成 GRAPH_GENERATION 阶段内存尖峰。

### 2.2 抽样阶段

- `GraphRenderRequestAssembler.assemble` 统计总点数，超过 `sampler.maxTotalPoints()` 才抽样（`GraphRenderRequestAssembler.java:84-97`）；抽样为流式 min-max 桶算法（`167-173` 行），与 `ChartSeriesSampler.samplePoints` 共用分桶规则（`SeriesSamplePlan`）。
- `ChartSeriesSampler` 默认单曲线 **50,000**、整图 **200,000**（`ChartSeriesSampler.java:27-28`），触发后单条 cap = `min(50000, 200000 / 曲线数)`，下限 `MIN_POINTS_PER_SERIES=2000`（18、81-84 行）。
- 抽样算法已是 min-max 包络（每桶保留 min/max 点并保持时间顺序，首尾保留，跳过 NaN/Infinity，`ChartSeriesSampler.java:93-154`），**但发生在全量读取之后**：100 万行必须全部跨过 JDBC 并进入 Java 堆，抽样才能开始。
- `ChartRenderService.renderChart` 入口还会再调用一次 `chartSeriesSampler.sample(chartData)` 兜底（`ChartRenderService.java:46`）。
- 结果：100 万行 → 单曲线最多 50,000 点（约 1MB JSON）→ node-renderer 渲染 1200×800 PNG。5 万点相对约 1100px 的绘图区是约 45 倍过采样。

### 2.3 现状 50 万 / 100 万行对比

| 行数 | 约合时长 | JDBC 读取估算 | 原始列内存（单字段） | 输出点/曲线（单曲线） |
|---|---|---|---|---|
| 50 万 | 约 2.08 小时 | 约 2~5 秒 | 约 8MB（4+4） | 50,000 |
| 100 万 | 约 4.17 小时 | 约 4~10 秒 | 约 16MB（8+8） | 50,000 |

字段数增加时内存线性放大；多曲线时按曲线数均分 20 万总上限，但读取仍是各字段全量。

## 3. 根因总结

1. **读取与输出脱节**：SQL 原样返回全部行，JDBC/Java 承担 100 万行传输与逐行接收；
2. **抽样位置太晚**：min-max 抽样在 Java 内存中、读取完成后执行，无法减少读取量；
3. **上限与像素不匹配**：1200×800 PNG 绘图区约 1100px，单曲线 50,000 点远超像素表达能力；
4. **数据频率稳定**：15ms 固定采样，适合按固定时间桶（5s）分桶聚合。

## 4. 方案设计：SQL 时间桶聚合（读取阶段）

### 4.1 总体结构

```
prepareGraph：
  1) summarizeTemplateRange 获取飞行时间范围 [minMillis, maxMillis] 与行数摘要（已有，轻量）
  2) 按公式计算 effectiveBucketMillis
  3) 若行数 ≤ sample-min-rows（20000）→ 原路径直读原始行（零失真，保持字节一致）
     否则 → 每 pack 一条 SQL 桶聚合，只返回桶结果行
  4) Java 将桶结果展开为每字段点序列（每桶最多 4 点），按节点懒标准化
  5) GraphRenderRequestAssembler 组装（yRange 用桶内 min/max 精确计算）
  6) ChartSeriesSampler 保留为最终兜底（正常不触发）
```

### 4.2 桶宽与自动放大

配置与公式：

```
sampleBucketMillis   = graph.render.sample-bucket-millis（默认 5000，毫秒）
cap                  = min(max-points-per-series, max-total-points / 曲线数)
                       （max-points-per-series 默认改为 30000；max-total-points 保持 200000）
maxBuckets           = floor(cap / 4)          // 每桶最多 4 点
effectiveBucketMillis = max(sampleBucketMillis, ceil(durationMillis / maxBuckets))
durationMillis       = maxMillis - minMillis   // 来自 summarizeTemplateRange
```

- 5s 桶宽、单曲线 cap 30,000 → `maxBuckets = 7500`；`7500 × 5s = 37,500s ≈ 10.4h` 以内保持 5s；
- 超过 10.4h 自动放大桶宽，输出仍 ≤ 30,000 点/曲线；
- 多曲线时 `cap` 随曲线数下降（如 10 条曲线 cap=20,000 → maxBuckets=5,000 → 约 6.94h 内保持 5s）。

| 飞行时长 | 5s 桶数（单曲线） | 输出点/曲线（≤4 点/桶） | 是否放大 | 实际桶宽 |
|---|---|---|---|---|
| 1 小时 | 720 | ≤ 2,880 | 否 | 5s |
| 4.17 小时（100 万行） | 3,000 | ≤ 12,000 | 否 | 5s |
| 10 小时 | 7,200 | ≤ 28,800 | 否 | 5s |
| 10.4 小时 | 7,500 | ≤ 30,000 | 临界 | 5s |
| 24 小时 | 17,280 | — | 是 | 11,520ms（11.52s） |
| 48 小时 | 34,560 | — | 是 | 23,040ms（23.04s） |

### 4.3 桶内取点规则

每桶每字段最多取 4 个点，按时间顺序输出：

1. **起始点**：桶内最早时间戳及其值；
2. **min 点**：桶内最小值及其时间戳；
3. **max 点**：桶内最大值及其时间戳；
4. **结束点**：桶内最晚时间戳及其值。

规则：
- min/max 点按各自时间戳排序插入（与现有 `samplePoints` 的 minIndex/maxIndex 排序一致，避免折返线）；
- 若起始点与 min/max 点、结束点与 min/max 点重合（同时间戳/同索引），**按时间戳去重**；
- 桶内仅 1 个点或所有点重合时只输出 1 点；
- 输出严格按时间升序；相同时间戳用 `(milli_sec, pack_index)` 做确定性排序；
- 15ms 采样下 5s 桶约 333 个原始点，min/max 保留桶内瞬态尖峰，起始/结束点保证桶边界连续与真实时间覆盖。

### 4.4 SQL 设计（ClickHouse）

单包多字段合并为一条 SQL，返回行数 = 桶数（与字段数无关，列数随字段数增加）：

```sql
SELECT
  intDiv(milli_sec, :bucketMillis) AS bucket,
  -- 起始点
  min(milli_sec) AS t_start,
  argMin(pack_value[i], (milli_sec, pack_index)) AS v_start,
  -- 结束点
  max(milli_sec) AS t_end,
  argMax(pack_value[i], (milli_sec, pack_index)) AS v_end,
  -- min / max 及真实时间戳
  min(pack_value[i]) AS v_min,
  argMin(milli_sec, (pack_value[i], pack_index)) AS t_min,
  max(pack_value[i]) AS v_max,
  argMax(milli_sec, (pack_value[i], pack_index)) AS t_max
FROM 库.表
WHERE data_id = ? AND pack_name = ?
GROUP BY bucket
ORDER BY bucket
```

实现注意：
- `argMin/argMax` 的并列排序写法（tuple key）需在实现期用现场同版本 ClickHouse 验证；若版本/语法限制，可退化为等效子查询或 `ORDER BY milli_sec, pack_index LIMIT 1 BY bucket`；
- 同一 `pack_value` 数组多字段时列数增加但行数不变；若字段很多可按节点/字段拆查询，避免单条 SQL 过宽；
- **Group 打包优化路径**（16 位 hex 词列解析，`ClickHouseFlightDataQueryAdapter.java:78-104, 166-179`）不适用于 SQL 聚合：聚合路径直接读取 `pack_value[i]` 的 min/max，绕过 Group 投影（通过快照 packing 开关或独立聚合查询）；小数据直读路径仍可沿用原 Group 读取；
- 空桶不会产生行（数据中断自然保留缺口）；
- NaN/Infinity 需与现有 `ChartSeriesSampler` 跳过口径一致：实现期确认 ClickHouse `min/max/argMin/argMax` 对 NaN/Inf 行为，必要时在 SQL 过滤 `isFinite` 或 Java 侧过滤；
- 时间桶按 `milli_sec` 绝对 epoch 毫秒取整（`intDiv(milli_sec, bucketMillis)`），沿用 Z7 左闭右开语义；也可按 `milli_sec - minMillis` 相对起点分桶，实现期二选一并写单测。

### 4.5 Java 侧接入与语义保持

- `prepareGraph` 已有 `summarizeTemplateRange` 提供飞行时间范围，可直接用于计算 `durationMillis` 和 `effectiveBucketMillis`；
- 桶结果行由新的图数据收集器（或现有收集器扩展）转换为每字段的桶点序列，按节点引用计数懒标准化与释放（沿用 `LazyGraphDataScope` 机制，但每条序列从百万点降为 ≤ 4×桶数点）；
- `validateIcd`、`validateExpectedValues`、`NO_SAMPLES` 等校验/失败语义保持不变；
- `yRange` 仍基于桶内 min/max 精确统计（包络保证全局极值精确），不改变 task-03.5 D3 的“基于抽样前全量有效值”的极值口径；
- `GraphRenderRequestAssembler` 的流式抽样与 `ChartSeriesSampler` 兜底保留：桶输出正常情况下已 ≤ 上限，兜底不触发；
- 全部候选跳过（`drawableNodeIds` 为空）场景：保持原校验与数据源失败语义，读取方式可按需沿用紧凑列读取或同样桶化，但不得改变错误语义（实现期确认）。

### 4.6 小数据直读

- 行数 ≤ `graph.render.sample-min-rows`（默认 20,000，15ms 频率约 5 分钟）时直接读原始行，不桶化；
- 目的：短飞行/小数据保持全分辨率与字节一致，避免 5s 桶把 1 分钟数据抽成 12 个桶（48 点）；
- 配置为 0 时表示始终桶化；
- 阈值按单包行数判断（`summarize` 已返回每个 pack 的 `sample_count`）。

### 4.7 失败降级

- 聚合 SQL 执行失败、语法不兼容、超时或结果异常时：记录日志（含 pack、字段数、桶宽、异常信息），自动回退到原「全量读取 + `ChartSeriesSampler` 抽样」路径，保证报告图生成不失败；
- 降级路径保持 task-03.5 已有行为与字节一致输出。

### 4.8 配置项汇总

| 配置项 | 默认值 | 说明 |
|---|---|---|
| `graph.render.sample-bucket-millis` | `5000` | 基础桶宽，单位毫秒；可配 2000/2500/5000 |
| `graph.render.sample-min-rows` | `20000` | 单包行数 ≤ 该值直接读原始行；0 表示始终桶化 |
| `graph.render.max-points-per-series` | `30000` | 单曲线点数上限（原默认 50000 → 改为 30000） |
| `graph.render.max-total-points` | `200000` | 整图总点数上限（保持不变） |

> 注：当前 `application.yml` 未覆盖 `graph.render.*`，走代码 `@Value` 默认值；若现场配置文件有覆盖，需要同步调整为 30000 或保持现场口径。

## 5. 时间效率评估

SQL 桶化后，耗时从「JDBC 传 100 万行 + Java 逐行」转为「ClickHouse 内扫描 100 万行 + 聚合 + 回传约 3000 行」：

| 环节 | 现状（100 万行） | 桶化后（5s 桶 ≈ 3000 行）估算 |
|---|---|---|
| ClickHouse 扫描 + 分组聚合 | 扫描 100 万行并逐行吐出 | 约 50~300 ms（列式并行；7500 组以内哈希聚合内存很小） |
| JDBC 传输 | 100 万行，约 4~10 秒 | 约 3000 行 × 聚合列，约 30~150 ms |
| Java 接收/展开/组装 | 逐行 100 万行 + 全量列 + 抽样 | 约 10~50 ms（展开 3000 桶 × ≤4 点） |
| 合计/包 | **约 4~10 秒** | **约 0.1~0.5 秒** |

影响因素：
- 聚合字段数：每字段约 6~8 个聚合状态，CPU 随字段数线性增加；建议按节点/按需字段查询；
- `pack_value` 数组宽度：ClickHouse 读 `pack_value[i]` 仍需读整个 array 列，宽数组 IO 大（现状同样存在）；
- 桶数：5s 桶、4.17h 数据仅 3000 桶，很小；不可把桶宽设到毫秒级原始间隔；
- 冷/热缓存：首次可能从磁盘读列，后续页缓存更快；
- 多包：每包一条聚合 SQL，单包亚秒级，多包合计仍在秒级以内。

验证方式：在 ClickHouse 客户端直接执行聚合 SQL 记录 `elapsed`，或查 `system.query_log` 的 `query_duration_ms`/`read_rows`/`read_bytes`，与现有接口日志 `rowsRead=1000000` 及读取 StopWatch 对比。

## 6. 影响与验收口径

### 6.1 语义影响

- **曲线形状**：min/max/首/尾 4 点保峰谷与边界连续，15ms 瞬态尖峰落在桶极值上不丢；
- **yRange**：全局极值由桶 min/max 精确得出，与全量一致；
- **bands 对齐**：极值点使用真实时间戳，异常/阶段 band 仍按原时间范围绘制；
- **数据缺口**：空桶无行，缺口保留；
- **JSON/PNG**：桶化路径点数变化，不再与旧实现字节一致；小数据直读路径保持一致。

### 6.2 验收口径（建议）

1. **视觉一致**：同一样本下新旧 PNG 在 1200×800 下曲线峰谷、跳变、异常 band 对齐一致（人工眼验 + 截图对比）；
2. **极值一致**：`yRange` 与旧实现（全量有效值）精确一致；
3. **小数据直读**：≤20,000 行样本输出 JSON/PNG 与旧实现字节一致；
4. **性能指标**：100 万行样本 JDBC 返回行数由 100 万降至约 3000 行（5s 桶）；单曲线输出 ≤ 30,000 点（5s 桶、100 万行约 12,000 点）；GRAPH_GENERATION 阶段读取耗时/内存明显下降；
5. **边界覆盖**：短数据阈值边界、超长飞行自动放大桶宽（24h → 11.52s）、空桶/丢包、NaN/Infinity、多曲线总上限、聚合失败降级；
6. **回归**：后端全量测试通过（新增桶聚合单测 + 现有测试）。

## 7. 风险与对策

| # | 风险 | 对策 |
|---|---|---|
| 1 | ClickHouse 版本不支持 tuple 并列排序的 `argMin/argMax` 写法 | 实现期用现场同版本验证；退化为等效子查询或 `LIMIT 1 BY bucket` |
| 2 | NaN/Inf 污染 min/max（与现有 sampler 跳过口径不一致） | SQL 过滤 `isFinite` 或 Java 侧过滤；单测覆盖 NaN/Inf/全 NaN 桶 |
| 3 | 桶边界取整/重复点导致折返线 | 首/尾/min/max 按时间排序并按时间戳去重；单测覆盖重合点 |
| 4 | 多曲线时输出超过整图总上限 | `cap` 按 `maxTotalPoints / 曲线数` 均分 + `ChartSeriesSampler` 兜底 |
| 5 | 单条 SQL 聚合字段过多导致变慢 | 按节点/按需字段拆分查询；保留降级路径 |
| 6 | 小数据被 5s 桶抽粗 | 行数 ≤ 20,000 直读原始行 |
| 7 | Group 打包优化与聚合路径冲突 | 聚合路径绕过 Group 投影，直接读 `pack_value[i]`；直读路径保留原逻辑 |
| 8 | 现场配置覆盖了旧 `max-points-per-series=50000` | 实施/上线时核对现场配置，同步为 30000 或明确保留 |

## 8. 关联

- [task-03.6 手动绘图整包读取延迟（交互绘图路径）](../task-03.6/issue.md)：同为整包读取根因，但交互绘图有缩放重取场景，独立立项；两者可复用 SQL 桶聚合思路。
- [task-03.3 现场任务执行 Java 内存暴涨](../task-03.3/issue.md)：R1 整包读取根因；本任务先落地后台绘图路径。
- [task-03.5 报告图生成整模板数据常驻与判读标准化序列列式化内存优化](../task-03.5/issue.md)：本任务承接其候选预过滤、懒标准化、流式抽样基础，进一步替换读取方式。
- 代码基线：后端 `f6bdc141`（2026-12-19）。
