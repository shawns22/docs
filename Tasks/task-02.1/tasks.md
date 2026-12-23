# task-02.1 模板管理界面优化：树头部重排 + 模板多标签

> 状态：📋 待实施（spec/tasks 已写，等待用户下达「开始实施」指令）
> 关联：[spec.md](./spec.md) | [analysis.md](./analysis.md) | [issue.md](./issue.md)

## §0 开工前基线

- 看板 `docs/TASK-BOARD.md` §4.1 task-02.1 行，状态：已立项
- 编号：task-02.1
- 代码基线：前端 `9c5bd78`
- 决策点 D1~D9 + T1~T5 已用户拍板（详见 spec §3 / issue §3）
- 重大前置发现（analysis §1.3、§1.4，已核实）：
  - `TemplateEditPage.vue` 是已实现版本多标签但未接路由的孤儿文件 → 本任务复用 `templateEdit` 池，不启用版本标签（T2）
  - `CurrentTemplateEditor` → `TemplateLogicWorkspace` 硬编码读写 `panelStore.panels.templateEdit` → 标签池必须是 `templateEdit`（D3'）
  - `CurrentTemplateEditor` 已有 `dirty` ref / `save()`，但**无 `defineExpose`** → S2 必须补
  - `viewRegistry` 未注册 `CurrentTemplateEditor` → S2 必须补
- 已完成部分：原型（`prototype/`，v2 已眼验）、issue/analysis/spec 文档
- 待实施：F0 验证 → F1(R1) → F2(R2a) → F3(R2b) → F4 → F5 回归提交

## §1 流程 F0：S0 常驻适配验证（先行，不通过不进 F2）

> 目标：实测 `CurrentTemplateEditor` 在 `v-show` 常驻多实例下的表现，确认接线方案可行。做最小接线（注册组件 + 右侧临时接 TabPanel 开 2 标签），跑验证清单；通过后此接线保留为 F2 基础。

| 步骤 | 内容 | → 期望 |
|---|---|---|
| F0.1 | `cd frontend/flight-platform-frontend && npm run dev` 启动（后端按用户本机 `application-local.yml` 起） | dev 起来，模板管理页可访问 |
| F0.2 | `viewRegistry.js` 注册 `CurrentTemplateEditor`（import + `markRaw` 一行，参照现有 `TemplateRuleLogicTree` 注册方式） | 无语法错 |
| F0.3 | `RuleProjectWorkspace.vue` 右侧 Pane 临时接入 `<TabPanel panel-key="templateEdit" />`，并在 `onMounted` 临时调 2 次 `panelStore.addTab('templateEdit', 't1', null, 'CurrentTemplateEditor', { templateId: <id1> })` 开两个不同模板标签（临时硬编码两个存在的 templateId，验证完移除硬编码） | 右侧出现 2 个标签，切换可见两个编辑器 |
| F0.4 | 验证清单逐项实测并记录结论：① v-show 隐藏再切回 el-table/Canvas/滚动正常；② 开 5+ 标签不卡顿；③ 切标签时编辑器内部态不串（参考 `TemplateLogicWorkspace` watch activeTabId 重置）；④ 非激活标签异步加载完成设 dirty 时不误标激活标签；⑤ 切到 ICD 视图再切回，标签保留但实例重挂载的草稿/滚动表现 | 5 项全过，或问题有明确处置（记入风险 R1/R2）；不通过则暂停，先解决再进 F2 |

## §2 流程 F1：R1 树头部重排（独立交付，可先于 F2 提交）

| 步骤 | 内容 | → 期望 |
|---|---|---|
| F1.1 | `RuleProjectTree.vue`：合并 `.panel-header` + `.panel-search` 为单个 `.tree-header`（`display:flex; justify-content:space-between; align-items:center`）；删除 `.panel-title`（「规则工程」文字）及对应样式 | 头部只剩一行 |
| F1.2 | 按钮区：新建（Plus）保留；展开/收起/定位换成 `ICDProjectTree` 同款内联 SVG（chevron 双箭头 + 圆形准星），title=「全部展开」「全部收起」「定位」；移除 `全部展开.gif` / `全部收起.gif` 引用；定位按钮 `:disabled="true"` 占位（T4，F4 接通） | 4 个按钮一行右对齐，无 GIF |
| F1.3 | `expandAll` / `collapseAll`：替换 `treeRef.store.nodesMap` 遍历为 `walkStoreNodes` 递归（递归 `store.root.childNodes`，对齐 ICD fix-19）；保留 `expandedKeys` 记账的 `@expand`/`@collapse` emit | 展开/收起全树含深层节点生效 |
| F1.4 | 节点交互：单击保持 `@select`；TEMPLATE 节点新增 `@node-dblclick`（或树的 `dblclick` 事件）emit 给 workspace（事件名与现有约定一致）；PROJECT/FOLDER 双击行为不变 | 双击模板触发 workspace 开标签；单击仍仅选中 |
| F1.5 | `npm run lint`（cwd 前端） | EXIT=0，0 errors |
| F1.6 | `npm run build` | EXIT=0 |
| F1.7 | 人工眼验：头部单行 4 按钮 + SVG、展开/收起深层生效、定位按钮 disabled | 符合 spec §5.1 |

## §3 流程 F2：R2a 多标签接入（核心，依赖 F0 通过）

| 步骤 | 内容 | → 期望 |
|---|---|---|
| F2.1 | 复用 F0.2 的 `viewRegistry` 注册（已完成）；确认 `CurrentTemplateEditor` 的 props 只需 `templateId`（[L14](../../frontend/flight-platform-frontend/src/renderer/src/pages/template/CurrentTemplateEditor.vue#L14)），`tab.data = { templateId }` 透传即可 | 注册无副作用（templateEdit 不进 toSnapshot） |
| F2.2 | `RuleProjectWorkspace.vue`：引入 `TabPanel` + `usePanelStore`；移除 F0.3 临时硬编码；右侧 Pane 改三态：有激活模板标签 → `<TabPanel panel-key="templateEdit" :before-tab-close="confirmTabClose" />`；否则选中工程/文件夹 → 详情；否则空态 | 三态互斥渲染正确 |
| F2.3 | 新增 `openTemplateTab(templateId)`：查 `panelStore.panels.templateEdit.tabs` 有无同 `data.templateId`，有则激活、无则 `addTab`；标题取树节点 `name`（T3 tooltip 后续补）；`select()` 中 TEMPLATE 分支（[L227-229](../../frontend/flight-platform-frontend/src/renderer/src/pages/template/RuleProjectWorkspace.vue#L227-L229)）改为：单击已开→激活、未开→空态（D6）；双击→调 `openTemplateTab` | 双击开/去重、单击切回/空态 |
| F2.4 | `CurrentTemplateEditor.vue`：补 `defineExpose({ save })`（已有 `save` [L48](../../frontend/flight-platform-frontend/src/renderer/src/pages/template/CurrentTemplateEditor.vue#L48)）；watch 内部 `dirty`（[L18](../../frontend/flight-platform-frontend/src/renderer/src/pages/template/CurrentTemplateEditor.vue#L18)）→ 复用 `markCurrentTabDirty` 模式读 `panelStore.panels.templateEdit.activeTabId` 调 `setTabDirty('templateEdit', activeTabId, dirty)`；`save()` 成功后 `setTabDirty(..., false)` | 标签 `*` 随编辑出现、保存后消失 |
| F2.5 | `RuleProjectWorkspace` 实现 `confirmTabClose(tab)`：若 `panelStore.isTabDirty('templateEdit', tab.id)` → 弹确认（保存/不保存/取消），保存则调 `tabPanelRef.value.saveTab(tab.id)` 后放行，不保存直接放行，取消返回 false；对齐 `TemplateEditPage` 现有守卫行为 | 关闭未保存标签弹确认，取消则保留 |
| F2.6 | 空态：右侧无标签且无选中时显示原 `el-empty`；选中未打开过的模板时空态文案改为「双击打开模板」（D6） | 文案正确 |
| F2.7 | `npm run lint` + `npm run build` | EXIT=0 |
| F2.8 | 人工眼验：双击开/去重、单击切回/空态、标签切换不丢编辑状态、dirty `*`、关闭弹确认、关最后一个回退详情/空态 | 符合 spec §5.2 |

## §4 流程 F3：R2b 路由与外部入口改造（T1）

| 步骤 | 内容 | → 期望 |
|---|---|---|
| F3.1 | `routes.js`：`TemplateEdit`（`templateEditor/:templateId`，[L49-52](../../frontend/flight-platform-frontend/src/renderer/src/router/routes.js#L49-L52)）改为 `redirect: (to) => ({ name: 'Template', query: { templateId: to.params.templateId } })` | 旧链接 redirect 到 Template 带 query |
| F3.2 | `RuleProjectWorkspace` `onMounted`：若 `route.query.templateId` 存在，调 `openTemplateTab` 自动开标签（T1）；开后清 query（避免刷新重复开）—— `router.replace({ query: {} })` | 旧链接直达开标签 |
| F3.3 | workspace 内所有 `router.push({ name: 'TemplateEdit' })` 改 `openTemplateTab`：`openTemplate`（[L223](../../frontend/flight-platform-frontend/src/renderer/src/pages/template/RuleProjectWorkspace.vue#L223)）、`command('create-template')`（[L356-358](../../frontend/flight-platform-frontend/src/renderer/src/pages/template/RuleProjectWorkspace.vue#L356-L358)）、`openSwitchIssueTemplate`（[L328-331](../../frontend/flight-platform-frontend/src/renderer/src/pages/template/RuleProjectWorkspace.vue#L328-L331)） | 不再跳页，改开标签 |
| F3.4 | 退役 `templateId` computed（route 驱动，[L29](../../frontend/flight-platform-frontend/src/renderer/src/pages/template/RuleProjectWorkspace.vue#L29)）；`templateRunBinding`（[L195-205](../../frontend/flight-platform-frontend/src/renderer/src/pages/template/RuleProjectWorkspace.vue#L195-L205)）改为读「激活标签的 data.templateId」对应树节点的工程信息（`provide('ruleRunBinding')` 保持接口不变） | 编辑器拿到正确机型/ICD 绑定 |
| F3.5 | `npm run lint` + `npm run build` | EXIT=0 |
| F3.6 | 人工眼验：旧链接 `/templateEditor/<id>` 直达开标签；ICD 切换问题弹窗 → 开模板标签不跳页；新建模板 → 开标签不跳页 | 符合 spec §5.3 |

## §5 流程 F4：详情快捷入口 + 定位按钮（D8、D1）

| 步骤 | 内容 | → 期望 |
|---|---|---|
| F4.1 | `RuleProjectDetail.vue` / `RuleFolderDetail.vue`（或共享 `RuleDetailHeader.vue`）头部：遍历 `panelStore.panels.templateEdit.tabs` 渲染「已打开的模板」chips；点击 → 设 `activeTabId` 激活对应标签，并让 workspace 右侧切到 TabPanel 态 | 详情头部显示已开模板 chips，点击切回 |
| F4.2 | 定位按钮接通（解除 F1.2 的 disabled）：取 `panelStore.panels.templateEdit` 激活标签的 `data.templateId` → 树中定位对应节点（高亮 + 父链展开 + 滚动可见），对齐 ICD `locateNode`；无激活标签时 disabled | 定位到当前模板节点 |
| F4.3 | `expandedKeys` 联动：定位时父链展开写入 `expandedKeys` 记账（对齐 fix-19 的 `userExpandedKeys` 机制）；刷新树后按记账恢复 | 定位后刷新树，展开态不丢 |
| F4.4 | 标签标题 tooltip（T3）：`addTab` 时 title 传模板名，tab.data 额外存工程名，TabPanel 标签 `:title` 显示「工程名 / 模板名」（若 TabPanel 现有 title 只取 tab.title，则在 label 模板里补 tooltip） | 重名模板可区分 |
| F4.5 | `npm run lint` + `npm run build` | EXIT=0 |
| F4.6 | 人工眼验：chips 切回、定位高亮展开滚动、重名 tooltip | 符合 spec §5.4 |

## §6 流程 F5：回归与提交（紧邻提交前集中执行）

| 步骤 | 内容 | → 期望 |
|---|---|---|
| F5.1 | `npm run lint` + `npm run build` 全绿（复用 F1~F4 的 lint/build，最终确认无回归） | EXIT=0，0 errors |
| F5.2 | 全量人工眼验：R1 头部 / R2 多标签全流程 / R3 旧链接与外部入口 / F4 chips 与定位 / 回归——ICD 开报文标签 → 切模板管理 → ICD 标签不受影响；模板标签切走再切回仍在 | 全部符合 spec §6 |
| F5.3 | `git add` 具体文件路径（不用 `git add -A`），单任务单提交；前端仓与 docs 仓分两次提交；提交信息：`feat(template): task-02.1 树头部重排与模板多标签` | 得两个 commit hash |
| F5.4 | 回填 spec §9 实施后差异、tasks 勾选；看板 `docs/TASK-BOARD.md` task-02.1 行状态/hash/日期、§1 未处理计数同步；同一次 docs 提交 | 看板与文档一致 |

## §未完成/移交项

| 项 | 原因 | 移交给 | 看板编号 |
|---|---|---|---|
| 版本级标签 / 版本列表切换 | D5 明确版本先不管；孤儿文件 `TemplateEditPage` 已实现待启用 | 后续版本任务 | 待定 |
| 标签持久化（刷新保留） | T5/R3 明确不做，刷新即丢 | 若用户后续提出再立项 | 待定 |
| 跨视图重挂载草稿/滚动丢失优化 | R2 风险，若 S0 证实不可接受再处理 | 视 S0 结论 | 待定 |

## §决策记录

| ID | 决策 | 结果 |
|---|---|---|
| D1 | 树头部按钮与图标 | SVG 三件套 + 新建，4 个一行，去标题 |
| D2 | 打开交互 | 双击开标签，单击仅选中 |
| D3 | 路由架构 | 废弃 TemplateEdit 独立路由，改页内 TabPanel |
| D3' | 标签池 | templateEdit 独立池（不与 ICD 同 main） |
| D4 | 标签范围 | 仅 TEMPLATE 开标签，三态互斥 |
| D5 | 标签粒度 | 多模板标签，版本先不管 |
| D6 | 单击模板 | 已开激活切回，未开空态提示 |
| D7 | dirty 未保存 | 做：defineExpose + dirty 同步 + 关闭确认 |
| D8 | 详情→标签切回 | 详情头部加已打开模板 chips |
| D9 | 展开/收起遍历 | walkStoreNodes 递归，保留 expandedKeys |
| T1~T5 | 倾向项 | 见 spec §3.1（redirect 透传 / 孤儿代码保留 / 标题 tooltip / R1R2 顺序 / 跨视图保留） |

## §关键证据

- `routes.js:49-52`：`TemplateEdit` 路由当前指向 `RuleProjectWorkspace.vue`（非 `TemplateEditPage`）
- `RuleProjectWorkspace.vue:442`：右侧 `<CurrentTemplateEditor v-if="templateId" :key="templateId">` 单实例重建
- `RuleProjectWorkspace.vue:222-224`：`openTemplate` 走 `router.push({ name: 'TemplateEdit' })`
- `CurrentTemplateEditor.vue:18`：已有 `dirty` ref；`:48` 已有 `save()`；grep 确认**无 `defineExpose`**
- `viewRegistry.js`：注册了 `TemplateStageLogicTree`/`TemplateRuleLogicTree`，**未注册 `CurrentTemplateEditor`**
- `panelStore.js:26-27`：`templateEdit` 池已存在；`:76-92` addTab 签名；`:192-199` setTabDirty/isTabDirty；`:126` toSnapshot 不含 templateEdit（不持久化）
- `TabPanel.vue:17`：validator 含 `templateEdit`；`:181-185` saveTab 需 `instance.save`；`:291-297` 渲染 `tab.component` + `v-bind="tab.data"`
- `TemplateLogicProperties.vue:114-117`：`markCurrentTabDirty` 读 `activeTabId` 标记（复用模式）
- `TemplateLogicWorkspace.vue:73-76`：watch `templateEdit.activeTabId` 重置画布（代码自洽依据）
- grep 全 `src/`：`TemplateEditPage` **0 引用**（孤儿文件证实）

## §实施记录

- 2026-12-01：创建 `docs/Tasks/task-02.1/`，写入 issue.md / analysis.md / 原型（v2 已眼验）
- 2026-12-01：代码核实——发现 `TemplateEditPage` 孤儿文件、确认 `templateEdit` 池自洽约束、确认 `CurrentTemplateEditor` 缺 defineExpose 与 viewRegistry 注册
- 2026-12-01：D1~D9 + T1~T5 决策点已用户拍板（见 §决策记录）
- 2026-12-01：写入 spec.md 与 tasks.md（本文档）
- 待：用户下达「开始实施」指令后进入 F0

> **C4-3：tasks.md 写完后，必须停止，等待用户明确下达「开始实施」指令，才进入编码；不得自行改动代码或资源文件。**
