# task-02.1 分析文档

> 关联：[issue.md](./issue.md) | 分析时间：2026-12-01（含代码核实更新） | 代码基线：前端 `9c5bd78`

## 1. 现状架构

### 1.1 页面结构

模板管理页 = [RuleProjectWorkspace.vue](../../frontend/flight-platform-frontend/src/renderer/src/pages/template/RuleProjectWorkspace.vue)（路由名 `Template`），页内 Splitpanes 22/78 分割：

```
RuleProjectWorkspace (Splitpanes 22/78)
├─ 左 Pane(22%)  RuleProjectTree          —— 规则工程树
└─ 右 Pane(78%)  v-if 链（单视图，互斥）
    ├─ templateId 存在 → CurrentTemplateEditor (:key="templateId" 强制重建)
    ├─ current.type === 'PROJECT' → RuleProjectDetail
    ├─ current.type === 'FOLDER'  → RuleFolderDetail
    └─ 兜底 → el-empty（「从左侧选择规则工程或文件夹」+ 新建按钮）
```

### 1.2 模板打开链路（现状，将被 D3 改造）

- 树节点双击/菜单「打开模板」→ `router.push({ name: 'TemplateEdit', params: { templateId } })`（[L222-224](../../frontend/flight-platform-frontend/src/renderer/src/pages/template/RuleProjectWorkspace.vue#L222-L224)）
- `templateId` 是 **computed(() => route.params.templateId || route.query.templateId)**（[L29](../../frontend/flight-platform-frontend/src/renderer/src/pages/template/RuleProjectWorkspace.vue#L29)）——模板编辑态由 **URL 驱动**，整页切换
- 选中非模板节点时若处于编辑态：先 `router.push({ name: 'Template' })` 退出编辑路由（[L231-232](../../frontend/flight-platform-frontend/src/renderer/src/pages/template/RuleProjectWorkspace.vue#L231-L232)、[L390-395](../../frontend/flight-platform-frontend/src/renderer/src/pages/template/RuleProjectWorkspace.vue#L390-L395)），再加载工程树——**来回切换开销与状态丢失的根源**
- 右侧编辑器用 `<CurrentTemplateEditor v-if="templateId" :key="templateId">`（[L442](../../frontend/flight-platform-frontend/src/renderer/src/pages/template/RuleProjectWorkspace.vue#L442)）——`:key` 强制重建，切模板 = 整个编辑器销毁重建，无标签栏、无多实例

### 1.3 重大发现：多标签能力已实现，但是「死代码」

代码核实发现一个孤儿文件 [TemplateEditPage.vue](../../frontend/flight-platform-frontend/src/renderer/src/pages/template/TemplateEditPage.vue)，它**已经完整实现了模板编辑的多标签方案**：

- 右侧就是 `<TabPanel panel-key="templateEdit" :before-tab-close="confirmTabClose">`（[L716-721](../../frontend/flight-platform-frontend/src/renderer/src/pages/template/TemplateEditPage.vue#L716-L721)）
- dirty `*` 标记、关闭守卫、保存、版本切换、派生/发布，全链路已通
- [panelStore.js](../../frontend/flight-platform-frontend/src/renderer/src/stores/layout/panelStore.js) 专门有 `templateEdit` 面板池（[L26-27](../../frontend/flight-platform-frontend/src/renderer/src/stores/layout/panelStore.js#L26-L27)），`TemplateLogicWorkspace` / `TemplateLogicProperties` / `TemplateEditVersionList` 等都在跟它交互

**但它没接到路由上**：[routes.js L49-52](../../frontend/flight-platform-frontend/src/renderer/src/router/routes.js#L49-L52) 里 `TemplateEdit` 路由指向的是 `RuleProjectWorkspace.vue`，**整个 `src/` 搜不到任何对 `TemplateEditPage` 的引用**（grep 0 匹配）。所以软件实际跑的是 §1.2 的旧路径，多标签方案写好了但从未启用。

**对 task-02.1 的影响**：不需要从零造多标签容器，也不需要包装 `CurrentTemplateEditor` 塞进容器——现成的 `templateEdit` 池 + `TabPanel` + dirty/守卫链路都已验证过。本任务的真实工作是**把已写好的多标签能力接到正确位置**（RuleProjectWorkspace 右侧 Pane），让规则工程树一直可见。

> ⚠️ 版本维度：`TemplateEditPage` 实现的是「同一模板的多个版本各开一个标签」（`viewRegistry` 注册的是 `TemplateStageLogicTree` / `TemplateRuleLogicTree`，data 带 `versionId`，左侧带版本列表）。本任务按 D5 只做「多模板标签」，**不启用版本标签、不动版本列表**，`TemplateEditPage` 及版本相关代码全部保留（T2）。

### 1.4 为什么标签池必须是 `templateEdit`（D3' 的技术依据）

`CurrentTemplateEditor` 内部渲染 `TemplateLogicWorkspace`，而后者**硬编码读写 `panelStore.panels.templateEdit`**：

- [TemplateLogicWorkspace.vue L73-76](../../frontend/flight-platform-frontend/src/renderer/src/pages/template/components/TemplateLogicWorkspace.vue#L73-L76)：watch `panelStore.panels.templateEdit.activeTabId` 切换时重置画布交互
- [TemplateLogicWorkspace.vue L347](../../frontend/flight-platform-frontend/src/renderer/src/pages/template/components/TemplateLogicWorkspace.vue#L347)：变量选择请求读 `panelStore.panels.templateEdit.activeTabId` 作为 tabId
- [TemplateLogicProperties.vue L114-117](../../frontend/flight-platform-frontend/src/renderer/src/pages/template/components/TemplateLogicProperties.vue#L114-L117)：`markCurrentTabDirty` 读 `panelStore.panels.templateEdit.activeTabId` 标记 dirty

若把模板标签放进 `main` 池，`templateEdit.activeTabId` 恒为 null → dirty 标记失效、变量选择 tabId 丢失、画布切换不重置。故 **D3' 选 `templateEdit` 独立池不仅是用户决策，更是代码自洽的必然**。TabPanel 的 panel-key validator（[TabPanel.vue L17](../../frontend/flight-platform-frontend/src/renderer/src/components/layout/TabPanel.vue#L17)）已包含 `templateEdit`，零新增基础设施。

### 1.5 参考：TabPanel 渲染契约（已核实）

[TabPanel.vue](../../frontend/flight-platform-frontend/src/renderer/src/components/layout/TabPanel.vue) 渲染标签内容的机制：

- `v-for="tab in panel.tabs"` + `v-show`（[L286-289](../../frontend/flight-platform-frontend/src/renderer/src/components/layout/TabPanel.vue#L286-L289)）——**多实例常驻挂载**，不是 v-if
- `<component :is="tab.component" v-bind="tab.data" :ref="(inst)=>setTabComponentRef(tab.id, inst)">`（[L291-297](../../frontend/flight-platform-frontend/src/renderer/src/components/layout/TabPanel.vue#L291-L297)）——动态组件，`tab.data` 透传为 props，ref 回调把实例存进 `componentInstances` Map
- `saveTab`（[L181-185](../../frontend/flight-platform-frontend/src/renderer/src/components/layout/TabPanel.vue#L181-L185)）：调 `instance.save()`——**子组件必须 `defineExpose({ save })`**，否则返回「当前标签不支持保存」
- `showValidation` / `locateNode`（[L190-229](../../frontend/flight-platform-frontend/src/renderer/src/components/layout/TabPanel.vue#L190-L229)）：同理需子组件 expose 对应方法（本任务模板标签暂不接校验定位，可只 expose save）
- dirty `*` 标记：`isTabDirty(panelKey, tabId)` 读 `panelStore.dirtyTabs`（[panelStore L202-204](../../frontend/flight-platform-frontend/src/renderer/src/stores/layout/panelStore.js#L202-L204)），由子组件主动调 `setTabDirty` 写入
- 关闭守卫：`beforeTabClose` prop（[L21-24](../../frontend/flight-platform-frontend/src/renderer/src/components/layout/TabPanel.vue#L21-L24)），X / 右键关闭 / 关闭其他 / 关闭全部 均走 `confirmTabRemove`（[L48-59](../../frontend/flight-platform-frontend/src/renderer/src/components/layout/TabPanel.vue#L48-L59)）

### 1.6 规则工程树现状要点

[RuleProjectTree.vue](../../frontend/flight-platform-frontend/src/renderer/src/pages/template/rule-project/RuleProjectTree.vue)：

- 头部两行：`.panel-header`（标题 + 新建/展开 GIF/收起 GIF）+ `.panel-search`（搜索独占一行）
- node-key = `key`（`TYPE-<id>` 格式，见 ruleProjectNodes.js / workspace 组树逻辑）
- `expandAll/collapseAll` 遍历 `treeRef.store.nodesMap`——**与 fix-19 根因同款写法**：key 冲突时节点从 map 丢失导致漏遍历。当前 key 由 `TYPE-<id>` 拼接、同类型 id 唯一即不冲突，风险低，但按 D9 对齐 ICD 时顺手换 `walkStoreNodes` 递归遍历（约 10 行）
- workspace 侧已有 `expandedKeys` Set 记账（@expand/@collapse 事件，[L436-437](../../frontend/flight-platform-frontend/src/renderer/src/pages/template/RuleProjectWorkspace.vue#L436-L437)），刷新树后按记账恢复——机制保留

## 2. R1 改动设计：树头部重排（小改动，独立交付）

### 2.1 目标布局

```
┌──────────────────────────────────┐
│ [🔍 搜索框........] ＋ ⇕ ⇕ ⌖     │  ← 单行：搜索 flex:1 + 4 按钮（新建/展开/收起/定位）
├──────────────────────────────────┤
│ 树                                │
```

- 删除 `.panel-title`（「规则工程」文字）
- `.panel-header` 与 `.panel-search` 合并为一个 `.tree-header`（对齐 ICDProjectTree 的 `.tree-header`：`display:flex; justify-content:space-between`）
- 按钮：新建（Plus）保留；展开/收起/定位换成 ICDProjectTree 同款内联 SVG（chevron 双箭头 + 圆形准星），title 固定「全部展开」「全部收起」「定位」；GIF 引用（全部展开.gif/全部收起.gif）移除
- **定位按钮在 R1 阶段**：先渲染但 disabled（无标签可定位），随 R2 接通（T4）

### 2.2 expandAll/collapseAll 修复（D9）

替换为 ICDProjectTree 的 `walkStoreNodes`（递归 `store.root.childNodes`，不经过 nodesMap），同时保留 `expandedKeys` 记账 emit。

## 3. R2 改动设计：模板多标签（核心改造）

### 3.1 右侧三态互斥模型（D4 方案的具体样子）

```
右侧 Pane(78%)
├─ 有激活的模板标签 → TabPanel(panel-key="templateEdit")（标签栏 + 当前标签内容=CurrentTemplateEditor）
├─ 无激活标签 && 选中了工程/文件夹 → 该工程/文件夹详情整块显示（RuleProjectDetail / RuleFolderDetail）
│   └─ 详情头部加「已打开的模板」快捷 chips（D8），可一键切回标签
└─ 无选中 / 选中了未打开过的模板 → el-empty 空态（选中模板时提示「双击打开模板」）
```

要点：
- **标签栏只在「当前激活的是模板标签」时显示**；工程/文件夹详情是覆盖层，不进标签池
- 从详情切回模板：双击该模板节点（D2），或详情头部 chips（D8）
- 模板标签之间切换：TabPanel 顶部标签栏点击

### 3.2 打开 / 去重 / 关闭（D2、D5、D6）

- 双击 TEMPLATE 节点 → 查 `panelStore.panels.templateEdit.tabs` 有无同 `data.templateId` 标签：
  - 有 → 仅激活（`activeTabId = 该 tab.id`），不重复开（去重）
  - 无 → `panelStore.addTab('templateEdit', 模板名, null, 'CurrentTemplateEditor', { templateId })` 开新标签
- 树单击 TEMPLATE（D6）：该模板已开 → 激活切回；未开 → 右侧空态提示「双击打开模板」
- 树单击 PROJECT/FOLDER：右侧显示详情，覆盖标签栏（D4）
- 关闭标签：TabPanel 既有关闭按钮/右键菜单；dirty 时走 `beforeTabClose` 未保存确认（D7）
- 右键菜单「打开模板」与双击同路径

> ⚠️ `addTab` 的 `viewName` 必须能被 `getViewComponent` 解析（[panelStore L80](../../frontend/flight-platform-frontend/src/renderer/src/stores/layout/panelStore.js#L80)），而 `CurrentTemplateEditor` **当前未在 [viewRegistry.js](../../frontend/flight-platform-frontend/src/renderer/src/data/viewRegistry.js) 注册**——S2 必须补一行注册。

### 3.3 CurrentTemplateEditor 常驻适配（S0 技术验证 + S2 接线）

现状 `:key="templateId"` 强制重建 → 多标签下改为 TabPanel 的 `v-show` 常驻多实例。需补的接线（基于 §1.5 契约 + 现有代码事实）：

1. **`defineExpose({ save })`**：`CurrentTemplateEditor` 已有 `save()`（[L48](../../frontend/flight-platform-frontend/src/renderer/src/pages/template/CurrentTemplateEditor.vue#L48)）和 `dirty` ref（[L18](../../frontend/flight-platform-frontend/src/renderer/src/pages/template/CurrentTemplateEditor.vue#L18)），但**未 `defineExpose`**（grep 确认）。补 expose 让 `TabPanel.saveTab` 能调到。
2. **dirty 同步到 panelStore**：复用 `TemplateLogicProperties.markCurrentTabDirty` 模式（[L114-117](../../frontend/flight-platform-frontend/src/renderer/src/pages/template/components/TemplateLogicProperties.vue#L114-L117)）——watch 内部 `dirty`，变化时读 `panelStore.panels.templateEdit.activeTabId` 调 `setTabDirty('templateEdit', activeTabId, dirty)`。保存成功后清 dirty。
3. **watch activeTabId 重置**：参考 `TemplateLogicWorkspace`（[L73-76](../../frontend/flight-platform-frontend/src/renderer/src/pages/template/components/TemplateLogicWorkspace.vue#L73-L76)），切标签时重置编辑器内部交互态（S0 验证是否需要）。

**S0 验证清单**（实施前在 dev 上用 2 个模板实测，必须先通过才进 S2）：
- v-show 隐藏再切回：编辑器内部 el-table / 自研 Canvas 图表 / 滚动位置是否正常（TabPanel L211 已知坑：隐藏容器里 el-table 无布局——激活前需 nextTick；编辑器自身首帧渲染要看）
- 多实例内存与初始化开销：打开 5+ 标签是否卡顿
- `defineExpose({ save })` 接通后 `TabPanel.saveTab` / 标签 `*` / `beforeTabClose` 守卫是否生效
- 非激活实例的 dirty 异步变化是否误标激活标签（边界验证：隐藏标签加载完成设 dirty=false 时）
- 跨视图切走再切回：标签保留但实例重挂载，草稿/滚动是否丢失（T5 风险项）

### 3.4 路由改造（D3、T1）

- `routes.js`：`TemplateEdit`（`templateEditor/:templateId`）降级为 redirect 到 `Template`，**透传 `?templateId=`**（T1）；workspace `onMounted` 时若 `route.query.templateId` 存在则自动开对应标签（体验无损，旧链接仍能直达）
- workspace 内所有 `router.push(TemplateEdit)`（[L223](../../frontend/flight-platform-frontend/src/renderer/src/pages/template/RuleProjectWorkspace.vue#L223)、[L356-358](../../frontend/flight-platform-frontend/src/renderer/src/pages/template/RuleProjectWorkspace.vue#L356-L358)）改为 openTab
- `templateId` computed（route 驱动，[L29](../../frontend/flight-platform-frontend/src/renderer/src/pages/template/RuleProjectWorkspace.vue#L29)）退役，改为「激活标签的 data.templateId」驱动；`templateRunBinding`（[L195-205](../../frontend/flight-platform-frontend/src/renderer/src/pages/template/RuleProjectWorkspace.vue#L195-L205)）同步改为读激活标签
- 影响：`openSwitchIssueTemplate`（ICD 切换问题弹窗跳模板，[L328-331](../../frontend/flight-platform-frontend/src/renderer/src/pages/template/RuleProjectWorkspace.vue#L328-L331)）等外部入口同步改 openTab；`VersionDiff` 路由的 redirect（routes.js L195-198）已指向 `TemplateEdit`，降级后自动跟随

## 4. 风险与待确认问题

| # | 问题 / 风险 | 影响 | 处置 |
|---|---|---|---|
| R1 | 非激活实例 dirty 异步变化误标激活标签 | dirty `*` 错误显示 | S0 边界验证；若命中，改为组件持有自身 tabId（通过 data 透传）再标记 |
| R2 | 跨视图切走再切回，编辑器实例重挂载致草稿/滚动丢失（T5） | 编辑状态丢失 | S0 验证；若丢失且不可接受，需在切走前持久化草稿（成本+，暂记入已知限制） |
| R3 | `templateEdit` 池不持久化（toSnapshot 只序列化 sidebar/main/bottom，[panelStore L126](../../frontend/flight-platform-frontend/src/stores/layout/panelStore.js#L126)），刷新页面标签全丢 | 刷新后无标签 | 符合预期（T5），不做持久化；文档记录 |
| R4 | 孤儿文件 `TemplateEditPage` 保留但未启用，未来做版本时可能与本次模板标签冲突 | 未来维护 | T2 保留不动；本次只加模板级标签，版本标签留待后续任务 |
| R5 | `viewRegistry` 新增 `CurrentTemplateEditor` 注册是否影响快照反序列化 | 无（templateEdit 不进 toSnapshot） | 确认无副作用后注册 |

> 原 Q1~Q5 已全部由 D3'~D9 + T1~T5 决策覆盖，无遗留待确认项。

## 5. 实施步骤建议（tasks.md 的输入）

- **S0**：CurrentTemplateEditor 常驻适配验证（§3.3 清单，dev 实测，通过才进 S2）
- **S1（R1）**：头部重排 + SVG 三件套 + walkStoreNodes（D9）+ lint/build；定位按钮 disabled 占位（T4）
- **S2（R2a）**：viewRegistry 注册 CurrentTemplateEditor + RuleProjectWorkspace 右侧接 TabPanel(templateEdit) + 双击开标签/去重 + CurrentTemplateEditor 补 defineExpose + dirty 同步（D7）+ 三态互斥 + 空态提示（D6）
- **S3（R2b）**：routes.js 降级 redirect + 外部入口（openSwitchIssueTemplate / command create-template 等）改 openTab + templateRunBinding 改读激活标签（T1）
- **S4**：详情头部「已打开模板」快捷 chips（D8）+ 定位按钮接通 + expandedKeys 联动（对齐 fix-19）
- **S5**：回归（lint + build + ICD 视图抽查互不影响）+ 人工眼验 + 文档回填 + 提交

## 6. 验收口径

- R1：头部单行 4 按钮 + SVG 图标；展开/收起全树生效（含深层节点）；lint/build 全绿
- R2：双击开标签、重复双击去重激活、单击已开模板切回、单击未开模板空态提示、标签切换不丢编辑状态、dirty `*` 生效、关闭未保存弹确认、关闭标签恢复详情/空态、旧路由 redirect 带 templateId 可达
- D8：工程/文件夹详情头部显示已打开模板 chips，点击切回对应标签
- 回归：ICD 视图开报文标签 → 切到模板管理 → ICD 标签不受影响（独立池验证）；反向亦然；模板标签切走再切回仍在
