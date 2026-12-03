# fix-33 任务清单：规则列表双击机型节点打开阶段模板 + 阶段模板并入标签栏

> 状态：✅ 已闭环（F1~F6 全部完成，用户眼验通过；前端 `37197eb` + `0d143a7`）

## §0 开工前基线

- 看板 §4.2 新增 fix-33 行，状态：立项（承接：前端）
- 编号说明：fix-30 / fix-31 / fix-32 已闭环，本任务取 **fix-33**
- 涉及文件（前端仓 `frontend/flight-platform-frontend/src/renderer/src/`）：
  - `pages/template/rule-project/RuleProjectTree.vue`（双击处理）
  - `pages/template/RuleProjectWorkspace.vue`（主战场）
  - `pages/template/rule-project/RuleProjectDetail.vue`（工程概览初始化入口）
  - `components/layout/Toolbar.vue`（全局保存按钮）
  - `stores/layout/panelStore.js`（`projectStageDirty`）
- 后端：**零改动**
- 验证方式：`npm run lint` + `npm run build` + 人工眼验 8 项
- 禁区核对：Z1~Z7 均不涉及

## §1 流程 F1：决策拍板（硬前置）

| 步骤 | 内容 | → 期望 | 结果 |
|---|---|---|---|
| F1.1 | 用户拍板 D1「机型节点」指哪个 | 工程节点 / 别的树 | ✅ **工程节点（带机型名那个）** |
| F1.2 | 用户拍板 D2 单击工程节点显示什么 | 概览 / 独立编辑器 / 也开标签 | ✅ **显示工程概览，双击才开标签** |
| F1.3 | 用户拍板 D3 阶段模板标签标题 | 模板名 / 机型名+阶段 / 工程名 | ✅ **阶段模板名** |
| F1.4 | 用户拍板 D4 工程无阶段模板时双击 | 提示引导 / 自动初始化 | ✅ **自动初始化并打开** |
| F1.5 | 把结论回填 spec §3 | spec 决策点无 ⏳ | ✅ 完成 —— D1~D8 全部回填（D5~D8 为实现侧判定） |

## §2 流程 F2：树的双击入口

| 步骤 | 内容 | → 期望 | 结果 |
|---|---|---|---|
| F2.1 | `RuleProjectTree.vue` 的 `handleNodeDblclick` 增加 `PROJECT` 分支 → `emit('open-stage', node)` | 双击工程节点有独立事件 | ✅ 完成 |
| F2.2 | 工作区接收 `open-stage` → `openStageTemplate(project)` | 事件接通 | ✅ 完成 —— 树绑定 `@open-stage="openStageTemplate"` |
| F2.3 | 无阶段模板时先 `initializeStage(project)` 再开标签（D4） | 自动初始化 | ✅ 完成 —— `initializeStage` 改为返回新建的 stageTemplateId；无 `template:edit` 权限时提示而不初始化 |
| F2.4 | 并发双击不重复初始化 | 幂等 | ✅ 完成 —— 复用既有 `initializingStages` 保护；并发时第二次直接返回 undefined 不重复建 |

## §3 流程 F3：阶段模板进标签池

| 步骤 | 内容 | → 期望 | 结果 |
|---|---|---|---|
| F3.1 | `openTemplate` 的阶段模板分流：不再 `select(project)`，改开标签 | 阶段模板进标签栏 | ✅ 完成 —— 删掉分流分支；树上无节点时**不覆盖** `selected`（保留工程高亮） |
| F3.2 | 标签标题取阶段模板名（D3） | 标题正确 | ✅ 完成 —— `stageTemplateTitle()` 走 `getCurrentTemplateAPI` 取 `templateName`，失败回落工程名；接口实测返回 `templateType=stage` + 模板名 |
| F3.3 | 标签去重口径与规则模板一致 | 不重复开 | ✅ 完成 —— 同一处 `data.templateId` 去重 |
| F3.4 | `showTabPanel` 放宽：激活标签是本工程阶段模板时也显示 | 树高亮 + 标签页同时可见 | ✅ 完成 —— 新增 `stageTabOpen` 标记（`select()` 里复位）+ `isActiveStageTabOf()` |
| F3.5 | `templateRunBinding` 支持阶段模板按 `stageTemplateId` 反查工程 | 「开始运行」绑定不丢 | ✅ 完成 —— 新增 `stageOwnerOf()` 统一反查 |

## §4 流程 F4：统一 dirty 机制

| 步骤 | 内容 | → 期望 | 结果 |
|---|---|---|---|
| F4.1 | 确认阶段模板标签的 `tabId` 传到位 ⇒ dirty 进 `dirtyTabs` | 标签显示 `*` | ✅ 完成 —— `CurrentTemplateEditor` 的 `watch(dirty)` → `setTabDirty('templateEdit', tabId, val)` 既有能力，标签的 `data.tabId` 由 `openTemplate` 设置 |
| F4.2 | 移除右侧独立 `<CurrentTemplateEditor project-stage>` 分支与 `stageEditor` ref | 无独立编辑器 | ✅ 完成 —— 连同 `import CurrentTemplateEditor` 一并移除 |
| F4.3 | 移除 `confirmStageLeave` 链路与 `select()` 里的阶段离开确认 | 关闭确认统一走 `confirmTabClose` | ✅ 完成 —— `select()` 简化为「单击即概览」 |
| F4.4 | `Toolbar.vue` 去掉 `projectStageDirty` 分支 | 全局保存只看 tab dirty | ✅ 完成 —— 保存 = `hasActiveDirty`；全部保存 = `dirtyTabs` |
| F4.5 | `panelStore.js` 移除 `projectStageDirty` | 无旁路残留 | ✅ 完成 —— 连带清理不再使用的 `ref` import（否则 ESLint 报 no-unused-vars） |

## §5 流程 F5：工程概览与初始化入口

| 步骤 | 内容 | → 期望 | 结果 |
|---|---|---|---|
| F3.6 | **阶段模板节点不再出现在树上**（用户 2026-12-03 截图发现） | 树上只有文件夹与判读模板 | ✅ 完成 —— 修既有 bug：`refresh()` 先载子树后赋 `projects.value` ⇒ `loadProjectTree` 取不到 `stageTemplateId` ⇒ 过滤失效、阶段模板永久留在树上；新增非响应式 `projectSnapshot` 兜底 |
| F5.1 | 单击工程节点 ⇒ 右侧显示工程概览（D2） | 不再显示阶段编辑器 | ✅ 完成 —— `select()` 里 `stageTabOpen` 复位 ⇒ `showTabPanel` 走工程概览分支 |
| F5.2 | 工程概览「默认阶段」块：未绑定时可「初始化阶段」 | 有显式入口 | ✅ 完成 —— `RuleProjectDetail` 加 `initializing-stage` prop 与「初始化」按钮（`@initialize-stage`） |

## §6 流程 F6：验证与收口

| 步骤 | 内容 | → 期望 | 结果 |
|---|---|---|---|
| F6.1 | `npm run lint` | 0 error | ✅ **0 error**（本任务 5 个文件 22 个 warning 全为 pre-existing；HEAD 基线 24 → 改动后 22） |
| F6.2 | `npm run build` | EXIT=0 | ✅ EXIT=0 |
| F6.3 | 人工眼验 8 项（spec §6） | 全过 | ✅ **用户眼验通过**（2026-12-03） |
| F6.4 | 回归：规则模板标签行为 + 文件夹节点 + 工程概览 + 导入向导 | 照旧 | ✅ 用户眼验通过 |
| F6.5 | 双仓核对 + 文档回填 + 看板 §4.2 → §5 | 铁律：看板与文档同批 | ✅ 代码已提交（前端 `37197eb` + `0d143a7`；另 2 个文件由并发提交带入 `03bb1bc` / `7bedc7d`）；文档已回填；看板 fix-33 已移入 §5 |

## §未完成/移交项

| 项 | 原因 | 移交给 | 看板编号 |
|---|---|---|---|
| — | — | — | — |

## §决策记录

| ID | 决策 | 备选 | 结果 |
|---|---|---|---|
| D1 | 「机型节点」指哪个 | 工程节点 / 别的树 | **用户拍板：工程节点（带机型名那个）** |
| D2 | 单击工程节点显示什么 | 概览 / 独立编辑器并存 / 也开标签 | **用户拍板：显示工程概览，双击才开标签** |
| D3 | 阶段模板标签标题 | 模板名 / 机型名+阶段 / 工程名 | **用户拍板：阶段模板名** |
| D4 | 无阶段模板时双击 | 提示引导 / 自动初始化 | **用户拍板：自动初始化并打开** |
| D5 | 独立阶段编辑器是否保留 | 保留 / 移除 | **移除**（实现侧判定，由 D2 推出） |
| D6 | `projectStageDirty` 旁路 | 保留 / 移除 | **移除**（实现侧判定） |
| D7 | 双击后树选中态 | 保留高亮 / 取消选中 | **保留高亮**（实现侧判定，需同步放宽 `showTabPanel`） |
| D8 | 后端是否改动 | 改 / 不改 | **不改**（实现侧判定，接口能力已齐备） |

## §关键证据

- 前端树只有 PROJECT / FOLDER / TEMPLATE 三种节点类型 —— `ruleProjectNodes.js:13-14`、`RuleProjectServiceImpl.tree()`
- 工程节点显示机型名 + stage-dot —— `RuleProjectTree.vue:378-385`
- 阶段模板被从树里过滤 —— `RuleProjectWorkspace.vue:156-164`
- 树双击只处理 TEMPLATE —— `RuleProjectTree.vue:278-280`
- `openTemplate` 把阶段模板分流到 `select(project)` —— `RuleProjectWorkspace.vue:354-360`
- 阶段模板独立编辑器 `project-stage` —— `RuleProjectWorkspace.vue:873-880`
- `CurrentTemplateEditor` 的 tab 模式 dirty 上报 —— `CurrentTemplateEditor.vue:22-25`
- `projectStageDirty` 旁路 —— `panelStore.js:49`、`Toolbar.vue:34,45`、`RuleProjectWorkspace.vue:646,698`
- `showTabPanel` 挡住 PROJECT —— `RuleProjectWorkspace.vue:239-244`
- 运行绑定的 stage 分支 —— `RuleProjectWorkspace.vue:308-320`
- 阶段模板初始化接口 —— `RuleProjectWorkspace.vue:555-566`
- 工程概览「默认阶段」块 —— `RuleProjectDetail.vue:59-66`

## §实施记录

- 2026-12-03：立项。用户提出两条需求（双击机型节点打开阶段模板 + 阶段模板编辑器与规则模板一致、共用标签栏与变脏保存机制）；
  读码核实现状（阶段模板走工作区独立分支 + `projectStageDirty` 旁路，与规则模板完全两套）；
  发现「机型节点」在前端无对应类型 ⇒ 确认为「显示机型名的工程节点」；
  写 issue/analysis/spec/tasks；D1~D4 由用户拍板，D5~D8 为实现侧判定。
- 2026-12-03：**F2~F5 实施完成（未提交）**：
  - 前端 5 个文件（+142/-76）：`RuleProjectTree.vue`（双击 + 自动跟随 project 节点）、`RuleProjectWorkspace.vue`（主战场）、
    `RuleProjectDetail.vue`（初始化入口）、`Toolbar.vue`、`panelStore.js`
  - 后端零改动
  - 验证：`npm run lint` **0 error**（22 个 warning 全为 pre-existing）、`npm run build` **EXIT=0**、
    接口实测 `GET /templates/{stageTemplateId}` 返回 `templateType=stage` + 模板名（标签标题来源可用）
  - 用户补充要求「阶段模板自动跟随 project 节点」已实现（工作区 `selected` 跟随 + 树 `locateActiveTabNode` 定位工程节点）
  - **用户截图发现「阶段」节点仍在树上** ⇒ 定位到既有 bug（fix-25 调整 `refresh()` 加载顺序的连带后果）：
    `loadProjectTree` 执行时 `projects.value` 还没赋值 ⇒ `stageTemplateId = undefined` ⇒ 过滤条件恒真；
    且此后 `projectTrees` 已有缓存、任何重载都直接 return ⇒ 阶段模板永远下不来。
    修复：新增非响应式 `projectSnapshot`（`refresh()` 每次重建），`loadProjectTree` 优先用 `projects.value`、回落到快照。
    真实数据验证：工程「3」的树接口返回 `['2', '阶段']`，修复后只剩 `['2']`
  - ✅ F6.3 / F6.4 界面眼验通过（2026-12-03）；代码已提交
- 2026-12-03：**代码已提交，界面眼验待做**（看板留 §4.2）：
  - 前端 `37197eb`：工作区侧 3 个文件（`RuleProjectWorkspace.vue` / `Toolbar.vue` / `RuleProjectDetail.vue`）；
    `RuleProjectTree.vue`（`open-stage` 事件）与 `panelStore.js`（移除 `projectStageDirty`）**已被并发提交带入**
  - ⚠ 提交前发现 HEAD 处于**半成品**：树会 `emit('open-stage')` 但工作区未监听 ⇒ 双击工程节点无反应；
    本提交补齐这一环，HEAD 才自洽
  - 并发风险已消解：对方提交 `7bedc7d` 把判读详情工作区改用**独立的 `judgement` 标签池**
    ⇒ `templateEdit` 池现在专归模板管理页（规则模板 + 阶段模板）⇒ fix-33「共用标签栏」的语义更清晰、无需改动
  - ⚠ **界面眼验仍未做**（阶段模板标签/自动跟随 project 节点/树上不再出现阶段模板节点）⇒ 看板留 §4.2
- 2026-12-03：**用户眼验通过，任务闭环**（前端 `37197eb` + `0d143a7` / docs 本批）：
  - 看板：fix-33 从 §4.2 移入 §5 已闭合问题归档；§1 计数同步（待修 4→3、归档 29→30）
  - 另 2 个文件由并发提交带入：`03bb1bc` 带入 `RuleProjectTree.vue` 的 `open-stage` 事件、
    `7bedc7d` 带入 `panelStore.js` 移除 `projectStageDirty`
  - 提交时发现并补齐：HEAD 曾处于半成品（树 emit `open-stage` 而工作区未监听 ⇒ 双击工程节点无反应），
    `37197eb` 补齐工作区侧后 HEAD 才自洽
