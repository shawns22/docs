# task-01.6 任务规格：ClickHouse FP_ICD_RULE 映射失效导致绘图无法显示

状态：**🟡 立项**（2026-11-27，待开发）

> 本文档为执行前快照，内容未随实施改动；实际落地与本文的差异见文末「§9 实施后差异」。

## 0a 上游依据

- `docs/Refs/01-飞参判读平台后端AI协作工作流程与标准-20261125.md`：§3.1.5 简单任务简化规则；§4 代码改动边界（Z1~Z7 禁区）；§6 验证标准
- `docs/Refs/02-flight-platform-backend-项目结构分析报告-20261125.md`：ICD 映射链路、ClickHouse/DM8 表拓扑
- `docs/Refs/03-flight-platform-frontend-项目结构分析报告-20261125.md`：前端绘图调用后端绘图接口的链路
- 代码事实：
  - `flight-platform-app/src/main/java/com/huike/flight/platform/business/ingestion/adapter/ClickHouseFlightDataCatalogMapper.xml:67-85`：`selectFieldRoutes` 用 `rule_name + sheet_name + param_name` 查 ClickHouse `FP_ICD_RULE`
  - `flight-platform-app/src/main/java/com/huike/flight/platform/business/ingestion/service/DefaultFlightDataAccessService.java:244-250`：`requireSingleValidRoute` 匹配为空时抛 `FIELD_MAPPING_MISSING`
  - `flight-platform-app/src/main/java/com/huike/flight/platform/business/ingestion/service/IcdFieldRouteKeyResolver.java:52`：`sheet_name` 取自 DM8 `fp_icd_block.block_code`
  - `flight-platform-app/src/main/java/com/huike/flight/platform/business/ingestion/service/model/FlightParameterCoordinate.java:41`：`valueIndex`（即 `sheet_index`）必须 ≥1，且读取端 `ClickHouseFlightDataQueryAdapter.java:124` 会校验 `valueIndex > packValueLength` 抛 `PACK_VALUE_OUT_OF_BOUNDS`
  - ClickHouse 物理表 `FlightData20261126_FP` 的 `pack_value` 数组长度为 44；DM8 `fp_icd_field` 版本 1002 每块 44 个顶层字段（`parent_field_id IS NULL`）

## 0b 接手的前置问题

| 看板项 | 判定 | 理由 |
|---|---|---|
| — | 无适用 | `TASK-BOARD.md` 为空看板，历史任务已清零，无与本任务相关的待处理 fix |

## 1. 任务目标

- 做什么：修复 ClickHouse `FP_ICD_RULE` 中 `rule_name='FlightData20261126-V1'` 的 ICD 映射数据，使绘图时 `field_code`/`block_code`/`sheet_index` 能与 ClickHouse 侧 `param_name`/`sheet_name`/`sheet_index` 正确匹配，消除 `FIELD_MAPPING_MISSING` 与 `PACK_VALUE_OUT_OF_BOUNDS` 错误。
- 什么算成：绘图接口返回正常曲线数据，不再抛 `FIELD_MAPPING_MISSING`；ClickHouse `FP_ICD_RULE` 中 `sheet_name`/`pack_name`/`system` 与 DM8/物理表一致；`sheet_index` 在 1..44 范围内。
- 本任务不碰什么：不碰后端 Java 业务代码（除非确认必要）、不碰 `ruoyi-*` 框架模块、不改前端代码。

## 1.3 任务分解（共 5 步）

| 步骤 | 内容 | → 期望 | 对应章节 |
|---|---|---|---|
| S1 | DM8：将 `fp_icd_field` 版本 1002 的 `field_code` 统一为与 `field_name` 一致（或生成 ClickHouse 侧 `UPDATE` 批次将 `param_name` 统一为 `field_code`） | DM8 与 ClickHouse 命名体系一致 | §4 S1 |
| S2 | ClickHouse：执行 `fix_fp_icd_rule_sheet_name_20261126.sql`（备份 → 新建表 → 交换表名），修复 `sheet_name` / `pack_name` / `system` | 块名与 DM8/物理表一致 | §4 S2 |
| S3 | ClickHouse：按 DM8 `fp_icd_field`（`parent_field_id IS NULL`）的 `byte_offset` 排序，重新为 44 个顶层字段分配 `sheet_index` 1..44 | `sheet_index` 不越界，与 `pack_value` 数组下标一致 | §4 S3 |
| S4 | 绘图端到端验证 | 不再抛 `FIELD_MAPPING_MISSING`，可正常返回曲线数据 | §6 |
| S5 | 提交（如涉及 SQL 脚本文件，提交到 docs 仓库；如涉及代码，分别提交到后端/前端仓库） | 变更可追溯 | §9 |

## 2. 规格来源与出入

| 来源 | 原文 | 仓库事实 | 本任务采用 |
|---|---|---|---|
| issue.md | ClickHouse `param_name` 是中文业务名，与 DM8 `field_code` 编号体系不一致；`sheet_name`/`pack_name` 塌缩；`sheet_index` 越界 | 代码与数据库查询已核实 | 以 DM8 为基准，统一命名体系；修复 ClickHouse 映射数据 |
| 01 §6 | 验证需可执行命令 + 期望输出 | 后端 `mvn compile/test`，前端 `lint`/`build` | 纳入 §6 |

## 3. 决策点

| ID | 决策 | 备选 | 结果 |
|---|---|---|---|
| D1 | 命名体系统一方向：以 DM8 `field_name` 为准，还是将 ClickHouse `param_name` 改为 `field_code`？ | A: 改 DM8 `field_code`=`field_name`；B: 改 ClickHouse `param_name`=`field_code` | 待用户确认（建议 A，因 DM8 是主数据源，ClickHouse 是 ICD 真源但当前数据已脏） |
| D2 | `sheet_index` 重新分配时，子字段（`parent_field_id IS NOT NULL`）如何处理？ | A: 子字段复用父字段 `sheet_index`；B: 子字段不写入 ClickHouse 规则（仅保留顶层字段） | 待用户确认（建议 B，因绘图读取端只取顶层字段的 `pack_value[sheet_index]`） |

## 4. 实施范围

### 新建
- 无（SQL 脚本已存在于 `docs/.tmp/scripts/fix_fp_icd_rule_sheet_name_20261126.sql`，S3 的 `sheet_index` 重分配 SQL 需新建）

### 修改
- DM8（只读查询 + `UPDATE`）：
  1. `FLIGHT.ICD_FIELD`：`field_code` 统一为与 `field_name` 一致（版本 1002 范围内），或生成 ClickHouse `param_name` 更新批次
- ClickHouse（DDL/DML）：
  1. `FP_ICD_RULE`：修复 `sheet_name` / `pack_name` / `system`（已有 SQL，待执行）
  2. `FP_ICD_RULE`：重新分配 `sheet_index` 为 1..44（顶层字段）

### 测试改动
- 无（数据修复任务，无单测）

### 禁区外存量改动
- 无（不改后端 Java 代码，不改 `ruoyi-*`，不改前端）

## 5. 关键行为契约

- ClickHouse `FP_ICD_RULE` 中 `rule_name='FlightData20261126-V1'` 的每行 `sheet_name` 必须等于 DM8 `fp_icd_block.block_code`（`[80H]Block1` 等）
- ClickHouse `FP_ICD_RULE` 中每行 `pack_name` 必须等于物理表 `FlightData20261126_FP` 实际 `pack_name`
- ClickHouse `FP_ICD_RULE` 中每行 `system` 必须等于 `pack_name`
- ClickHouse `FP_ICD_RULE` 中每行 `sheet_index` 必须在 1..44 范围内（顶层字段）
- 绘图接口 `SELECT count() FROM FP_ICD_RULE WHERE rule_name='FlightData20261126-V1' AND sheet_name='[80H]Block1' AND param_name='<field_code>'` 应返回 1
- 不影响其他 `rule_name`（如 `机型1-V1`）的数据

## 6. 验证方案

| 层级 | 可执行命令 | 期望输出 |
|---|---|---|
| ClickHouse 只读 | `SELECT count() FROM flight_platform.FP_ICD_RULE WHERE rule_name='FlightData20261126-V1' AND sheet_name='[80H]Block1' AND param_name='<field_code>'` | 返回 1 |
| ClickHouse 只读 | `SELECT sheet_name, pack_name, count() FROM flight_platform.FP_ICD_RULE WHERE rule_name='FlightData20261126-V1' GROUP BY sheet_name, pack_name` | 4 行，每行 cnt=220，且 `pack_name` ∈ {Block1..Block4} |
| ClickHouse 只读 | `SELECT max(sheet_index), min(sheet_index) FROM flight_platform.FP_ICD_RULE WHERE rule_name='FlightData20261126-V1'` | max=44，min=1 |
| 后端编译 | `mvn -o -pl flight-platform-app -am compile` | EXIT=0 |
| 绘图端到端 | 调用绘图接口，选择数据后点击绘图 | 返回曲线数据，不抛 `FIELD_MAPPING_MISSING` |

> 涉及错误码/权限/事件契约时需跑 `ErrorCodeCatalogTest` / `KafkaContractTest` / `BusinessPermissionContractTest`：本任务不新增错误码、不改事件、不改权限，故不强制。

## 7. 风险

| 风险 | 处置 |
|---|---|
| ClickHouse `UPDATE` 修改主键列受限（`sheet_index` 在排序键中） | 采用「建新表 + 数据迁移 + RENAME 交换」方式，见 `fix_fp_icd_rule_sheet_name_20261126.sql` |
| DM8 `field_code` 更新后，其他依赖 `field_code` 的逻辑受影响 | 仅改版本 1002 范围，先跑预查询确认差异行数 |
| 子字段与顶层字段 `sheet_index` 冲突 | 仅为 `parent_field_id IS NULL` 的顶层字段分配 `sheet_index`，子字段复用父字段索引或不写入 |

## 8. 待澄清项

- D1：命名体系统一方向（改 DM8 还是改 ClickHouse），需用户确认
- D2：子字段处理方式，需用户确认

## 9. 实施后差异

（执行后填写）
