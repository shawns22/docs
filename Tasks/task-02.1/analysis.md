# task-02.1 分析文档

> 关联：[issue.md](./issue.md) | 分析时间：2026-12-01 | 代码基线：前端 `9c5bd78`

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

- 树节点双击/菜单「打开模板」→ `router.push({ name: 'TemplateEdit', params: { templateId } })`
- `templateId` 是 **computed(() => route.params.templateId || route.query.templateId)**（L29）——模板编辑态由 **URL 驱动**，整页切换
- 选中非模板节点时若处于编辑态：先 `router.push({ name: 'Template' })` 退出编辑路由（L231-232、L390-395），再加载工程树——**来回切换开销与状态丢失的根源**
- `MainLayout` 存在独立的 `templateEdit` panel-key（TabPanel validator L17），模板编辑历史上有过独立面板机制；本任务改造后模板进 `main` 池，`templateEdit` 面板保持不动（无消费者则闲置，不删）

### 1.3 参考：ICD 视图的多标签机制

[IcdWorkspace.vue](../../frontend/flight-platform-frontend/src/renderer/src/pages/icd/IcdWorkspace.vue)：页内 Splitpanes 20/80，右 Pane = `<TabPanel panel-key="main" />`。

- **main 是全局唯一标签池**（panelStore.panels.main）：ICD 报文标签与（改造后的）模板标签共用，跨视图切换不丢
- TabPanel 已具备：标签拖拽排序、关闭/关闭其他/全部（右键 + beforeTabClose 守卫）、dirty「*」标记、`locateNode`（先激活目标标签再定位，处理了 v-show 隐藏下 el-table 无布局的坑，见 TabPanel.vue L211 注释）、`saveTab`/`showValidation` 接口
- 树侧配套：`ICDProjectTree` 的展开/收起（`walkStoreNodes` 递归遍历，免疫 node-key 冲突，fix-19 产物）、双击开标签、定位三件套（全部展开/全部收起/定位 + `userExpandedKeys` 记账）

### 1.4 规则工程树现状要点

[RuleProjectTree.vue](../../frontend/flight-platform-frontend/src/renderer/src/pages/template/rule-project/RuleProjectTree.vue)：

- 头部两行：`.panel-header`（标题 + 新建/展开 GIF/收起 GIF）+ `.panel-search`（搜索独占一行）
- node-key = `key`（`TYPE-<id>` 格式，如 `TEMPLATE-123`，见 ruleProjectNodes.js / workspace 组树逻辑）
- `expandAll/collapseAll` 遍历 `treeRef.store.nodesMap`（L45-48）——**与 fix-19 根因同款写法**：key 冲突时节点从 map 丢失导致漏遍历。当前 key 由 `TYPE-<id>` 拼接、同类型 id 唯一即不冲突，风险低，但按 D1 对齐 ICD 时顺手换 `walkStoreNodes` 递归遍历（约 10 行）
- workspace 侧已有 `expandedKeys` Set 记账（@expand/@collapse 事件，L436-437），刷新树后按记账恢复——机制保留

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
- **定位按钮在 R2 落地前的行为**：R1 阶段可先渲染按钮但 disabled（无标签可定位），或随 R2 一起上——实施时按提交粒度决定，倾向 R1 先上展开/收起/新建，定位随 R2

### 2.2 expandAll/collapseAll 修复

替换为 ICDProjectTree 的 `walkStoreNodes`（递归 `store.root.childNodes`，不经过 nodesMap），同时保留 `expandedKeys` 记账 emit。

## 3. R2 改动设计：模板多标签（核心改造）

### 3.1 右侧三态互斥模型（D4 方案的具体样子）

```
右侧 Pane(78%)
├─ 有激活的模板标签 → TabPanel.main（标签栏 + 当前标签内容=CurrentTemplateEditor）
├─ 无激活标签 && 选中了工程/文件夹 → 该工程/文件夹详情整块显示（RuleProjectDetail / RuleFolderDetail）
│   └─ 此时若后台还有模板标签：不显示标签栏（详情整块覆盖）；双击模板或后续入口可切回
└─ 无选中 → el-empty 空态（保留「新建规则工程」按钮）
```

要点：
- **标签栏只在「当前激活的是模板标签」时显示**；工程/文件夹详情是覆盖层，不进标签池
- 从详情切回模板：双击该模板节点，或（增强项）详情页头部提供「已打开的模板」快捷 chips——增强项默认不做，待用户提出
- 模板标签之间切换：TabPanel 顶部标签栏点击（ICD 同款）

### 3.2 打开/去重/关闭

- 双击 TEMPLATE 节点 → `panelStore.openTab('main', { title: 模板名, component: CurrentTemplateEditor, data: { templateId }, icon })`；已存在同 templateId 标签则仅激活（去重键 = `data.templateId`）
- 树单击：仅选中 + 右侧显示工程/文件夹详情（若当前在模板标签上，标签**保持打开但不激活**，详情覆盖显示）
- 关闭标签：TabPanel 既有关闭按钮/右键菜单；dirty 时走 `beforeTabClose` 未保存确认（见 §4.3）
- 右键菜单「打开模板」与双击同路径

### 3.3 CurrentTemplateEditor 常驻适配（S0 技术验证，先行）

- 现状 `:key="templateId"` 强制重建 → 多标签下改为 TabPanel 的 `v-show` 常驻多实例
- **验证清单**（S0，实施前在 dev 上用 2 个模板实测）：
  - v-show 隐藏再切回：编辑器内部 el-table / 自研 Canvas 图表 / 滚动位置是否正常（TabPanel L211 已知坑：隐藏容器里 el-table 无布局——激活前需 nextTick，TabPanel.locateNode 已处理，但编辑器自身首帧渲染要看）
  - 多实例内存与初始化开销：打开 5+ 标签是否卡顿
  - 编辑器 `save()` / dirty 状态是否已对接 TabPanel `defineExpose` 约定（`instance.save`、`isTabDirty`）——若 CurrentTemplateEditor 未实现 `save()` 暴露，dirty 标记与关闭守卫不生效，需补
  - `showValidation`（发布校验定位）链路是否复用

### 3.4 路由改造（D3）

- `routes.js`：`TemplateEdit`（带 templateId 参数）降级为 `redirect: { name: 'Template' }`（或 `Template` + query 透传 templateId 由 workspace 转成开标签——**倾向后者**：旧链接 `/template-edit/123` 仍能直达「打开模板 123 的标签」，体验无损）
- workspace 内所有 `router.push(TemplateEdit)`（L223、L356-358）改为 openTab
- `templateId` computed（route 驱动）退役，改为「激活标签的 data.templateId」驱动
- 影响：`openSwitchIssueTemplate`（ICD 切换问题弹窗跳模板）等外部入口同步改 openTab

## 4. 风险与待确认问题

| # | 问题 | 影响 | 倾向 |
|---|---|---|---|
| Q1 | 三态互斥中「详情覆盖标签栏」的切回动线是否够用（只有双击模板一种切回方式） | 交互体验 | 先按最小实现；增强 chips 待用户提出 |
| Q2 | 模板标签与 ICD 报文标签同池（main），标签栏同时可见两类标签——是否接受 | 交互 | 接受（同池是现有架构，跨视图不丢标签是收益）；若不接受需独立 panel-key，成本+1 天 |
| Q3 | dirty/未保存确认：CurrentTemplateEditor 是否有未保存状态语义可接 beforeTabClose | 数据安全 | S0 验证；若无 dirty 语义，第一版不做未保存拦截（标签直接关），在文档记录 |
| Q4 | 旧链接 redirect 策略：纯 redirect 到 Template（丢失 templateId）vs 带 query 直开标签 | 兼容 | 带 query 直开（体验无损） |
| Q5 | expandedKeys 记账在标签化后的定位联动（激活标签→树定位）与 ICD 的 userExpandedKeys 机制对齐细节 | 一致性 | 实施 R2 时对齐 fix-19 产物 |

## 5. 实施步骤建议（tasks.md 的输入，待用户确认后细化）

- S0：CurrentTemplateEditor 常驻验证（§3.3 清单，dev 实测）
- S1（R1）：头部重排 + SVG 三件套 + walkStoreNodes + lint/build
- S2（R2a）：TabPanel 接入右侧 + 双击开标签 + 去重 + 关闭
- S3（R2b）：路由降级 redirect + 外部入口（openSwitchIssueTemplate 等）改造
- S4：定位按钮 + expandedKeys 联动
- S5：回归（lint + build + ICD 视图抽查标签池共享行为）+ 人工眼验 + 文档回填

## 6. 验收口径

- R1：头部单行 4 按钮 + SVG 图标；展开/收起全树生效（含深层节点）；lint/build 全绿
- R2：双击开标签、重复双击去重激活、标签切换不丢编辑状态、关闭标签恢复详情/空态、旧路由 redirect 可达
- 回归：ICD 视图开报文标签 → 切到模板管理 → 标签仍在（同池验证）；反向亦然
