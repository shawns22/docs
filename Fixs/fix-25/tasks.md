# fix-25 任务清单：规则工程树 project 节点展开箭头 + 定位开关语义修正

> 状态：**✅ 已闭环**（2026-12-01）

## §0 开工前基线

- 看板 §4.2 新增 fix-25 行，状态：立项（承接：前端）
- 编号说明：fix-24 已被「数据列表页」任务占用（`docs/Fixs/fix-24/`，看板 §5），本任务取 **fix-25**
- 涉及文件：
  - `frontend/flight-platform-frontend/src/renderer/src/pages/template/rule-project/RuleProjectTree.vue`
  - `frontend/flight-platform-frontend/src/renderer/src/pages/template/RuleProjectWorkspace.vue`
- 上游依据：用户本次反馈的两张截图对比 + 三条口径确认（问题 1 走 CSS 方案 / 严格「不动」语义 / 默认选中）
- 工作树中 `DrawingToolbar.vue`、`TaskFileManagementPage.vue` 有他人在途改动，**本任务不得触碰**

## §1 流程 F1：project 节点展开箭头常显

| 步骤 | 内容 | → 期望 | 结果 |
|---|---|---|---|
| F1.1 | 复核 `RuleProjectWorkspace.vue` `treeData` 中 PROJECT 节点 `children` 首次为空数组，确认 EP 叶子判定路径 | 根因与 spec §2 一致 | ✅ 已完成 —— 根因确认：EP `node.mjs:257-258` 非 lazy 模式 `isLeaf = !childNodes \|\| childNodes.length === 0` |
| F1.2 | ~~在 `RuleProjectTree.vue` 样式中用 `:deep()` 覆盖 `.el-tree-node__expand-icon.is-leaf` 的 `visibility`~~ | 首屏 PROJECT 节点箭头可见；TEMPLATE 等真叶子节点**仍无箭头** | ⚠️ **方案在实施中修正**（见下），CSS 覆盖不可行 |
| F1.3 | ~~箭头点击接入子树加载~~ | 首屏点击箭头 → 工程展开且子树显示 | ✅ 已完成 —— **改为「工程子树随列表预载」**：`refresh()` 里先 `loadProjectTree` 再赋 `projects.value`，project 节点首屏即带真实 children，箭头由 EP 原生渲染与响应 |
| F1.4 | 复核「全部展开 / 全部收起」与 `expandedKeys` 逻辑未受影响 | 全部展开/收起行为不变 | ✅ 已完成 —— `loadProjectTree` 有 `projectTrees.has(projectId)` 早退（第 154 行），预载后 `onExpandAll` 的重复调用命中早退，不重复请求 |

### F1.2 方案修正的原因（核实 EP 2.14 源码后）

spec 原定 CSS 覆盖方案**在实施阶段被否决**，依据三条源码事实：

1. `node_modules/element-plus/es/components/tree/src/tree-node.vue_vue_type_script_lang.mjs:114`
   —— `handleExpandIconClick` 首行 `if (props.node.isLeaf) return;`
   **叶子节点点箭头直接返回**，CSS 显示出的箭头是「看得见点不动」的假箭头。
2. `node.mjs:257-258` —— 非 lazy 模式下 `isLeaf` 只由 `childNodes.length` 决定；
   `props.isLeaf` 仅在 `store.lazy === true && loaded !== true` 时生效（`node.mjs:95-97` + `250-254`），
   非 lazy 模式下**无法用 props 覆盖**。
3. `node.mjs:177` —— `child = reactive(new Node(child))`，Node 是响应式的，
   但这不改变「非 lazy 模式 isLeaf 只看 children 数量」的判定。

结论：要让箭头既可见又可点，project 节点必须**真的有 children** ⇒ 改为工程子树预载。

## §2 流程 F2：定位开关收口为唯一控制点

| 步骤 | 内容 | → 期望 | 结果 |
|---|---|---|---|
| F2.1 | 把 `followSuspended` 状态从 `RuleProjectTree.vue` 提升到 `RuleProjectWorkspace.vue`（tree 改受控 prop + emit） | 跟随状态单一来源，父子一致 | ✅ 已完成 —— workspace `const followSuspended = ref(false)`；tree 改 `props.followSuspended` + `emit('update:follow-suspended')` |
| F2.2 | ~~`RuleProjectWorkspace.vue` 的 `watch(activeTemplateTab)` 内加守卫~~ | 灰底态切标签 ⇒ 路径 B 不再改写 `selected` ⇒ 树不跳转 | ⚠️ **方案在实施中修正**（见下），守卫不在 workspace 侧 |
| F2.3 | 保留 tree 内路径 A 的既有守卫（`watch(activeTemplateTab)` → `locateActiveTabNode`） | 蓝底态跟随定位照常工作 | ✅ 已完成 —— 原守卫保留 |
| F2.4 | 核对 `selected` 不再更新是否影响右侧详情区渲染（`current` computed 依赖 `selected`） | 灰底态切标签后右侧详情区显示正常 | ✅ 已完成 —— **决定不拦 workspace 侧**：`selected` 同时驱动右侧详情区（`current` / `showTabPanel`），拦它会引发回归。改为在树组件内收口 |
| F2.5 | 核对 `toggleFollow()` 两分支行为 | 开关切换手感与用户口径一致 | ✅ 已完成 —— 取消选中：冻结 `frozenCurrentKey` + 清高亮；重新选中：emit + 立即定位一次 |
| F2.6 | 确认默认状态仍为选中（`followSuspended` 初始 `false`） | 首屏按钮蓝底 | ✅ 已完成 —— workspace `ref(false)`，tree `isFollowOn = !followSuspended` ⇒ 蓝底 |

### F2.2 方案修正的原因（核实 EP 2.14 源码后）

实施中核实发现：切标签导致树跳转的路径**有三条**，原 spec 只识别到两条，且其中一条的归属层判断有误。

| 路径 | 位置 | 原 spec 判断 | 实际 |
|---|---|---|---|
| A | tree 内 `watch(activeTemplateTab)` → `locateActiveTabNode()` | 有守卫 ✅ | 有守卫 ✅ |
| B | tree 内 `watch(props.selectedKey)` → `setCurrentKey()` | 在 workspace 侧 | **在 tree 侧**（原 spec 归到 workspace，误） |
| C | tree 内 `:current-node-key="selectedKey"` 绑定 → EP `watch(currentNodeKey)` → `setCurrentNodeKey`（`shouldAutoExpandParent=true`，**连带展开父链**） | 未识别 | **完全未识别的第三条路径**，且它直接绑定了 EP 的 prop，workspace 侧无从拦截 |

对照 ICD 树（`ICDProjectTree.vue`）可佐证：它**没有** `:current-node-key` 绑定，只靠 `setCurrentKey` 手动控制，
所以「跟随关闭」只需拦一处；规则树因多了 `:current-node-key` 绑定，必须两处同拦。

最终改法（全部收口在树组件内，与开关同层）：

- `treeCurrentKey` —— 跟随关闭时冻结在挂起那一刻的 key ⇒ 拦路径 C
- `watch(props.selectedKey)` 加守卫 `if (followSuspended.value) return` ⇒ 拦路径 B
- `locateActiveTabNode` 原有守卫 ⇒ 拦路径 A
- workspace 侧 `watch(activeTemplateTab)` **不改**（`selected` 照常更新，右侧详情区不受影响）

## §3 流程 F3：验证（紧邻提交之前集中执行）

| 步骤 | 内容 | → 期望 | 结果 |
|---|---|---|---|
| F3.1 | `npm run lint` | EXIT=0，0 error | ⚠️ **7 errors 全为存量**，非本次引入。已用 `git stash` 对比 HEAD 基线确认：`RuleProjectTree.vue` 的 `IconNew`/`IconExpand`/`IconCollapse` 三个 `no-undef` 在 HEAD 已存在（由 `621f3c3` 引入），另 4 个在 `treeContextMenu.js` / `TemplateConditionProperties.vue`。按 01 §13.5「报错文件 ∉ 自己 spec §4 范围 → 不修」处理。本次改的两个文件**无新增 error** |
| F3.2 | `npm run build` | EXIT=0 | ✅ 已完成 —— EXIT=0（26.17s） |
| F3.3 | 人工眼验：首屏 project 节点箭头可见、点击展开并加载子树 | 与 F1 判据一致 | ✅ 已完成（用户验证） |
| F3.4 | 人工眼验：定位开关默认蓝底；切标签树跟随；转灰后切标签树**不动**；转蓝恢复跟随 | 与 F2 判据一致 | ✅ 已完成（用户验证） |

## §未完成/移交项

| 项 | 原因 | 移交给 | 看板编号 |
| — | — | — | — |

## §决策记录

| ID | 决策 | 备选 | 结果 |
|---|---|---|---|
| D1 | project 箭头方案 | A：EP lazy 机制 + `props.isLeaf`；B：`:deep()` 覆盖箭头可见性 | 用户确认 B（按建议）→ **实施中经源码核实否决 B**（EP 对叶子节点点箭头直接 return，且非 lazy 模式 `isLeaf` 不可用 props 覆盖），改为「工程子树随列表预载」 |
| D2 | 定位开关「取消选中」语义 | 严格「不动」/ 区分自动定位与手动选中 | 用户确认严格「不动」 |
| D3 | 定位开关默认状态 | 初始选中 / 初始取消 | 用户确认默认选中（维持现状） |
| D4 | 跟随状态存放位置 | 留在 tree / 提升到 workspace | 提升到 workspace —— 三条跳转路径中有两条在 tree 侧、一条经 `:selected-key` 由 workspace 传入，状态必须与开关同层才能统一守卫 |

## §关键证据

- `RuleProjectWorkspace.vue`（改前 82-90）：`treeData` 中 `children: projectTrees.value.get(project.id) || []`，首屏为空数组
- EP `node.mjs:257-258`：非 lazy 模式 `this.isLeaf = !childNodes || childNodes.length === 0`
- EP `node.mjs:95-97` + `250-254`：`props.isLeaf` 仅 lazy 模式生效
- EP `tree-node.vue_vue_type_script_lang.mjs:114`：`handleExpandIconClick` 首行 `if (props.node.isLeaf) return;`
- EP `el-tree.css`：`.el-tree-node__expand-icon.is-leaf{color:#0000;cursor:default;visibility:hidden}`
- EP `node.mjs:177`：`child = reactive(new Node(child))`
- EP `tree-store.mjs:252-259`：`setCurrentNodeKey(key, shouldAutoExpandParent=true)` → `currentNode.parent?.expand(null, true)`
- EP `tree-node.vue_vue_type_script_lang.mjs:94-101`：原生点击 → `setCurrentNodeKey` ⇒ 用户手动点选仍会高亮（不受跟随开关影响）
- `RuleProjectTree.vue:313`（改前）：`:current-node-key="selectedKey"` —— 路径 C
- `RuleProjectTree.vue:76-79`（改前）：`watch(() => props.selectedKey)` → `setCurrentKey` —— 路径 B
- `RuleProjectTree.vue:190-193`（改前）：`watch(activeTemplateTab)` → `locateActiveTabNode`，**已有** `if (followSuspended.value) return` —— 路径 A
- `RuleProjectWorkspace.vue:331-335`（改前）：`watch(activeTemplateTab)` 无条件改写 `selected`
- `RuleProjectWorkspace.vue:197` / `200-205`：`current` computed 与 `showTabPanel` 依赖 `selected` ⇒ 拦 workspace 侧会引发右侧回归
- `ICDProjectTree.vue:751-760`（对照）：无 `:current-node-key` 绑定，只靠 `setCurrentKey` 手动控制
- `RuleProjectWorkspace.vue:154`：`loadProjectTree` 的 `projectTrees.has(projectId)` 早退 ⇒ 预载后 `onExpandAll` 不重复请求

## §实施记录

- 2026-12-01：立项。用户反馈两个问题（project 节点首屏缺展开箭头 / 定位开关灰底仍跳转），核实 EP 2.14 源码确认根因，D1~D4 拍板，spec/tasks 落地
- 2026-12-01：编号说明 —— fix-24 已被「数据列表页」任务占用，本任务顺延为 fix-25
- 2026-12-01：实施中经 EP 源码核实修正 F1.2 / F2.2 两处方案（详见对应小节）
- 2026-12-01：前端提交 `de5d5bf`（仅 `RuleProjectWorkspace.vue` + `RuleProjectTree.vue` 两个文件）
- 2026-12-01：验证 —— build EXIT=0（26.17s）；lint 7 errors 均存量（stash 对比 HEAD 基线确认）；用户人工眼验通过
- 2026-12-01：闭环，docs 回填 + 看板归档
