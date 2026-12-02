# fix-25 任务清单：规则工程树 project 节点展开箭头 + 定位开关语义修正

> 状态：**🟡 执行中**（2026-12-01）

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
| F1.1 | 复核 `RuleProjectWorkspace.vue` `treeData` 中 PROJECT 节点 `children` 首次为空数组，确认 EP 叶子判定路径 | 根因与 spec §2 一致 | ⬜ 待实施 |
| F1.2 | 在 `RuleProjectTree.vue` 样式中用 `:deep()` 限定在 PROJECT 行容器内覆盖 `.el-tree-node__expand-icon.is-leaf` 的 `visibility` | 首屏 PROJECT 节点箭头可见；TEMPLATE 等真叶子节点**仍无箭头** | ⬜ 待实施 |
| F1.3 | 箭头点击接入子树加载：PROJECT 节点首屏 children 为空，点击时先加载工程树再展开（复用现有 `ensure-loaded` / `loadProjectTree` 通道） | 首屏点击箭头 → 工程展开且子树显示 | ⬜ 待实施 |
| F1.4 | 复核「全部展开 / 全部收起」与 `expandedKeys` 逻辑未受影响（`onExpandAll` 已先加载全部工程树再展开） | 全部展开/收起行为不变 | ⬜ 待实施 |

## §2 流程 F2：定位开关收口为唯一控制点

| 步骤 | 内容 | → 期望 | 结果 |
|---|---|---|---|
| F2.1 | 把 `followSuspended` 状态从 `RuleProjectTree.vue` 提升到 `RuleProjectWorkspace.vue`（tree 改受控 prop + emit） | 跟随状态单一来源，父子一致 | ⬜ 待实施 |
| F2.2 | `RuleProjectWorkspace.vue` 的 `watch(activeTemplateTab)` 内加守卫 `if (followSuspended.value) return` | 灰底态切标签 ⇒ 路径 B 不再改写 `selected` ⇒ 树不跳转 | ⬜ 待实施 |
| F2.3 | 保留 tree 内路径 A 的既有守卫（`watch(activeTemplateTab)` → `locateActiveTabNode`） | 蓝底态跟随定位照常工作 | ⬜ 待实施 |
| F2.4 | 核对 `selected` 不再更新是否影响右侧详情区渲染（`current` computed 依赖 `selected`） | 灰底态切标签后右侧详情区显示正常；若异常则改为只跳过 `setCurrentKey`、保留 `selected` 更新 | ⬜ 待实施 |
| F2.5 | 核对 `toggleFollow()` 两分支行为：取消选中时清树高亮、重新选中时立即定位一次 | 开关切换手感与用户口径一致 | ⬜ 待实施 |
| F2.6 | 确认默认状态仍为选中（`followSuspended` 初始 `false`） | 首屏按钮蓝底 | ⬜ 待实施 |

## §3 流程 F3：验证（紧邻提交之前集中执行）

| 步骤 | 内容 | → 期望 | 结果 |
|---|---|---|---|
| F3.1 | `npm run lint` | EXIT=0，0 error（存量 warning 需注明来源，不在本次改动文件内） | ⬜ 待实施 |
| F3.2 | `npm run build` | EXIT=0 | ⬜ 待实施 |
| F3.3 | 人工眼验：首屏 project 节点箭头可见、点击展开并加载子树 | 与 F1 判据一致 | ⬜ 待实施 |
| F3.4 | 人工眼验：定位开关默认蓝底；切标签树跟随；转灰后切标签树**不动**；转蓝恢复跟随 | 与 F2 判据一致 | ⬜ 待实施 |

## §未完成/移交项

| 项 | 原因 | 移交给 | 看板编号 |
| — | — | — | — |

## §决策记录

| ID | 决策 | 备选 | 结果 |
|---|---|---|---|
| D1 | project 箭头走 CSS 强制显示 | A：EP lazy 机制 + `props.isLeaf`；B：`:deep()` 覆盖 | 用户确认 B（按建议）：A 需重构整套懒加载，风险高 |
| D2 | 定位开关「取消选中」语义 | 严格「不动」/ 区分自动定位与手动选中 | 用户确认严格「不动」 |
| D3 | 定位开关默认状态 | 初始选中 / 初始取消 | 用户确认默认选中（维持现状） |
| D4 | 跟随状态存放位置 | 留在 tree / 提升到 workspace | 提升到 workspace —— 路径 B 在 workspace，状态必须同层才能统一守卫 |

## §关键证据

- `RuleProjectWorkspace.vue:82-90`：`treeData` 中 `children: projectTrees.value.get(project.id) || []`，首屏为空数组
- `RuleProjectWorkspace.vue:331-335`：`watch(activeTemplateTab)` 无条件 `selected.value = nodeIndex.value.get('TEMPLATE-' + id)` —— **路径 B，无跟随守卫**
- `RuleProjectTree.vue:76-79`：`watch(() => props.selectedKey)` → `setCurrentKey(key)` —— 路径 B 的下游执行点
- `RuleProjectTree.vue:179-182`：路径 A 的 `watch(activeTemplateTab)`，**已有** `if (followSuspended.value) return` 守卫
- `RuleProjectTree.vue:168-176`：`toggleFollow()` —— 取消选中走 `setCurrentKey(null)`；重新选中走 `locateActiveTabNode({silent:false})`
- `RuleProjectTree.vue:117`：`isFollowOn = computed(() => !followSuspended.value)`；`:266-285` 按钮 `:class="{ 'is-active': isFollowOn }"`
- EP `node.mjs:257-258`：非 lazy 模式 `this.isLeaf = !childNodes || childNodes.length === 0`
- EP `el-tree.css`：`.el-tree-node__expand-icon.is-leaf{color:#0000;cursor:default;visibility:hidden}`
- EP `node.mjs:214-235`：`expand()` 不检查 isLeaf —— 箭头强制显示后点击可展开
- EP `tree-node.mjs:55`：箭头点击 `handleExpandIconClick` 仅 `stop` 传播，展开交给 EP 内部逻辑

## §实施记录

- 2026-12-01：立项。用户反馈两个问题（project 节点首屏缺展开箭头 / 定位开关灰底仍跳转），已核实根因与 EP 源码行为，D1~D4 拍板完毕，spec/tasks 已落地
- 2026-12-01：编号说明 —— fix-24 已被「数据列表页」任务占用，本任务顺延为 fix-25
