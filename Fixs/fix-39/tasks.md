# fix-39 任务清单：规则树「规则 ↔ 阶段引用」的保存 / 编辑 / 复制体系缺陷

> 状态：✅ **已闭环**（2026-12-05，用户指示「先不验证，先闭环 fix-39，然后提交代码」）—— 后端 `8e0795cd` ｜ 前端 `981a140` ｜ docs 本批；**未推送**
> ⚠ 一 / 二轮用户眼验反馈「效果可以」；**自动化验证已于 2026-12-05 补跑**（compile EXIT=0 / 全量单测 123 通过 / eslint 仅存量 4 error / build EXIT=0），三轮与副本命名的眼验（E5~E11）仍未逐项确认 —— 待用户（见 §7）
> 配套：[issue.md](./issue.md) | [spec.md](./spec.md)

## §0 开工前基线

- 看板 §4.2 新增 fix-39 行
- 编号说明：fix-38 已立项（实施完成待眼验），本任务取 **fix-39**
- 代码基线：后端 `02784216` ｜ 前端 `e6c3278`（开工时两仓工作区均干净）
- 禁区核对：Z1~Z7 **均不涉及**；Z5 特别核对 —— **零新增错误码**（`STAGE_BINDING_PRUNED` 是校验问题码，不在台账内）
- 并发核对：✅ 开工时与 fix-38 零文件重叠；D2=B 故未碰 fix-38 在途的 `RuleProjectMapper.xml`
- 立项动作：写 issue / spec / tasks + 探针归档 `scripts/` + 看板行
- 本次调研产物（全部只读）：
  - `scripts/ProbeRuleStageBinding.java` —— 模板 / 规则 / 绑定行分布、越界核对
  - `scripts/ProbeStageCatalog.java` —— 悬空 `stage_id` 归属、阶段目录、工程绑定清单
  - `scripts/ProbeOrphans.java` —— 孤儿 / 悬空行计数、无工程归属模板计数
  - `scripts/ProbeCols.java` —— 五张表的列清单
  - 四个 Java 探针的库密码取环境变量 `DM_PASSWORD`（归档入库前去掉了明文），运行前先设置
  - `scripts/simulate.mjs` —— 用前端真实纯函数复现 hydrate → copy → paste → 保存载荷（已同步修复后的函数副本，**待跑**）

## §1 流程 F1：决策拍板

用户授权「按你的建议决策」，全部按推荐定案（2026-12-05）。

| 步骤 | 内容 | → 期望 | 结果 |
|---|---|---|---|
| F1.1 | D1 阶段模板绑定读取来源 | A / B / C | ✅ **B** 工程优先、为空回退模板自身 |
| F1.2 | D2 G3 删工程清绑定是否顺带修 | 顺带修 / 仅登记 | ✅ **仅登记** |
| F1.3 | D3 失效引用的保存口径 | A / B / C | ✅ **A** 保存时剔除并写 warnings |
| F1.4 | D4 存量 25 行悬空绑定 | 出 SQL / 不处理 | ✅ **出 SQL 交用户执行** |
| F1.5 | D5 无工程归属的 13 个模板 | 迁移 / 放行 / 不处理 | ✅ **本次不处理，迁移另行** |
| F1.6 | D6 G8 后端复制接口 | 改 / 仅登记 | ✅ **作废** —— G8 复核不成立并撤销 |
| F1.7 | D7 症状 ② 的复现信息 | 模板名 + 操作入口 | ⬜ 待用户（三轮后如仍复现再议） |
| F1.8 | 把结论回填 spec §3 / issue.md | 决策点无 ⏳ | ✅ |
| F1.9 | 三轮 D8~D11（同工程判定 / 字段引用 / 空模板落点 / 剪切） | — | ✅ 阶段模板口径 / 原样保留 / 追加到末尾 / 仍限原画布 |
| F1.10 | D12 粘贴副本命名（用户原话「名称后面要加个副本（数字）」） | 格式 / 触发条件 / 谁起名 | ✅ `原名-副本(N)`、仅同级重名时加、编辑器由前端起名 |

## §2 流程 F2：后端 —— 绑定解析回退（D1）

| 步骤 | 内容 | → 期望 | 结果 |
|---|---|---|---|
| F2.1 | `Template` 实体新增 `stageTemplateId` | 字段可空 | ✅ 代码完成（已核实全仓无全参构造调用） |
| F2.2 | `TemplateMapper.xml` 物化 `Template` 的列清单补 `stage_template_id` | 无遗漏 | ✅ 改 `getById` / `getByIdForUpdate`；其余三条是部分列查询，不涉及 |
| F2.3 | `CurrentTemplateService` 新增 `resolveStageTemplateId(template, project)` | 工程优先、模板回退、阶段模板返回 null | ✅ 包级静态（便于单测） |
| F2.4 | `response()` / `stageTemplateId()` / `saveRules()` 三处改走 F2.3 | 三处口径一致 | ✅ |
| F2.5 | 单测 `StageTemplateBindingFallbackTest` | 全绿 | 🔲 5 用例已写，**未跑** |

## §3 流程 F3：后端 —— 失效引用剔除与级联清理（D3=A / G9）

| 步骤 | 内容 | → 期望 | 结果 |
|---|---|---|---|
| F3.1 | `validateRuleStageBindings` 保持严格；新增 `pruneDanglingRuleStageBindings(rules, stageTemplateId)` | 悬空引用被剔除并返回明细；null / 重复仍拒绝 | ✅ |
| F3.2 | `saveRules()` 改为先剔除，明细合并进保存响应的 `validation.warnings` | 不新建响应结构 | ✅ |
| F3.3 | 新增 `TemplateRuleStageMapper#deleteByStageIds` + Repository 方法 | 按阶段 id 批量删关联 | ✅ |
| F3.4 | `deleteByTemplateId`（删阶段模板）/ `deleteRemovedStages`（阶段树保存）级联清理 | 删阶段不留悬空行 | ✅ |
| F3.5 | 单测 `RuleStageBindingTest` | 全绿 | 🔲 8 用例已写，**未跑** |
| F3.6 | Z5 自查：`git diff` 不涉及 `error-codes.md`、`ErrorCodeCatalogTest` | 零新增错误码 | ✅ |

## §4 流程 F4：前端 —— 回写、失效标记、冲突恢复（G4 / G5 / G6 / H1）

| 步骤 | 内容 | → 期望 | 结果 |
|---|---|---|---|
| F4.1 | `resolveDraftRuleStages` 返回值补 `stageIds` | 场景 6 不再是 `undefined` | ✅ |
| F4.2 | `stageItems` 每项带原始 `name`；`stageInfos` 为空数组时继续回退 | 两者不一致时以 `stageIds` 为准 | ✅ |
| F4.3 | `syncStageBindings` 写 `stageName: stage.name`，不再写占位文案 | 增删后失效横幅仍在 | ✅ |
| F4.4 | ~~属性面板新增「清除失效阶段」~~ | — | ➖ **不做**：保存会自动剔除，现有「移除阶段」可手动清（spec §9.3-3） |
| F4.5 | 失效横幅文案改为「保存时将自动清除」；保存成功后对剔除项 toast | 用户知道保存时清掉了什么 | ✅ |
| F4.6 | H1：`TemplateLogicWorkspace` 新增 `discardAndReload`；`CurrentTemplateEditor` 保存撞版本冲突时弹确认 →「放弃并重新加载」 | 冲突后不再只能关标签重开 | ✅ |
| F4.7 | 同步 `scripts/simulate.mjs` 的函数副本 | 场景 6 `stageIds` 有值 | 🔲 副本已同步，**未跑** |

## §5 流程 F7：前端 —— 跨模板 / 跨工程粘贴（三轮，2026-12-05）

| 步骤 | 内容 | → 期望 | 结果 |
|---|---|---|---|
| F7.1 | `treePasteError`：复制放开 `templateId` 限制、保留 `treeMode` 限制、剪切仍限原模板 | 跨模板右键「粘贴」可用 | ✅ |
| F7.2 | `treePasteError` / `pasteNode`：未选中节点时根节点追加到根列表末尾；菜单文案「粘贴到根节点末尾」 | 空模板能粘贴 | ✅ |
| F7.3 | 画布新增 prop `boundStageTemplateId`，记入剪贴板上下文 | 复制时带上源模板的阶段模板 | ✅ |
| F7.4 | `prepareCopiedRoots(roots, source)`：同一模板走原逻辑；同阶段模板保留并重解析；否则清空 `stageIds` / `stageInfos` 并提示 | 跨工程不带阶段引用 | ✅ |
| F7.5 | 复制提示语：「可粘贴到任意规则 / 阶段模板」，规则根节点追加「跨工程粘贴不带阶段引用」 | 不再误导 | ✅ |
| F7.6 | 阶段树：无额外处理，放开闸门即可跨工程粘贴 | 阶段、分组、条件都可跨工程粘 | ✅ |
| F7.7 | 粘贴副本命名（D12）：`templateTreeEditing.js` 新增纯函数 `uniqueCopyName` / `nameCopiedNodes`；画布 `pasteNode` 在复制模式下、落点算出后、`normalizeNode` 之前改名 | 同级重名 ⇒「原名-副本(N)」；不重名保留原名；剪切不改名；撤销粘贴连同名字一起撤掉 | ✅ 改名提示 toast；未跑 lint |

## §6 流程 F5：数据修复（D4，交用户执行）

| 步骤 | 内容 | → 期望 | 结果 |
|---|---|---|---|
| F5.1 | 新增 `sql/fix-39-dangling-rule-stage-cleanup-dm.sql`（核对 + 清理 + 复核） | 核对期望 25 | ✅ 脚本已写 |
| F5.2 | 用户执行；前后各跑一次 `scripts/ProbeOrphans.java` | 悬空行 25 → 0 | ⬜ **待用户确认是否已执行** |
| F5.3 | 用户决定「测试工程」是否重新绑定阶段模板（spec §5.5） | 二选一 | ⬜ 待用户 |

## §7 流程 F6：验证与收口（最后一条流程）

| 步骤 | 内容 | → 期望 | 结果 |
|---|---|---|---|
| F6.0 | 用户眼验三轮 + 副本命名 E5~E11 | 全过 | ⬜ **待用户**（一 / 二轮 E1~E4 用户反馈「效果可以」） |
| F6.1 | 后端 V1 / V2（改前先记基线） | compile EXIT=0；test failures 0 / errors 0；`ErrorCodeCatalogTest` 绿 | ✅ 2026-12-05：compile EXIT=0；全量 123 通过（failures 0 / errors 0 / skipped 1，存量跳过） |
| F6.2 | 后端 V3 / V4 单测 | 13 用例全绿 | ✅ 2026-12-05：5 + 8 = 13 例全绿 |
| F6.3 | 只读复核 V5 / V6 / V7 | 按 spec §6.1 | ⬜ **未跑**（需后端在线，启动前先征得同意） |
| F6.4 | 前端 V8 / V9 / V10 | eslint 0 problems；build EXIT=0；simulate 通过 | ✅ / ⚠ 2026-12-05：eslint 4 errors 全为存量且不在改动文件；build EXIT=0；⬜ `simulate.mjs` 未跑 |
| F6.5 | 回填 spec §9.5 验证结果；`git status` 核对范围 | 与 spec §4 一致 | ✅ §9.5 已回填（初次记录「未跑」+ 2026-12-05 补跑结果）；两仓提交后 `git status` 干净 |
| F6.6 | 三仓提交 + 看板 §4.2 → §5 | 铁律：看板与文档同批 | ✅ 后端 `8e0795cd` / 前端 `981a140` / docs 本批；**未推送** |

## §未完成/移交项

| 项 | 原因 | 移交给 | 看板编号 |
|---|---|---|---|
| G3 删工程清空 `stage_template_id` | D2 不动；逻辑删除下无可观察差异 | 将来 | 本任务 §8 |
| G7 无工程归属的判读模板存不了 | 需数据迁移，不该混进代码任务 | 用户决定后另立 | 本任务 §8 |
| H3 保存后属性面板被关闭 / H4 非文本属性不进撤销栈 / H7 规则重名无提示 | 改动面大于收益，仅登记 | 将来 | 本任务 §8 |
| H8 旧整页编辑器停用代码未接 `@dirty` | 无路由，不可达 | 重新启用前必须补 | 本任务 §8 |
| 症状 ② 精确复现 | 目录正常时克隆链路已排除；三轮已放开跨模板粘贴 | 待 D7 | 本任务 D7 |
| 清理 SQL 是否已执行 | 用户侧动作 | 用户 | F5.2 |
| **接口级 V5~V7 + `simulate.mjs` V10 + 眼验 E5~E11** | 自动化验证已于 2026-12-05 补跑通过（compile / 单测 123 / eslint 存量 4 error / build）；接口级与眼验仍未做 | 用户验证后补跑，有问题另起修复 | 本任务 §7 F6.0 / F6.3 / F6.4 |

## §决策记录

| ID | 决策 | 备选 | 结果 |
|---|---|---|---|
| D1 | 阶段模板绑定读取来源 | A 仅工程 / B 工程优先回退模板 / C 仅模板 | ✅ B |
| D2 | G3 是否顺带修 | 顺带修 / 仅登记 | ✅ 仅登记 |
| D3 | 失效引用保存口径 | A 剔除放行 / B 拒绝 + 一键修复 / C 现状 | ✅ A |
| D4 | 存量悬空绑定 | 出 SQL / 不处理 | ✅ 出 SQL |
| D5 | 无工程归属模板 | 迁移 / 放行 / 不处理 | ✅ 本次不处理 |
| D6 | G8 后端复制接口 | 改 / 仅登记 | ✅ 作废（G8 撤销） |
| D7 | 症状 ② 复现信息 | — | ⬜ 待用户 |
| D8 | 三轮「同工程」判定 | 比 projectId / 比阶段模板 | ✅ 比解析到的阶段模板 |
| D9 | 三轮跨工程字段引用 | 保留 / 清空 / 拦截 | ✅ 原样保留，靠保存后校验暴露 |
| D10 | 三轮空模板落点 | 追加到末尾 / 必须单选 | ✅ 追加到根列表末尾 |
| D11 | 三轮剪切 | 放开 / 限原画布 | ✅ 限原画布 |
| D12 | 粘贴副本命名 | A 粘贴必加「-副本(N)」/ B 仅同级重名时加 / C 不改名（移交 fix-40） | ✅ B（按用户原话「在粘贴在同级时…加个副本（数字）」）；编辑器这块并入本任务，左树的并入 fix-40。⚠️ 2026-12-05 用户把格式细化为「原名-副本(N)」，前后端同步 |

## §关键证据

**后端**

- 绑定取值：`CurrentTemplateService.java` `resolveStageTemplateId`（包级静态）；`response()` / `stageTemplateId()` / `saveRules()` 均改走它
- `saveRules` 的 `orElseThrow(ICD_VERSION_NOT_FOUND)`（G7，未动）
- 工程关联 SQL：`RuleProjectMapper.xml` `findTemplateProject`
- 删工程清绑定：`RuleProjectMapper.xml` `deleteProjectById` / `deleteProject`（G3，未动）
- 校验与剔除：`TemplateContentService.java` `validateRuleStageBindings` / `pruneDanglingRuleStageBindings` / `checkRuleStageBindings`
- 级联清理：`TemplateContentService.java` `deleteByTemplateId` / `deleteRemovedStages`；`TemplateRuleStageMapper.xml` `deleteByStageIds`
- 后端复制守卫：`CurrentTemplateService#copy`（G8 不成立的依据）
- 字段引用校验：`IcdFieldReferenceValidator`（`ICD_FIELD_INVALID`，不拦保存）；`VariableReferenceTreeAssembler#validateIcd`（按 id 查字段，不限版本）
- `TemplateMapper.xml`：完整列清单只有 `getById` / `getByIdForUpdate`

**前端**

- 保存载荷取 `rule.stageIds`：`TemplateLogicWorkspace.vue` `buildRuleSavePayload`（规则载荷里唯一跟工程走的字段）；`buildStageSavePayload` 无工程级标识
- 脏标记：`markCurrentTabDirty` → `emit('dirty')`
- 阶段目录加载：`TemplateLogicWorkspace.vue` `loadAvailableStages`（写入 `boundStageTemplateId`）
- 粘贴前处理：`TemplateLogicWorkspace.vue` `prepareCopiedRoots(roots, source)`
- 粘贴闸门：`templateTreeEditing.js` `treePasteError`
- 克隆不动阶段：`templateTreeEditing.js` `cloneCopiedTreeNode`
- 粘贴改名：`templateTreeEditing.js` `uniqueCopyName` / `nameCopiedNodes`（纯函数）；`TemplateLogicTreeCanvas.vue` `pasteNode` 调用，`rawNameField` 按节点类取 `ruleName` / `stageName` / `nodeName`（与属性面板 `applyPropertyValue` 写的字段一致）
- 剪贴板：`stores/templateClipboardStore.js`（应用级内存 store）；剪切内容在画布局部 `nodeClipboard`
- 不回写 `stageIds`（修复前）：`templateStageDisplay.js` `resolveDraftRuleStages`
- 占位文案写回（修复前）：`TemplateRuleProperties.vue` `syncStageBindings`

**库内 / 接口（2026-12-04）**

- `fp_template_rule_stage` 970 行；悬空 25 行；孤儿 0 行
- `385974571582361600`「阶段」`is_deleted = 1`，`GET /templates/{id}` → 404
- `GET /templates/386470712296083456` 响应（修复前）无 `stageTemplateId`；库内该模板 `stage_template_id = 386470709393625088`（存在，8 个阶段）

## §实施记录

- 2026-12-04：**立项**。用户提出「规则列表的保存、编辑、复制体系还有问题」两条症状，要求详细分析、查是否还有别的问题、立项并出 spec / task。
  - 静态读码两侧链路逐行无断点 ⇒ 转实证：只读 JDBC 探针 + 本地后端接口对账 + 前端真实纯函数 Node 复现
  - 定位 G1~G8 八处缺陷，症状 ① 归因 G2（+ G1 / G7），症状 ② 未完整复现（D7）
  - 全程**未对共享库发写请求**；探针归档到 `scripts/`，登录凭据已删除
- 2026-12-05 一 / 二轮：用户要求「继续分析其它隐藏的编辑相关问题，按你的建议决策，直接实施，但不能自己提交代码」。
  - 二轮排查得 H1~H8；复核撤销 G8、H2；新增 G9（删阶段不级联清理）
  - 后端 8 改 + 3 新增、前端 4 改；`node --check` 与行尾核对通过；未编译、未跑测试、未提交
  - 用户重启后端眼验，反馈「效果可以」
- 2026-12-05 三轮：用户追加两条 —— 规则可粘贴到同工程任意规则模板、跨工程规则模板（不带阶段引用）；阶段模板可跨工程粘贴。
  - 定位 P1（`treePasteError` 的同模板限制）、P2（空模板粘不进去）、P3（跨工程阶段引用越界）
  - 前端改 `templateTreeEditing.js`、`TemplateLogicTreeCanvas.vue`、`TemplateLogicWorkspace.vue`；后端零改动
  - 判定口径：阶段引用带不带，看源与目标是否解析到同一阶段模板（D8）；字段引用原样保留（D9）
  - 语法解析与行尾核对通过；未跑 lint / build；未提交
- 2026-12-05 收尾：用户追加「粘贴在同级时名称后面加副本（数字）」，并要求「左树各节点、右侧编辑器粘贴都生效」；随后指示「先不验证，先闭环 fix-39，然后提交代码，然后按标准执行 fix-40」。
  - 编辑器粘贴改名并入本任务（D12）：`templateTreeEditing.js` 加两个纯函数，画布 `pasteNode` 接入；语法解析通过
  - 左树的复制 / 剪切 / 粘贴另立 **fix-40**（方案见 `docs/Fixs/fix-40/solution.md`）
  - 期间写过的 fix-40 后端草稿已从工作区挪开、存成 `docs/Fixs/fix-40/draft-backend.patch`，保证本次提交只含 fix-39
  - 提交：后端 `8e0795cd`（11 文件）、前端 `981a140`（6 文件）；**编译 / 单测 / lint / build 未跑，未推送**
