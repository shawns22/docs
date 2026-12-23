# task-03.3 现场任务执行 Java 内存暴涨（超过 60 GB）导致软件崩溃

**已立项，已完成静态分析（含资源释放、实体字段类型与异步读取取消核查），待现场取证与修复范围确认**（2026-12-18）

## 背景

现场部署 task-03.2（跨 ICD 按报文字节偏移映射）与 task-03.1（Group 多位子字段打包与三链路优化）之后，仅执行少量任务，后端 Java 进程内存占用就超过 60 GB，随后软件崩溃。需先完成根因分析与现场取证，再决定修复范围。

## 现象

- 环境：现场生产环境，后端 Java 进程。
- 触发：升级后执行少量任务，内存持续上涨并超过 60 GB，最终软件崩溃。
- 本地：尚未复现（本地样例仅 141,439 行/报文、32 字段，内存规模远小于现场）。

## 初步判断（详见 analysis.md）

内存暴涨不是单点泄漏，而是既有「全报文物化 + 无预算」的读取路径，在两次修改后被放大到现场数据规模：

1. `a049acee`（2026-11-26「sql 读取优化」）把读取改为整包数组物化：`FIELD_READ_SQL` 不绑定时间范围、无 `LIMIT`；`readFieldsForJudgement` 忽略 `maxRows`；`JudgementSampleCollector` 的行数/值点数预算检查被注释掉，`maxReturnPoints` 在 `readFields` 路径失效。
2. task-03.2 将跨 ICD 映射从容易失败的名称匹配改为「报文字节偏移 + 位偏移 + 位宽」匹配，原先大量映射失败的字段开始命中，单次任务实际读取的字段数量级增加。
3. task-03.1 开启 Group 打包后，读取仍整包分配数组；判读仍在消费处逐字段展开为 `SignalPoint` 对象；绘图/报告链路还保留整批数据与额外副本。
4. 异步任务的阶段分析、规则判读、报告图生成阶段都以「整模板数据需求」一次性 `prepare`，`行数 × 字段数` 个 `SignalPoint` 常驻内存并伴随标准化副本，现场数据下可达数十 GB。

## 补充分析（2026-12-17 追加，详见 analysis.md §8）

### 资源释放核查

- 全仓核查静态集合、ThreadLocal、线程池、JDBC、S3、HTTP、Playwright、Redis 临时键，**未发现会导致 60 GB 级持续增长的经典泄漏**：无无界静态缓存；`JudgementResultBudget`/`JudgementExecutionGate` 的 ThreadLocal 在关闭时 `remove`；`TaskWorker` 心跳线程 finally 关闭；`InboxWorker.heartbeatExecutor` 有 `@PreDestroy`；JDBC 走 `JdbcTemplate`/MyBatis 自动关闭；S3 SDK、gzip、ICD XML、Playwright 均 try-with-resources；`FlightDataSampleCache.openWriter`/`readIfPresent` 全仓无调用且 Redis 键有 TTL。
- 内存「阶梯上涨」机制：大对象图在单次任务/请求内多份并存并随并发叠加，推高堆 committed 水位，GC 后 JVM 通常不立即归还 OS；未设 `-Xmx` 时默认上限可达物理内存 25%，故表现为涨到 60 GB 后 OOM/崩溃。
- 次要资源风险：`RenderConfig` 的 `RestTemplate` 无连接/读取超时；多处 `PageHelper.startPage` 缺 finally 清理；报告下载/预览整文件 `byte[]`、`ReportImageResolver` 全部图片 base64、PDF 每次新起 Playwright Chromium（非堆/子进程内存）；`EngineResultGzip` 与 `TaskResultCacheService` 会把整份结果 JSON 复制多份；遗留 `FlightDataSample`（每行两个 `Map<Long, Double>`）路径若被回退调用则单行成本极高。

### 数据实体字段类型与列式数组

- **`SignalPoint`**：`Long beat` 每点自动装箱 24 B，`SignalSeriesNormalizer` 每点 `new SignalPoint` + `List.copyOf`，稳定后约 68~80 B/点；`beat` 改原始 `long` 可省约 16~24 B/点，改列式原始数组（`long[]` 时间戳 + `double[]` 值 + `int[]` beat/segment）可降到约 24 B/点并消除标准化副本。
- **`GraphPoint` / 绘图链路**：`Long packIndex`、`Double value/rawValue` 逐点装箱约 90~110 B/点；`FlightDataGraphDataAligner` 每曲线先 `sorted()` 复制，再为每个点 `copyWithTimestamp`、为缺失时刻新建占位 `GraphPoint`，且对齐先于抽样（默认上限 20 万点/曲线）；`GraphSeriesVO` 逐点 `BigDecimal`+`Integer` 并产生 8 份列表副本，响应组装峰值约 200~250 B/点。
- **列式数组（SOA）**：同一字段拆成平行原始数组，下标 i 对应第 i 个点；无对象头、无装箱、无列表引用槽与对齐填充，GC 扫描与 CPU 缓存更优。对前端 JSON、判读结果 JSON、数据库表、任务快照、Kafka 消息**均不改变契约**；但必须锁定排序、拍数递增、5 秒断段、无效值过滤、对齐空位 `null` 输出等语义，按「`SignalPoint.beat` 原始化 → 判读内部列式化 + 结果组装边界适配 → 绘图链路列式化 + 自定义序列化」分阶段实施。
- **其他**：`PackedColumns` 异常 lane 当前分配整列 `double[]` + `BitSet`，建议稀疏化或回退直接列；`ChartRenderRequest` 每点 `double[]`（32~40 B）与打包副本、`PackedGraphData` 复制可优化；`FlightFieldBatch.getValuesByFieldId()` 对 packed 批次每次全量解包；元数据实体（`IcdField`/`IcdBlock` 等）包装字段可忽略。
- **边界**：同机型 ICD 间显式字段映射已单独立项为 [fix-64](../../Fixs/fix-64/issue.md)，解决映射正确性与可维护性，**不解决本任务内存问题，不承诺内存收益**。

### 修复候选更新

在 `analysis.md §6` 原 R1~R5 基础上追加：

- **R6（P1，交互绘图链路）**：`GraphPoint`/`GraphSeriesVO` 原始类型化与列式响应，去 `BigDecimal`/`Integer`/多层列表副本；`FlightDataGraphDataAligner` 去全量排序副本与逐点对象复制，避免先全量对齐再抽样。
- **R7（P1，判读序列列式化，与 R3 合并）**：`SignalPoint.beat` 原始化或序列改原始列数组，`SignalSeriesNormalizer` 原地标准化。
- **R8（P2，资源与峰值护栏）**：`RestTemplate` 超时、`PageHelper` finally 清理、报告并发/流式与结果文档去多份副本、清理遗留 `FlightDataSample` 路径。
- **R9（P1，异步读取取消 / 超时中断）**：读取层当前拿不到 `ExecutionControl`，普通分支与打包分支都先读完整个报文并构建数组，才在 `JudgementSampleCollector` 批次入口检查；任务租约失效或执行超时后，已发出的 ClickHouse 整包查询仍会继续查询、解码和分配内存。需增加读取中按固定行数的检查与 pack 前后检查、保证取消异常原样透传，并验证 JDBC 阻塞时可通过查询超时或取消及时退出。

## 补充分析（2026-12-18 追加，详见 analysis.md §9）

### 异步读取取消缺口

- 代码核查结论，尚未实测失效后停止延迟。读取层（`DefaultFlightDataAccessService`、`ClickHouseFlightDataQueryAdapter`）不持有 `ExecutionControl`，`FlightDataReadQuery` 无取消入口；检查点仅有准备层读前/读后与 `JudgementSampleCollector.handleFields` 的批次入口（整包交给收集器时才触发）。
- 停止延迟由三部分组成：租约失效心跳发现（约 10s 周期）、当前整包 JDBC 读取与解码（SQL 无时间过滤、无 `LIMIT`，`maxRows` 被忽略）、JDBC 阻塞时无主动取消（未设 `queryTimeout`，仅有 5s 连接超时 / 30s socket 或 query 超时，需实测驱动行为）。
- 后续 pack 通常因当前包抛异常而不再发起；例外是空 pack 不回调 consumer（连续空包不触发检查），以及 `createProvider` 的 `summarize` 循环结束才检查一次。
- 不会产生错误结果（提交前会校验租约/超时），但失效后继续占用线程、内存与同步判读的判读闸门许可，并可能与重试/重新派发叠加，放大内存峰值。
- 与 R1（时间窗/`LIMIT`）、R2（判读预算）是独立问题，单列为 R9。

## 目标

- 输出可验证的根因链路、证据与优先级排序（[分析报告](./analysis.md)）。
- 明确现场取证项（JVM 参数、堆直方图/GC 日志、读取日志）与本地复现用例。
- 给出修复候选方案 R1~R9 与验证口径，经用户确认后再进入实施。

## 非目标

- 当前阶段只立项并维护 issue 与 analysis 文档，不修改代码、配置或数据库。
- 不在本阶段执行回滚或重新部署。

## 关联

- [分析报告](./analysis.md)
- [task-03.1](../task-03.1/issue.md) · [task-03.2](../task-03.2/issue.md)
- 同机型 ICD 映射（独立 fix，非内存修复）：[fix-64](../../Fixs/fix-64/issue.md)
- 引入全量读取路径的历史提交：`a049acee`（2026-11-26「sql 读取优化」）
