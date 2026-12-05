# fix-39 问题登记：规则树「规则 ↔ 阶段引用」的保存 / 编辑 / 复制体系缺陷

状态：✅ **已闭环**（2026-12-04 立项、2026-12-05 一 / 二轮实施，用户反馈「效果可以」；同日三轮「跨模板 / 跨工程粘贴」与收尾的「粘贴副本命名」实施完成；D1~D5 / D7 / D8~D12 按推荐定案，G8 / H2 复核后撤销；后端 11 文件 / 前端 6 文件；提交 后端 `8e0795cd` / 前端 `981a140`，未推送）
⚠ **自动化验证已于 2026-12-05 补跑**（随 fix-40 收口一并跑）：后端 compile EXIT=0、全量单测 123 通过（failures 0 / errors 0，含本任务 13 个新增用例）、前端 eslint 4 errors 全为存量且不在改动文件、build EXIT=0；**接口级 V5~V7 与眼验 E5~E11 仍待用户**，清单见 spec §6
关联：[spec.md](./spec.md) | [tasks.md](./tasks.md) | 探针：[scripts/](./scripts/)
承接：后端 + 前端（+ 数据修复脚本，交用户执行）

---

## 1. 用户需求原文（2026-12-04）

> 规则列表的保存、编辑、复制体系还有问题：
> 1. 对规则的阶段引用进行编辑时，能识别脏，但是保存无效；
> 2. 复制粘贴规则时，新的规则失去了之前引用的阶段；
> 你详细分析一下，是否还有其他的问题，立项 fix 任务，生成对应的 spec 和 task 文档

「规则列表」= 侧栏入口 `规则列表`（路由 `Template` → `RuleProjectWorkspace`）；
「规则」= 判读模板规则树里的**规则根节点**；「阶段引用」= 规则属性面板「阶段」区的 `stageIds`。

## 2. 调研方法（为什么耗时）

静态读码两侧链路（Vue 组件 → 保存载荷 → `PUT /templates/{id}/rules/content` → Assembler → Mapper）
逐行都「看起来正确」，查不出断点，所以改走**实证**，三条线并行：

| 线 | 手段 | 产物 |
|---|---|---|
| 库内真值 | 只读 JDBC 探针直连达梦（全部 `SELECT`） | `scripts/ProbeRuleStageBinding.java`、`ProbeStageCatalog.java`、`ProbeOrphans.java`、`ProbeCols.java` |
| 接口真值 | 本地后端（:8080）登录后 `GET /templates/{id}`、`GET /templates/{id}/rules` | 见 §4 各缺陷的「证据」 |
| 前端行为 | 把 `resolveDraftRuleStages` / `cloneCopiedTreeNode` **原文**拿到 Node 里跑 | `scripts/simulate.mjs` |

**未做的事**：没有对共享 dev 库发任何写请求（`PUT` 会真改库）⇒ 凡标「读码结论」的条目未做写验证。

## 3. 一句话结论

**保存链路本身没坏**（前端会提交 `stageIds`，后端会落库，库里 970 行绑定是证据）。
坏的是**阶段模板绑定的解析**和**失效引用的处理**：前端拿不到可用的阶段目录 ⇒ 选不了阶段；
保存时后端校验又把带失效引用的请求整个拒掉 ⇒「能识别脏、保存无效」。

## 4. 缺陷清单

> 置信度：✅ 已验证（接口/库内数据/真实函数复现）｜ 🔶 读码结论（未做写验证）

| # | 缺陷 | 位置 | 置信度 | 证据 |
|---|---|---|---|---|
| **G1** | **阶段模板绑定只从「工程」取，「模板自身」的绑定被完全忽略** | `CurrentTemplateService.stageTemplateId()` / `response()`；`RuleProjectMapper.xml#findTemplateProject`（`p.project_id = t.project_id`）；`Template` 实体**没有** `stageTemplateId` 字段，`TemplateMapper.xml` 列清单**不选** `stage_template_id` | ✅ | 库内 **13** 个判读模板 `project_id IS NULL`（其中 **12** 个 `fp_template.stage_template_id` 有值，指向的阶段模板真实存在且有 8 个阶段）；`GET /templates/386470712296083456` 的响应**没有 `stageTemplateId` 字段** ⇒ 前端判「未绑定」⇒ 阶段选择框为空 |
| **G2** | **悬空的阶段引用让保存被整体拒绝，且用户无法自愈** | `TemplateContentService.validateRuleStageBindings` | ✅ 数据 + 🔶 拒绝行为 | 库内 **25 / 970** 行绑定的 `stage_id` 已不存在（阶段模板被删）；「测试工程」绑定的阶段模板 `385974571582361600` **`is_deleted = 1`**（`GET` 返回 404）⇒ 前端阶段目录加载失败 ⇒ 选不了阶段；保存时 `validStageIds` 为空 ⇒ 每个引用都「不属于绑定的阶段模板」⇒ `BINDING_VALIDATION_FAILED` |
| **G3** | **删除工程会把工程的阶段模板绑定清空** | `RuleProjectMapper.xml#deleteProject` / `#deleteProjectById`：`set is_deleted = 1, stage_template_id = null` | ✅ | 已删工程 `386757532787412992`（`is_deleted = 1`）的 `stage_template_id` 为空，其下 12 个模板双向皆空 |
| **G4** | **前端 `resolveDraftRuleStages` 只改 `stageInfos`，从不回写 `stageIds`** | `templateStageDisplay.js:37-69` | ✅（真实函数复现）｜现网**潜伏** | `simulate.mjs` 场景 6：规则只有 `stageInfos` 时，经 hydrate → clone → prepare 三步后 `stageIds` 仍为 `undefined` ⇒ `buildRuleSavePayload` 提交 `[]` ⇒ 后端 `deleteRuleStagesByTemplateId` 全删后插空 ⇒ **一次保存清空整个模板的阶段引用**。当前接口 `stageIds`/`stageInfos` 恒一致 ⇒ 暂不触发；一旦数据源缺 `stageIds` 即触发 |
| **G5** | **`stageItems` 优先读 `stageInfos`，空数组也命中** | `TemplateRuleProperties.vue:38-78` | 🔶｜现网**潜伏** | `Array.isArray(raw.stageInfos)` 为真即返回 ⇒ `stageIds` 有值而 `stageInfos` 为空时界面显示「暂无关联阶段」 |
| **G6** | **「阶段已失效」这个展示标签会被当成阶段名写回数据** | `TemplateRuleProperties.vue:209-219` `syncStageBindings` | 🔶 | `stageName: stage.label`，而失效项的 `label` 是文案「阶段已失效」⇒ 对规则做过一次增/删后，失效项有了「名字」⇒ `hasUnavailableRuleStages` 判定为**不再失效** ⇒ 横幅消失，但悬空 id 仍在 ⇒ 保存仍被拒，用户更难定位 |
| **G7** | **无工程归属的判读模板，保存规则树直接抛 `ICD_VERSION_NOT_FOUND`** | `CurrentTemplateService#saveRules`：`findTemplateProject(...).orElseThrow(ICD_VERSION_NOT_FOUND)` | 🔶 | G1 的同一批 13 个模板；校验所需的 `airId` / `icdVersionId` 也取自工程 ⇒ 这批模板**既选不了阶段、也存不了** |
| ~~G8~~ | 后端「复制模板」接口原样保留源 `stage_id` | `CurrentTemplateService#copy` | ❌ **复核不成立，2026-12-05 撤销** | `copy()` 在复制前已校验「源与目标工程的阶段模板不一致、且源带阶段引用 ⇒ `INVALID_REQUEST`『目标工程的阶段模板与规则引用不一致』」，不会产生越界引用。立项时只读了 `copyByTemplateId` 没读调用方，判断有误 |
| **G9** | **阶段被删时不级联清理规则对它的引用** —— 悬空绑定的源头（2026-12-05 二轮排查新增） | `TemplateContentService#deleteRemovedStages`（只删阶段行）；`#deleteByTemplateId` → `deleteAllByTemplateId` 里的 `deleteByTemplateId` 只清「规则属于本模板」的关联，对阶段模板等于没清 | ✅ | 库内 25 行悬空绑定由此而来；删阶段模板「阶段」后 `fp_template_stage` 的行没了、`fp_template_rule_stage` 的行还在 |

### 4.1 用户两个症状的归因

| 症状 | 归因 |
|---|---|
| ① 编辑阶段引用能识别脏、保存无效 | **G2**（主因，带失效引用的模板）+ **G1 / G7**（无工程归属的模板：选不了阶段、存不了）。「识别脏」是真的 —— 脏标记只依赖前端 `emit('dirty')`，与后端能否落库无关 |
| ② 复制粘贴规则丢失阶段引用 | **未能完整复现**，见 spec §3 **D7**。已排除：画布内 Ctrl+C/V 的克隆链路在**阶段目录正常**时 `stageIds` 全程保留（`simulate.mjs` 场景 1~5 逐步打印）。已确认会丢的两种情形：(a) 源规则本身带失效引用 ⇒ 粘贴出的新规则显示「阶段已失效」；(b) 阶段目录取不到（G1 / G2）⇒ `prepareCopiedRoots` 直接拦截「当前阶段目录无法核验，请重新加载后再粘贴规则」 |

### 4.2 库内现状快照（2026-12-04，只读）

| 指标 | 值 |
|---|---|
| `fp_template_rule_stage` 总行数 | 970 |
| 其中 `stage_id` 已不存在（悬空） | **25**（分布在 4 个模板：「测试规则1」18 行全悬空） |
| 其中 `rule_id` 已不存在（孤儿） | 0 |
| 有规则但零关联的判读模板 | 2（`385983354714984448`、`386722563109163008`） |
| `project_id IS NULL` 的判读模板 | 13（12 个模板级绑定有值） |
| 阶段模板被逻辑删除但工程仍指向它 | 1（「测试工程」→ `385974571582361600`「阶段」） |

### 4.3 二轮排查：其它编辑相关问题（2026-12-05）

> 用户要求「还有其他的隐藏的编辑相关问题吗，继续分析」。范围：规则树编辑器的保存、撤销、冲突、脏标记。

| # | 问题 | 置信度 | 处置 |
|---|---|---|---|
| **H1** | **保存撞上版本冲突后无法恢复**：后端文案是「模板已被修改，请刷新后重试」，但编辑器没有任何刷新入口（工作区的 `reload` 已暴露却无人调用）⇒ 修订号永远对不上，标签再保存还是失败，只能关掉重开 | ✅ 读码（全仓对 `CONTENT_REVISION_CONFLICT` 只有透传修订号，没有恢复分支；`handleTemplateOperationFailure` 只对 `VERSION_STATE_CONFLICT` / `NOT_FOUND` 刷侧栏） | **修**：冲突时弹确认 →「放弃并重新加载」 |
| ~~H2~~ | 保存失败弹两次提示 | ❌ **复核不成立，撤销** | 活动流程是 `RuleProjectWorkspace` 里的 `CurrentTemplateEditor` 标签，失败只有编辑器一处提示。我误把已停用的 `TemplateEditPage` 当成活动页面 |
| H3 | 每次保存后属性面板被整体关闭（`save()` 里 `propertiesTabs = []`） | 🔶 读码 | 仅登记：旧 row 已被服务端响应替换；新建节点保存后拿不到「客户端 id → 新 id」映射，重绑成本高 |
| H4 | 阶段增删、逻辑类型下拉等非文本属性编辑**不进撤销栈**（Ctrl+Z 会跳过它们撤到更早的命令） | 🔶 读码 | 仅登记：只有文本实时编辑走 `property-edit` 命令通道；补全要给 Properties → 画布新开一条命令通道 |
| H5 | 保存载荷里的 `enabled` 后端 `TemplateRuleReq` 没有这个字段（被忽略的死字段） | ✅ 读码 | 仅登记：无害 |
| H6 | 阶段引用保存后按 `stage_id` 重排（雪花 id ≈ 创建时间序），不保留勾选顺序 | ✅ 读码（`TemplateContentResponseAssembler` 显式排序 + SQL `order by stage_id`） | 仅登记：语义上是集合；要保序得给关联表加排序列 |
| H7 | 规则重名没有前端提示（只有阶段名有 `isDuplicateStageName`） | 🔶 读码 | 仅登记 |
| H8 | 旧整页编辑器（`TemplateEditPage` / `TemplateEditVersionList` / `TemplateRuleLogicTree` / `TemplateStageLogicTree` / `TemplateTable`）已无路由，属停用代码；其中 `TemplateRuleLogicTree` 包装层没接工作区的 `@dirty` | ✅（`TemplateEdit` 路由已重定向到规则列表页；这两个 viewName 的 `addTab` 无调用方） | 仅登记：将来重新启用版本级标签前必须先补 `@dirty`，否则结构编辑 / 改名不会置脏 |

### 4.4 三轮：跨模板 / 跨工程粘贴（2026-12-05，用户眼验后追加）

> 用户原文：「效果可以，但是还有几个问题：1.复制一个规则，只能在当前的模板中粘贴，要优化成可以在同工程下的任意规则模板中粘贴，并且也能跨工程中的规则模板中粘贴（这个粘贴不用把之前的阶段引用粘贴过来，因为阶段是跟随工程的）；2.阶段模板中可以跨工程中的阶段模板粘贴」

| # | 问题 | 位置 | 置信度 | 证据 |
|---|---|---|---|---|
| **P1** | **复制的内容只能在原模板粘贴** | `templateTreeEditing.js#treePasteError`：`templateId` 必须相等且 `treeMode` 相同，否则「只能在同一模板、同一种树中粘贴」 | ✅ 读码 | 剪贴板 `templateClipboardStore` 本就是应用级内存 store，跨标签可用；限制只来自这一条校验。复制提示语「可在同模板其他版本粘贴」指向的版本标签页已是无路由的停用代码（H8） |
| **P2** | **粘贴必须先单选一个根节点做落点，空模板粘不进去** | `treePasteError`（`selectionCount !== 1 || !target`）+ `TemplateLogicTreeCanvas.vue#pasteNode` | ✅ 读码 | 新建工程自带的空阶段模板、新建的空规则模板里没有任何行可选 ⇒ 菜单「粘贴」恒灰。而它们正是跨模板粘贴最主要的落点 |
| **P3** | **跨工程粘贴时阶段引用会变成越界引用** | `cloneCopiedTreeNode` 保留 `stageIds`（同模板粘贴靠这一点不丢阶段） | ✅ 读码 | 目标工程的阶段目录里没有这些 `stage_id`：目标已绑定阶段模板 ⇒ 显示「阶段已失效」，保存时被 D3 剔除；目标未绑定 ⇒ 保存直接 `STAGE_TEMPLATE_REQUIRED`。必须在粘贴时就按「是否同一套阶段」决定带不带 |
| **P4** | **粘贴出来的节点和源节点同名**（规则、阶段、分组、条件的名字后端都不查重） | `TemplateLogicTreeCanvas.vue#pasteNode`：改名逻辑缺失 | ✅ 读码 | 同模板粘贴一条规则必然得到两条同名规则；阶段模板里还会触发 `isDuplicateStageName` 的重名提示。用户原话：「在粘贴在同级时，名称后面要加个副本（数字）作为区分」 |

> P4 的范围：用户要求「这个名称加副本的逻辑也要在其他节点，以及右侧编辑器中粘贴时生效」。
> **右侧编辑器**的粘贴改名并入本任务（spec §5.9）；**左侧工程树**（工程 / 文件夹 / 模板）本身还没有复制、剪切、粘贴，连同它的改名规则一起另立 **fix-40**。

**字段引用（ICD 变量）的口径 —— 原样保留，不拦不清**：规则 / 阶段里的变量引用自带名称快照，`fieldId` 属于 ICD 版本。
保存时后端按**目标工程**的 `icdVersionId` 校验（`IcdFieldReferenceValidator` ⇒ `ICD_FIELD_INVALID`「ICD字段不存在或不属于当前ICD版本」），
校验结果进「问题」页但**不拦保存**，发布才拦；后端自己的跨工程「复制模板」接口（`CurrentTemplateService#copy`）同样不比对 ICD。
跨机型的粘贴 ⇒ 保存后问题页会列出需要重新选择的变量，用户逐个重选即可。

## 5. 涉及文件（实际改动，最终以 spec §4 / §9 为准）

**后端**（`backend/flight-platform-backend/`，11 文件；三轮零改动）

- 改 `flight-platform-app/.../business/template/mapper/entity/Template.java`、`mapper/TemplateRuleStageMapper.java`
- 改 `flight-platform-app/.../business/template/repository/TemplateContentRepository.java`、`repository/impl/TemplateContentRepositoryImpl.java`
- 改 `flight-platform-app/.../business/template/service/impl/CurrentTemplateService.java`、`TemplateContentService.java`
- 改 `flight-platform-app/src/main/resources/mapper/template/TemplateMapper.xml`、`TemplateRuleStageMapper.xml`
- 新增 `sql/fix-39-dangling-rule-stage-cleanup-dm.sql`（**交用户执行**）
- 新增 `flight-platform-app/src/test/java/.../business/template/RuleStageBindingTest.java`、`.../template/service/impl/StageTemplateBindingFallbackTest.java`

**前端**（`frontend/flight-platform-frontend/`，6 文件）

- 改 `src/renderer/src/pages/template/utils/templateStageDisplay.js`
- 改 `src/renderer/src/pages/template/components/TemplateRuleProperties.vue`、`TemplateLogicWorkspace.vue`
- 改 `src/renderer/src/pages/template/CurrentTemplateEditor.vue`
- 三轮 / 副本命名：改 `src/renderer/src/pages/template/utils/templateTreeEditing.js`、`components/TemplateLogicTreeCanvas.vue`

## 6. 禁区与并发核对

- **禁区 Z1~Z7 均不涉及**。Z5 特别核对：**零新增错误码** —— 全部复用既有 `BINDING_VALIDATION_FAILED` / `STAGE_TEMPLATE_REQUIRED` / `STAGE_VERSION_NOT_FOUND`，不动 `error-codes.md` 台账
- 不涉及权限端点改动（只动既有端点的内部取值）⇒ 无需非 admin 权限复测
- **并发核对：✅ 通过**
  - 后端工作区干净，HEAD `02784216`；前端工作区干净，HEAD `e6c3278`
  - fix-38（待眼验）改的是 `ruleproject` 域 + `RuleProjectTree.vue` / `RuleProjectWorkspace.vue`，与本任务**零文件重叠**
  - ⚠ 唯一可能重叠的是 `RuleProjectMapper.xml`（fix-38 加了 `sort_order`）—— 仅当 D2 拍板「顺带修 G3」才会碰；D2 推荐**不动**
- **不擅自改共享库**：悬空行清理、工程重新绑定阶段模板，一律出 SQL / 操作步骤交用户执行
