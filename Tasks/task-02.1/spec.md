# task-02.1 任务规格：模板管理界面优化（树头部重排 + 模板多标签）

> 状态：📋 待实施（spec/tasks 已写，等待用户下达「开始实施」指令）
> 关联：[issue.md](./issue.md) | [analysis.md](./analysis.md) | 代码基线：前端 `9c5bd78`
> 本文档为执行前快照；实际落地与本文的差异见文末「§9 实施后差异」。

## §0a 上游依据

- 看板：`docs/TASK-BOARD.md` §4.1 task-02.1 行（已立项）
- 需求来源：用户 2026-12-01 会话（R1 树头部重排 + R2 模板多标签，参考 ICD）
- 原型：`docs/Tasks/task-02.1/prototype/`（已验证交互，v2）
- 相关代码文件：
  - 前端 `src/renderer/src/pages/template/RuleProjectWorkspace.vue`（模板管理页，路由 `Template`）
  - 前端 `src/renderer/src/pages/template/CurrentTemplateEditor.vue`（模板编辑器，已有 dirty/save，无 defineExpose）
  - 前端 `src/renderer/src/pages/template/rule-project/RuleProjectTree.vue`（规则工程树，头部两行 + GIF 图标）
  - 前端 `src/renderer/src/components/layout/TabPanel.vue`（通用多标签容器，已支持 `templateEdit` panel-key）
  - 前端 `src/renderer/src/stores/layout/panelStore.js`（`templateEdit` 面板池已存在）
  - 前端 `src/renderer/src/data/viewRegistry.js`（标签组件注册表，需补 `CurrentTemplateEditor`）
  - 前端 `src/renderer/src/router/routes.js`（`TemplateEdit` 路由需降级 redirect）
  - 参考（只读）：`src/renderer/src/pages/icd/IcdWorkspace.vue`、`ICDProjectTree.vue`（fix-19 产物）

## §0b 接手的前置问题

- 无阻塞性前置问题。
- 已知存量：`TemplateEditPage.vue` 是已实现但未接路由的孤儿文件（版本维度多标签），本任务**不启用、不清理**（T2），仅复用其 `templateEdit` 池与 `TabPanel` 基础设施。

## §1 任务目标

- **做什么**：
  1. R1：规则工程树头部重排为单行（搜索框 + 新建/展开/收起/定位 4 按钮），展开/收起/定位换 ICD 同款内联 SVG，去掉「规则工程」标题；expandAll/collapseAll 换 `walkStoreNodes` 递归遍历。
  2. R2：模板打开从「独立路由整页切换」改为「RuleProjectWorkspace 右侧页内多标签」，用 `TabPanel panel-key="templateEdit"`，双击树模板开标签、可切换多个模板、dirty `*` 标记、关闭未保存弹确认；工程/文件夹详情保持跟随选中的单视图（三态互斥），详情头部加「已打开模板」快捷入口。
- **什么算成**：
  - 头部单行 4 按钮 + SVG 图标，展开/收起全树（含深层）生效；`npm run lint` 0 errors、`npm run build` EXIT=0。
  - 双击模板开标签、重复双击去重激活、单击已开模板切回、单击未开模板空态提示「双击打开模板」；标签间切换不丢编辑状态；修改后标签显示 `*`，关闭未保存标签弹确认；关闭最后一个标签恢复详情/空态。
  - 工程/文件夹详情头部显示已打开模板 chips，点击切回对应标签；定位按钮激活对应模板节点（高亮 + 父链展开 + 滚动可见）。
  - 旧链接 `/templateEditor/:id` redirect 后自动打开该模板标签（体验无损）。
  - 以上主流程**人工眼验通过**（UI 行为 lint/build 全绿不等于正确）。
- **本任务不碰什么**：不动 ICD 视图与 ICDProjectTree；不动版本标签 / 版本列表（D5，版本留待后续）；不动 `TemplateEditPage.vue` 孤儿文件及版本相关代码（T2）；不动规则工程业务逻辑（增删改移、阶段绑定、ICD 切换等）；不做标签持久化（刷新即丢，T5/R3）。

## §1.3 任务分解（流程 → 步骤）

| 流程 | 名称 | 目标 | 产物 | 验收判据 | 对应 spec 章节 |
|---|---|---|---|---|---|
| F0 | S0 常驻适配验证 | 实测 CurrentTemplateEditor 在 v-show 常驻多实例下的表现，确认接线方案可行 | dev 实测结论（通过/问题清单） | 5 项验证清单全过或问题有处置；不通过则不进 F2 | §3.3、§5、§6 |
| F1 | R1 树头部重排 | 单行头部 + SVG 三件套 + walkStoreNodes | `RuleProjectTree.vue` 改动 | 头部单行 4 按钮、展开/收起深层生效、lint/build 绿（人工眼验） | §2、§5.1、§6 |
| F2 | R2a 多标签接入 | TabPanel 接右侧 + 开标签/去重 + dirty 接线 + 三态互斥 | `RuleProjectWorkspace.vue`、`viewRegistry.js`、`CurrentTemplateEditor.vue` 改动 | 双击开/去重、单击切回/空态、dirty `*`、关闭确认、切换不丢状态（人工眼验） | §3、§5.2、§6 |
| F3 | R2b 路由与外部入口 | TemplateEdit 降级 redirect + 入口改 openTab + binding 改读激活标签 | `routes.js`、`RuleProjectWorkspace.vue` 改动 | 旧链接直达开标签、外部入口开标签不跳页、lint/build 绿 | §3.4、§5.3、§6 |
| F4 | 详情快捷入口 + 定位 | 详情头部 chips + 定位按钮接通 + expandedKeys 联动 | `RuleProjectDetail.vue`/`RuleFolderDetail.vue`、`RuleProjectTree.vue` 改动 | chips 切回标签、定位高亮展开滚动（人工眼验） | §5.4、§6 |
| F5 | 回归与提交 | lint/build/ICD 互斥抽查 + 人工眼验 + 文档回填 + 单任务提交 | commit hash + 看板/文档回填 | 全绿 + 眼验通过 + hash 回填 | §6、§7 |

> 涉及 UI 行为的流程，其验收判据必须标注「（人工眼验）」；`npm run lint` / `npm run build` 全绿不等于界面行为正确。

## §2 规格来源与出入

| 来源 | 原文 / 现状 | 仓库事实 | 本任务采用 |
|---|---|---|---|
| 用户需求 R1 | 头部单行、SVG 三件套、去标题 | `RuleProjectTree` 头部两行 + GIF | 合并为单行 `.tree-header`，展开/收起/定位换内联 SVG，新建保留，共 4 按钮（D1） |
| 用户需求 R2 | 打开模板右侧多标签，参考 ICD | `RuleProjectWorkspace` 右侧 v-if 单视图 + `:key` 重建，走 `TemplateEdit` 独立路由 | 右侧接 `TabPanel panel-key="templateEdit"`，双击开标签，废弃路由跳转（D3） |
| 代码发现 | — | `TemplateEditPage.vue` 已实现版本多标签但未接路由（孤儿）；`templateEdit` 池已存在 | 复用 `templateEdit` 池 + `TabPanel`，不启用版本标签（D5、T2） |
| 代码自洽约束 | — | `CurrentTemplateEditor`→`TemplateLogicWorkspace` 硬编码读写 `panelStore.panels.templateEdit` | 标签池必须是 `templateEdit`，不能用 `main`（D3'） |

## §3 决策点（已确认）

| ID | 决策 | 备选 | 结果 |
|---|---|---|---|
| D1 | 树头部按钮与图标 | 保留 GIF / 换 SVG | **SVG 展开/收起/定位三件套 + 新建按钮，4 个一行**，去「规则工程」标题 |
| D2 | 打开交互 | 单击开 / 双击开 | **双击** TEMPLATE 开标签；**单击**仅选中 |
| D3 | 路由架构 | 保留独立路由 / 页内多标签 | **废弃 `TemplateEdit` 独立路由跳转，改页内 TabPanel 多标签**；旧路由 redirect 兼容 |
| D3' | 标签池 | main 同池 / templateEdit 独立池 | **`templateEdit` 独立池**（不与 ICD 同 main 池）；代码自洽必然 + 用户决策 |
| D4 | 标签范围 | 所有节点 / 仅模板 | **仅 TEMPLATE 开标签**；工程/文件夹详情跟随选中（三态互斥） |
| D5 | 标签粒度（选项 A） | 多模板 / 多版本 / 两层 | **多模板标签**（一模板一标签），**版本先不管** |
| D6 | 单击模板行为 | 空态 / 激活已开 / 只读概览 | **已开则激活切回，未开则空态提示「双击打开模板」** |
| D7 | dirty 未保存确认 | 做 / 不做 | **做**：补 `defineExpose({save})` + dirty 同步 panelStore → 标签 `*` + 关闭弹确认 |
| D8 | 详情→标签切回 | 仅双击树 / 详情加快捷入口 | **详情头部加「已打开模板」快捷 chips** |
| D9 | 展开/收起遍历 | nodesMap / walkStoreNodes | **换 `walkStoreNodes` 递归**（修隐患，对齐 fix-19），保留 expandedKeys 记账 |

### §3.1 倾向项（已按此写入，如无异议即生效）

| ID | 项 | 倾向 |
|---|---|---|
| T1 | 旧链接 redirect | `TemplateEdit` → redirect 到 `Template` + 透传 `?templateId=`，挂载时自动开标签（体验无损） |
| T2 | 孤儿代码处理 | `TemplateEditPage.vue` / 版本组件 / `templateEdit` 池版本逻辑**全部保留不动**；只加模板级标签 |
| T3 | 标签标题 | 显示模板名；tooltip 显示「工程名 / 模板名」区分重名 |
| T4 | R1/R2 交付顺序 | R1 先上展开/收起/新建（定位按钮 disabled 占位）；R2 接通定位 |
| T5 | 跨视图标签保留 | `templateEdit` 池全局保留，切走再切回标签在；实例重挂载的草稿/滚动丢失属已知限制（R2） |

## §4 实施范围

**前端（`frontend/flight-platform-frontend`）改动文件**：

- `src/renderer/src/pages/template/rule-project/RuleProjectTree.vue`：头部重排、SVG 三件套、`walkStoreNodes`、双击事件 emit、定位按钮（R1 + D9）
- `src/renderer/src/pages/template/RuleProjectWorkspace.vue`：右侧接 TabPanel、双击开标签/去重、三态互斥、空态、`templateRunBinding` 改读激活标签、外部入口改 openTab（R2 核心）
- `src/renderer/src/pages/template/CurrentTemplateEditor.vue`：补 `defineExpose({ save })`、dirty 同步 panelStore、watch activeTabId 重置（D7 接线）
- `src/renderer/src/data/viewRegistry.js`：注册 `CurrentTemplateEditor`（1 行）
- `src/renderer/src/router/routes.js`：`TemplateEdit` 降级 redirect + 透传 templateId（T1）
- `src/renderer/src/pages/template/rule-project/RuleProjectDetail.vue`、`RuleFolderDetail.vue`：详情头部加「已打开模板」chips（D8）—— 若详情头部组件是共享的 `RuleDetailHeader.vue`，则改该共享组件

**过程稿**：`docs/Tasks/task-02.1/spec.md`、`docs/Tasks/task-02.1/tasks.md`（本文档）

**不碰**：ICD 视图/树、`TemplateEditPage.vue`、版本相关代码、规则工程业务逻辑、后端（纯前端任务）。

## §5 关键行为契约

### §5.1 R1 树头部

- 头部为单行 flex 布局：搜索框 `flex:1` 居左，右侧依次 4 个图标按钮（新建 / 全部展开 / 全部收起 / 定位）。
- 展开/收起/定位使用内联 SVG（与 `ICDProjectTree` 同款），title 分别为「全部展开」「全部收起」「定位」；移除 GIF 引用。
- 展开/收起遍历用 `walkStoreNodes` 递归 `store.root.childNodes`（不经过 `nodesMap`），并 emit `expand`/`collapse` 维护 workspace 的 `expandedKeys` 记账。
- R1 阶段定位按钮渲染但 `disabled`（T4）。

### §5.2 R2 多标签（核心）

- **开标签**：双击 TEMPLATE 节点 → 查 `panelStore.panels.templateEdit.tabs` 中 `data.templateId` 相同者：存在则 `activeTabId = 该 id`（去重激活）；不存在则 `panelStore.addTab('templateEdit', 模板名, null, 'CurrentTemplateEditor', { templateId })`。
- **标签内容**：`CurrentTemplateEditor`，通过 `tab.data` 透传 `templateId` prop；多实例 `v-show` 常驻。
- **单击 TEMPLATE**（D6）：已开 → 激活对应标签；未开 → 右侧显示空态，文案「双击打开模板」。
- **三态互斥**（D4）：右侧 Pane 按优先级渲染——有激活模板标签 → TabPanel；否则选中了工程/文件夹 → 详情（覆盖标签栏）；否则空态。
- **dirty `*`**（D7）：`CurrentTemplateEditor` 内部 `dirty` 变化时，复用 `markCurrentTabDirty` 模式读 `panelStore.panels.templateEdit.activeTabId` 调 `setTabDirty('templateEdit', activeTabId, dirty)`；保存成功后清 dirty；`TabPanel` 标签标题前显示 `* `。
- **关闭确认**（D7）：`TabPanel` 传 `:before-tab-close` 守卫，dirty 标签关闭时弹确认（保存/不保存/取消），与 `TemplateEditPage` 现有 `confirmTabClose` 行为对齐。
- **关闭后**：关闭最后一个模板标签 → 右侧回退到当前选中的详情或空态；关闭非最后一个 → 激活相邻标签。
- **标签标题**（T3）：模板名；悬浮 tooltip 「工程名 / 模板名」。

### §5.3 路由与外部入口（T1）

- `routes.js`：`TemplateEdit`（`templateEditor/:templateId`）→ `redirect: (to) => ({ name: 'Template', query: { templateId: to.params.templateId } })`。
- `RuleProjectWorkspace` 挂载时：若 `route.query.templateId` 存在，自动开对应标签（同双击逻辑）。
- workspace 内所有 `router.push({ name: 'TemplateEdit' })` 改为 openTab：`openTemplate`（L223）、`command('create-template')`（L356-358）、`openSwitchIssueTemplate`（L328-331）。
- `templateId` computed（route 驱动）退役；`templateRunBinding` 改为读「激活标签的 data.templateId」对应的树节点工程信息。

### §5.4 详情快捷入口与定位（D8、D1）

- `RuleProjectDetail` / `RuleFolderDetail`（或共享 `RuleDetailHeader`）头部：渲染「已打开的模板」chips 列表（遍历 `panelStore.panels.templateEdit.tabs`），点击激活对应标签。
- 定位按钮（R2 接通后）：取当前激活模板标签的 `data.templateId` → 在树中定位对应节点（高亮 + 父链展开 + 滚动可见），对齐 ICD `locateNode` 行为。

## §6 验证方案

| 层级 | 做法 | 期望输出 |
|---|---|---|
| F0 dev 实测 | `npm run dev`，开 2~5 个模板标签，按 §3.3 验证清单逐项测 | 清单全过，或记录问题并处置（不通过不进 F2） |
| 前端 lint | `npm run lint`（cwd = `frontend/flight-platform-frontend`） | EXIT=0，0 errors |
| 前端 build | `npm run build` | EXIT=0 |
| R1 人工眼验 | 头部单行 4 按钮、SVG 图标、展开/收起深层节点、定位按钮 disabled | 符合 §5.1 |
| R2 人工眼验 | 双击开/去重、单击切回/空态、标签切换不丢状态、dirty `*`、关闭弹确认、关最后一个回退 | 符合 §5.2 |
| R3 人工眼验 | 旧链接 `/templateEditor/<id>` 直达、外部入口（ICD 切换问题/新建模板）开标签不跳页 | 符合 §5.3 |
| F4 人工眼验 | 详情头部 chips 切回、定位按钮高亮展开滚动 | 符合 §5.4 |
| 回归眼验 | ICD 开报文标签 → 切模板管理 → ICD 标签不受影响；模板标签切走再切回仍在 | 独立池验证通过 |

## §7 风险

| # | 风险 | 处置 |
|---|---|---|
| R1 | 非激活实例 dirty 异步变化误标激活标签 | S0 边界验证；命中则改组件持有自身 tabId（data 透传）再标记 |
| R2 | 跨视图切走再切回，实例重挂载致草稿/滚动丢失 | S0 验证；若不可接受需切走前持久化草稿（成本+，暂记已知限制） |
| R3 | `templateEdit` 池不持久化，刷新页面标签全丢 | 符合预期（T5），不做；文档记录 |
| R4 | 孤儿文件 `TemplateEditPage` 未来做版本时与本次模板标签冲突 | T2 保留不动；版本标签留待后续任务 |
| R5 | `viewRegistry` 注册 `CurrentTemplateEditor` 的副作用 | 确认 templateEdit 不进 toSnapshot（无持久化影响）后注册 |

## §8 待澄清项

- 无（D1~D9 + T1~T5 已全部确认）。

## §9 实施后差异

- （实施完成后回填）
