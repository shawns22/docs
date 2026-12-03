# fix-32 任务规格：一期规则工程导入的工程级入口 / XML 文件夹识别 / 阶段模板归属

状态：✅ 已闭环（F1~F7 全部完成，用户实测通过；后端 `93f1d12a` / 前端 `3e11509`）
关联：[issue.md](./issue.md) | [analysis.md](./analysis.md) | 代码基线：后端 `35099491`、前端 `09469e9`

---

## §0a 上游依据

- 看板：`docs/TASK-BOARD.md` §4.2 fix-32 行（本次立项）
- 用户 2026-12-02 会话需求（原文见 issue.md §1）：
  1. 现在可以点击**工程节点**导入模板
  2. **识别 xml 的逻辑**也需要优化
  3. 阶段（stage）模板需要**挂在工程节点下**
  4. **文件夹节点**也要识别出来
- 用户已有改动（已提交，见 issue.md §2）：后端 `443f9725` / `ac39b117` / `35099491`，前端 `8040ff8` / `09469e9`
- 相关代码文件：
  - 后端 `.../business/template/importing/TemplateImportService.java`（落库段）
  - 后端 `.../business/template/importing/DataDiagnosticsXmlParser.java`（解析段，只读参考）
  - 后端 `.../business/template/service/impl/CurrentTemplateService.java`（阶段模板初始化 / 目标工程落点）
  - 后端 `.../business/ruleproject/`（文件夹树，`FP_RULE_FOLDER.PARENT_ID`）
  - 前端 `src/renderer/src/pages/template/components/TemplateImportDialog.vue`（向导）
  - 前端 `src/renderer/src/pages/template/RuleProjectWorkspace.vue`（工程级入口）
- 验证输入：`docs/Tasks/task-02.2/Diag Project.DataDiagnostics`（用户提供的真实一期导出，318521 字节）
- 数据库实测（只读 JDBC，DM8 `FLIGHT`）：见 analysis.md §3

## §0b 接手的前置问题

- 无前置问题。看板 §4.2 现有待修项 fix-02 / fix-03 / fix-22 与本任务无文件重叠。
- **与用户已有改动的关系**：本任务在其之上叠加。已核对 `35099491` 的合并结果 —— `reuseProjectStage` 参数与本项目的 `context` 参数共存，**无冲突**；本项目 task-02.2 的 `ImportMatchContext` / `buildIndex` / `fieldIndex` 优化在合并后仍完整保留。
- **禁区核对（Z1~Z7）**：只读 Keyword 目录、不动 MyBatis 配置、不改契约与错误码台账 ⇒ **不涉及任何禁区**。

---

## §1 任务目标

### 1.1 做什么

**R1（主线）XML 文件夹识别与落位**
导入时按规则集在 XML 里的 `folderPath`，在目标工程下**自动创建文件夹层级**，规则集模板落到它所属的文件夹 —— 而不是像现在全部平铺到同一个目标文件夹。

**R2 阶段模板归属**
确认并补齐「阶段（stage）模板挂在工程节点下」的语义：新导入走既有新机制（已完成），并处理**历史数据**（已存在的 stage 模板仍在文件夹下、且 `PROJECT_ID` 为空）。

**R3「识别 xml 的逻辑」其余部分**
按 D2~D5 拍板的口径调整解析/落库行为（`applied` 过滤、空文件夹、同名文件夹、嵌套、模板命名）。

**R4 工程级导入的入口完善**
工程节点导入的前端入口与后端参数已具备（`ruleProjectNodes.js:52`、`ImportOptions.projectId`），本任务只补**导入向导内的表达**（例如按文件夹分组展示、提示将创建哪些文件夹）。

### 1.2 什么算成

- 导入一期文件后，规则集模板**分散在按 XML 文件夹建的各个文件夹**下，而非全部平铺
- 文件夹层级与 XML 的 `<folders>` 结构对应（`PARENT_ID` 链），同名文件夹按 D1 口径处理
- 阶段模板归属工程节点（新导入）；历史 stage 模板按 D6 口径处理
- `applied=false`（源文件未启用）的规则集按 D2 口径处理，前端预览与实际导出一致
- 导入向导能看出「将建哪些文件夹、哪个规则集进哪个文件夹」
- 同一份 XML 重复导入不产生重名冲突（文件夹复用、模板按现有去重规则加后缀）
- 后端 `mvn compile` EXIT=0；**人工眼验通过**（用真实一期文件导一次，看树结构）

### 1.3 本任务不碰

- 不改 XML 解析的**字段级**语义（Keyword、ICD 字段匹配、参数值）—— 那是 task-02.2 的范围
- 不改用户已实现的工程级入口、阶段模板新机制（只补历史数据与表达层）
- 不动 task-02.2 的性能优化（`ImportMatchContext` / 字段索引 / 批量候选）
- 不改数据列表页（fix-27 / fix-31 的范围）
- 不做「导入前预览最终树结构」的完整模拟（只提示文件夹与落位，不模拟节点级内容）

### 1.4 任务分解（流程 → 步骤）

| 流程 | 名称 | 目标 | 产物 | 验收判据 | 对应 spec 章节 |
|---|---|---|---|---|---|
| F1 | 决策拍板 | 明确 D1~D6 口径 | spec §3 回填 | 用户确认 | §3 |
| F2 | 按路径建文件夹 | 在目标工程下按 `folderPath` 建文件夹（含 `parent_id` 链） | 后端 `RuleProjectService`/新增方法 + `TemplateImportService` | 导入后树结构与 XML 对应 | §5.1 |
| F3 | 规则集按文件夹落位 | `ruleCreate.setFolderId` 改为按规则集所属文件夹 | `TemplateImportService` | 模板分散在对应文件夹 | §5.2 |
| F4 | 解析/落库其余口径 | `applied` 过滤、空文件夹、同名、模板命名 | `TemplateImportService` / 解析器 | 与 D2~D5 一致 | §5.3 |
| F5 | 阶段模板归属与历史数据 | 新导入确认挂工程；历史数据按 D6 处理 | 后端 + 迁移 SQL（交用户执行） | stage 模板不再挂在文件夹下 | §5.4 |
| F6 | 向导表达 | 按文件夹分组展示 / 提示将创建的文件夹 | `TemplateImportDialog.vue` | 用户能在导入前看清落位 | §5.5 |
| F7 | 验证与收口 | 真实 XML 导入实测 + 树结构核对 + 双仓提交 + 回填 | commit hash + 文档回填 | 眼验通过 + hash 回填 | §6、§7 |

> **F1 是硬前置**：D1~D6 未拍板前不动代码。

---

## §2 规格来源与出入

| 来源 | 原文 / 现状 | 仓库事实 | 本任务采用 |
|---|---|---|---|
| 用户需求 ① | 可点击工程节点导入模板 | 前端 `ruleProjectNodes.js:52` 已是 `isProject \|\| isFolder`；`RuleProjectDetail.vue:37` 有 dropdown；`TemplateImportDialog` 有 `projectId` prop；后端 `ImportOptions.projectId` + `lockDestinationProject` | ✅ **已实现**，本任务只补向导表达（F6） |
| 用户需求 ② | 识别 xml 的逻辑需要优化 | 解析器已产出 `folderPath`；落库 `ruleCreate.setFolderId(folderId)` 恒为目标文件夹 ⇒ 层级丢弃 | F2 + F3 + F4 |
| 用户需求 ③ | 阶段模板挂在工程节点下 | 新机制已建（`initializeProjectStage` + `fp_rule_project.stage_template_id`）；库里已有 stage 模板仍挂文件夹、`PROJECT_ID` 空 | F5：新导入确认 + 历史数据按 D6 |
| 用户需求 ④ | 文件夹节点也要识别出来 | `FP_RULE_FOLDER.PARENT_ID` 树结构与 XML `<folders>` 天然对应；`FP_TEMPLATE.FOLDER_ID` 可空 | F2 |
| 代码事实 | — | `folderPath` 目前只进 `sourceDescription()` 的描述文本 | 改为真实建文件夹 |
| 数据库事实 | — | 现有 12 个导入模板平铺在「导入测试1」；`PROJECT_ID` 空（改动前导入） | 历史数据不自动重排，是否迁移见 D6 |

**出入**：无。需求与代码/数据事实一致。

---

## §3 决策点

| ID | 决策 | 备选 | 结果 |
|---|---|---|---|
| D1 | XML 里**同名文件夹**（「基础信息判读」出现 2 次）怎么处理 | A 合并成一个文件夹 / B 建两个同名文件夹 | **用户拍板 A（合并）** —— 同名多半是同一逻辑分组被拆开导出；已存在（同名同父）的文件夹一律**复用**，不新建重复、不覆盖 |
| D2 | `applied=false`（源文件未启用）的规则集是否导入 | A 跳过 / B 照常导入（现状） | **用户拍板 B（照常导入）** —— 解析器继续记 `applied` 供预览展示「源文件未启用」标签，落库不消费；与现状完全一致 |
| D3 | **空文件夹**（「文件夹 2」无规则集）建不建 | A 建 / B 跳过 | **B（跳过）**（实现侧判定，用户未反对）—— 不建无内容的文件夹，避免树里出现空壳 |
| D4 | 文件夹**嵌套**要不要落成 `parent_id` 链 | A 建链（完整还原 XML）/ B 只建平铺（路径用 `/` 拼名） | **A（建链）**（实现侧判定，用户未反对）—— 解析器已支持嵌套路径，完整还原 XML 结构；当前一期文件是扁平的，建链是为其他一期文件留出正确性 |
| D5 | 建了文件夹后模板名还带不带工程名前缀 | A 不带 / B 保持「演示执行 - 用例集合」 | **B（保持现状）**（实现侧判定，用户未反对）—— 模板名按**全局**判重（`countByName` 不限文件夹），带实验名前缀能避免大量「(2)」后缀 |
| D6 | 已存在的 12 个导入模板（平铺 + `PROJECT_ID` 空）怎么处理 | A 不动（只对新导入生效）/ B 写迁移归位 / C 清理后重导 | **用户拍板 A（不动，只管新导入）** —— 历史数据保持原样；本任务**不产出迁移 SQL** |
| D7 | 建文件夹的服务落在哪 | 复用 `RuleProjectService` 新增「按路径取或建」方法 / 放在 importing 包自建 | **复用 `RuleProjectService`**（实现侧判定）—— 文件夹是工程域实体（`FP_RULE_FOLDER.PROJECT_ID` 非空），建文件夹必须遵守工程的树约束与命名去重规则 |
| D8 | 文件夹级导入时，XML 的文件夹建在哪 | 建在目标文件夹之下（子文件夹）/ 与目标文件夹平级 | **用户拍板「建在目标文件夹之下」** —— 目标文件夹本身不改，导入内容隔离在其下 |
| D9 | 阶段模板历史数据迁移的执行方式 | Agent 直接执行 / 产出 SQL 交用户 | **产出 SQL 交用户执行**（D6 已定为不迁移，本项暂不触发） |

---

## §4 实施范围

### 新建

- `docs/Fixs/fix-32/{issue,analysis,spec,tasks}.md`（本任务过程稿）

### 改动（后端仓 `backend/flight-platform-backend/flight-platform-app/src/main/`）

- `java/.../business/template/importing/TemplateImportService.java`
  - F2/F3：规则集按 `folderPath` 定位文件夹；`ruleCreate.setFolderId(...)` 改为按规则集实际文件夹
  - F4：`applied` 过滤、模板命名
- `java/.../business/ruleproject/service/impl/RuleProjectServiceImpl.java`（+ `RuleProjectService` 接口）
  - F2：新增「按路径取或建文件夹」方法（返回 folderId）
  - ⚠ 需处理同名去重口径（D1）
- `java/.../business/template/importing/DataDiagnosticsXmlParser.java`（仅在 F4 需要暴露文件夹树时改动）
  - ⚠ 解析器已产出 `folderPath`，优先**不改解析器**
- 前端 `src/renderer/src/pages/template/components/TemplateImportDialog.vue`
  - F6：按文件夹分组展示规则集 / 提示将创建的文件夹

### 迁移

- F5 历史数据：产出**迁移 SQL 文件交用户执行**（本项目惯例：不由 Agent 直接改生产/共享库）

### 测试改动

- 新增单测：「按路径取或建文件夹」的重名、嵌套、空段行为；`applied` 过滤

### 禁区外存量改动

工作树中已有他人在途改动，本任务**不得触碰**：
- 前端 `src/renderer/src/components/drawing/DrawingToolbar.vue`
- 后端 `_dmtest/`（未跟踪目录）

---

## §5 关键行为契约

### 5.1 F2 按路径取或建文件夹

1. 输入：`projectId` + `folderPath`（如 `"基础信息判读"` 或 `"A/B/C"`）
2. 按 D4 决定是否逐级建 `parent_id` 链；D4=A 时逐段建，D4=B 时把整串路径当一个文件夹名
3. 同名口径按 D1：
   - D1=A（合并）：同名文件夹**复用**（不新建）⇒ 「基础信息判读」的 8 个规则集都进同一个文件夹
   - D1=B（分建）：每次遇到同名就新建一个 ⇒ 同一工程下出现两个「基础信息判读」
4. 已存在（同名同父）的文件夹一律**复用**，不新建
5. 返回最终 folderId；**同名冲突时不得覆盖既有文件夹**

### 5.2 F3 规则集按文件夹落位

1. 每个规则集模板的 `FOLDER_ID` = 其 `folderPath` 对应的文件夹（D1 口径下的最终 id）
2. `PROJECT_ID` = 目标工程 id（现有 `ruleCreate.setProjectId(...)` 保持）
3. **工程级导入**（`options.folderId` 为空）时：文件夹建在目标工程下，模板落这些文件夹
4. **文件夹级导入**（`options.folderId` 有值）时：XML 文件夹建在**该目标文件夹之下**（作为子文件夹），还是与它平级？⇒ **待拍板（见 §8）**
5. 模板名按 D5 决定是否带工程名前缀

### 5.3 F4 解析/落库其余口径

1. `applied=false` 的规则集按 D2 处理（跳过 or 照常）
2. 空文件夹按 D3 处理
3. 解析器**优先不改** —— `folderPath` 已够用；只有在需要展示完整文件夹树时才扩展模型

### 5.4 F5 阶段模板归属

1. **新导入**：工程无阶段模板 ⇒ `initializeProjectStage` 建一个并绑到工程；工程已有 ⇒ 复用（`reuseProjectStage` 分支），此时**不导入 XML 的 stages**
2. **历史数据**：库里的「演示执行」stage 模板仍在「导入测试1」文件夹下、11 个规则模板 `PROJECT_ID` 为空 ⇒ 按 D6 处理
3. ⚠ 阶段模板的 `PROJECT_ID` 应指向工程、`FOLDER_ID` 置空 ⇒ 「挂在工程节点下」的落库形态

### 5.5 F6 向导表达

1. 预览按 XML 文件夹分组展示规则集（当前是平铺列表）
2. 明确提示将创建的文件夹（含重名/复用的判定）
3. ⚠ 与「源文件未启用」标签并存，不冲突

### 5.6 异常与边界

- 文件夹创建失败 ⇒ 整个工程事务回滚（与现有按工程分批事务一致）
- 重复导入同一份 XML ⇒ 文件夹复用、模板名按现有 `uniqueTemplateName` 加后缀（不覆盖）
- 目标工程被删/无权限 ⇒ 沿用现有报错

---

## §6 验证方案

| 层级 | 做法 | 期望输出 |
|---|---|---|
| 前置 | 用真实一期文件 `Diag Project.DataDiagnostics` 导入 | 前提已具备（文件在库） |
| 编译 | `mvn -o -pl flight-platform-app -am compile` | EXIT=0 |
| 单测 | 新增「按路径取或建文件夹」单测（重名 / 嵌套 / 空段 / 复用） | 全绿 |
| 实测 1 | 在一个**空工程**下导入（工程节点入口） | 树里出现 XML 的文件夹结构；规则集分散在对应文件夹；工程下有 stage 模板 |
| 实测 2 | 核对规则集归属 | 每个规则集模板的 `FOLDER_ID` = 其 XML 文件夹；`PROJECT_ID` = 目标工程 |
| 实测 3 | 核对同名文件夹 | 按 D1 口径一致 |
| 实测 4 | 重复导入同一份文件 | 文件夹复用、模板名加后缀、不覆盖既有内容 |
| 实测 5 | 阶段模板 | 工程节点的阶段模板 = XML 的 8 个阶段；模板不再挂在文件夹下 |
| 实测 6 | `applied=false` 场景（若有其他一期文件） | 按 D2 口径 |
| 回归 | 文件夹节点导入（原有入口） | 仍可用；XML 文件夹按 §5.2-4 口径落位 |
| 回归 | 规则工程树、阶段模板选择、模板编辑器 | 照旧 |

⚠ **必须人工眼验**：树结构最终长什么样，静态检查看不出来。

---

## §7 风险

| 风险 | 处置 |
|---|---|
| 在工程下建文件夹会改变既有工程的树结构（用户可见） | 仅在导入时创建；D1 口径明确同名行为；实测 1 用空工程避免污染既有数据 |
| 同名文件夹口径选错 ⇒ 规则集散到两个同名文件夹里，用户困惑 | D1 必须由用户拍板；向导（F6）显式提示复用/新建 |
| 历史 12 个模板不迁移 ⇒ 新旧数据树结构不一致，用户可能以为迁移漏了 | D6 明确；在向导或规则工程详情上标注数据来源与导入时间 |
| 迁移 SQL 由 Agent 执行 ⇒ 误改共享库 | 本项目惯例：**产出 SQL 文件交用户执行**，Agent 不直接改库 |
| 与用户已有改动冲突 | 已核对合并结果无冲突；实施前再核对一次 HEAD |
| 阶段模板历史数据迁移影响 11 个规则模板的 `STAGE_TEMPLATE_ID` 引用 | 迁移只改 stage 模板自身的 `FOLDER_ID`/`PROJECT_ID`，不动引用它的规则模板 |
| task-02.2 的性能优化被回退 | 实施前后各核对一次 `ImportMatchContext` / `buildIndex` 是否仍在 |

---

## §8 待澄清项

- **无阻塞澄清项** —— D1~D6 与「文件夹级导入的落位」已由用户拍板（见 §3），F1 已完成，可进入 F2 实施。
- ⚠ 实施中若发现新问题，按 01 标准 §3.3 判定是否需要补充决策点。

---

## §9 实施后差异

> F2~F6 已实施（**未提交**），F7 实测待人工眼验。以下是实施结果与 spec 的对照。

### 9.1 后端改动

| 文件 | 改动 | 对应 |
|---|---|---|
| `business/ruleproject/service/RuleProjectService.java` | 新增 `Long folderIdByPath(long projectId, Long parentFolderId, String path)` | F2 / D7 |
| `business/ruleproject/service/impl/RuleProjectServiceImpl.java` | 实现「按路径取或建」：按 `/` 逐段建 `parent_id` 链；同一父下同名文件夹走 `findSiblingId` **复用**，不新建、不覆盖 | F2 / D1 / D4 |
| `business/template/importing/TemplateImportService.java` | 注入 `RuleProjectService`；新增 `ruleSuiteFolderId(projectId, targetFolderId, folderPath)`；`ruleCreate.setFolderId(...)` 由「恒用目标文件夹」改为「按规则集 `folderPath` 取/建后的文件夹」 | F3 / D8 |
| `business/template/service/impl/CurrentTemplateService.java` | `initializeProjectStage` 补 `request.setProjectId(projectId)` ⇒ 阶段模板 `fp_template.PROJECT_ID` 指向工程，`FOLDER_ID` 为空 ⇒ 落在工程根 | F5.2 |
| `test/.../RuleProjectServiceImplTest.java` | +5 个单测：空路径返父 / 根级建 / 嵌套建链 / 同名复用 / 目标文件夹之下 / 幂等重复调用 | F2.4 |

**依赖检查**：`TemplateImportService → RuleProjectServiceImpl → {RuleProjectRepository, TemplateRepository, TemplateService→TemplateServiceImpl→{TemplateRepository, TemplateDefinitionService, RuleProjectRepository}}`，
无一条路径回到 `TemplateImportService` ⇒ **无循环依赖**。

### 9.2 前端改动

| 文件 | 改动 | 对应 |
|---|---|---|
| `pages/template/components/TemplateImportDialog.vue` | 新增 `suiteGroups`（按 `folderPath` 分组）+ `folderHint`（列出将创建/复用的文件夹，嵌套逐级展开）；模板区改为「文件夹组头 + 组内规则集行」；「源文件未启用」标签保留在行内 | F6 |

### 9.3 与 spec 假设的两处偏差（结论不变）

1. **F5.2 的必要性低于预期**：阶段模板「挂在工程节点下」由 `fp_rule_project.STAGE_TEMPLATE_ID` 关联 + `FOLDER_ID` 为空即可达成
   （`TemplateMapper.listProjectTreeTemplates` 的 join 已含 `t.template_type='stage' and t.template_id = p.stage_template_id`），
   补 `PROJECT_ID` 属于**语义补齐**（所有 `fp_template.project_id` 的查询都带 `template_type='judgement'` 过滤，故对现有查询结果**零影响**）。
2. **D3「空文件夹跳过」无需专门实现**：解析器的 `folderPath` 只挂在**规则集**上，空文件夹没有任何规则集引用它 ⇒ 天然不会被创建。

### 9.4 真实一期 XML 的预期落位（`Diag Project.DataDiagnostics`）

```
演示执行（工程）
├── 基础信息判读/          ← 同名两个 <folders> 合并（D1）
│   ├── 演示执行 - 用例集合
│   ├── 演示执行 - RuleSuite 1
│   ├── 演示执行 - 判读用例集 1..4
│   └── 演示执行 - 用例集合1
├── 信号一致性判读/
│   └── 演示执行 - 用例集合2
├── 文件夹 1/
│   ├── 演示执行 - RuleSuite 1 (2)   ← 后端预览按出现次数加后缀
│   ├── 演示执行 - RuleSuite 2
│   └── 演示执行 - RuleSuite 3
└── 演示执行（阶段模板）    ← 挂在工程根（FOLDER_ID 空）
```

「文件夹 2」无规则集 ⇒ 不建（D3）。共 3 个文件夹、11 个规则集模板。

### 9.5 验证结果

| 项 | 命令 | 结果 |
|---|---|---|
| 编译 | `mvn -o -pl flight-platform-app -am compile` | EXIT=0 |
| 单测 | `mvn -o -pl flight-platform-app -am test` | **59/59 绿**，BUILD SUCCESS |
| 前端静态检查 | `npm run lint`（本文件） | 0 error |
| 前端构建 | `npm run build` | EXIT=0 |
| **实测导入** | 空工程导入真实一期 XML | ✅ **用户实测通过**（2026-12-03，用户自行验证导入结果） |

提交：后端 `93f1d12a` / 前端 `3e11509`。
