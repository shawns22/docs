# fix-29 任务规格：模板导入写问题清单被 version_id 非空约束拒绝

状态：**✅ 已闭环（2026-12-02：用户实库导入验证通过）**

## §0a 上游依据

用户前端执行 DataDiagnostics 工程导入（experimentName=演示执行）失败，贴出两段堆栈：

1. `DataIntegrityViolationException: dm.jdbc.driver.DMException: 违反列[VERSION_ID]非空约束` —— `TemplateImportIssueMapper.insert` 写 `fp_template_import_issue` 不含 version_id。
2. 用户手工给 INSERT 补列后：`ReflectionException: There is no getter for property named 'versionId' in ImportIssue` —— model 缺字段。

另有导入同刻日志（18:00-18:01，trace 6b0fec35/6b0fec5e）佐证：导入链路跑到 `persistIssues` 前全部正常，ERROR 收敛于 `TemplateImportService: DataDiagnostics 工程导入失败，experimentIndex=0, experimentName=演示执行`。

## §1 任务目标

### 1.1 做什么

打通 `fp_template_import_issue` 的 version_id 写读链路：model 补字段、导入落库时填真实语义值、SELECT 对称读出。热修性质（用户已动手改 INSERT），本任务补全并记录语义决策。

### 1.2 什么算成

导入含 OPEN issue 的工程不再抛非空约束异常；问题清单页正常展示；问题按 version_id 可追溯。compile EXIT=0，实库导入「演示执行」验证通过。

### 1.3 本任务不碰

- `fp_template_version` / `fp_template_workspace` 零代码引用的现状（模板版本体系未实现，不在本任务实现）。
- `sql/flight-dm.sql` 与实库的漂移（缺 version_id 列定义 + 整缺版本两表）——另立脚本同步专项。
- Keyword 逐个 3 连查的 N+1（3000+ 行 DEBUG）——另立性能专项。

## §2 规格来源与出入

三源对照（2026-12-02 排查）：

| 来源 | fp_template_import_issue.version_id |
|---|---|
| 实库快照 docs/Refs/04-DB_SCHEMA_SNAPSHOT-20261127（表33，13列） | **有**，第3列 BIGINT NOT NULL，注释「所属模板版本ID」 |
| 建库脚本 sql/flight-dm.sql L1685-1700 | 无 |
| Java 代码（Mapper 7 条 SQL / ImportIssue model） | 原无，本任务补 |

结论：实库按前瞻设计建列，代码从未适配；导入此前未产生过 issue（循环不执行）故未暴露。

## §3 决策点

| # | 决策 | 结论 | 来源 |
|---|---|---|---|
| D1 | 修复路线 | A2 代码适配补列（用户自行改 INSERT 选定，非改库） | 用户拍板 |
| D2 | version_id 填值语义 | **工程绑定的 ICD 版本**（`projectIcd(templateId)` 反查 `RuleProject.icdVersionId`，导入针对的机型数据版本，项目唯一真实实现的版本体系）；未绑定/查不到时占位 **0**（NOT NULL 兜底）。模板版本体系落地后若语义改为模板版本再迁数据 | 实现侧定案（列注释「模板版本」与现状不符，注释留档） |
| D3 | SELECT 是否对称补列 | list/get/listOpen 三条补 `version_id versionId`（不补则查出恒 null，往返不对称） | 实现侧 |
| D4 | 占位 0 是否可避免 | 不可：工程可未绑 ICD（icdVersionId 可 null），列 NOT NULL；0 表示「无版本归属」 | 实现侧 |

## §4 实施范围

后端仓 `backend/flight-platform-backend/`，3 文件（+前端零改动）：

- `business/template/importing/TemplateImportModels.java`：ImportIssue 加 `versionId`（@Data 自动 getter，含语义注释）
- `business/template/importing/TemplateImportService.java`：persistIssues 反查一次 icdVersionId，循环内 set（两个调用点 L275/L327 无需改）
- `business/template/mapper/TemplateImportIssueMapper.java`：INSERT 补列（**用户手工完成**，保留）；list/get/listOpen SELECT 补读

## §5 关键行为契约

- persistIssues 是唯一写入点：versionId 在循环外反查一次（避免 N+1），循环内统一 set。
- versionId 兜底链：工程绑定 ICD 版本 → 查不到/未绑定 → 0L。
- SELECT 三条与 INSERT 列序对称，MyBatis 别名 `versionId` 映射 @Data 字段。
- resolve/ignore/ignoreAll 为 UPDATE 不涉及该列。

## §6 验证方案

`mvn -o -pl flight-platform-app -am compile` EXIT=0（已过）；实库验证：内网恢复后前端重导「演示执行」工程 → 导入成功、问题清单展示、`fp_template_import_issue` 新行 version_id=工程绑定 ICD 版本。

## §7 风险

- R1 语义偏差：列注释为「模板版本ID」而实填 ICD 版本 ID——模板版本体系落地时需确认语义并可能迁数据（字段注释已留档）。
- R2 占位 0 行：工程未绑 ICD 时导入的 issue version_id=0，无版本追溯意义；当前无按 version_id 查询的消费方，无功能影响。
- R3 实库列定义未实查：192.168.2.201:5237 探活失败，以 11-27 快照替代证据；网络恢复后应实查列清单确认与快照一致（JDBC 探针留存于 Temp/dmq/Query.java）。

## §8 待澄清项

无（D1 用户拍板，D2~D4 实现侧定案）。

## §9 实施后差异

用户实库验证通过：重新导入「演示执行」工程成功，无「工程导入失败」ERROR，问题清单正常落库展示。R1（version_id 语义为 ICD 版本而非列注释的「模板版本」）随注释留档，待模板版本体系落地时复核；R2（未绑 ICD 的工程 version_id=0）与 R3（实库列定义实查）维持 spec 原述，无新增差异。热修零回退、零返工。
