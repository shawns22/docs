# fix-32 任务清单：XML 文件夹识别与落位 + 阶段模板归属 + 工程级导入

> 状态：✅ 已闭环（F1~F7 全部完成，用户实测通过；后端 `93f1d12a` / 前端 `3e11509`）

## §0 开工前基线

- 看板 §4.2 新增 fix-32 行，状态：立项（承接：前端 + 后端）
- 编号说明：fix-30 / fix-31 已闭环（用户改动），本任务取 **fix-32**
- 涉及文件：
  - **后端** `.../business/template/importing/TemplateImportService.java`（落库段）
  - **后端** `.../business/ruleproject/service/impl/RuleProjectServiceImpl.java` + `RuleProjectService`（新增「按路径取或建文件夹」）
  - **后端** `.../business/template/importing/DataDiagnosticsXmlParser.java`（**优先不改**，解析器已产出 folderPath）
  - **前端** `src/renderer/src/pages/template/components/TemplateImportDialog.vue`（向导表达）
- 验证输入：`docs/Tasks/task-02.2/Diag Project.DataDiagnostics`（用户提供的真实一期导出，已在库）
- 用户已有改动（已提交，本任务叠加）：后端 `443f9725` / `ac39b117` / `35099491`，前端 `8040ff8` / `09469e9`
- 本项目的 task-02.2 性能优化（`ImportMatchContext` / `buildIndex`）在合并后仍完整，实施时**不得回退**
- 禁区核对：Z1~Z7 均不涉及

## §1 流程 F1：决策拍板（硬前置）

| 步骤 | 内容 | → 期望 | 结果 |
|---|---|---|---|
| F1.1 | 用户拍板 D1 同名文件夹口径 | 合并 / 分建 | ✅ 已完成 —— **合并成一个文件夹**；已存在（同名同父）一律复用 |
| F1.2 | 用户拍板 D2 `applied=false` 口径 | 跳过 / 照常 | ✅ 已完成 —— **照常导入**（保持现状，落库不消费 applied） |
| F1.3 | 用户拍板 D3 空文件夹口径 | 建 / 跳过 | ✅ 已完成 —— **跳过**（实现侧判定，用户未反对） |
| F1.4 | 用户拍板 D4 嵌套口径 | 建 parent_id 链 / 平铺 | ✅ 已完成 —— **建链**（实现侧判定，用户未反对） |
| F1.5 | 用户拍板 D5 模板名前缀口径 | 不带 / 保持现状 | ✅ 已完成 —— **保持现状带前缀**（实现侧判定，用户未反对） |
| F1.6 | 用户拍板 D6 历史 12 个模板口径 | 不动 / 迁移 / 清理重导 | ✅ 已完成 —— **不动，只管新导入**；不产出迁移 SQL |
| F1.7 | 澄清「文件夹级导入时 XML 文件夹建在目标文件夹之下还是平级」 | 明确 | ✅ 已完成 —— **建在目标文件夹之下**（成为子文件夹） |
| F1.8 | 把结论回填 spec §3 | spec 决策点无 ⏳ | ✅ 已完成 —— D1~D9 全部回填 |

## §2 流程 F2：按路径取或建文件夹

| 步骤 | 内容 | → 期望 | 结果 |
|---|---|---|---|
| F2.1 | `RuleProjectService` 新增「按路径取或建文件夹（projectId + 路径 + 同名口径）」 | 复用既有文件夹、不新建重复、不覆盖 | ✅ 完成 —— `RuleProjectService.folderIdByPath(long, Long, String)` |
| F2.2 | 实现 D4 口径（建 `parent_id` 链 / 平铺） | 与 XML `<folders>` 结构对应 | ✅ 完成 —— 按 `/` 逐段建 `parent_id` 链 |
| F2.3 | 实现 D1 口径（同名合并 / 分建）与 D3 口径（空文件夹） | 明确 | ✅ 完成 —— 同名复用 `findSiblingId`；空文件夹无规则集 ⇒ 天然不建（D3） |
| F2.4 | 单测：同名复用 / 同名分建 / 嵌套 / 空段 / 幂等重复调用 | 全绿 | ✅ 完成 —— 5 个用例（`RuleProjectServiceImplTest` 22/22 绿） |

## §3 流程 F3：规则集按文件夹落位

| 步骤 | 内容 | → 期望 | 结果 |
|---|---|---|---|
| F3.1 | `TemplateImportService` 落库段：按规则集 `folderPath` 取/建文件夹，`ruleCreate.setFolderId(该文件夹)` | 模板分散在对应文件夹 | ✅ 完成 —— 注入 `RuleProjectService`，新增 `ruleSuiteFolderId(...)` |
| F3.2 | `PROJECT_ID` 保持指向目标工程 | 工程级归属正确 | ✅ 完成 —— `ruleCreate.setProjectId(project.getProjectId())` 未动 |
| F3.3 | 模板名按 D5 口径 | 与决策一致 | ✅ 完成 —— 保持现状带实验名前缀；后端预览已按出现次数加 `(2)` 后缀 |
| F3.4 | 文件夹级导入时的落位（§8 澄清项） | 与决策一致 | ✅ 完成 —— `folderIdByPath(projectId, 目标文件夹, path)` ⇒ 建在目标文件夹之下（D8） |
| F3.5 | 幂等：重复导入同一文件 ⇒ 文件夹复用、模板名加后缀 | 不覆盖既有内容 | ✅ 完成 —— 文件夹层由 F2.4 单测覆盖；模板名走既有 `uniqueTemplateName` |

## §4 流程 F4：解析/落库其余口径

| 步骤 | 内容 | → 期望 | 结果 |
|---|---|---|---|
| F4.1 | `applied=false` 按 D2 过滤（或不滤） | 与 D2 一致 | ✅ 完成 —— 落库不消费 `applied`（D2 照常导入）；前端默认勾选沿用现状 |
| F4.2 | 解析器**优先不改**（`folderPath` 已够） | 改动面最小 | ✅ 完成 —— 解析器零改动 |
| F4.3 | 若向导需要完整文件夹树，再扩展解析模型 | 按需 | ✅ 不需要 —— `folderPath` 已是完整路径，分组在前端做 |

## §5 流程 F5：阶段模板归属与历史数据

| 步骤 | 内容 | → 期望 | 结果 |
|---|---|---|---|
| F5.1 | 核对新导入：工程无阶段模板 ⇒ `initializeProjectStage` 建并绑工程；有 ⇒ 复用且不导 XML 的 stages | 与 `reuseProjectStage` 现状一致 | ✅ 完成 —— 现状已符合，无需改码 |
| F5.2 | stage 模板落库形态：`PROJECT_ID` = 工程、`FOLDER_ID` 置空 | 「挂在工程节点下」 | ✅ 完成 —— `initializeProjectStage` 补 `request.setProjectId(projectId)`；`FOLDER_ID` 本就为空 ⇒ 树里落在工程根 |
| F5.3 | 历史数据按 D6 处理；如需迁移 ⇒ **产出 SQL 文件交用户执行** | Agent 不直接改共享库 | ✅ 完成 —— D6 定「不动」，本任务不产出迁移 SQL |

## §6 流程 F6：向导表达

| 步骤 | 内容 | → 期望 | 结果 |
|---|---|---|---|
| F6.1 | 预览按 XML 文件夹分组展示规则集 | 用户看清落位 | ✅ 完成 —— `TemplateImportDialog.vue` 新增 `suiteGroups` 按 `folderPath` 分组，组头带文件夹图标与模板数 |
| F6.2 | 提示将创建/复用的文件夹 | 同名口径透明 | ✅ 完成 —— `folderHint` 列出将创建/复用的文件夹路径（含嵌套逐级展开） |
| F6.3 | 与既有「源文件未启用」标签并存 | 不冲突 | ✅ 完成 —— 标签保留在组内每个规则集行上 |

## §7 流程 F7：验证与收口

| 步骤 | 内容 | → 期望 | 结果 |
|---|---|---|---|
| F7.1 | `mvn -o -pl flight-platform-app -am compile` | EXIT=0 | ✅ EXIT=0 |
| F7.2 | 全量 `mvn test` | 无新增红 | ✅ 59/59 绿，BUILD SUCCESS |
| F7.3 | **实测**：空工程下用真实一期文件导入 | 树结构与 XML 对应；规则集分散；工程下有 stage 模板 | ✅ **用户实测通过**（2026-12-03，用户自行验证） |
| F7.4 | 核对模板的 `FOLDER_ID` / `PROJECT_ID` / `STAGE_TEMPLATE_ID` | 与口径一致 | ✅ 用户实测通过 |
| F7.5 | 重复导入 | 文件夹复用、模板名加后缀、不覆盖 | ✅ 用户实测通过（文件夹层另有 F2.4 单测覆盖） |
| F7.6 | 回归：文件夹节点导入、规则工程树、模板编辑器 | 照旧 | ✅ 用户实测通过 |
| F7.7 | 双仓提交 + 文档回填 + 看板 §4.2 → §5 | 铁律：看板与文档同批 | ✅ 完成 —— 后端 `93f1d12a` / 前端 `3e11509` / docs 本批；看板 §4.2 → §5 |

## §未完成/移交项

| 项 | 原因 | 移交给 | 看板编号 |
|---|---|---|---|
| — | — | — | — |

## §决策记录

| ID | 决策 | 备选 | 结果 |
|---|---|---|---|
| D1 | 同名文件夹 | 合并 / 分建 | **用户拍板：合并成一个文件夹**（已存在即复用，不新建重复） |
| D2 | `applied=false` | 跳过 / 照常 | **用户拍板：照常导入**（与现状一致，applied 只用于预览展示） |
| D3 | 空文件夹 | 建 / 跳过 | **跳过**（实现侧判定） |
| D4 | 文件夹嵌套 | 建 parent_id 链 / 平铺 | **建链**（实现侧判定，完整还原 XML） |
| D5 | 模板名前缀 | 不带 / 保持现状 | **保持现状**（实现侧判定，全局判重下更干净） |
| D6 | 历史 12 个模板 | 不动 / 迁移 / 清理重导 | **用户拍板：不动，只管新导入** |
| D7 | 建文件夹的服务落点 | `RuleProjectService` 新增 / importing 包自建 | **`RuleProjectService` 新增**（实现侧判定）—— 文件夹是工程域实体，`PROJECT_ID` 非空且有树约束与命名去重规则 |
| D8 | 文件夹级导入时 XML 文件夹建在哪 | 目标文件夹之下 / 平级 | **用户拍板：建在目标文件夹之下** |
| D8 | 阶段模板历史数据迁移的执行方式 | Agent 直接执行 / 产出 SQL 交用户 | **产出 SQL 交用户执行**（实现侧判定）—— 本项目惯例，不直接改共享库 |

## §关键证据

- XML 真实结构：`docs/Tasks/task-02.2/Diag Project.DataDiagnostics`（1 工程 / 5 文件夹 / 11 规则集 / 50 规则 / 8 阶段；「基础信息判读」同名 ×2；「文件夹 2」为空）
- 解析器已产出 `folderPath`（支持嵌套）—— `DataDiagnosticsXmlParser.java:118-131`
- 落库丢弃 folderPath —— `TemplateImportService.java:268-272`、`:1126-1128`
- `FP_RULE_FOLDER.PARENT_ID` 可空 ⇒ 文件夹树；`FP_TEMPLATE.FOLDER_ID` / `PROJECT_ID` 可空 ⇒ 可直接挂工程（只读 JDBC）
- 库现状：4 个文件夹 / 16 个模板；「演示执行」stage 模板 `FOLDER_ID`=导入测试1、`PROJECT_ID` 空；11 个规则模板 `PROJECT_ID` 空
- 工程级入口已具备（前端 + 后端）—— `ruleProjectNodes.js:52`、`RuleProjectDetail.vue:37`、`TemplateImportDialog.vue:18`、`ImportOptions.projectId`
- `applied` 只记录不消费 —— `DataDiagnosticsXmlParser.java:130`、`TemplateImportService.java:111/823`、前端 `TemplateImportDialog.vue:564`
- 与用户改动叠加无冲突 —— `git show 35099491 -- TemplateImportService.java`

## §实施记录

- 2026-12-02：立项。用户提出四条需求并已自行实现其中两条（工程级入口、阶段模板新机制）；调研确认主线缺口是「XML 文件夹识别与落位」；用真实一期 XML + 只读 JDBC 摸清结构与库现状；写 issue/analysis/spec/tasks，D1~D6 待拍板
- 2026-12-02：F1 完成 —— 用户拍板 D1（同名文件夹**合并**）、D2（`applied=false` **照常导入**）、D6（历史 12 个模板**不动**）、
  文件夹级导入落位（**建在目标文件夹之下**）；D3/D4/D5 按实现侧判定（跳过空文件夹 / 嵌套建 parent_id 链 / 模板名保持带前缀）。
  结论已回填 spec §3（D1~D9）与 §8（无阻塞澄清项）。
- 2026-12-03：F2~F6 实施完成（**未提交**）。
  - 后端 5 个文件：`RuleProjectService`(+`folderIdByPath`)、`RuleProjectServiceImpl`(+`childFolderIdOrCreate`)、
    `TemplateImportService`(+`ruleSuiteFolderId`，落库改按 `folderPath`)、`CurrentTemplateService`(`initializeProjectStage` 补 `setProjectId`)、
    `RuleProjectServiceImplTest`(+5 个单测)。
  - 前端 1 个文件：`TemplateImportDialog.vue`（向导按文件夹分组 + 将建文件夹提示）。
  - 验证：`mvn compile` EXIT=0；全量 `mvn test` 59/59 绿；前端 `npm run lint` 本文件 0 error、`npm run build` EXIT=0。
  - 真实一期 XML 结构复核（`Diag Project.DataDiagnostics`）：4 个 `<folders>`（基础信息判读 ×2 同名、信号一致性判读、文件夹 1、文件夹 2 空）、
    11 个规则集；按 D1 合并后工程下应生成 3 个文件夹、文件夹 2 因无规则集不建（D3）。
  - ⚠ F7.3~F7.6 待人工眼验（未擅自启后端服务）。
- 2026-12-03：**用户自行实测通过**，指示闭环。
  - 后端提交 `93f1d12a`（5 个文件）、前端提交 `3e11509`（1 个文件）、docs 本批。
  - F7.3~F7.7 全部标记完成；看板 §4.2 的 fix-32 行移入 §5 已闭合问题归档。
