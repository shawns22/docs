# task-03.3 内存优化实测结果（2026-12-18）

## 1. 验证范围与结论

- **最新基线**：`0ff01cc7`（含三次 task-03.3 优化提交）
  - `8ebf3731`：`SignalPoint` 拍号/段号原始类型化，`GraphPoint` 原始类型化，`GraphSeriesVO` 原始列存储，`PackedColumns` 稀疏异常存储
  - `7114300c`：`JudgementSampleCollector` 改用 `SignalSampleColumns`（`long[]` + `double[]`）采集
  - `0ff01cc7`：`prepareStage` / `prepareRules` 按阶段、按规则缩小采样驻留范围；`SignalQualityCollector` 减少时间戳装箱
- **对照基线**：`0f868ee9`（2026-12-17 最后一个提交，本次三次内存优化之前）
- **验证链路**：判读链路（`STAGE_ANALYSIS` + `RULE_JUDGMENT`）与绘图链路（图表查询、响应 JSON 序列化、Node 渲染）
- **数据一致性**：6 份判读输出 JSON 同轮逐字节一致；绘图响应 JSON 与渲染 PNG 的 SHA-256 与基线一致；约定回归测试 32 项全部通过

本次三次提交的内存收益为**常数因子级**：采样对象与绘图查询对象更紧凑，未改变整包全量读取、无时间窗/LIMIT、判读预算未生效的根因，现场 60 GB 崩溃所需的线性增长上限仍未收敛。

## 2. 验证方法

### 2.1 环境

| 项 | 值 |
|---|---|
| JDK | Java 17.0.19 |
| 数据源 | 本地达梦 DM8（5237）、本地 ClickHouse、Redis（6379） |
| 图表渲染 | 本地 Node 渲染服务（19876） |
| 配置 | `application-local.yml`，`--spring.profiles.active=local,druid` |
| Kafka / 调度 | 探针关闭 Kafka 监听、Outbox/Inbox、定时判读任务与 Quartz 自动启动 |

### 2.2 对照构建方式

从 `0f868ee9` 取出 `0f868ee9..HEAD` 之间改动的 16 个生产类源码（不含基线不存在的新增类 `SignalSampleColumns`），用最新依赖类路径编译到独立目录，并放在探针 classpath 最前面，以复现昨天基线行为；最新变体直接使用 `0ff01cc7` 的 `target/classes` 与依赖。

### 2.3 判读链路探针

- 数据集：3 个保留完整输出的冻结判读任务，每个任务依次执行 `STAGE_ANALYSIS` 和 `RULE_JUDGMENT`
  - `391478388600082432`（小）
  - `391478388323258368`（大）
  - `391478388033851392`（中，数据为 141,439 行 × 4 个 pack，阶段读取 565,756 点）
- 指标：
  - GC 前峰值堆：阶段开始前 `System.gc()` + 75ms 取得基线，阶段执行期间每 5ms 采样 `MemoryMXBean.getHeapMemoryUsage().getUsed()` 取最大值
  - 线程累计分配：`ThreadMXBean.getThreadAllocatedBytes` 覆盖 `TaskPhaseExecutor.execute`
  - GC 次数/耗时：`GarbageCollectorMXBean`
  - 阶段结束 GC 后存活堆：阶段输出变量仍被引用时强制 GC，衡量阶段输出带来的保留堆
  - 输出校验：序列化 canonical JSON（去掉 `startedAt`/`finishedAt`）后记录长度与 SHA-256
- 参数：每个变体 2 轮，`-Xms256m -Xmx1536m`

### 2.4 绘图链路探针

- 数据集：2 个飞行数据（`384184474503483392`、`391153662145073152`），每个数据分别取 24 个字段（339.45 万点）；另取 `384184474503483392` 的 48 个字段（678.91 万点）
- 指标：查询（`GraphController.query`）前/中/后堆、GC 后响应保留堆、JSON 序列化线程分配（4 轮，取预热后的 run=1）、响应字节数与 SHA-256、单曲线 PNG 渲染字节数与 SHA-256
- 参数：24 字段每变体 2 轮、48 字段每变体 1 轮；24 字段 `-Xms512m -Xmx1536m`，48 字段 `-Xms512m -Xmx2560m`

### 2.5 采集/标准化子步骤探针

- 对 `384184474503483392` 的 24 个字段（141,439 行，共 3,394,536 点）单独执行：
  - `FlightDataAccessService.read` 的采集阶段
  - `JudgementSampleCollector.normalizeAndDrain` 的标准化阶段
- 每个阶段结束后强制 GC 并取 `usedHeap` 差值；对每个点（时间戳、值、拍号、段号）计算 SHA-256
- 说明：该探针只覆盖判读链路的 ②③ 两个内部子步骤，且会同时保留全部字段的标准化序列；实际 `prepareRules` 会按规则释放已无后续使用的字段列，因此该比例不与整阶段结果直接等同。

### 2.6 回归测试

```powershell
mvn -o -pl flight-platform-app -am `
  "-Dtest=SampleStorageTest,GroupProjectionTest,GroupPackingTest,WindowEvidenceTest,TaskAnalysisResultRespTest,CrossIcdJudgementTest,BatchStageSharingTest" `
  "-Dsurefire.failIfNoSpecifiedTests=false" "-Dspring.data.redis.port=6379" test
```

结果：`Tests run: 32, Failures: 0, Errors: 0, Skipped: 0`，`BUILD SUCCESS`。

## 3. 判读链路结果

### 3.1 整阶段结果（MiB，每变体 2 轮平均）

| 任务 | 阶段 | GC 前峰值堆 | 线程累计分配 | GC 次数 | 阶段结束 GC 后存活堆 |
|---|---|---:|---:|---:|---:|
| `391478388323258368` | `RULE_JUDGMENT` | 490.9 → 515.7（+5.1%） | **1891.7 → 1760.2（-7.0%）** | 14.5 → 9.0 | 83.1 → 83.1 |
| `391478388323258368` | `STAGE_ANALYSIS` | 75.6 → 75.7 | 1.0 → 1.0 | 0 → 0 | 74.7 → 74.7 |
| `391478388033851392` | `RULE_JUDGMENT` | **468.3 → 390.7（-16.6%）** | **971.1 → 928.7（-4.4%）** | 4.0 → 6.5 | 74.9 → 74.9 |
| `391478388033851392` | `STAGE_ANALYSIS` | 194.5 → 208.8（+7.3%） | **647.5 → 642.0（-0.9%）** | 7.0 → 6.5 | 74.8 → 74.9 |
| `391478388600082432` | `RULE_JUDGMENT` | **217.7 → 192.2（-11.7%）** | **242.3 → 215.7（-11.0%）** | 1.0 → 1.0 | 74.4 → 74.5 |
| `391478388600082432` | `STAGE_ANALYSIS` | 80.4 → 80.4 | 6.8 → 6.7（-2.2%） | 0 → 0 | 74.2 → 74.2 |

- 6 个阶段线程累计分配合计：**3760.4 → 3554.3 MiB（-5.5%）**。
- **峰值堆口径说明**：5ms 采样值受 GC 触发阈值和时机影响较大，同一变体不同轮次可波动数十至上百 MiB；线程累计分配和 GC 后存活堆更稳定，评价优化收益以累计分配和存活堆为主。大任务 GC 前峰值略升是因为累计分配减少后 GC 触发间隔变长，不代表工作集回退。
- 阶段结束 GC 后存活堆基本持平（74~83 MiB），因为阶段输出/结果数据结构未变，本次优化针对执行期中间对象。

### 3.2 采集与标准化子步骤（MiB）

| 阶段 | 昨天基线 | 最新基线 | 变化 |
|---|---:|---:|---:|
| 读取采集阶段存活堆（`read` 返回后） | 153.6 | 96.0 | **-57.6 MiB（-37.6%）** |
| 标准化后序列存活堆（`normalizeAndDrain` 后） | 231.4 | 153.7 | **-77.7 MiB（-33.6%）** |

- 点数量：3,394,536；输出采样 SHA-256 均为 `00abd36f1b4b5e974a8a989a717aba872bfc1e37ce32861fb5019d83e9e5c453`。
- 与整阶段的关系：采集/标准化属于判读链路内部子步骤；整阶段累计分配还包含 ClickHouse/JDBC 读取、规则计算、证据和输出文档构造，因此整段降幅（-0.9%~-11.0%）小于采样子步骤的存活堆降幅。

### 3.3 判读链路输出一致性

3 个任务的 `STAGE_ANALYSIS` 与 `RULE_JUDGMENT` 共 6 份输出，在同轮次基线与最新变体间逐字节一致（大小与 SHA-256 均一致）：

| 任务 | 阶段 | JSON 字节数 |
|---|---|---:|
| `391478388323258368` | `RULE_JUDGMENT` | 16,401,316 |
| `391478388033851392` | `RULE_JUDGMENT` | 25,213 |
| `391478388600082432` | `RULE_JUDGMENT` | 3,416 |
| `391478388323258368` | `STAGE_ANALYSIS` | 186 |
| `391478388033851392` | `STAGE_ANALYSIS` | 9,599 |
| `391478388600082432` | `STAGE_ANALYSIS` | 186 |

## 4. 绘图链路结果

### 4.1 查询阶段内存（MiB）

| 字段数 / 点数 | 飞行数据 | GC 前峰值堆 | 变化 | 查询后 GC 存活堆 | 变化 | JSON 序列化分配 |
|---|---|---:|---:|---:|---:|---:|
| 24 字段 / 3,394,536 | `384184474503483392` | 1072.4 → 729.7 | **-32.0%** | 428.9 → 195.7 | **-54.4%** | 155.4 → 155.4 |
| 24 字段 / 3,394,536 | `391153662145073152` | 1058.0 → 729.0 | **-31.1%** | 429.8 → 196.1 | **-54.4%** | 155.4 → 155.4 |
| 48 字段 / 6,789,072 | `384184474503483392` | 1609.0 → 1225.7 | **-23.8%** | 694.8 → 294.1 | **-57.7%** | 619.6 → 619.6 |

- 查询峰值堆与响应保留堆均显著下降，主要来自 `GraphPoint` 去掉 `Long`/`Double` 逐点装箱，以及 `GraphSeriesVO` 由逐点对象列表改为原始列数组。
- JSON 序列化阶段的临时分配基本不变，因为响应输出契约未变；优化减少的是查询构造阶段的对象创建与保留量。

### 4.2 绘图输出一致性

| 字段数 | 飞行数据 | JSON 字节数 | JSON SHA-256（基线与最新相同） | PNG 字节数 / SHA-256（基线与最新相同） |
|---|---:|---:|---|---|
| 24 | `384184474503483392` | 95,778,256 | `e4d2df5303997b9903466f65666052fde174c74e52996459604b80262bdfb8d7` | 42,351 / `cd4e7debc3fea6b5b98f06a421635d7432fe1e385f06ad592b22f3a814569cf2` |
| 24 | `391153662145073152` | 95,778,904 | `f130d5f5c2b5245ef02a1257ae7c13ae22eb603c5de2dcd66074cbfbe837e605` | 42,351 / `cd4e7debc3fea6b5b98f06a421635d7432fe1e385f06ad592b22f3a814569cf2` |
| 48 | `384184474503483392` | 218,785,808 | `be577ae02d691547c101811d40b0a995b816e9d008e09903f88eaee0da5cf446` | 47,467 / `3528d051446d6f62c643fe8e4c536f99689640d2cbe516c565baeadfedf5d872` |

## 5. 结论与边界

1. **判读链路**：整阶段线程累计分配下降约 0.9%~11.0%，6 个阶段合计下降 5.5%；其中采集阶段存活堆下降 37.6%、标准化序列存活堆下降 33.6%。
2. **绘图链路**：24 字段查询峰值堆下降约 31%~32%、响应保留堆下降约 54.4%；48 字段查询峰值堆下降 23.8%、响应保留堆下降 57.7%。JSON 序列化临时分配基本不变。
3. **正确性**：判读输出 JSON 逐字节一致，绘图响应 JSON 与 PNG 渲染结果字节级一致，32 项回归测试通过，未发现功能回退。
4. **边界**：以上收益为对象表示与驻留范围优化带来的常数因子下降；整包无时间窗/LIMIT 读取、`maxRows` 预算未生效、异步任务整模板读取等问题仍在，现场 60 GB 级内存增长的风险未被本次优化封顶，仍需按 task-03.3 分析中的 R1/R2 等边界与硬预算方案继续处理。

## 6. 复现与原始记录

- 验证脚本与逐轮日志：`C:\Users\sheng\AppData\Local\Temp\task033-final-verify\`
  - `setup.py`：编译 `0f868ee9` 基线覆盖类与探针
  - `run.py`：运行判读/绘图/信号采集探针
  - `judge-r1/r2-{baseline,latest}.log`：判读链路两轮对照；`baseline-judge-*.json` / `latest-judge-*.json`：判读输出
  - `graph24-r1/r2-{baseline,latest}.log`、`graph48-{baseline,latest}.log`：绘图链路对照
  - `signal-{baseline,latest}.log`：采集/标准化存活堆对照
- 基线覆盖类清单：`0f868ee9..HEAD` 的 16 个生产 Java 类（`GraphPoint`、`GraphSeriesVO`、`GraphQueryService`、`PackedColumns`、`JudgementDataPreparationService`、`JudgementDataProvider`、`JudgementSampleCollector`、`SignalQualityCollector`、`SignalSeriesNormalizer`、`RuleRunner`、`AssertHeartbeatKeywordExecutor`、`SignalOperations`、`KeywordVariable`、`MatchedSampleAggregator`、`SignalPoint`、`TaskPhaseExecutor`）
