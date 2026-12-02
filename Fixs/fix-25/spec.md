# fix-25 任务规格：规则工程树 project 节点展开箭头 + 定位开关语义修正

状态：**✅ 已闭环**（2026-12-01）

> 本文档为执行前快照，内容未随实施改动；实际落地与本文的差异见文末「§9 实施后差异」。

## 0a 上游依据
- `docs/Refs/01-飞参判读平台后端AI协作工作流程与标准-20261125.md` §2、§3、§4
- 用户本次反馈（两个问题，均附截图对比）：
  1. 规则列表的 project 节点，**第一次打开界面时左侧没有展开/收起标志**（对比两张截图：首屏无箭头，展开后有箭头）
  2. **定位功能选中和不选中没有任何区别**，灰底状态下切换模板，左边树也会自动跳转选中对应节点
- 用户口径确认：
  - 问题 1 走「CSS 强制显示箭头」方案（用户：按你的建议）
  - 问题 2 语义：**选中就定位，取消选中就不用再定位了**（严格语义，不动）
  - 定位开关的**默认状态是选中状态**
- 真实代码与 Element Plus 2.14 源码核对结论见 §2「出入」

## 0b 接手的前置问题
- 无前置问题。看板 §4.2 现有待修行为 fix-02 / fix-03 / fix-22，与本任务无重叠
- 与 fix-24（数据列表页视觉/字段调整）无文件重叠：fix-24 落在 `pages/task/TaskFileManagementPage.vue`，本任务落在 `pages/template/RuleProjectWorkspace.vue` + `pages/template/rule-project/RuleProjectTree.vue`

## 1. 任务目标

### 做什么

**问题 1：project 节点首次进入缺展开箭头**

`RuleProjectWorkspace.vue` 的 `treeData` 给每个 PROJECT 节点填 `children: projectTrees.value.get(project.id) || []`。工程子树是懒加载的，首屏 `projectTrees` 为空 ⇒ `children` 为空数组 ⇒ Element Plus 非 lazy 模式下按 `childNodes.length === 0` 判定为叶子节点 ⇒ 展开箭头被 EP 主题 CSS 隐藏（`.el-tree-node__expand-icon.is-leaf { visibility: hidden }`）。

目标：让 PROJECT 节点**无论子树是否已加载都显示展开箭头**，且点击箭头能正常展开（展开后触发子树加载）。

**问题 2：定位开关「取消选中后仍然跳转」**

规则工程树有两处会导致树跳转到当前激活模板对应的节点：

| 路径 | 位置 | 是否受跟随开关约束 |
|---|---|---|
| 路径 A | `RuleProjectTree.vue` 内 `watch(activeTemplateTab)` → `locateActiveTabNode()` | ✅ 受约束（`if (followSuspended.value) return`） |
| 路径 B | `RuleProjectWorkspace.vue` 内 `watch(activeTemplateTab)` → `selected.value = nodeIndex.get('TEMPLATE-' + id)` → 经 `:selected-key` 传给树 → 树内 `watch(props.selectedKey)` → `setCurrentKey(key)` | ❌ **不受约束** |

路径 B 无条件改写 `selected`，再由树的高亮同步触发跳转 —— 这就是「灰底状态下切换模板，左边树也会自动跳转选中对应节点」的机制。

目标：让「定位开关」成为**唯一的控制点**，取消选中后路径 A 与路径 B **都不再定位/跳转**，选中时两者都定位。

### 什么算成

- 首屏进入规则工程树，project 节点左侧可见展开箭头；点击箭头该工程能展开（子树按需加载）
- 定位开关默认**选中**（蓝底）
- 取消选中（灰底）后切换右侧模板标签，左侧树**不跳转、不选中、不滚动**
- 重新选中后，切标签恢复跟随定位
- `npm run lint` EXIT=0（0 error）、`npm run build` EXIT=0、人工眼验通过

### 本任务不碰

- 不改后端、不改业务逻辑、不改路由、不改雪花 ID
- 不改 EP 的 lazy 机制（问题 1 走 CSS 方案，不引入 `lazy` + `isLeaf` props）
- 不改问题 2 的默认状态（默认选中，保持现状）
- 不动 fix-24（数据列表页）已立项范围
- 不动 ICD 树（`ICDProjectTree.vue`）的同款跟随逻辑 —— 那是另一棵树、另一套面板，用户本次只反馈规则列表

### 1.3 任务分解（流程 → 步骤）

| 流程 | 名称 | 目标 | 产物 | 验收判据 | 对应 spec 章节 |
|---|---|---|---|---|---|
| F1 | project 节点箭头常显 | PROJECT 节点首屏即有展开箭头，点击可展开并按需加载子树 | `RuleProjectTree.vue` 样式改动 + 箭头点击接入加载 | 首屏可见箭头；点击后工程展开且子树加载 | §2、§4 |
| F2 | 定位开关收口 | 跟随状态提升为唯一控制点，取消选中后路径 A/B 均不定位 | `RuleProjectTree.vue` + `RuleProjectWorkspace.vue` 状态提升 + 守卫 | 灰底切标签树不动；蓝底切标签树跟随 | §2、§4 |
| F3 | 验证（紧邻提交之前集中执行） | lint + build 全绿 + 人工眼验 | 终端输出 + 眼验记录 | lint EXIT=0，build EXIT=0，眼验通过 | §6 |

## 2. 规格来源与出入

| 来源 | 仓库事实 | 本任务采用 |
|---|---|---|
| EP 树叶子判定 | `node_modules/element-plus/es/components/tree/src/model/node.mjs:257-258` —— 非 lazy 模式下 `this.isLeaf = !childNodes \|\| childNodes.length === 0` | 确认根因：空 children ⇒ 叶子 ⇒ 箭头隐藏 |
| EP 箭头隐藏 CSS | `node_modules/element-plus/theme-chalk/el-tree.css` —— `.el-tree-node__expand-icon.is-leaf{color:#0000;cursor:default;visibility:hidden}` | 需用 `:deep()` 覆盖 `visibility` |
| EP `expand()` 行为 | `node.mjs:214-235` —— `expand()` **不检查 isLeaf**，无 children 时也会置 `expanded = true` | 箭头强制显示后点击可展开，无需改 EP lazy 机制 |
| EP `handleExpandIconClick` | `tree-node.mjs:55` —— 箭头点击仅 `stop` 传播，事件继续到 EP 内部展开逻辑 | 展开行为交给 EP；**首次展开需由应用侧补加载子树** |
| 用户截图 | 首屏 project 节点无箭头；展开后有箭头 | 与「children 为空 ⇒ 判叶子」完全吻合 |
| 用户口径（问题 2） | 选中就定位，取消选中就不用再定位；默认选中 | 保持默认选中；取消选中后 A/B 双路径均不定位 |

**出入**：无。EP 源码核对结论与用户反馈现象一致，无文档与代码冲突。

## 3. 决策点（已确认）

| ID | 决策 | 备选 | 结果 |
|---|---|---|---|
| D1 | project 箭头方案 | A：改 EP lazy 机制 + `props.isLeaf`；B：CSS 强制显示 | **用户确认走 B（按建议）** —— A 需引入 `lazy` 并重构 `loadProjectTree` 整套懒加载，风险高 |
| D2 | 定位开关语义 | 严格「不动」/ 区分「自动定位」与「手动选中」 | **用户确认严格「不动」** —— 取消选中后树完全不动，含手动点击不触发定位路径 |
| D3 | 定位开关默认状态 | 初始选中 / 初始取消 | **用户确认默认选中** —— 保持现状 `followSuspended = false` |
| D4 | 跟随状态存放位置 | 留在 tree 组件 / 提升到 workspace | **提升到 workspace** —— 路径 B 在 workspace，状态必须同层才能统一守卫 |

## 4. 实施范围

### 新建

- `docs/Fixs/fix-25/spec.md`（本文件）
- `docs/Fixs/fix-25/tasks.md`

### 改动（前端仓 `frontend/flight-platform-frontend/`）

- `src/renderer/src/pages/template/rule-project/RuleProjectTree.vue`
  - F1：`:deep()` 覆盖 PROJECT 节点的展开箭头可见性
  - F1：箭头点击时触发子树加载（复用现有 `ensure-loaded` / 父组件 `loadProjectTree` 通道）
  - F2：`followSuspended` 改为受控（`props` + `emit`），状态由 workspace 持有
- `src/renderer/src/pages/template/RuleProjectWorkspace.vue`
  - F2：持有 `followSuspended` 唯一状态，向 tree 传 `v-model` 语义
  - F2：`watch(activeTemplateTab)` 内加守卫 `if (followSuspended.value) return`

### 测试改动

无（纯前端交互行为改动，项目无前端单测框架；用 lint + build + 人工眼验覆盖）

### 禁区外存量改动

工作树中已有他人在途改动，本任务**不得触碰**：

- `src/renderer/src/components/drawing/DrawingToolbar.vue`（用户自行调整工具栏高度）
- `src/renderer/src/pages/task/TaskFileManagementPage.vue`（用户自行改「机号」→「飞机号」）

## 5. 关键行为契约

### F1 展开箭头

1. PROJECT 节点首屏（子树未加载）即渲染展开箭头（不隐藏）
2. 点击箭头 ⇒ 该工程展开；**首次展开时若子树未加载，先加载子树再显示**
3. 子树加载失败不应导致箭头点击无响应（沿用现有 `loadProjectTree` 的错误处理）
4. 非 PROJECT 节点（TEMPLATE / FOLDER）的叶子判定不受影响 —— TEMPLATE 节点本来就该没有箭头

### F2 定位开关

1. 开关默认选中（`followSuspended = false`）
2. 选中态：切右侧模板标签 ⇒ 左侧树定位到该模板（展开父链 + 高亮 + 滚动可见）
3. 取消选中态：切右侧模板标签 ⇒ 左侧树**不动**（不跳转、不选中、不滚动、不展开）
4. 取消选中态下手动点击树节点 ⇒ 该节点正常选中（**点击本身是用户主动行为，不是"定位"**），但**不触发任何自动展开父链 / 滚动定位**
5. 重新选中 ⇒ 恢复跟随

> D2 的「严格不动」指**自动定位路径**不动；手动点击选中树节点属于用户直接操作，仍应生效（EP `el-tree` 自身的 `highlight-current` 与 `selectedKey` 同步不受本次改动影响）。

## 6. 验证方案

| 层级 | 做法 | 期望输出 |
|---|---|---|
| 编译 | `npm run lint`（前端仓根） | EXIT=0，0 error（存量 warning 需注明，不在本次改动文件内） |
| 构建 | `npm run build` | EXIT=0 |
| 实测 1 | 打开规则列表页，**首屏**观察工程节点 | 展开箭头可见 |
| 实测 2 | 点击工程节点箭头 | 工程展开，子树按需加载 |
| 实测 3 | 定位开关（默认蓝底）→ 切右侧模板标签 | 左侧树跟随定位 |
| 实测 4 | 点定位开关转灰 → 切右侧模板标签 | 左侧树**不动** |
| 实测 5 | 灰底态点回定位开关转蓝 → 切标签 | 恢复跟随定位 |

## 7. 风险

| 风险 | 处置 |
|---|---|
| F1 用 `:deep()` 覆盖 EP 箭头可见性，可能误伤 TEMPLATE 等真叶子节点的箭头 | 覆盖规则**限定在 PROJECT 行容器内**（用工程节点自身的 class 定位），不用全局 `.is-leaf` 覆盖；实施后需实测 TEMPLATE 节点无箭头 |
| F1 箭头可见但首屏 children 为空，点击可能展开为空 | 箭头点击需显式接入子树加载通道（`ensure-loaded`），不能只靠 EP 默认展开 |
| F2 跟随状态提升到 workspace，涉及父子组件通信，可能影响既有跟随行为 | 保持 prop 名与语义不变，只把「状态存放位置」上移；回归实测 3/4/5 三态 |
| F2 路径 B 守卫后，切标签时 `selected` 不再更新，可能影响右侧详情区渲染 | `selected` 在 workspace 里同时驱动右侧详情（`current` computed）；需核对切标签后右侧是否仍正常显示；若受影响，改为只跳过 `setCurrentKey` 而保留 `selected` 更新 |

## 8. 待澄清项

- 无（D1~D4 已由用户拍板）

## 9. 实施后差异

### 9.1 实施结果概览

前端提交：`de5d5bf`（仅 `RuleProjectWorkspace.vue` + `RuleProjectTree.vue` 两个文件）
验证：`npm run build` EXIT=0（26.17s）；`npm run lint` 7 errors 全为存量（stash 对比 HEAD 基线确认）；
用户人工眼验通过。

### 9.2 D1（箭头方案）—— 实施中修正

**spec 原定**：D1 = CSS 覆盖（`:deep()` 限定 PROJECT 行内覆盖 `.el-tree-node__expand-icon.is-leaf` 的 `visibility`）。

**实施中修正为**：工程子树随工程列表预载 —— `refresh()` 里先 `loadProjectTree` 再赋 `projects.value`。

**修正依据**（Element Plus 2.14 源码核实，三条）：

1. `tree-node.vue_vue_type_script_lang.mjs:114` —— `handleExpandIconClick` 首行 `if (props.node.isLeaf) return;`
   **叶子节点点箭头直接返回**。CSS 显示出的箭头是「看得见点不动」的假箭头，比不显示更糟。
2. `node.mjs:95-97` + `250-254` —— `props.isLeaf` 只在 `store.lazy === true && loaded !== true` 时生效；
   非 lazy 模式下 `isLeaf` **只**由 `childNodes.length` 决定（`node.mjs:257-258`），无法用 props 覆盖。
3. `node.mjs:177` —— `child = reactive(new Node(child))`，Node 是响应式的，但这不改变上述判定。

结论：要让箭头既可见又可点，project 节点必须**真的有 children**。

**代价**：首屏多发 N 个工程树请求（N = 工程数）。已核实 `loadProjectTree` 的 `projectTrees.has(projectId)` 早退
使 `onExpandAll` 不重复请求。若工程数很多导致首屏变慢，可改为按需预载（待用户提出再调整）。

### 9.3 D2/D4（守卫位置）—— 实施中修正

**spec 原定**：守卫加在 `RuleProjectWorkspace.vue` 的 `watch(activeTemplateTab)` 内（即路径 B）。

**实施中修正为**：守卫全部收口在 `RuleProjectTree.vue` 内，workspace 侧不改。

**修正依据**：核实发现切标签导致树跳转的路径有**三条**（原 spec 只识别两条，且归属层判断有误）：

| 路径 | 位置 | 判定 |
|---|---|---|
| A | tree 内 `watch(activeTemplateTab)` → `locateActiveTabNode()` | 原已有守卫 |
| B | tree 内 `watch(props.selectedKey)` → `setCurrentKey()` | **在 tree 侧**（原 spec 误归 workspace） |
| C | tree 内 `:current-node-key="selectedKey"` → EP `watch(currentNodeKey)` → `setCurrentNodeKey(shouldAutoExpandParent=true)` **连带展开父链** | **原 spec 完全未识别** |

对照 ICD 树（`ICDProjectTree.vue:751-760`）可佐证：它**没有** `:current-node-key` 绑定，只靠 `setCurrentKey` 手动控制，
故「跟随关闭」只需拦一处；规则树因多了该绑定，必须两处同拦。

且 `selected` 同时驱动右侧详情区（`RuleProjectWorkspace.vue:197` `current` computed、`200-205` `showTabPanel`），
在 workspace 侧拦 `selected` 会引发回归（spec 风险表 F2.4 预判的风险）。

**最终改法**（树组件内，与开关同层）：

- `treeCurrentKey` —— 跟随关闭时冻结在挂起那一刻的 key ⇒ 拦路径 C
- `watch(props.selectedKey)` 加守卫 ⇒ 拦路径 B
- `locateActiveTabNode` 原有守卫 ⇒ 拦路径 A
- workspace 侧 `watch(activeTemplateTab)` 不改，`selected` 照常更新

### 9.4 未采纳的替代方案

- **EP lazy 模式**（`:lazy` + `:load` + `props.isLeaf`）—— 需重构整套懒加载机制
  （`loadProjectTree` / `projectTrees` / `expandedKeys` / `ensure-loaded` / `onExpandAll` 全部要改），风险高，弃。
- **在 workspace 侧拦 `selected`** —— 会导致右侧详情区回归（见 9.3），弃。
- **手动点树节点也完全不动** —— 未采纳。用户口径是「取消选中就不用再定位」，
  手动点选属用户主动行为，EP 原生 `handleClick` → `setCurrentNodeKey` 仍会高亮（合理）。

### 9.5 与 spec 描述的其余差异

- spec §5 关键行为契约第 4 条「手动点击树节点仍能选中」—— 保持原样，EP 原生行为，未改。
- spec §7 风险表「F2.4 若右侧详情区异常则改为只跳过 setCurrentKey、保留 selected 更新」
  —— 实施时确认无需此降级：改为在树侧收口后，workspace 的 `selected` 全程照常更新，右侧不受影响。
