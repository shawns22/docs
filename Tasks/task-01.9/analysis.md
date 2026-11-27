# task-01.9 分析：ICD 详情界面三项优化

分析日期：2026-11-27（基于代码现状核实，行号为当日快照）

## 需求 1：「互为余度的报文」区域可折叠

### 现状

| 项 | 事实 |
|---|---|
| 组件 | `src/renderer/src/components/icd/RedundancyPeerTable.vue`（`AsyncDetail.vue`、`TemplateDetail.vue` 两处复用，改一处两处生效） |
| 标题栏 | L138-152：`section-title` = 标题文字 + 计数徽标 `peer-count` + 右侧 `+ 添加`（`v-hasPermi="'icd:redundancy:manage'"`，`@click.stop="openAdd"`） |
| 表格 | L154-212：`peer-table-wrap`（L263-266 `max-height: 180px; overflow-y: auto` 内部滚动）内 `el-table`（列：报文名称/大小/消息/总线/操作） |
| 折叠能力 | **无**。L236-238 `.section-title { cursor: default }` 注释「不参与折叠，故标题不响应 hover 变色」；L228-234 `.redundancy-section { flex-shrink: 0 }` 固定占位 |
| 数据 | `fetchPeers`（L36-59）→ `getBlockRedundancyPeers(blockId)`；watch `blockId` 与 `treeStore.redundancyRefreshKey` 自动重取 |

### 方案

- 标题栏左侧加折叠 chevron 按钮（复用 `assets/common/展开.svg` / `折叠.svg` 或同风格图标），点击切换表格区显隐（`v-show`，保留状态不重新请求）
- 标题整行可点击（cursor: pointer + hover 变色），`+ 添加` 按钮 `@click.stop` 隔离
- 折叠态建议仅留标题行高度（约 24px），释放给下方「域(ICD消息内容)」表格
- 计数徽标保留（折叠时也能看到报文数量）

### 影响面 / 风险

- 布局上下文：`message-detail.css` `.content-area` 为纵向 flex + `gap: 4px`，`RedundancyPeerTable` 的父容器有 `flex-shrink: 0`——折叠实现只改组件内部，不影响外部布局
- 无后端改动；两个弹窗（`RedundancyPeerMultiAddDialog` / `RedundancyPeerPairDialog`）挂在组件内，折叠时应不可达（自然隐藏，无副作用）

## 需求 2：去掉编辑蒙版与铅笔图标

### 现状机制（关键：不存在 overlay 遮罩）

```
铅笔按钮（AsyncDetail L414-421 / TemplateDetail L699-706，编辑.gif，v-hasPermi="'icd:manage'"）
  └─ toggleEditing（AsyncDetail L81-87 / TemplateDetail L314-320）
       ├─ tableRef.commitActiveEditor()      ← 先提交活动单元格草稿
       ├─ isEditing 取反（ref，初始 false）
       └─ 退出编辑且 isDirty → await saveAll() ← 「退出即保存」入口
  └─ :editable="isEditing" → FieldTable 根元素 :class="{ 'is-editing': editable }"（L3）
       └─ .cell-text { color:#a8abb2 }（灰=只读态）→ .is-editing .cell-text { color:#303133 }（正常深字）
```

「灰色蒙版」的视觉效果 = 只读态灰字（`#a8abb2`）+ 绿色行背景叠加的观感，**不是遮罩元素**。

### 方案

1. 删除两处铅笔按钮（模板 + `IconRename` import + `rename-icon` 相关样式 `message-detail.css` L158-176）
2. 「域(ICD消息内容)」默认编辑态：`isEditing` 改为默认 `true` 并去掉切换（或常量 `editable` 直接传 `true`）——灰字态仅在权限场景保留（见 D1）
3. **保存时机变化**：铅笔的「退出编辑自动 commit + saveAll」链路随按钮移除消失；保存回归页面既有保存按钮（`saveFields` = `commitActiveEditor()` + `saveAll()`）。切子 Tab / 搜索 / 离开页面先 `commitActiveEditor()` 的既有约束**全部保留**（AGENTS.md ICD 字段表格规则）

### 影响面 / 风险 / 决策点

- ⚠️ **权限语义（D1）**：铅笔带 `v-hasPermi="'icd:manage'"`——无权限用户当前永远只读灰字。若改为无条件默认编辑态，权限控制丢失。建议：`editable` 改为 `hasManagePermi` 派生（有权限 → 恒编辑态；无权限 → 恒只读灰字），需用户确认
- ⚠️ 性能敏感区：FieldTable 属 AGENTS.md「ICD 字段表格」范围，只动 editable 传值与样式类，**不动**行高 28 / cache 5 / 单编辑器 / 两步提交机制；改后跑 `npm run test:icd` + 眼验
- `featureFlags.fieldTableReadonlyText` 与本需求无关（零引用遗留），不动
- `rename-icon.is-editing` 高亮样式随按钮删除一并清理

## 需求 3：顶部标签栏多分辨率显示异常

### 现状

- 对象：`src/renderer/src/components/layout/TabPanel.vue`（顶层文档标签栏，`IcdWorkspace.vue` L22 `<TabPanel panel-key="main">` 挂载；**非 dockview**）
- 结构：`el-tabs type="card"` 深度改造——
  - **隐藏原生滚动箭头**（L376-379 `display: none !important`）
  - `:deep(.el-tabs__nav-wrap) { overflow-x: auto !important; overflow-y: hidden !important }` + 3px 滚动条样式（L328-351）
  - `.el-tabs__nav-scroll { display: inline-block; white-space: nowrap }`（L353-357）
  - `.el-tabs__nav { display: inline-flex !important; flex-wrap: nowrap !important }`（L364-369）
  - `.el-tabs__item { height: 22px; flex: 0 0 auto; padding: 0 !important; margin: 0 !important }`（L404-411），`.tab-label { white-space: nowrap; padding-left: 10px }`（L414-423）
- 异常表现（截图 4，小分辨率/窄窗口）：标签文字截断、末尾标签被裁、标签栏下方出现**异常空白条**（疑似 nav-wrap 滚动条轨道常驻或 nav-scroll inline-block 高度溢出）

### 根因候选（待实施时 DevTools 复测确认）

1. `nav-wrap` 的 `overflow-x: auto` 在内容不溢出时轨道仍占位（异常空白条）
2. el-tabs 内部尺寸检测（nav 宽度计算）被 `inline-block` / `inline-flex` 强改后，窄容器下 item 被压缩（文字截断）
3. 高分辨率屏 DPR 缩放与 `--app-font-size` 联动下标签实际宽度计算偏差

### 方案候选（按 D4 决策）

- A. 修复现状滚动方案：轨道仅溢出时出现（`overlay` 思路或条件类）、核对 item 不被压缩
- B. 标签收缩式：`.tab-label` 加 `min-width` + `text-overflow: ellipsis` + `title` 提示，标签永不换行，整体不出现滚动条
- C. 恢复 el-tabs 原生箭头滚动（放弃现改造）

### 影响面 / 风险

- TabPanel 是**通用组件**（sidebar/main/bottom 三面板共用 `panel-key` 区分），改动影响所有工作区（ICD/模板/任务）标签栏——验证须覆盖多工作区
- TemplateDetail 子表标签栏（`.el-tabs__item { width: 30px }` 固定宽）是另一处隐患，默认不纳入本任务（D3），若用户截图异常复现于此再扩
- 多分辨率眼验清单：1920 宽屏（9 标签）/ 窄窗口 / 高 DPR 屏 / 单标签

## 验证方案（草案，spec 阶段细化）

| 层级 | 命令/方式 | 期望 |
|---|---|---|
| 静态 | `npm run lint` | 0 errors |
| 构建 | `npm run build` | EXIT=0 |
| 模型测试 | `npm run test:icd` | 全绿 |
| 眼验 | dev 三项逐条（折叠交互 / 默认编辑态+无权限只读 / 多分辨率标签栏） | 全部通过 |
