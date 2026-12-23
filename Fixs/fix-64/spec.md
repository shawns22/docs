# fix-64 实施规格 · 同机型 ICD 间字段映射

**2026-12-17 · 已立项，待拍板与实施**

## 1. 范围与约束

- 仅作用于**跨 ICD 分支**（请求携带源 ICD 版本 ID，且与架次登记的目标 ICD 版本 ID 不同）；同版本路径、已发布快照契约、历史任务冻结坐标保持不变。
- 源 ICD 版本 = 规则模板/规则工程绑定的 `icd_version.id`（`requirements.getIcdId()` / 快照 `ruleVersion()`）。目标飞参 ICD 版本 = 架次登记 `fp_flight_data.fp_icd_version_id`（`FlightDataReadRegistration.icdVersionId`），对应本地 `icd_version`（`source_type = EXTERNAL`，`version_name = rule_name`，按 `(air_id, version_name)` 唯一）。
- 映射数据落达梦 DM8；ClickHouse 仅只读查询。不修改 task-03.3 涉及的读取链路，不引入新异步机制。
- **本 fix 不解决 task-03.3 的整包读取/预算失效导致的内存暴涨，不承诺内存收益**；若显式忽略误命中字段使读取字段减少，仅属附带效果。
- 映射结果只用于产出 `FlightParameterCoordinate` 所需的目标坐标，不改变读取、Group 打包、绘图、报告的现有契约与接口。

## 2. 数据模型

新增 DM8 表 `FP_ICD_FIELD_MAPPING`（同步补入 `sql/flight-dm.sql`，另出增量脚本 `sql/fix-64-icd-field-mapping-dm.sql`）。主键沿用雪花 `IdGenerator` 在应用层生成，不依赖数据库自增。

| 列 | 类型 | 说明 |
|---|---|---|
| `ID` | BIGINT NOT NULL | 主键（雪花 ID） |
| `AIR_ID` | BIGINT NOT NULL | 同机型 ID（生成时校验源、目标版本一致后写入） |
| `SOURCE_ICD_VERSION_ID` | BIGINT NOT NULL | 源 ICD 版本（规则模板侧） |
| `TARGET_ICD_VERSION_ID` | BIGINT NOT NULL | 目标飞参 ICD 版本（`fp_icd_version_id`） |
| `SOURCE_BLOCK_ID` | BIGINT NOT NULL | 源报文块 ID |
| `SOURCE_FIELD_ID` | BIGINT NOT NULL | 源字段 ID |
| `TARGET_BLOCK_ID` | BIGINT | 目标报文块 ID；`IGNORED` 时可为空 |
| `TARGET_FIELD_ID` | BIGINT | 目标字段 ID；`IGNORED` 时可为空 |
| `TARGET_SHEET_NAME` | VARCHAR(200) | 目标完整 `sheet_name`（取目标 `icd_block.block_code`） |
| `TARGET_PACK_NAME` | VARCHAR(200) | 目标 `pack_name`（取目标 `icd_block.block_name`） |
| `TARGET_VALUE_INDEX` | INT | 目标 `sheet_index`（`pack_value` 从 1 开始的取值下标） |
| `BYTE_SHIFT` | INT | 生成候选时使用的字节平移量（审计用） |
| `STATUS` | VARCHAR(16) NOT NULL | `AUTO` / `CONFIRMED` / `IGNORED` |
| `REMARK` | VARCHAR(500) | 备注 |
| `CREATED_AT` / `UPDATED_AT` | TIMESTAMP(6) | 创建/更新时间 |

约束与索引：

- 唯一索引 `(SOURCE_ICD_VERSION_ID, TARGET_ICD_VERSION_ID, SOURCE_FIELD_ID)`：同一版本对下每个源字段一条映射。
- 普通索引 `(AIR_ID, SOURCE_ICD_VERSION_ID, TARGET_ICD_VERSION_ID)`：按版本对批量加载与统计。
- 状态语义：
  - `AUTO`：自动生成，参与解析；
  - `CONFIRMED`：人工确认，参与解析；
  - `IGNORED`：人工忽略，解析时视为明确无对应，**不再执行位置兜底**。
- `UNMAPPED`（无候选）与 `AMBIGUOUS`（多候选无法消歧）不落映射行，作为生成/解析时的字段级诊断返回。

## 3. 目标坐标来源

目标字段定位以本地目标 ICD 为准：

- 目标报文块：`icd_block.message_id`（按无符号 32 位数值匹配）、`block_code`（完整 `sheet_name`）、`block_name`（`pack_name`）。
- 目标字段：`icd_field.field_code`（`param_name`）、`byte_offset`、`bit_offset_start`、`bit_size`。
- **`sheet_index` 缺口**：本地外部 ICD 同步当前未持久化 `sheet_index`（`ExternalIcdImportModelFactory` 未写入，`ICD_FIELD` 无该列），生成映射时需按目标版本 `version_name`（即 `rule_name`）+ `block_code`（`sheet_name`）+ `field_code`（`param_name`）一次性只读查询 `FP_ICD_RULE` 取得 `sheet_index` 并冻结进 `TARGET_VALUE_INDEX`；**运行期解析不再查询 ClickHouse 目录**。
- 可选后续（见 D1）：给 `ICD_FIELD` 增加 `SHEET_INDEX` 列并在外部同步写库，使生成也可完全本地离线。

## 4. 候选生成规则

1. **前置校验**：源、目标 ICD 版本均存在，且 `icd_version.air_id` 相同；任一不满足则拒绝生成并记录字段级诊断（不同机型不建立映射）。
2. **源字段范围**：仅对有效叶子字段生成；Group/Bit 组织容器父节点不建立映射；子字段坐标按现有规则换算为报文绝对坐标（XML 子字段逐层相对父域累加，EMF/外部绝对坐标保持不变，沿用 task-03.2 的数值 `messageId` 解析与位宽消歧）。
3. **平移量**：默认沿用「首选项 → 解析设置 → ICD 映射配置」的全局目标基准与源基准 28，计算 `shift = 目标基准 - 28`；映射行记录实际 `BYTE_SHIFT`。后续如现场确认同一版本对/报文需要不同平移量，再扩展按报文块覆盖（见 D2）。
4. **匹配条件**（与 task-03.2 一致）：目标块数值 `messageId` 相同、`target.byte_offset = source.byte_offset + shift`、`target.bit_offset_start = source.bit_offset_start`、`target.bit_size = source.bit_size`。
5. **结果分类**：
   - 0 候选 → `UNMAPPED` 诊断；
   - 1 候选 → `AUTO`；
   - 多候选且位宽无法唯一消歧（或存在多个不同 `sheet_name`/`value_index` 的同位置候选）→ `AMBIGUOUS` 诊断，**不自动选中、不写映射行**。
6. **重新生成**：不得覆盖 `CONFIRMED` / `IGNORED`；可新增缺失候选并更新 `AUTO`。需显式触发，不在只读查询路径中自动写库。

## 5. 解析顺序（跨 ICD 入口统一）

各入口（独立绘图、模板绘图、正式判读；后台图与详情读取任务冻结坐标）统一经 `DefaultFlightDataAccessService.resolveJudgement` 或其统一跨 ICD 解析方法：

1. 校验源、目标版本 `icd_version.air_id` 相同；不一致时记字段级诊断并拒绝该字段。
2. 按 `(sourceIcdVersionId, targetIcdVersionId, sourceFieldId)` 查 `FP_ICD_FIELD_MAPPING`：
   - `AUTO` / `CONFIRMED` → 用冻结的 `TARGET_SHEET_NAME`、`TARGET_PACK_NAME`、`TARGET_VALUE_INDEX`、`TARGET_FIELD_ID` 构造 `FlightParameterCoordinate`（保持现有目标物理包名与下标语义）；
   - `IGNORED` → 记字段级诊断（明确无对应），**不执行**位置兜底；
   - 无记录 → 回落 task-03.2 现有字节偏移 + 位置匹配兜底（兼容尚未生成映射的版本对）。
3. 仅唯一合法坐标进入准备结果/任务快照；冻结后详情与后台图直接读快照，不再次读取映射表。
4. 解析过程中不安装、不改变 `FlightFieldBatch` / Group 打包等读取层行为。

## 6. 服务接口与界面

- 后端（P0）：
  - 映射生成/刷新：按 `(sourceIcdVersionId, targetIcdVersionId)` 生成候选，返回统计与诊断；
  - 映射查询：返回版本对下全部映射行及统计（总数 / AUTO / CONFIRMED / IGNORED / UNMAPPED / AMBIGUOUS）；
  - 映射变更：单条确认（`CONFIRMED`）、单条忽略（`IGNORED`）、恢复自动。
  - 权限：若新增权限串，必须同步权限台账与 `BusinessPermissionContractTest`、`ErrorCodeCatalogTest`（Z5）；如复用既有 ICD 配置权限则需在 spec 落地前确认。
- 前端（P1，见 D4）：在现有「首选项 → 解析设置 → ICD 映射配置」下增加按「机型 + 源 ICD 版本 + 目标飞参 ICD 版本」查看映射表、统计与确认/忽略/重新生成操作；本期是否包含界面待拍板。

## 7. 待拍板

| # | 问题 | 建议 |
|---|---|---|
| D1 | `sheet_index` 获取：生成时只读查询 `FP_ICD_RULE` 冻结，还是本期同时给 `ICD_FIELD` 加 `SHEET_INDEX` 并在外部同步时写库 | 本期先查一次并冻结；`ICD_FIELD` 列扩展作为可选增量，不阻塞 |
| D2 | 字节平移量：继续单一全局 76，还是按版本对/按报文块覆盖 | 本期沿用全局计算并记录 `BYTE_SHIFT`；现场确认存在局部平移后再加块级覆盖 |
| D3 | `AUTO` 候选是否默认直接参与解析 | 默认参与（与现状 task-03.2 等价，避免回归）；人工只需用 `IGNORED` 排除误命中 |
| D4 | 本期是否包含前端映射管理界面 | P0 先交付后端服务/接口，界面放 P1 |
| D5 | `fp_icd_version_id` 为空的数据 | 返回字段级诊断，不猜版本；必要时按 `plane_type + rule_name` 兜底定位并记录来源 |
| D6 | 外部 ICD 规则变更但本地版本未更新（`ExternalIcdSyncService` 对已有版本直接复用，不刷新字段） | 映射记录生成时的版本 ID 与规则元信息；版本重建视为新版本对；自动失效提示列为后续 |

## 8. 预计改动位置

- SQL：`sql/flight-dm.sql`、`sql/fix-64-icd-field-mapping-dm.sql`
- 后端实体/Mapper：`business/icd/mapper/entity/IcdFieldMapping.java`、`business/icd/mapper/IcdFieldMappingMapper.java`、`resources/mapper/icd/IcdFieldMappingMapper.xml`
- 后端服务：新增 `IcdFieldMappingService`（生成、查询、统计、确认/忽略）；`DefaultFlightDataAccessService.resolveJudgement` 跨 ICD 分支接入映射优先 + 兜底
- 接口：ICD 映射相关 Controller（路径与权限沿用现有 ICD 模块约定）
- 前端（若 D4 纳入）：首选项解析设置映射表组件与 API
- 测试：新增映射生成/解析/同机型校验/IGNORED 阻止兜底/无映射回落单测；保留 task-03.2 现有测试全绿

## 9. 验收与验证

- 单元测试：同机型校验、`AUTO`/`CONFIRMED`/`IGNORED` 解析优先级、`IGNORED` 不再兜底、无记录回落 task-03.2、`UNMAPPED`/`AMBIGUOUS` 字段级诊断、`air_id` 不一致拒绝。
- 一致性：同一模板同一目标版本下，映射表启用后的解析结果与 task-03.2 偏移匹配结果逐字段一致；差异仅允许来自显式 `IGNORED`/`CONFIRMED` 覆盖。
- 回归：`mvn -o -pl flight-platform-app -am compile`、相关定向测试全绿；同版本解析、已发布快照契约、报表采样契约无变化。
- 明确不验证内存收益：读取上限与预算修复属 task-03.3。
