# task-01.6 任务需求：ClickHouse FP_ICD_RULE 映射失效导致绘图无法显示

立项日期：2026-11-27  
过程稿：docs/Tasks/task-01.6/  
状态：🟡 立项（待开发）

---

## 背景

飞参判读平台绘图功能在选择数据后点击绘图时，后端抛出 `FIELD_MAPPING_MISSING`（字段缺少外部ICD映射），导致无法显示曲线。

经过排查，定位到 ClickHouse `flight_platform.FP_ICD_RULE` 表中 `rule_name='FlightData20261126-V1'` 的 880 行数据存在以下问题：

1. **`param_name` 是中文业务名**（如"经度"、"真实空速"、"燃油流量（重量）"），而后端绘图查询链路使用 DM8 `fp_icd_field.field_code`（如 `Field0`、`BoolField0`、`Field3`）去 ClickHouse 匹配 `param_name`，两边命名体系不一致，查询无结果；
2. **`sheet_name` 塌缩为 `'0'`**，与 DM8 `fp_icd_block.block_code`（`[80H]Block1` 等真实块名）不匹配；
3. **`pack_name` 塌缩为 `'flight'`**，与物理表 `FlightData20261126_FP` 的实际 `pack_name`（`[80H]Block1` 等完整块名）不匹配；
4. **`system` 列为 `'flight'`**，未与 `pack_name` 保持一致。

已执行部分操作：
- ClickHouse 物理表 `FlightData20261126_FP` 已通过重命名 `DIAG260323_FP` 创建，数据可读；
- ClickHouse `FP_ICD_RULE` 中 `sheet_name` / `pack_name` / `system` 已按 DM8 布局重建为正确块名（见 `docs/.tmp/scripts/fix_fp_icd_rule_sheet_name_20261126.sql`），但 **未执行**；
- **根本剩余问题**：`param_name` 仍是中文业务名，与 DM8 `field_code`（编号体系）不一致，绘图仍报 `FIELD_MAPPING_MISSING`。

---

## 现状分析（基于代码事实）

### 绘图 ICD 映射链路

| 步骤 | 来源 | 目标 | 关键文件/代码行 |
|---|---|---|---|
| 1 | `fp_flight_data` → 获取 `icd_rule_name`、`external_data_type` | — | `DefaultFlightDataAccessService.loadAvailableRegistration()` |
| 2 | 本地 `fp_icd_field` → 获取 `field_code` | `field_code`（如 `Field0`） | `DefaultFlightDataAccessService.loadFields()` |
| 3 | 本地 `fp_icd_block` → 获取 `block_code` | `block_code`（如 `[80H]Block1`） | `IcdFieldRouteKeyResolver.resolve()` |
| 4 | ClickHouse `FP_ICD_RULE` → `WHERE rule_name=? AND sheet_name=? AND param_name=?` | `sheet_name`=`block_code`，`param_name`=`field_code` | `ClickHouseFlightDataCatalogMapper.selectFieldRoutes()` |

### 核心矛盾

| 字段 | DM8 本地值 | ClickHouse 现状 | 匹配结果 |
|---|---|---|---|
| `field_code` / `param_name` | `Field0`、`BoolField0`、`Field3`（编号体系） | `经度`、`真实空速`、`燃油流量（重量）`（中文业务名） | ❌ 不匹配 |
| `block_code` / `sheet_name` | `[80H]Block1`、`[4080H]Block2`… | 已重建为正确块名（待执行 SQL） | — |
| `sheet_index` / `valueIndex` | — | 1..220（含子字段），物理表 `pack_value` 长度仅 44 | ❌ 越界 |

---

## 需求

### 1. 统一 `param_name` 与 `field_code` 命名体系

将 DM8 `fp_icd_field.field_code` 更新为与 `field_name` 一致（中文业务名），使其与 ClickHouse `FP_ICD_RULE.param_name` 保持同一命名体系；**或**将 ClickHouse `param_name` 更新为与 DM8 `field_code` 一致。

由用户确认具体方向（建议优先以 DM8 为准，统一为 `field_name`，因 ClickHouse 是 ICD 上游真源，但当前 ClickHouse 数据已脏，以 DM8 为基准重建更稳妥）。

### 2. 执行 ClickHouse `FP_ICD_RULE` 的 `sheet_name` / `pack_name` / `system` 修复

执行 `docs/.tmp/scripts/fix_fp_icd_rule_sheet_name_20261126.sql` 中的完整流程（备份 → 新建表 → 交换表名），将 `sheet_name` / `pack_name` / `system` 修复为与 DM8 `fp_icd_block.block_code` 一致的真实块名。

### 3. 修复 `sheet_index` 越界

ClickHouse 脏数据中 `sheet_index` 范围 1..220，而物理表 `pack_value` 数组长度仅 44，绘图时 `pack_value[sheet_index]` 越界。需按 DM8 `fp_icd_field`（`parent_field_id IS NULL`）的 `byte_offset` 排序，重新为 44 个顶层字段分配 1..44 的 `sheet_index`。

---

## 验收标准

- [ ] DM8 `fp_icd_field` 中 `field_code` 与 `field_name` 统一（版本 1002 范围内），或 ClickHouse `param_name` 与 DM8 `field_code` 一致
- [ ] ClickHouse `FP_ICD_RULE` 中 `rule_name='FlightData20261126-V1'` 的 `sheet_name` 与 DM8 `fp_icd_block.block_code` 一致
- [ ] ClickHouse `FP_ICD_RULE` 中 `pack_name` 与物理表 `FlightData20261126_FP` 实际 `pack_name` 一致
- [ ] ClickHouse `FP_ICD_RULE` 中 `system` 与 `pack_name` 一致
- [ ] ClickHouse `FP_ICD_RULE` 中 `sheet_index` 在 1..44 范围内，不越界
- [ ] 绘图接口不再抛 `FIELD_MAPPING_MISSING`，可正常返回曲线数据
- [ ] 后端 `mvn -pl flight-platform-app -am test` 相关测试绿（如涉及后端代码改动）
- [ ] 前端 `npm run lint` 0 errors，`npm run build` EXIT=0（如涉及前端代码改动）

---

> 注：本 issue 为任务立项需求文档，后续开发需按 `docs/Refs/01-飞参判读平台后端AI协作工作流程与标准-20261125.md` 编写 spec.md 与 tasks.md，并按 F1~Fn 流程逐条推进。所有提交均需您亲自确认后执行。
