# task-01.9 任务规格：ICD 详情界面优化

状态：**✅ 已闭环**（2026-11-27，前端提交 2905abd；实施后差异见 §9）

> 执行前快照；实施后差异见文末「§9 实施后差异」。

## 0a 上游依据

- 本任务 `issue.md`（需求与截图）与 `analysis.md`（代码定位，行号为 2026-11-27 快照）
- AGENTS.md「ICD 字段表格」约束（行高 28/cache 5/单编辑器/两步提交，不回退）
- 代码事实见 analysis.md：RedundancyPeerTable.vue / FieldTable.vue / AsyncDetail.vue / TemplateDetail.vue / message-detail.css / TabPanel.vue

## 0b 接手的前置问题

| 看板项 | 判定 | 理由 |
|---|---|---|
| — | 无适用 | §4.2 现有 fix-02/03/04 与本任务无关 |

## 1. 任务目标

- 做什么：①「互为余度的报文」区域可折叠；②删铅笔图标、「域(ICD消息内容)」默认编辑态显示（无权限用户保持只读灰字）；③TabPanel 顶层标签栏多分辨率显示修复（防御性修复 + 眼验迭代）
- 什么算成：三项眼验通过；commit 时机约束不回退；`npm run lint` 0 errors、`npm run build` EXIT=0、`npm run test:icd` 全绿
- 不碰什么：FieldTable.vue 内部机制（行高/虚拟表/编辑器）、featureFlags 遗留、后端、TemplateDetail 子表标签栏（D3）

## 1.3 任务分解（流程 → 步骤）

| 流程 | 名称 | 目标 | 产物 | 验收判据 | 对应 spec 章节 |
|---|---|---|---|---|---|
| F1 | 余度报文折叠 | RedundancyPeerTable 标题栏加折叠切换 | 改后组件 | 标题行可点击折叠/展开，图标随状态切换（人工眼验） | §5.1 |
| F2 | 去铅笔 + 默认编辑态 | 删两处铅笔按钮与 toggleEditing；`isEditing` 改权限派生 | 改后 3 文件 | 铅笔消失；有权限默认深字编辑态、无权限灰字只读（人工眼验） | §5.2 |
| F3 | 标签栏修复 | TabPanel 防御性修复（轨道透明/高度链/label ellipsis） | 改后组件 | 多分辨率无截断无异常空白条（人工眼验） | §5.3 |
| F4 | 构建验证 | lint + build + test:icd | — | 三项全绿 | §6 |
| F5 | 人工眼验 | dev 按清单逐条 | 记录 | 清单全过（人工眼验） | §6 |
| F6 | 提交回填 | 前端提交 + 文档/看板回填 | hash | 一个任务一次提交 | — |

## 2. 规格来源与出入

| 来源 | 原文 | 仓库事实 | 本任务采用 |
|---|---|---|---|
| issue.md 三项需求 + 5 截图 | 折叠/去蒙版去铅笔/标签栏异常 | analysis.md 已定位 | 按 D1~D4 落地 |

## 3. 决策点（已确认）

| ID | 决策 | 结果 |
|---|---|---|
| D1 | 去铅笔后权限语义：`editable` 由 `checkPermi(['icd:manage'])` 派生——有权限恒编辑态（深字），无权限恒只读（灰字） | ✅ 用户确认「按建议」 |
| D2 | 余度报文折叠默认展开、不记忆（localStorage） | ✅ 用户确认 |
| D3 | 标签栏仅修 TabPanel 顶层，TemplateDetail 子表标签栏不纳入 | ✅ 用户确认 |
| D4 | 标签栏交互：无 DevTools 环境，采取**防御性修复**（透明滚动轨道 + 高度链加固 + label ellipsis/tooltip），异常由用户多分辨率眼验后再迭代 | ✅ 用户确认 |

## 4. 实施范围

### 修改
- `src/renderer/src/components/icd/RedundancyPeerTable.vue`：折叠切换（collapsed ref + chevron 图标 + 表格区 v-show + 标题行点击/hover）
- `src/renderer/src/components/icd/AsyncDetail.vue`：删铅笔按钮模板段、`IconRename` import、`toggleEditing`；`isEditing = ref(false)` → `ref(checkPermi(['icd:manage']))`
- `src/renderer/src/components/icd/TemplateDetail.vue`：同构改动
- `src/renderer/src/components/icd/message-detail.css`：删 `.rename-icon` / `.rename-icon.is-editing` 样式
- `src/renderer/src/components/layout/TabPanel.vue`：滚动条轨道透明、header 高度链加固、`.tab-label` ellipsis + max-width + `title`

### 新建 / 测试改动 / 禁区外
- 无 / 无 / 无

## 5. 关键行为契约

### 5.1 余度报文折叠
- `collapsed = ref(false)`（默认展开，不持久化）
- 标题行 `@click` 切换 + `cursor: pointer` + hover 变色；`+ 添加` 按钮 `@click.stop` 隔离
- 图标动作语义（同 task-01.7）：展开态显示「折叠」图标，收起态显示「展开」图标
- 表格区 `v-show="!collapsed"`（不销毁状态）；折叠时仅剩标题行；计数徽标常显

### 5.2 编辑态
- `const isEditing = ref(checkPermi(['icd:manage']))`（权限登录时快照进 token，会话内不变，无需响应式重算）
- 铅笔按钮、`toggleEditing`、`IconRename` import、`.rename-icon*` 样式全部移除
- 「退出编辑自动 commit + saveAll」链路随铅笔移除消失；保存回归保存按钮（`saveFields` = `commitActiveEditor()` + `saveAll()`）
- FieldTable 的 `watch(editable)` 退出 commit、切子 Tab / 搜索 / 离开页面前 commit 约束**全部保留不回退**
- 不动 FieldTable.vue 内部

### 5.3 标签栏
- 滚动条轨道 `background: transparent`（消常驻灰条观感）
- `.panel-header` 高度链加固，防子元素撑破
- `.tab-label` 加 `max-width`（常量，约 160px）+ 内容 ellipsis + 根元素 `title` 全名提示——标签永不换行、超长软截断有提示
- el-tabs 原生箭头维持隐藏（现方案）

## 6. 验证方案

| 层级 | 命令/方式 | 期望 |
|---|---|---|
| 静态 | `npm run lint` | 0 errors（改动文件 0 警告） |
| 构建 | `npm run build` | EXIT=0 |
| 模型 | `npm run test:icd` | 全绿 |
| 残留 | grep `IconRename` / `toggleEditing` / `rename-icon` | 零引用 |
| 眼验 | dev 清单 8 条（见下） | 全过（人工眼验） |

眼验清单：①余度报文默认展开、点击标题折叠/展开、图标正确；②折叠时仅剩标题行且计数可见；③铅笔图标消失（两处详情页）；④有权限用户打开即深字正常显示；⑤无权限用户灰字只读（如可模拟）；⑥编辑/保存按钮路径正常（改单元格→保存→刷新持久）；⑦标签栏 1920 宽 9 标签 / 窄窗口拖拽 / 单标签三种场景无截断、无异常空白条；⑧切块/切子 Tab 编辑草稿不丢（commit 链路未回退）

## 7. 风险

| 风险 | 处置 |
|---|---|
| 权限判定误改导致无权限用户可编辑 | D1 明确派生逻辑；眼验⑤专项 |
| 「退出自动保存」消失后用户误以为未保存 | 保存按钮路径保留且行为不变；issue 中已向用户说明 |
| TabPanel 为通用组件，改样式影响所有工作区 | 改动限于样式层；眼验覆盖 ICD/模板工作区标签 |
| 标签栏根因未 DevTools 实测，防御性修复可能不彻底 | D4 预期管理：眼验后按残留异常迭代 |

## 8. 待澄清项

- 无（D1~D4 已确认）

## 9. 实施后差异

- **实施范围新增 `StofDetail.vue`**（本快照 §4 未含）：实施时发现第三个详情页与 AsyncDetail/TemplateDetail 同构（铅笔按钮/toggleEditing/isEditing），已一并处理——三个详情页 + message-detail.css 共 4 文件
- **TabPanel 修复细节**（相对 §5.3）：nav-wrap 高度实际取 `calc(100% + 3px)`（滚动条占位让出不挤压 22px item）；`.tab-label` max-width 取 160px，文本包 `.tab-text`（ellipsis）+ 根元素 `:title` 全名
- 根因推导待 DevTools 实测验证（D4 预期管理）：用户眼验通过，当前多分辨率表现正常；如后续其他分辨率出现残留异常，从「nav-wrap 滚动条占位与 el-tabs 内部尺寸计算」方向继续排查
- 提交：前端 `2905abd`（6 文件：RedundancyPeerTable / AsyncDetail / TemplateDetail / StofDetail / message-detail.css / TabPanel）
