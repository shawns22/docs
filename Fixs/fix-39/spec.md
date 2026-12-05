# fix-39 任务规格：规则树「规则 ↔ 阶段引用」的保存 / 编辑 / 复制体系缺陷

> 配套：[issue.md](./issue.md) | [tasks.md](./tasks.md) | 探针：[scripts/](./scripts/)
> 状态：✅ **已闭环**（2026-12-05，用户指示「先不验证，先闭环 fix-39，然后提交代码」）—— 后端 `8e0795cd` ｜ 前端 `981a140`；未推送
> ⚠ **自动化验证已于 2026-12-05 补跑**（随 fix-40 收口一并跑）：后端 compile EXIT=0、全量单测 123 通过（failures 0 / errors 0，含本任务 13 个新增用例）、前端 eslint 4 errors 全为存量且不在改动文件、build EXIT=0；**接口级 V5~V7 与眼验 E5~E11 仍待用户**（§6 / §9.5）

---

## §0a 上游依据

- 看板 [§4.2](../../TASK-BOARD.md)：本任务登记为 fix-39
- 编号说明：fix-38 已立项（实施完成待眼验），本任务取 **fix-39**
- 代码基线：后端 `02784216` ｜ 前端 `e6c3278`（开工时两仓工作区干净）
- **调研结论全部写进 issue.md §4（G1~G9、H1~H8、P1~P3），不另出 analysis 文档**
- 三轮范围（跨模板 / 跨工程粘贴）**并入本任务**而非新开编号：一 / 二轮尚未提交，主题同属「复制体系」，拆开会让两批改动在 `TemplateLogicWorkspace.vue` 里交叠、无法按任务分别提交

## §0b 接手的前置问题

| 前置 | 状态 |
|---|---|
| D1~D7 拍板 | ✅ 用户授权「按你的建议决策」，全部按推荐定案；D6 因 G8 撤销而作废 |
| 后端重启 | ✅ 用户已重启并眼验一 / 二轮（「效果可以」） |
| 数据修复 SQL 执行（D4） | ⬜ **待用户确认是否已执行** `sql/fix-39-dangling-rule-stage-cleanup-dm.sql` |
| 「测试工程」重新绑定有效阶段模板 | ⬜ 待用户决定（见 §5.5） |
| 症状 ② 的复现信息（D7） | ⬜ 用户未补充；三轮放开跨模板粘贴后如仍复现再议 |
| 三轮 / 副本命名眼验 E5~E11 | ⬜ **待用户**（见 §6.3） |
| 编译 / 单测 / lint / build | ✅ 2026-12-05 补跑（compile EXIT=0 / 全量单测 123 通过 / eslint 存量 4 error / build EXIT=0）；只读接口 V5~V7 未跑（需后端在线） |

---

## §1 任务目标

### 1.1 做什么

| 编号 | 目标 | 验收口径 |
|---|---|---|
| G1 | 阶段模板绑定解析：**工程优先、模板自身回退** | `GET /templates/{id}` 对模板级绑定有值的模板返回 `stageTemplateId`；规则树 `stageInfos[].stageName` 有值 |
| G2 | 带失效阶段引用的规则树**能保存**，失效引用保存时剔除并告警 | 「测试规则1」保存不再被 `BINDING_VALIDATION_FAILED` 拒绝 |
| G4 | `resolveDraftRuleStages` 回写 `stageIds` | `simulate.mjs` 场景 6 经三步后 `stageIds` 有值 |
| G5 | `stageItems` 在 `stageInfos` 为空时回退读 `stageIds` | 两者不一致时界面以 `stageIds` 为准 |
| G6 | 失效占位标签不再被当阶段名写回 | 对带失效项的规则做增/删后，失效横幅仍在、保存口径不漂移 |
| G9 | 阶段被删时级联清理规则对它的引用 | 删阶段 / 删阶段模板后 `fp_template_rule_stage` 不留悬空行 |
| H1 | 保存撞上版本冲突后可恢复 | 冲突时弹确认，可「放弃并重新加载」 |
| P1 | 复制的规则 / 阶段可粘贴到**同种树的任意模板**（含跨工程） | 跨模板粘贴不再提示「只能在同一模板…中粘贴」 |
| P2 | 空模板也能接收粘贴 | 未选中节点时根节点追加到根列表末尾 |
| P3 | 跨工程粘贴规则**不带阶段引用**；同工程保留 | 见 §5.8 判定口径 |
| P4 | 粘贴出来的节点与**同级已有节点重名**时改名（用户原话「名称后面要加个副本（数字）作为区分」） | 同级重名 ⇒「原名-副本(N)」；不重名保留原名；剪切不改名；见 §5.9 |

### 1.2 不做什么

- 不改权限、不加接口、不加错误码（Z5）
- 不在前端造「默认阶段模板」之类的兜底值
- G3（删工程清绑定）、G7（无工程归属模板存不了）、H3~H8 **仅登记不实施**
- 不处理判读 / 报告链路对悬空引用的运行时表现（见 §7 R2，另行核实）
- 三轮**不比对 ICD 版本**：跨机型粘贴时字段引用原样保留，靠保存后的校验结果暴露（见 §5.8）

---

## §2 读码结论（已核实）

### 2.1 保存链路本身是通的

```
TemplateRuleProperties.syncStageBindings()      raw.stageIds / stageInfos / stageNames
  └ emit('change') → markCurrentTabDirty() → emit('dirty')          ← 「识别脏」在这，与后端无关
TemplateLogicWorkspace.save()
  └ buildRuleSavePayload()   stageIds ← rule.stageIds.map(persistedId)
  └ PUT /templates/{id}/rules/content?contentRevision=N
       └ CurrentTemplateService.saveRules()
            ├ pruneDanglingRuleStageBindings(rules, stageTemplateId) ← 修复前在这一步整次拒绝
            ├ TemplateContentAssembler.appendRules()                  rule.getStageIds() → ruleStages
            └ TemplateContentService.save()
                 ├ deleteRuleStagesByTemplateId(templateId)           先全删
                 └ batchInsertRuleStages(content.ruleStages())        再按快照插
```

⇒ 请求里 `stageIds` 为空数组 ⇒ 该模板**所有规则**的阶段引用被清空（G4 的破坏力来源）。

### 2.2 阶段模板绑定的取值点（修复前）

| 调用点 | 修复前取值 | 结果 |
|---|---|---|
| `CurrentTemplateService.response()` | `project == null ? null : project.getStageTemplateId()` | 无工程 ⇒ 前端拿不到 `stageTemplateId` |
| `CurrentTemplateService.stageTemplateId()` | `findTemplateProject(templateId).map(::getStageTemplateId)` | 同上；且决定 `ruleTrees` 要不要带阶段目录 |
| `CurrentTemplateService.saveRules()` | `project.getStageTemplateId()` | 校验用；`project` 为空直接 `orElseThrow` |
| 前端 `loadAvailableStages()` | `GET /templates/{id}` 的 `stageTemplateId` | 为空 ⇒ `unbound` ⇒ 阶段选择框为空 |

`findTemplateProject`（`RuleProjectMapper.xml`）：

```sql
join fp_rule_project p on (t.template_type = 'judgement' and p.project_id = t.project_id)
                      or (t.template_type = 'stage'   and p.stage_template_id = t.template_id)
```

⇒ 判读模板的 `project_id` 为 NULL 时**关联不到任何工程**。
`fp_template.stage_template_id` 这一列修复前**应用代码既不读也不写**，库里的值来自导入工具。

### 2.3 失效引用的两类来源

| 来源 | 库内表现 |
|---|---|
| 阶段模板被删（只删阶段行），绑定行未级联 | 25 行 `stage_id` 悬空 |
| 工程仍指向已删的阶段模板 | 「测试工程」→ `385974571582361600`（`is_deleted = 1`）⇒ 合法集合为空 |

### 2.4 粘贴链路

```
copyNode(): toRaw(row.raw) → clipboardStore.copy(context, entries)   深拷贝快照，应用级内存 store
pasteNode(): pasteError = treePasteError(clipboard, context, target, selectionCount)   ← 闸门
           ├ clipboard.mode === 'copy' ⇒ cloneCopiedTreeNode()       只删实体 id，不动 stageIds / stageInfos
           ├ 根节点 ⇒ props.prepareCopiedRoots(prepared, clipboard)  按目标阶段目录重新解析 / 清空阶段引用
           └ normalizeNode() → insert → syncTreeChange() → emit('change', raw[])
```

`simulate.mjs` 用真实函数逐步打印：目录正常时 `stageIds` 全程保留。

### 2.5 剪贴板与粘贴闸门（三轮）

| 事实 | 出处 |
|---|---|
| 剪贴板是 Pinia 内存 store，跨标签页可用，标签用 `v-show` 保留实例 | `templateClipboardStore.js`、`TabPanel.vue` |
| 复制 = 深拷贝快照；剪切 = 画布局部的行对象（`nodeClipboard`），只在原画布内移动 | `TemplateLogicTreeCanvas.vue#copyNode / cutNode` |
| 唯一的跨模板障碍是 `treePasteError` 里的 `templateId` 相等判断 | `templateTreeEditing.js` |
| 根节点粘贴要求单选一个同类型根节点做落点 | 同上，`selectionCount !== 1 \|\| !target` |
| 规则保存载荷里唯一跟工程走的是 `stageIds`；阶段载荷没有工程级标识 | `buildRuleSavePayload / buildStageSavePayload` |
| 字段引用保存时按目标工程的 ICD 版本校验，结果进校验页、不拦保存 | `IcdFieldReferenceValidator`、`saveRules` 不因校验问题抛错 |
| 后端跨工程「复制模板」同样不比对 ICD，只在阶段模板不一致且带引用时拒绝 | `CurrentTemplateService#copy` |

---

## §3 决策点（全部按推荐定案，2026-12-05）

| ID | 决策点 | 备选 | 结果 | 理由 |
|---|---|---|---|---|
| **D1** | 阶段模板绑定的读取来源 | A 仅工程／B 工程优先、为空回退模板自身／C 仅模板自身 | **B** | 两列并存是既成事实；B 对现网零破坏，又让 12 个模板拿到目录。C 会反过来弄坏工程归属的模板 |
| **D2** | G3 删工程清空 `stage_template_id` | A 顺带去掉 `= null`／B 不动仅登记 | **B** | 工程是逻辑删除，读取都带 `is_deleted = 0`，清不清空无可观察差异 |
| **D3** | 带失效引用的保存口径 | A 保存时剔除并放行，剔除项写 `validation.warnings`／B 仍拒绝 + 一键修复／C 现状 | **A** | 阶段被删是不可逆的外部事件，失效引用没有保留价值；A 让「保存无效」直接消失 |
| **D4** | 存量 25 行悬空绑定 | A 出清理 SQL 交用户执行／B 不处理 | **A** | 已发布、不再编辑的模板不会被重新保存，悬空行会一直留着 |
| **D5** | 无工程归属的 13 个判读模板（G7） | A 迁入工程／B 代码放行／C 不处理 | **C（本次）+ A 另行** | 校验要的 `airId` / `icdVersionId` 都来自工程；迁移是纯数据动作 |
| ~~D6~~ | G8 后端复制接口 | — | **作废** | G8 复核不成立（`copy()` 已有守卫），撤销 |
| **D7** | 症状 ② 的复现路径 | — | **保持待用户** | 目录正常时的克隆链路已排除 |
| **D8** | 三轮：「同工程」怎么判 | A 比 `projectId`／B 比解析到的阶段模板 | **B** | 模板详情接口不返回 `projectId`（要比就得动后端）；B 同时覆盖无工程归属、只有模板级绑定的导入模板；且语义上更准 —— 引用有效当且仅当同一套阶段模板 |
| **D9** | 三轮：跨工程粘贴的字段引用 | A 原样保留，靠保存后校验暴露／B 粘贴前清空／C ICD 不同就拦 | **A** | 与后端 `copy()` 同口径；清空丢信息，拦截违背需求本身；同机型各工程的 ICD 本来就相同 |
| **D10** | 三轮：空模板怎么接收粘贴 | A 未选中节点时追加到根列表末尾／B 保持必须单选落点 | **A** | B 之下新建工程自带的空阶段模板、新建的空规则模板都粘不进去，而它们正是最主要的落点 |
| **D11** | 三轮：剪切是否也放开 | A 放开／B 仍限原画布 | **B** | 剪切粘贴的是原画布的行对象，跨画布没有意义 |
| **D12** | 粘贴副本命名 | A 每次粘贴都加「-副本(N)」／B 仅同级已有同名节点时加／C 不改名 | **B** | 用户原话是「在粘贴在同级时…加个副本（数字）」；不重名时强行加后缀只会制造噪声。编辑器粘贴不落库 ⇒ 由前端在粘贴这一步起名；左侧工程树的同一规则由后端起名，归 fix-40。⚠️ **2026-12-05 用户把格式细化为「原名-副本(N)」**（原名与「副本」之间加一个半角连字符），fix-39 侧（前端 `uniqueCopyName`）与 fix-40 侧（后端 `CopyNaming`）同步改 |

---

## §4 实施范围（实际改动）

### 4.1 后端（`backend/flight-platform-backend/`，11 文件；三轮零改动）

| 文件 | 改动 |
|---|---|
| `flight-platform-app/.../business/template/mapper/entity/Template.java` | 新增 `private Long stageTemplateId;` |
| `flight-platform-app/src/main/resources/mapper/template/TemplateMapper.xml` | `getById` / `getByIdForUpdate` 列清单补 `stage_template_id`（物化完整 `Template` 的只有这两条，其余三条是树列表用的部分列） |
| `.../business/template/mapper/TemplateRuleStageMapper.java`、`resources/mapper/template/TemplateRuleStageMapper.xml` | 新增 `deleteByStageIds` |
| `.../business/template/repository/TemplateContentRepository.java`、`repository/impl/TemplateContentRepositoryImpl.java` | 新增 `deleteRuleStagesByStageIds` |
| `.../business/template/service/impl/CurrentTemplateService.java` | 新增包级静态 `resolveStageTemplateId(template, project)`；`response()` / `stageTemplateId()` / `saveRules()` 改走它；`saveRules()` 改为剔除失效引用并把明细并入 `validation.warnings` |
| `.../business/template/service/impl/TemplateContentService.java` | `validateRuleStageBindings` 保持严格；新增 `pruneDanglingRuleStageBindings`；`deleteByTemplateId` / `deleteRemovedStages` 级联清理规则引用（G9） |
| `sql/fix-39-dangling-rule-stage-cleanup-dm.sql`（新增） | 核对 + 清理悬空绑定行，**交用户执行** |
| `src/test/java/.../business/template/RuleStageBindingTest.java`（新增） | 8 用例：剔除并报告、允许规则无阶段、null / 重复仍拒绝、严格口径不改请求、无引用不查目录、删阶段模板级联、删判读模板不动引用、保存阶段树级联 |
| `src/test/java/.../business/template/service/impl/StageTemplateBindingFallbackTest.java`（新增） | 5 用例：工程优先、工程为空回退模板、阶段模板返回 null 等 |

**不新增接口、不新增错误码、不新增查询**（`Template` 多读一列）。

### 4.2 前端（`frontend/flight-platform-frontend/`，6 文件）

| 文件 | 改动 |
|---|---|
| `src/renderer/src/pages/template/utils/templateStageDisplay.js` | `resolveDraftRuleStages` 返回值补 `stageIds: [...stageIds]`（G4） |
| `.../components/TemplateRuleProperties.vue` | `stageItems` 每项带原始 `name`；`stageInfos` 为空数组时继续回退；`syncStageBindings` 写 `name` 而非占位文案（G5 / G6） |
| `.../components/TemplateLogicWorkspace.vue` | 失效横幅文案改为「保存时将自动清除」；保存成功后对剔除项 toast；新增 `discardAndReload`（H1）；新增 `boundStageTemplateId` 与跨模板粘贴的 `prepareCopiedRoots(roots, source)`（P3） |
| `.../pages/template/CurrentTemplateEditor.vue` | 保存撞 `CONTENT_REVISION_CONFLICT` 时弹确认 →「放弃并重新加载」（H1） |
| `.../utils/templateTreeEditing.js` | `treePasteError`：复制放开 `templateId` 限制、保留 `treeMode` 限制、剪切仍限原模板；未选中节点时允许根节点粘贴（P1 / P2 / D11）；新增纯函数 `uniqueCopyName` / `nameCopiedNodes`（P4 / D12） |
| `.../components/TemplateLogicTreeCanvas.vue` | 新增 prop `boundStageTemplateId` 并记入剪贴板上下文；复制提示语更新；`pasteNode` 把剪贴板传给 `prepareCopiedRoots`，无落点时追加到根列表末尾；菜单文案「粘贴到根节点末尾」；复制模式下粘贴时按 §5.9 改名并提示 |

### 4.3 并发与禁区

- 开工时与 fix-38 零文件重叠；两仓工作区干净；D2=B 故未碰 fix-38 在途的 `RuleProjectMapper.xml`
- Z1~Z7 不涉及；**零新增错误码**（`STAGE_BINDING_PRUNED` 是校验问题码，走 `TemplateValidationIssue`，不在 Z5 台账内）
- 行尾：前端 LF（`.gitattributes`：`* text=auto eol=lf`），后端沿用文件原有行尾，新文件 LF

---

## §5 设计要点

### 5.1 绑定解析（D1=B）

```java
static Long resolveStageTemplateId(Template template, RuleProject project) {
    if (template == null || template.isStage()) return null;
    if (project != null && project.getStageTemplateId() != null) return project.getStageTemplateId();
    return template.getStageTemplateId();
}
```

- 工程与模板两列同时有值且不一致 ⇒ **工程赢**
- 阶段模板自身不绑定阶段 ⇒ 返回 `null`
- `saveRules` 里 `project` 仍不可为空（G7 不在本任务处理）

### 5.2 失效引用剔除（D3=A）

```
saveRules()
  ├ stageTemplateId == null 且有规则带引用   → STAGE_TEMPLATE_REQUIRED（不变）
  └ pruneDanglingRuleStageBindings(rules, stageTemplateId)
       ├ stageId == null 或重复             → BINDING_VALIDATION_FAILED（不变）
       ├ stageId ∉ 该阶段模板的现有阶段      → 从 rule.stageIds 剔除，记为 warning   ← 新行为
       └ 剔除后为空                          → 合法（规则可以不引用阶段）
validateRuleStageBindings(rules, stageTemplateId)   严格口径不变，发布闸门继续用
```

- 剔除项码 `STAGE_BINDING_PRUNED`，文案「规则引用的阶段已不存在，保存时已自动清除该引用」，带 `ruleId` / `stageId` / `fieldPath`
- 走保存响应既有的 `validation.warnings` 通道，**不新建结构**

### 5.3 前端回写（G4 / G5 / G6）

- `resolveDraftRuleStages` 返回值同时带 `stageIds` 与 `stageInfos`
- `stageItems` 每项：`{ key, diffKey, label（展示用，可为占位文案）, name（真实阶段名，失效为 ''）, valid }`
- `syncStageBindings(records)` 写 `stageName: stage.name || ''`
- 分支顺序：`stageInfos` **非空** → 用之；否则 `stages` / `stageList` 非空 → 用之；否则按 `stageIds` / `stageNames` 组装

### 5.4 数据修复 SQL（D4=A，交用户执行）

```sql
-- 1) 核对（立项时实测 25）
SELECT COUNT(*) FROM FLIGHT.fp_template_rule_stage
 WHERE NOT EXISTS (SELECT 1 FROM FLIGHT.fp_template_stage s
                    WHERE s.stage_id = FLIGHT.fp_template_rule_stage.stage_id);
-- 2) 清理
DELETE FROM FLIGHT.fp_template_rule_stage
 WHERE NOT EXISTS (SELECT 1 FROM FLIGHT.fp_template_stage s
                    WHERE s.stage_id = FLIGHT.fp_template_rule_stage.stage_id);
```

脚本自带核对 → 清理 → 复核 → `COMMIT`。执行前后各跑一次 `scripts/ProbeOrphans.java` 留证。

### 5.5 「测试工程」的处理（用户操作，非代码）

「测试工程」仍指向已删的阶段模板 `385974571582361600`。二选一：
- 在规则列表用现有「绑定阶段」功能重新绑定一个有效阶段模板，再给规则补选阶段；
- 或不重绑：保存会剔除全部失效引用，其下规则变为不带阶段。

### 5.6 级联清理（G9）

| 入口 | 新增动作 |
|---|---|
| 删阶段模板（`TemplateContentService#deleteByTemplateId`） | 先取出该模板的阶段 id，删完阶段行后 `deleteRuleStagesByStageIds(stageIds)` |
| 阶段树保存时删掉阶段（`#deleteRemovedStages`） | 末尾 `deleteRuleStagesByStageIds(deletedStageIds)` |

SQL：`delete from fp_template_rule_stage where stage_id in (...)`，按批执行；空集合直接返回。

### 5.7 保存冲突恢复（H1）

```
CurrentTemplateEditor.save()
  └ workspace.save() 失败且 result.revisionConflict
       └ discardAfterSaveConflict()
            ├ ElMessageBox.confirm('…是否放弃本地修改并重新加载？', '保存冲突')
            │    确认 → load()（先刷新修订号）→ nextTick → workspace.discardAndReload() → dirty = false
            └ 取消 → 返回 false，本地修改原样保留
```

`isRevisionConflict` 认信封失败（`error.code`）与抛错（`errorCode`）两种形态。

### 5.8 跨模板 / 跨工程粘贴（三轮）

**闸门（`treePasteError`）**

| 剪贴板 | 条件 | 结果 |
|---|---|---|
| 复制 | `treeMode` 相同 | 放行（任意模板、任意工程） |
| 复制 | `treeMode` 不同 | 「规则和阶段是两种树，不能互相粘贴」 |
| 剪切 | `templateId` 相同 | 放行 |
| 剪切 | `templateId` 不同 | 「剪切的内容只能在原模板中粘贴」 |
| 根节点（复制） | 未选中任何节点 | 放行，追加到根列表末尾 |
| 根节点（复制） | 单选了同类型根节点 | 放行，插到它后面（原行为） |
| 根节点（剪切） | 未选中 | 拦截（剪切必须有明确落点） |
| 内部节点 | 单选目标 | 原行为不变 |

**阶段引用带不带（`prepareCopiedRoots(roots, source)`）**

```
source = 复制时记下的 { templateId, treeMode, stageTemplateId }
bound  = 目标模板当前解析到的阶段模板（loadAvailableStages 写入 boundStageTemplateId）

同一模板（source.templateId == 目标 templateId）
    → 原行为：目录不可核验则拦截，否则按当前目录重新解析
否则 源与目标解析到同一阶段模板（source.stageTemplateId == bound，D8）
    → 保留阶段引用，按目标当前目录重新解析（allowHistoricalFallback = false）
否则（跨工程 / 目标未绑定 / 源未知）
    → stageIds = []、stageInfos = []，带引用的规则数 > 0 时提示原因
```

- **同工程**的各规则模板解析到同一个阶段模板 ⇒ 保留；**跨工程** ⇒ 清空（用户要求）
- 两个工程恰好绑定同一个阶段模板时引用仍然有效 ⇒ 保留（D8=B 的副作用，属正确行为）
- 阶段树（`isStage`）不做任何处理：阶段载荷没有工程级标识，粘贴即新阶段

**字段引用（D9=A）**：`cloneCopiedTreeNode` 只删实体 id，`fieldId` / `redundancyGroupId` / `fieldName` 等原样保留。
目标工程 ICD 不含这些字段时，保存后「问题」页出现 `ICD_FIELD_INVALID`，逐个重选变量即可；保存本身不被拦。

### 5.9 粘贴副本命名（D12=B）

```
pasteNode()  [仅 clipboard.mode === 'copy']
  ├ 落点 location 算出之后、normalizeNode 之前
  ├ nameCopiedNodes(prepared, 同级现有节点名, rawNodeName, renameRawNode)
  │    ├ 名字为空                → 不参与
  │    ├ 同级没有同名            → 保留原名，并把原名记为「已占用」
  │    └ 同级已有同名            → uniqueCopyName ⇒「原名-副本(N)」，N 从 1 起取第一个空闲的
  └ 改名后的 raw 再 normalize ⇒ 行标签就是新名字；改名提示 toast
```

| 项 | 口径 |
|---|---|
| 查重范围 | 粘贴位置的**直接子节点**（根列表 / 目标的父级 / 目标的子级），不看子孙；粘进来的子树**内部**的名字不动 |
| 名字取哪个字段 | 规则 = `ruleName`，阶段 = `stageName`，分组 / 条件 = `nodeName`（与属性面板改名时写的一致，保存载荷读的也是它们） |
| 比较方式 | 去首尾空格后完全相同 |
| 一批粘多个 | 依次取号；同一批里的副本之间也不会重名 |
| 原名已是「X-副本(1)」 | 照样追加 ⇒「X-副本(1)-副本(1)」 |
| 长度 | 上限 200 字，超长先截原名再接后缀 |
| 不改名 | 剪切（移动）、拖拽移动；撤销粘贴时名字随行一起撤掉（改名发生在建行之前，属于粘贴命令的一部分） |

**副作用（正向）**：同模板内粘贴一条规则，现在必然得到「X-副本(1)」，不再制造同名规则（H7 登记的「规则重名无提示」在粘贴这条路径上不再新增重名）；阶段模板同理。

---

## §6 验证

> 测试步骤统一收敛到最后一条流程执行（用户既定节奏：编码阶段不跑测试，验证过后再跑）。
> **当前状态：V1~V4 / V8~V9 已补跑（2026-12-05，随 fix-40 收口一并验证）**；V5~V7（只读接口，需后端在线）、V10（`simulate.mjs`）、V11（数据清理）、V12（眼验）仍待用户 / 未跑；结果见 §9.5。

### 6.1 后端

| # | 命令 / 动作 | 期望 |
|---|---|---|
| V1 | `mvn -o -pl flight-platform-app -am compile` | EXIT=0，BUILD SUCCESS |
| V2 | 改前先记基线，再跑 `mvn -pl flight-platform-app -am test -Dspring.data.redis.port=6379` | failures 0 / errors 0；`ErrorCodeCatalogTest` 绿（证明零新增错误码） |
| V3 | `StageTemplateBindingFallbackTest` | 5 用例全绿 |
| V4 | `RuleStageBindingTest` | 8 用例全绿 |
| V5 | `GET /templates/386470712296083456` | 响应含 `stageTemplateId = "386470709393625088"` |
| V6 | `GET /templates/386470712296083456/rules` | `stageInfos[].stageName` 为「驻停」等真实名称 |
| V7 | `GET /templates/386719096890200064/rules`（「测试规则1」保存后） | 规则的 `stageIds` / `stageInfos` 不再含失效阶段 |

### 6.2 前端

| # | 命令 / 动作 | 期望 |
|---|---|---|
| V8 | `npx eslint` 仅六个改动文件 | 0 problems |
| V9 | `npm run build` | EXIT=0 |
| V10 | `node docs/Fixs/fix-39/scripts/simulate.mjs` | 场景 6 三步后 `stageIds` 有值；场景 1~5 仍保留 |

### 6.3 眼验（用户）

**一 / 二轮（用户反馈「效果可以」，未逐项确认）**

| # | 场景 | 期望 |
|---|---|---|
| E1 | 打开「演示执行 - RuleSuite 1」任一规则 | 阶段区显示阶段名；「添加阶段」能弹出可选列表 |
| E2 | 打开「测试规则1」，改一处阶段引用后保存 | 保存成功；提示已清除 N 个失效的阶段引用 |
| E3 | 复制一条带阶段的规则并在**同一模板**粘贴 | 新规则阶段与源一致；保存后重开仍在 |
| E4 | 回归：规则名称 / 注释 / 逻辑类型编辑、增删条件节点、撤销重做、阶段模板编辑 | 照旧 |

**三轮 + 副本命名（待验）**

| # | 场景 | 期望 |
|---|---|---|
| E5 | **同工程**：在规则模板 A 复制一条带阶段的规则，切到同工程的规则模板 B，单选一个规则根节点后 Ctrl+V | 粘贴到所选根节点之后；目标里已有同名规则时名称为「原名-副本(N)」，否则保留原名；新规则的阶段与源一致；保存后重开仍在 |
| E6 | **同工程 + 空模板**：新建一个规则模板（空），在空白处右键 →「粘贴到根节点末尾」（或直接 Ctrl+V） | 规则出现在根列表；阶段引用保留 |
| E7 | **跨工程**：从工程 A 复制规则，粘到工程 B 的规则模板 | 提示「已粘贴 N 个带阶段引用的规则：阶段跟随工程，跨工程不带原阶段引用，请重新选择阶段」；新规则阶段为空；能从 B 的阶段目录里补选；保存成功 |
| E8 | **阶段模板跨工程**：在工程 A 的阶段模板复制阶段（以及一段分组 / 条件），粘到工程 B 的阶段模板（含 B 是空模板的情况） | 粘贴成功；保存后 B 的阶段列表出现新阶段；B 的规则可以选到它 |
| E9 | **跨机型**（两个工程的 ICD 不同）：粘贴一条带条件的规则后保存 | 保存成功；「问题」页列出 `ICD字段不存在或不属于当前ICD版本`，可定位；重选变量后消失 |
| E10 | 回归：同模板粘贴、剪切、粘贴后撤销 / 重做、只读画布（任务结果树 / 版本对比）右键菜单 | 照旧；只读画布「粘贴」仍灰 |
| E11 | **副本命名**：同一模板内复制一条规则后直接 Ctrl+V，再 Ctrl+V 一次；阶段、分组、条件各试一次；然后 Ctrl+Z | 名称依次为「原名-副本(1)」「原名-副本(2)」，并提示「同级已有同名节点，已粘贴为「…」」；没名字的条件保持没名字；粘进来的子树内部名字不变；撤销后名字随行一起消失；剪切粘贴出来的节点名称不变 |

### 6.4 数据

| # | 动作 | 期望 |
|---|---|---|
| V11 | 用户执行 §5.4 清理 SQL，前后各跑一次 `ProbeOrphans` | 悬空行 25 → 0 |

---

## §7 风险

| # | 风险 | 应对 |
|---|---|---|
| R1 | D3=A 的误剔除：工程绑错了阶段模板时，把「看起来有效」的引用一并剔除 | 剔除项进 warnings 并 toast；保存前可撤销；D4 的清理 SQL 独立可选 |
| R2 | 带悬空引用的**已发布**模板在判读 / 报告链路的表现未核实 | 本任务不扩大；登记为待核实项 |
| R3 | `TemplateMapper.xml` 漏改 ⇒ 某条查询路径 `stageTemplateId` 仍为空 | 已核对：物化完整 `Template` 的只有 `getById` / `getByIdForUpdate`，均已改；V5 / V6 覆盖主路径 |
| R4 | 前端 `stageItems` 结构变化影响对比窗口 / 只读树的阶段展示（同一组件） | V8 / V9 + E4 回归 |
| R5 | 跨工程粘贴后 ICD 不一致的字段引用要用户逐个重选 | 问题页可定位（E9）；与后端 `copy()` 同口径，不在本次扩大 |
| R6 | D10 让同模板粘贴也变成「未选中即可粘贴」 | 落点固定为根列表末尾、粘贴是单个可撤销命令；误粘可 Ctrl+Z |
| R7 | 全部改动未经编译 / 单测 / lint / build 就已提交（用户指示） | §6 的 V1~V12 原样保留，用户验证后补跑；补跑出问题另起修复，不回滚本次提交 |

---

## §8 遗留与边界

| 项 | 处理 |
|---|---|
| G3 删工程清空绑定 | 仅登记（D2=B） |
| G7 无工程归属的判读模板存不了 | 仅登记（D5=C），迁移另行处理 |
| H3 保存后属性面板被关闭 | 仅登记：新建节点保存后拿不到「客户端 id → 新 id」映射 |
| H4 阶段增删、逻辑类型下拉不进撤销栈 | 仅登记：要给 Properties → 画布新开命令通道 |
| H5 `enabled` 死字段 / H6 阶段引用按 id 重排 / H7 规则重名无提示 | 仅登记 |
| H8 旧整页编辑器停用代码（`TemplateEditPage` 等） | 仅登记：重新启用前必须先接 `@dirty` |
| 症状 ② 的精确复现 | 待 D7 |
| `TemplateTable.vue` 全仓零引用（死代码） | 顺带发现，不在本任务处理 |
| fix-35 移交项「他人创建的任务点进详情 404」未进看板 | 与本任务无关，未处理 |

---

## §9 实施后差异

### 9.1 后端文件（8 改 + 3 新增）

| 文件 | 增删 |
|---|---|
| `TemplateRuleStageMapper.java` | +2 |
| `Template.java` | +6 |
| `TemplateContentRepository.java` | +5 |
| `TemplateContentRepositoryImpl.java` | +9 |
| `CurrentTemplateService.java` | +44 / −若干 |
| `TemplateContentService.java` | +60 / −若干 |
| `TemplateMapper.xml` | +2 |
| `TemplateRuleStageMapper.xml` | +9 |
| `sql/fix-39-dangling-rule-stage-cleanup-dm.sql`、两个测试类 | 新增 |

合计 8 文件 +127 / −10（`git diff --stat`，2026-12-05）。

### 9.2 前端文件（6 改）

`CurrentTemplateEditor.vue`、`TemplateLogicTreeCanvas.vue`、`TemplateLogicWorkspace.vue`、`TemplateRuleProperties.vue`、`templateStageDisplay.js`、`templateTreeEditing.js`。

合计 6 文件 +299 / −62（提交 `981a140`）。

### 9.3 与立项版 spec 的偏差

| # | 偏差 | 原因 |
|---|---|---|
| 1 | `resolveStageTemplateId` 对阶段模板自身返回 `null` | 阶段模板不绑定阶段，避免把 `fp_template.stage_template_id` 的脏值带出去 |
| 2 | 剔除函数签名是 `pruneDanglingRuleStageBindings(rules, stageTemplateId)`（内部取合法集合），立项稿写的是传 `validStageIds` | 调用方只需给阶段模板 id，和既有 `validateRuleStageBindings` 对称 |
| 3 | **未做**「清除失效阶段」按钮（立项稿 §4.2 列了） | D3=A 下保存会自动剔除，用户也可用现有「移除阶段」手动清，不值得再开一个入口 |
| 4 | `TemplateMapper.xml` 只改了两条，立项稿写「所有 select，多处」 | 核对后其余三条是树列表用的部分列查询，用不到这一列 |
| 5 | 追加 **G9 级联清理**、**H1 冲突恢复** | 二轮排查新增，用户要求继续分析后按建议实施 |
| 6 | 追加三轮 **P1~P3**（2 个前端文件） | 用户眼验后提出 |
| 7 | H2「保存失败弹两次」撤销，`TemplateEditPage.vue` 未改 | 复核发现那是停用代码 |
| 8 | G8 撤销，D6 作废 | `copy()` 已有守卫 |
| 9 | 追加 **P4 粘贴副本命名**（§5.9） | 用户提出「同级重名加副本（数字）」时要求左侧工程树和右侧编辑器都生效；编辑器并入本任务，左树归 fix-40 |

### 9.4 实施中顺带修掉的问题

- 删阶段 / 删阶段模板不再留悬空绑定行（G9）—— 悬空引用的源头
- 前端 `resolveDraftRuleStages` 不再丢 `stageIds`（G4，现网潜伏）
- 失效占位文案「阶段已失效」不再被当成阶段名写回（G6）
- 同模板粘贴不再产生同名规则 / 阶段（P4）

### 9.5 验证结果

**2026-12-05（补跑，随 fix-40 收口）：自动化验证 V1~V4 / V8~V9 通过。** 代码最初是在未编译、未跑单测、未跑 lint / build 的状态下提交的（后端 `8e0795cd`、前端 `981a140`），同日随 fix-40 收口补跑：

| 类别 | 状态 |
|---|---|
| 后端编译 V1 / 全量单测 V2 / 新增 13 用例 V3·V4 | ✅ compile EXIT=0；全量单测 123 通过（failures 0 / errors 0 / skipped 1，跳过项是存量 `LocalIcdXmlImportTest`）；`StageTemplateBindingFallbackTest` 5 例、`RuleStageBindingTest` 8 例全绿 |
| 只读接口复核 V5~V7 | ⬜ 未跑（需后端在线，启动前先征得用户同意） |
| 前端 eslint V8 / build V9 / `simulate.mjs` V10 | ✅ eslint：4 errors 全为存量（`data/icd/treeContextMenu.js` ×3、`TemplateConditionProperties.vue` ×1），不在本任务改动文件；build EXIT=0（输出到临时目录，未动 `out/`）｜⬜ `simulate.mjs` 未跑 |
| 数据清理 V11 | ⬜ 待用户确认 SQL 是否执行 |
| 眼验 E1~E4（一 / 二轮） | ✅ 用户反馈「效果可以」，未逐项确认 |
| 眼验 E5~E11（三轮 + 副本命名） | ⬜ 待用户 |

提交前实际做过的只有：前端 6 个文件的 `<script setup>` 段语法解析（`node --check`）通过、行尾核对（LF）、新增行无超长、后端 `git diff --stat` 与基线逐一对上（8 文件 +127 / −10）、Z5 台账零改动。
