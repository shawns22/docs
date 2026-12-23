# task-01.6 任务清单：ClickHouse FP_ICD_RULE 映射失效导致绘图无法显示

状态：🟡 立项（2026-11-27，待开发）

## §0 开工前基线

- 后端 git 仓库：`main` 分支（独立仓库，单独提交）
- docs git 仓库：`main` 分支（独立仓库，单独提交）
- ClickHouse：`http://localhost:8123`，用户 `flight` / `flight`，数据库名 `flight_platform`
- DM8：`jdbc:dm://localhost:5237`，用户 `SYSDBA` / `Huike@2406`，schema `FLIGHT`（通过 JDBC 直连，无 disql）
- 现状确认（已核对）：
  - ClickHouse `FP_ICD_RULE` 中 `rule_name='FlightData20261126-V1'` 的 `param_name` 为中文业务名（如"经度"、"真实空速"），与 DM8 `field_code`（`Field0`、`BoolField0`）不一致
  - ClickHouse `FP_ICD_RULE` 中 `sheet_name` 全为 `'0'`，`pack_name` 全为 `'flight'`，`system` 为 `'flight'`（脏数据，已有修复 SQL 待执行）
  - ClickHouse `FP_ICD_RULE` 中 `sheet_index` 范围 1..220，物理表 `pack_value` 长度仅 44，绘图时越界
  - DM8 `fp_flight_data` 唯一一行 `status='AVAILABLE'`，数据源问题已解决

## §任务步骤

| 步骤 | 内容 | → 期望 | 状态 |
|---|---|---|---|
| S1 | 决策 D1/D2：确认命名体系统一方向（改 DM8 `field_code` 还是改 ClickHouse `param_name`）、子字段处理方式 | 决策记录写入 spec.md §3 | ⏳ 待决策 |
| S2 | DM8：跑预查询，确认 `field_code` 与 `field_name` 差异行数 | 差异行数明确 | ⏳ 待执行 |
| S3 | DM8：执行 `UPDATE` 将 `field_code` 统一为 `field_name`（版本 1002），或生成 ClickHouse `param_name` 更新批次 | DM8 与 ClickHouse 命名体系一致 | ⏳ 待执行 |
| S4 | ClickHouse：执行 `fix_fp_icd_rule_sheet_name_20261126.sql`（备份 → 新建表 → 交换表名），修复 `sheet_name` / `pack_name` / `system` | 块名与 DM8/物理表一致 | ⏳ 待执行 |
| S5 | ClickHouse：按 DM8 `fp_icd_field`（`parent_field_id IS NULL`）的 `byte_offset` 排序，重新为 44 个顶层字段分配 `sheet_index` 1..44 | `sheet_index` 不越界 | ⏳ 待执行 |
| S6 | 绘图端到端验证 | 不再抛 `FIELD_MAPPING_MISSING`，可正常返回曲线数据 | ⏳ 待执行 |
| S7 | 提交变更（SQL 脚本提交到 docs 仓库；如涉及代码，分别提交到后端/前端仓库） | 变更可追溯 | ⏳ 待执行 |

## §未完成/移交项

| 项 | 原因 | 移交给 | 看板编号 |
|---|---|---|---|
| 无 | — | — | — |

## §决策记录

| ID | 决策 | 备选 | 结果 |
|---|---|---|---|
| — | 待用户确认 D1/D2 | — | — |

## §关键证据

（执行后填写）

## §实施记录

（执行后填写）
