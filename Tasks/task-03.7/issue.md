# task-03.7 后台绘图（报告图生成）整包读取优化：SQL 时间桶聚合与自动放大桶宽

**已立项，方案讨论定稿；待实施**（2026-12-19）

> 2026-12-19 与用户讨论确认：基础桶宽 **5 秒**（配置单位毫秒）、单曲线点数上限 **30,000**、行数 ≤ 20,000 直读原始行、桶内取「起始 + min + max + 结束」最多 4 点、按整图总上限均分自动放大桶宽、`argMin/argMax` 取真实时间戳、聚合失败降级回原全量读取、验收改为视觉一致 + yRange 极值精确 + 性能指标。当前仅立项与文档，未改代码、未改配置；实施与验收见 [tasks.md](./tasks.md)。方案全文见 [analysis.md](./analysis.md)。

## 背景

- 现场飞参数据频率 **15ms/点**（约 66.7 点/秒），单报文包可达 **50 万 ~ 100 万行**（100 万行约 4.17 小时）。
- 报告图（后台绘图）链路为：`GraphGenerationTaskLoader` → `prepareGraph` → 全量读取飞参数据 → 按节点懒标准化 → `GraphRenderRequestAssembler` 组装 → `ChartSeriesSampler` 降采样 → `ChartRenderService` 调 node-renderer 输出 **1200×800 PNG**。
- 现状读取与输出严重脱节：数据库整包读回 100 万行，最终只画 ≤ 5 万点/曲线；1200×800 的 PNG 绘图区约 1100px 宽，3000 点左右即已超过像素表达能力。

## 现状与问题（详见 analysis.md）

### 一、读取阶段整包读取（主因）

- `GraphGenerationTaskLoader.load()` 调用 `dataPreparation.prepareGraph(...)`（`GraphGenerationTaskLoader.java:100-102`）。
- `prepareGraph` 经 `collectAsync` 调用 `flightDataAccessService.read(snapshot, FlightDataTimeRange.all(), collector)`（`JudgementDataPreparationService.java:325`），SQL 仍为 `WHERE data_id = ? AND pack_name = ? ORDER BY pack_index`（`ClickHouseFlightDataQueryAdapter.java:39-48`）——**无时间窗、无 LIMIT、无桶聚合**，100 万行完整经 JDBC 传回 Java。
- 以 100 万行/包估算：JDBC 传输约 4~10 秒；原始列内存约 `long[]` 时间戳 8MB + 每字段 `double[]` 8MB（单字段 16MB，字段越多线性放大），叠加标准化序列与组装对象形成 GRAPH_GENERATION 阶段内存尖峰。

### 二、抽样发生在读取之后，且阈值过大

- `GraphRenderRequestAssembler` 在组装阶段做流式 min-max 桶抽样（`GraphRenderRequestAssembler.java:84-97, 167-173`）；`ChartSeriesSampler` 默认单曲线 **50,000 点**、整图 **200,000 点**（`ChartSeriesSampler.java:18, 27-28`），只有总点数 > 200,000 才触发，单条 cap = `min(50000, 200000/曲线数)`（下限 2000）。
- 抽样算法本身已是 min-max 包络（`ChartSeriesSampler.java:101-154`），但必须先把 100 万行全部读入 Java 才能抽样，读取与内存开销无法省略。
- 输出 PNG 为 **1200×800**（`GraphRenderRequestAssembler.java:118-119`），绘图区约 1100px；5 万点/曲线约 45 倍过采样，`ChartRenderRequest` JSON 单曲线约 1MB。

### 三、结论

整包读取 + 读取后抽样导致报告图生成的时间与内存都随数据行数线性增长，而最终产物（1200×800 PNG）只需要与像素分辨率匹配的数据量。

## 目标方案

### S1 读取阶段 SQL 时间桶聚合

- 在 ClickHouse SQL 内按时间分桶聚合：`GROUP BY intDiv(milli_sec, effectiveBucketMillis)`，JDBC 只返回桶结果行；
- 同包多字段合并一条 SQL（每字段多列聚合），返回行数 = 桶数（5s 桶、100 万行约 3000 行），相比 100 万行减少约 300 倍传输；
- 每桶每字段取 **起始点、min、max、结束点** 共最多 4 点，`argMin/argMax` 带回真实时间戳，按时间排序并去重；
- 保留 ClickHouse 库内扫描（列式毫秒~百毫秒级），消除的是 JDBC 传输、Java 逐行接收、全量内存常驻与读取后抽样开销。

### S2 桶宽与自动放大规则

- 基础桶宽可配：`graph.render.sample-bucket-millis` 默认 **5000**（毫秒）；
- 自动放大：`cap = min(max-points-per-series, max-total-points / 曲线数)`，`maxBuckets = floor(cap / 4)`，`effectiveBucketMillis = max(sample-bucket-millis, ceil(飞行时长ms / maxBuckets))`；
- 单曲线上限改为 **30,000**（`graph.render.max-points-per-series: 30000`），整图总上限保持 200,000（`graph.render.max-total-points: 200000`）；
- 常规 1~10 小时飞行保持 5s 桶宽；超长飞行（如 24 小时）自动放大到约 11.52s，输出仍 ≤ 30,000 点/曲线。

### S3 小数据直读与降级

- 行数 ≤ `graph.render.sample-min-rows`（默认 **20,000**，15ms 频率约 5 分钟数据）时直接读原始行，不桶化，零失真且保持现有字节一致；
- 聚合 SQL 失败/超时降级回原「全量读取 + 内存抽样」路径，记日志，不阻断报告图生成；
- NaN/Infinity 跳过口径与现有 `ChartSeriesSampler` 一致。

### S4 验收口径切换

- 桶化路径无法与旧实现保持 JSON/PNG 字节一致，验收改为：**视觉一致（人工眼验峰谷、异常 band 对齐）+ `yRange` 全局极值精确一致 + 读取行数/耗时/JSON 体积指标达标**；
- 小数据直读路径保持现有字节一致验收。

## 范围与非目标

### 本任务范围

- 后台绘图（报告图生成）数据读取链路：`prepareGraph` / `collectAsync` 的图数据读取改为时间桶聚合读取（保留小数据直读与失败降级）；
- 新增配置：`graph.render.sample-bucket-millis`、`graph.render.sample-min-rows`；调整默认值 `graph.render.max-points-per-series` 50000 → 30000；
- 桶结果到曲线序列的 Java 展开/去重/排序/yRange 精确统计；
- 保留 `ChartSeriesSampler` 作为最终兜底；
- 补充对应单元测试与验收脚本。

### 非目标

- 不改判读读取路径（`readForJudgement` / 判读数据准备）与判读结果语义；
- 不改交互绘图查询路径（`GraphQueryService` / `/graph/query`，归 task-03.6）；
- 不改公式绘图（`/graph/formula/query`）；
- 不改报告图 PNG 尺寸、渲染契约、bands/阶段结果来源；
- 不改 `ChartRenderRequest` 响应结构（仅点数减少）；
- 不做 ClickHouse 物化视图/预聚合表（后续可选）；
- 当前仅立项与文档，不改代码、配置或数据库。

## 已确认决策（2026-12-19）

| 编号 | 决策项 | 已确认结论 |
|---|---|---|
| D1 | 桶化位置 | **在读取阶段 SQL 内完成**（ClickHouse `GROUP BY intDiv(milli_sec, bucketMillis)`），JDBC 只返回桶行 |
| D2 | 基础桶宽 | **5 秒**，配置项单位改为**毫秒**：`graph.render.sample-bucket-millis: 5000` |
| D3 | 桶内取点 | **起始点 + min + max + 结束点**（最多 4 点/桶），按时间排序、按时间戳去重 |
| D4 | 点数上限 | 单曲线上限改为 **30,000**（`graph.render.max-points-per-series: 30000`）；整图总上限保持 200,000 |
| D5 | 自动放大桶宽 | 按 `cap = min(max-points-per-series, max-total-points/曲线数)`、`maxBuckets = floor(cap/4)` 自动放大 `effectiveBucketMillis` |
| D6 | 小数据直读 | 行数 ≤ **20,000**（`graph.render.sample-min-rows`）直接读原始行，不桶化；0 表示始终桶化 |
| D7 | 极值时间戳 | `argMin/argMax` 取真实时间戳（`(milli_sec, pack_index)` 保证并列确定） |
| D8 | 失败降级 | 聚合 SQL 失败/超时回退原全量读取 + 内存抽样，记日志，不阻断报告图 |
| D9 | 验收口径 | 桶化路径：视觉一致 + yRange 极值精确 + 读取行数/耗时/JSON 体积指标；小数据直读保持字节一致 |
| D10 | 异常值口径 | 跳过 NaN/Infinity，与现有 `ChartSeriesSampler` 一致 |

## 验收口径（建议）

- **功能与视觉**：与旧实现对比，曲线峰谷、跳变、异常 band 对齐在 1200×800 PNG 上视觉一致；人工眼验覆盖单曲线、多曲线、异常区间、数据中断场景；
- **数值**：`yRange` 全局极值精确一致（包络 min/max 保证）；小数据直读路径输出 JSON/PNG 与旧实现字节一致；
- **性能与体积**：100 万行/包样本下 JDBC 返回行数由 100 万降至约 3000 行（5s 桶），`ChartRenderRequest` 单曲线 ≤ 30,000 点（5s 桶、100 万行约 12,000 点），GRAPH_GENERATION 阶段读取耗时与内存明显下降；
- **边界**：短数据直读阈值边界、超长飞行自动放大桶宽、空桶/丢包、NaN/Infinity、聚合 SQL 失败降级、多曲线整图总上限；
- **回归**：现有后端全量测试通过。

## 关联

- [分析报告](./analysis.md)
- [task-03.6 手动绘图整包读取延迟（交互绘图路径）](../task-03.6/issue.md)
- [task-03.3 现场任务执行 Java 内存暴涨（R1 整包读取）](../task-03.3/issue.md)
- [task-03.5 报告图生成内存优化](../task-03.5/issue.md)
- 代码基线：后端 `f6bdc141`（2026-12-19）
