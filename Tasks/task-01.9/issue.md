# task-01.9 任务需求：ICD 详情界面优化（余度报文折叠 / 去编辑蒙版 / 顶部标签栏多分辨率显示）

立项日期：2026-11-27  
过程稿：docs/Tasks/task-01.9/  
状态：🟡 立项（分析完成，待确认后编写 spec.md 与 tasks.md）

---

## 背景

用户提出 ICD 详情界面三项优化（附 5 张截图）：

1. **「互为余度的报文」区域做成可折叠**；
2. **去掉编辑蒙版机制**：「域(ICD消息内容)」表格默认盖着一层灰色蒙版（只读灰字态），需点击右上角铅笔图标才进入正常编辑显示；要求**去掉铅笔图标**，**默认即正常显示**（无蒙版）；
3. **顶部标签栏在不同分辨率/显示器尺寸下显示异常**（小分辨率下标签被压缩、文字截断、标签栏下方出现异常空白条）。

## 现状分析（基于代码事实，2026-11-27 核实）

### 需求 1：互为余度的报文

- 组件：`src/renderer/src/components/icd/RedundancyPeerTable.vue`（在 `AsyncDetail.vue` 与 `TemplateDetail.vue` 两处复用）
- 标题栏 L138-152：`section-title`（标题 + 计数 `peer-count` + 右侧 `+ 添加` 按钮，`v-hasPermi="'icd:redundancy:manage'"`）
- 表格 L154-212：`peer-table-wrap`（max-height 180px 内部滚动）内 `el-table`
- **现状无折叠能力**：样式 L236-238 `.section-title { cursor: default }`，注释明确「不参与折叠」；L228-234 `.redundancy-section { flex-shrink: 0 }` 占据固定高度
- 项目已有折叠先例：`assets/common/展开.svg` / `折叠.svg`；`TreePanel.vue` 折叠交互

### 需求 2：编辑蒙版（关键发现：不存在 overlay）

- 「灰色蒙版」**不是遮罩元素**，而是只读态灰字：`FieldTable.vue` L614-623 `.cell-text { color: #a8abb2 }`，编辑态 L624-626 `.is-editing .cell-text { color: #303133 }`（深字正常显示）
- 切换链路：铅笔按钮（`AsyncDetail.vue` L414-421 / `TemplateDetail.vue` L699-706，`<img :src="IconRename(编辑.gif)" v-hasPermi="'icd:manage'" @click="toggleEditing">`）→ `toggleEditing`（`commitActiveEditor()` → `isEditing` 取反 → 退出且 `isDirty` 时 `saveAll()`）→ `:editable="isEditing"` → `FieldTable` 根元素 `:class="{ 'is-editing': editable }"`（L3）
- `featureFlags.js` 的 `fieldTableReadonlyText` 与此**无关**（全仓零引用，旧窗口化遗留，不动）
- ⚠️ 涉及 AGENTS.md「ICD 字段表格」性能敏感区约束：commit 时机（切子 Tab/搜索/离开页面前先 commit）必须保留

### 需求 3：顶部标签栏

- 顶层文档标签栏（截图 4/5 对象）：`src/renderer/src/components/layout/TabPanel.vue`（`IcdWorkspace.vue` L22 `<TabPanel panel-key="main">`，非 dockview）
- 标签栏实现：`el-tabs type="card"` 改造——**隐藏了 el-tabs 原生滚动箭头**（L376-379 `display:none`），改用 `:deep(.el-tabs__nav-wrap) { overflow-x: auto !important }` + 3px 滚动条（L328-351）；`.el-tabs__nav-scroll { display: inline-block }`（L353-357）；item `flex: 0 0 auto` + `padding: 0`（L404-411）；`.tab-label { white-space: nowrap }`（L414-423）
- 异常表现（截图 4，小分辨率/窄窗口）：标签文字截断（如「FlightData20…」）、标签挤压、标签栏下方出现异常空白条（疑似 3px 滚动条轨道常驻或 nav-scroll inline-block 高度计算异常）
- 另有 `TemplateDetail.vue` L776-854 子表标签栏（`.el-tabs__item { width: 30px }` 固定宽），与截图对象不同但同存在样式隐患，是否一并修为待确认项

## 需求

1. **余度报文区域可折叠**：标题栏增加折叠/展开按钮（沿用项目图标风格），折叠时隐藏表格区仅留标题行
2. **去蒙版 + 去铅笔**：删除铅笔编辑切换按钮（两处详情页），「域(ICD消息内容)」默认即编辑态显示（正常深字）；原「退出编辑态自动 commit + saveAll」链路随按钮移除而消失，保存时机回归既有保存按钮（`saveFields` = `commitActiveEditor` + `saveAll`）
3. **修复标签栏多分辨率显示**：TabPanel 顶层标签栏在小分辨率/窄窗口下正常显示（不截断、不出现异常空白条），多标签时可横向滚动或收缩+提示

## 待确认决策点

| ID | 决策点 | 建议 |
|---|---|---|
| D1 | 去铅笔后**权限语义**：铅笔带 `v-hasPermi="'icd:manage'"`，无权限用户当前永远只读灰字。默认编辑态后，无权限用户是否保持只读？ | 保持：无 `icd:manage` 权限仍只读灰字（权限不因 UI 改版丢失） |
| D2 | 余度报文折叠态是否**记忆**（localStorage）？默认展开还是收起？ | 默认展开，暂不记忆（切换块时重置） |
| D3 | 需求 3 修复对象是否**含 TemplateDetail 子表标签栏**（`width: 30px` 隐患） | 先修 TabPanel 顶层标签栏；子表标签栏视截图异常是否复现再定 |
| D4 | 标签栏过多标签的交互：横向滚动（现状机制修复）还是标签收缩（min-width + tooltip）？ | 待实施时 DevTools 复测异常根因后定 |

## 验收标准

- [ ] 「互为余度的报文」标题栏可点击折叠/展开，图标与项目风格一致
- [ ] 铅笔图标移除（AsyncDetail + TemplateDetail 两处）；「域(ICD消息内容)」默认显示正常深字（无灰字蒙版感）
- [ ] 无 `icd:manage` 权限用户的行为按 D1 结论保持
- [ ] 编辑 commit 时机约束不回退（切子 Tab/搜索/离开页面前先 commit；性能 P95 ≤ 200ms 不回退）
- [ ] 顶部标签栏在不同分辨率/窗口宽度下无文字截断、无异常空白条（人工眼验多分辨率）
- [ ] `npm run lint` 0 errors、`npm run build` EXIT=0；`npm run test:icd` 通过（涉及字段表格模型时）

---

> 注：本 issue 为立项需求文档。分析详见 `analysis.md`；后续按 01 文档流程编写 spec.md 与 tasks.md，所有提交均需您确认后执行。
