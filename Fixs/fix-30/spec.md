# fix-30 任务规格：ClickHouse 飞参心跳字改为从 0 随时间递增

状态：**✅ 已闭环（2026-12-02：数据订正完成并终验通过）**

> 本文档为执行前快照，内容未随实施改动；实际落地与本文的差异见文末「§9 实施后差异」。

## §0a 上游依据

用户需求（2026-12-02）：「对 flight_platform.`FlightData20261126_FP` 中的每包数据中的心跳字这个数据进行修改，改为从 0 开始随时间递增加 1」。

补充口径（用户明确）：**「不用查规则，只用管数据」** —— 本任务只改 ClickHouse 物理数据，不动判读规则、不动平台代码。

本任务为**纯数据订正任务**，不涉及前后端代码改动。

### 调研结论（2026-12-02 实库核对）

| 项 | 事实 | 取证方式 |
|---|---|---|
| 目标表 | `flight_platform.FlightData20261126_FP`，MergeTree，`PARTITION BY data_id`，`ORDER BY (pack_name, pack_index)` | `SHOW CREATE TABLE` |
| 数据规模 | 565756 行 = 4 个 block × 141439 包 | `SELECT count(), uniqExact(pack_name)` |
| 数据归属 | 单文件单分区：`data_id=b0c1d2e3-…6789`，`data_name=数据判读测试专用数据-260323-V1.dat`，`icd_version=1002`，`DATA_INFO` 中 `associated_state=1` | `DATA_INFO` 全列查询 |
| 心跳字位置 | `pack_value` 数组**第 34 位**（1-based） | 双向确认：① `FP_ICD_RULE` 中 `param_name='心跳字'` 的 `sheet_index=34`（四个 block 一致，`start_byte=28, bit_length=32`）② `pack_value[36]` 取值为 −116.6847222（经度），与 `sheet_index=36=经度` 对齐 |
| 当前值 | 全表 565756 行该位**均为 0** | `countIf(pack_value[34]=0)=565756, countIf(pack_value[34]!=0)=0` |
| 数组长度 | 全表均为 220（task-01.6 已把 44 扩到 220，为 group 域子变量预留占位） | `GROUP BY length(pack_value)` |
| 时间轴 | `milli_sec` 恒定 **15 ms/包**（141438 个间隔全部 = 15），`pack_index` 1→141439，与时间戳**严格一一对应** | `lag(milli_sec) OVER (ORDER BY pack_index)` 差值分布；`countIf(pack_index-1 <> (milli_sec-1787760000000)/15)=0`（四个 block 均 0 偏差） |
| 四个 block | `[80H]Block1` `[4080H]Block2` `[8080H]Block3` `[C080H]Block4`，各 141439 行，`min/max(pack_index)` 与 `min/max(milli_sec)` 完全相同 | `GROUP BY pack_name` |

### 与判读链路的耦合核实

- 判读的「拍数」`beat` 由 [SignalSeriesNormalizer.java](../../backend/flight-platform-backend/flight-platform-app/src/main/java/com/huike/flight/platform/business/judgement/data/SignalSeriesNormalizer.java) 在读入后**从 0 自增生成**，与 `pack_value` 中任何字段值无关 → 改心跳字**不会**改变 `AssertHeartbeat` 等关键词的拍数语义。
- 平台对 ClickHouse **只读**（`ClickHouseFlightDataQueryAdapter` 内无 INSERT），本任务也不引入平台侧写入。
- 采样缓存 TTL 5 分钟（`flight.ingestion.cache-ttl`），改数据后旧缓存自然过期，无需清库。

## §0b 接手的前置问题

无前置问题。本次为用户新提数据订正需求，不涉及看板 §4.2 已登记的 fix-02 / fix-03 / fix-22。

## §1 任务目标

### 1.1 做什么

把 `flight_platform.FlightData20261126_FP` 每包（每行）数据的心跳字（`pack_value[34]`）由**恒为 0** 改为**从 0 开始、随时间每包递增 1**。

### 1.2 什么算成

- 全表 `pack_value[34] == pack_index - 1`（即首包为 0、末包为 141438），零行偏差；
- `pack_value` 数组长度仍为 220；
- 除第 34 位外，**其余 219 位逐行逐位与改写前完全一致**；
- 行数、block 分布、时间戳序列不变。

### 1.3 本任务不碰

- 判读规则 / 关键词 / 模板：**不改**（用户明确「不用查规则，只用管数据」）。
- 平台代码、前端、后端：**零改动**。
- 达梦 DM8 侧任何表：**不动**。
- 已有备份表 `FlightData20261126_FP_bak_20261130`（`pack_value` 长度 **44**，为 task-01.6 扩容**前**的旧版）：**不动**，不可用于本次回滚。
- ClickHouse 其余表（`FP_ICD_RULE` / `DATA_INFO` / `FT_RECORDS_DATA` 等）：**不动**。

### 1.4 任务分解（流程 → 步骤）

| 流程 | 名称 | 目标 | 产物 | 验收判据 | 对应 spec 章节 |
|---|---|---|---|---|---|
| F1 | 立项与快照 | 固化改写前基线数据 | spec.md / tasks.md / 看板行 + 改写前统计 | 基线四项统计已记录（行数 565756、长度 220、心跳全 0、时间轴 15ms） | §0a |
| F2 | 备份 | 建本次专用备份表，保留可回滚副本 | `FlightData20261126_FP_bak_20261202` | 备份表行数 = 565756、`length(pack_value)` 全 = 220、心跳位全 = 0 | §4.1 |
| F3 | 改写建表 | 新表写入改写后数据并逐项校验 | `FlightData20261126_FP_new` | 新表行数 = 565756；心跳位偏差行数 = 0；数组长度全 220；第 34 位以外与原表逐行一致 | §4.2 |
| F4 | 原子换表 | RENAME 切换 + 换后终验 | 原表 = 新数据 | 换后原表名下心跳位偏差 = 0、其余位一致、行数不变；备份表仍可回滚 | §4.3 |

## §2 规格来源与出入

| 来源 | 原文 | 仓库/实库事实 | 本任务采用 |
|---|---|---|---|
| 用户需求 | 「每包数据中的心跳字…改为从 0 开始随时间递增加 1」 | 心跳字当前恒 0 | 首包（`pack_index=1`）写 0，其后每包 +1 |
| ICD 规则表 | `FP_ICD_RULE.sheet_index=34 → 心跳字`（四 block 一致） | `pack_value` 数组第 34 位 | 改写第 34 位（1-based） |
| 时间轴事实 | — | 15 ms/包、`pack_index` 与时间严格一一对应 | 递增基准取 `pack_index`（与「随时间」等价，且不依赖时间戳基准值假设） |

**递增基准的选择**：`pack_index - 1` 与 `(milli_sec - 起始时间) / 15` 在本表**完全等价**（已验证 0 偏差）。取 `pack_index - 1` 的理由：不依赖「起始时间戳」这一外部常量，改写语句自洽。

## §3 决策点（已确认）

| # | 决策 | 结论 | 来源 |
|---|---|---|---|
| D1 | 执行方式 | **新表 INSERT SELECT + RENAME 原子换表**（不原地 mutation）。备选：原地 `ALTER TABLE … UPDATE`（mutation 期间新旧混合、失败需重跑、原表不可回滚）——被否决 | 用户拍板 |
| D2 | 备份策略 | **建本次专用备份表** `FlightData20261126_FP_bak_20261202`（220 长度全量副本）。备选：只靠换表保留原表——被否决（回滚路径不够直观，且换表中间态易被误删） | 用户拍板 |
| D3 | 递增基准 | `pack_index - 1`（首包 0、每包 +1、末包 141438） | 实现侧定案（等价于按 15 ms/包随时间递增，已验证） |
| D4 | 心跳字取值范围 | `pack_value` 为 `Array(Float64)`，心跳字写入 `toFloat64(pack_index - 1)`；最大 141438 在 Float64 精确整数范围内，无精度损失 | 实现侧 |
| D5 | 范围边界 | 仅改 `pack_value[34]`，其余 219 位原样复制；数组长度保持 220 不变 | 实现侧 |
| D6 | 是否同步改判读规则 | **不改**（用户明确「只用管数据」）；已核实判读拍数由 `SignalSeriesNormalizer` 自增生成，与心跳字字段解耦，无副作用 | 用户拍板 + 实现侧核实 |

## §4 实施范围

**唯一实施对象**：ClickHouse 数据库 `flight_platform` 的表结构与数据。**前后端代码零改动**。

### 4.1 F2 备份

```sql
CREATE TABLE flight_platform.FlightData20261126_FP_bak_20261202
AS flight_platform.FlightData20261126_FP;
```
（`CREATE TABLE … AS` 复制结构与全量数据，56 万行约 98 MiB）

### 4.2 F3 改写建表

```sql
CREATE TABLE flight_platform.FlightData20261126_FP_new
AS flight_platform.FlightData20261126_FP;

INSERT INTO flight_platform.FlightData20261126_FP_new
SELECT
    data_id, data_name, pack_name, pack_index, milli_sec,
    arrayConcat(
        arraySlice(pack_value, 1, 33),          -- 原第 1..33 位
        [toFloat64(pack_index - 1)],            -- 第 34 位 = 新心跳字
        arraySlice(pack_value, 35)              -- 原第 35..220 位
    ) AS pack_value
FROM flight_platform.FlightData20261126_FP;
```

改写表达式已用只读 SELECT 预演验证：新长度仍 220、第 34 位为 0/1/2…、第 36 位（经度）与原值一致。

### 4.3 F4 原子换表

```sql
-- 换表前：确认新表校验通过
RENAME TABLE flight_platform.FlightData20261126_FP      TO flight_platform.FlightData20261126_FP_old_20261202,
             flight_platform.FlightData20261126_FP_new  TO flight_platform.FlightData20261126_FP;
```
换表后原表内容保留在 `FlightData20261126_FP_old_20261202`，加上 `_bak_20261202` 构成双备份；换表终验通过后删除 `_old_20261202`（避免冗余占用），保留 `_bak_20261202` 作为唯一回滚副本。

## §5 关键行为契约

- **幂等性**：改写语句幂等（目标值只由 `pack_index` 决定，与当前值无关）；已改写的表重复执行不产生变化。
- **原子性**：换表由单条 `RENAME TABLE` 完成，切换瞬间不存在「部分行已改、部分行未改」状态。
- **回滚路径**：`RENAME TABLE` 换回，或 `INSERT SELECT` 从 `_bak_20261202` 复原。
- **数据一致性**：改写只触碰 `pack_value` 的第 34 位，其余位按原顺序原样 `arraySlice` 复制；`data_id`/`data_name`/`pack_name`/`pack_index`/`milli_sec` 全部原值透传。

## §6 验证方案

全部为只读 SQL（可执行命令 + 期望输出）：

```sql
-- V1 心跳位正确性：期望 mismatch = 0
SELECT count() AS total,
       countIf(pack_value[34] <> toFloat64(pack_index - 1)) AS mismatch
FROM flight_platform.FlightData20261126_FP;

-- V2 数组长度未变：期望仅 (220, 565756)
SELECT length(pack_value) AS len, count() FROM flight_platform.FlightData20261126_FP GROUP BY len;

-- V3 首末包抽查：期望 (1,0) 与 (141439,141438)
SELECT pack_index, pack_value[34] FROM flight_platform.FlightData20261126_FP
WHERE pack_name='[80H]Block1' AND pack_index IN (1,2,141439) ORDER BY pack_index;

-- V4 其余位未变（与备份表逐行比对，排除第 34 位）：期望 diff_rows = 0
SELECT count() AS diff_rows FROM
(SELECT data_id, data_name, pack_name, pack_index, milli_sec,
        arraySlice(pack_value,1,33) AS head, arraySlice(pack_value,35) AS tail
 FROM flight_platform.FlightData20261126_FP
 UNION ALL
 SELECT data_id, data_name, pack_name, pack_index, milli_sec,
        arraySlice(pack_value,1,33), arraySlice(pack_value,35)
 FROM flight_platform.FlightData20261126_FP_bak_20261202) -- 需按五元组对齐后比对
```

V4 精确写法：以 `(data_id, pack_name, pack_index)` 为键做全外连接比较头尾数组。

## §7 风险

| # | 风险 | 处置 |
|---|---|---|
| R1 | 误改数组其他位 | 改写表达式已只读预演验证（第 36 位经度保持不变）；换表前后用 V4 全行比对头尾 219 位 |
| R2 | 换表中断导致表缺失 | `RENAME TABLE` 是单语句原子操作；换表后立即终验，若异常可用 `_old_20261202` 或 `_bak_20261202` 换回 |
| R3 | 采样缓存仍返回旧值（全 0 心跳） | 缓存 TTL 5 分钟自然过期；用户眼验前刷新或等待即可，无需清库 |
| R4 | 心跳值超出 Float64 精确整数范围 | 最大 141438 ≪ 2^53，无精度风险 |
| R5 | 判读/绘图链路出现异常 | 已核实判读拍数由 `SignalSeriesNormalizer` 自增生成、与字段值解耦；平台对 ClickHouse 只读，无代码侧适配需求 |
| R6 | 磁盘占用翻倍（备份表 + 新表 + 原表 ≈ 300 MiB） | 换表终验通过后删除 `_old_20261202`，仅保留 `_bak_20261202` |

## §8 待澄清项

无。

## §9 实施后差异

**实施完成（2026-12-02）**，F1~F4 全部通过，无返工、无回退。

### 实际执行序列

| 步骤 | 实际动作 | 结果 |
|---|---|---|
| F2.1 | `CREATE TABLE …_bak_20261202 AS …FlightData20261126_FP` | 成功 |
| F2.1b | **补** `INSERT INTO …_bak_20261202 SELECT * FROM …FlightData20261126_FP` | 成功 |
| F3.1 | `CREATE TABLE …_new AS …FlightData20261126_FP` | 成功 |
| F3.2 | `INSERT INTO …_new SELECT … arrayConcat(arraySlice(pack_value,1,33),[toFloat64(pack_index-1)],arraySlice(pack_value,35))` | 插入 565756 行 |
| F4.1 | `RENAME TABLE …FlightData20261126_FP TO …_old_20261202, …_new TO …FlightData20261126_FP` | 原子切换成功 |
| F4.3 | `DROP TABLE …_old_20261202` | 已删除（冗余中间表） |

### 与 spec 的差异

**D-a｜`CREATE TABLE … AS` 在 ClickHouse 中只复制结构、不复制数据。**
spec §4.1 原以为该语句即产生全量副本，实测备份表建完为 0 行，必须补一条 `INSERT INTO … SELECT *`。已在 tasks.md F2 增补 F2.1b。**对后续同类任务：ClickHouse 建副本一律「CREATE … AS + INSERT … SELECT」两步。**

### 验证结果（全部只读 SQL 实测）

| 项 | 期望 | 实测 |
|---|---|---|
| 换后行数 | 565756 | **565756** ✅ |
| 心跳位偏差 `countIf(pack_value[34] <> toFloat64(pack_index-1))` | 0 | **0** ✅ |
| 数组长度 | 全 220 | min=220 / max=220 ✅ |
| block 数 | 4 | 4 ✅ |
| 时间轴 | 1787760000000 ~ 1787762121570 | 完全一致 ✅ |
| 与备份表逐行比对非心跳位（data_name / milli_sec / 前 33 位 / 后 186 位）差异行数 | 0 | **0** ✅ |
| 首末包抽查 | Block1/Block4 的 1→0、2→1、141439→141438 | 全部符合 ✅ |

### 当前表清单

| 表 | 行数 | 说明 |
|---|---|---|
| `FlightData20261126_FP` | 565756 | **改写后**（心跳字 = pack_index − 1） |
| `FlightData20261126_FP_bak_20261202` | 565756 | 本次回滚副本（心跳字全 0） |
| `FlightData20261126_FP_bak_20261130` | 565756 | task-01.6 扩容前旧版（长度 44），未触碰 |

### 回滚语句（如需还原为全 0 心跳）

```sql
-- 方式一：直接从备份表复原到原表名
CREATE TABLE flight_platform.FlightData20261126_FP_restore
AS flight_platform.FlightData20261126_FP_bak_20261202;
INSERT INTO flight_platform.FlightData20261126_FP_restore
SELECT * FROM flight_platform.FlightData20261126_FP_bak_20261202;
RENAME TABLE flight_platform.FlightData20261126_FP         TO flight_platform.FlightData20261126_FP_discarded,
             flight_platform.FlightData20261126_FP_restore TO flight_platform.FlightData20261126_FP;
```

### 遗留

- **无代码改动**，前后端零变更，平台对 ClickHouse 仍为只读。
- 判读规则未动（用户口径「不用查规则，只用管数据」）；已核实判读拍数由 `SignalSeriesNormalizer` 自增生成，与心跳字字段值解耦。
- 采样缓存中可能残留心跳字旧值（全 0），TTL 5 分钟自然过期，无需清库。
- 用户眼验项：绘图/判读界面查看「心跳字」曲线是否为 0→141438 递增锯齿。

