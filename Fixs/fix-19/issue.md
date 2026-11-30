# fix-19 任务需求：ICD 项目树搜索框右侧增加小工具（展开 / 收起 / 关联当前文件）

立项日期：2026-11-29
过程稿：docs/Fixs/fix-19/
状态：✅ 已闭环（2026-11-30 用户眼验确认；前端 0d859d3 + 46628a9 + 833fe24。首轮实现 9f7ad32 曾悬空未入分支历史，0d859d3 将功能与根因修复一并入库；根因=测试数据 id 冲突致 el-tree nodesMap 覆盖顶层机型节点，详见文末「二次修复」；第 4 轮定位改跟随开关、第 5 轮恢复纯图标 + tooltip 三名称）

## 需求原文（用户 2026-11-29，配 ICD 左树搜索框截图 + 图标参考图）

> 这个搜索框右边可以增加几个小工具，比如展开、收起、以及关联当前文件和隐藏等，有疑惑的可以问我，图标可以参考这个，关联文件的图标可以自己设计。
> （图标参考图：细线风格四枚——上下双箭头 / 相向双箭头 / 竖点 / 横线）
> （追加）图标可以参考这个，上次忘记发你了。

## 决策记录（用户 2026-11-29 拍板）

| ID | 决策 | 结果 |
|---|---|---|
| D1 | 工具集合：**展开 / 收起 / 关联当前文件** 三枚——「隐藏」经确认**去除**（用户：「去除这个收起吧，感觉没必要」） | ✅ |
| D2 | 关联口径：**跟随主面板当前激活详情标签**——报文详情（data.blockId）→ 树中对应 Block 节点；余度管理（data.versionId）→ 版本节点；无对应节点的标签按钮置灰 | ✅ |
| D3 | 图标：细线 SVG 风格参考用户图（展开=上下外扩双箭头、收起=上下内收双箭头）；关联当前文件图标自设计为**定位十字准星**（圆环+中心点+四刻度）；尺寸 14px、悬停高亮，与树整体风格一致 | ✅ 方案冻结 |
| D6 | 眼验反馈第 3 轮（2026-11-29）：① 收起语义纠正——「只显示机型这一级/节点」= 机型节点本身也折叠（上一轮误做成机型层保持展开，机型行下仍挂版本行）；② 展开失效根因——el-tree `default-expanded-keys` 差量 watcher 对已渲染节点不生效，收起后点展开无反应 ⇒ 展开改为显式遍历 `node.expand()`（与收起对偶，不再依赖 watcher） | ✅ 已实施 |
| D5 | 眼验反馈第 2 轮（2026-11-29）：① **关联按钮=选中/取消切换**——树已选中激活标签的目标节点（或处于挂起态）时再点 → 取消选中并挂起自动跟随（按钮灭）；否则解除挂起定位选中（按钮亮）；② **收起挂起自动跟随**——点「收起」后即使处于定位态，切标签/树刷新也不会把树重新展开定位；③ 引入 `currentSelectedId`（与 el-tree 高亮同步，手动点树也更新）与 `followSuspended` 两状态，生效态判定改为「未挂起且选中=激活标签目标」 | ✅ 已实施 |
| D4 | 眼验反馈第 1 轮（2026-11-29）：① **收起口径改为只保留机型层**（版本/报文层级全部收起）；② 关联按钮**生效态视觉**——当前激活标签带可定位节点时常亮蓝底蓝标；③ **定位自动化**——右侧编辑器激活标签变化（切换/关闭回退）时左侧树自动跟随选中，无目标清除树选中；衍生场景全覆盖：树刷新后重定位、搜索过滤先还原完整树、手动点按钮节点缺失给提示（自动跟随时静默）、定位只展开父链不全量展开 | ✅ 已实施 |

## 现状快照（已核实 2026-11-29）

| 维度 | 现状 | 证据 |
|---|---|---|
| 搜索框 | `.tree-header` 内单个 el-input（flex space-between 已具备） | `ICDProjectTree.vue:614-620,680-686` |
| 展开/收起 | `handleExpandAll` / `handleCollapseAll` 已存在（右键菜单在用），按钮直接复用 | `:214-228` |
| 定位可行性 | 主面板标签 `data.blockId` / `data.versionId` 与树节点 `id` 同源（openMessageDetail/openVersionDetail 写入） | `:544-575` |
| 高亮机制 | el-tree `highlight-current` + `setCurrentKey`；展开集合 `userExpandedKeys` + `expandedKeys` 既有机制可复用 | `:70-110,214-220` |

## 改动清单（单文件 `ICDProjectTree.vue`）

1. `.tree-header`：el-input 加 `flex: 1` + 右侧 `.tree-tools`（3 枚 20×20 图标按钮，SVG 内联 14px 细线）
2. 展开/收起按钮 → `handleExpandAll` / `handleCollapseAll`（零新逻辑）
3. 关联按钮 → `locateActiveTabNode()`：取激活标签 blockId/versionId → 树中 getNode → 展开父链（userExpandedKeys 逐级加入）→ `setCurrentKey` 高亮 → `scrollIntoView` 滚动到可见；`hasLocateTarget` 为 false 时置灰
4. 树节点默认插槽加 `:data-node-id`，供滚动定位查询

## 验收标准

- [ ] 搜索框右侧出现三枚图标按钮，风格与树一致（细线、悬停高亮）
- [ ] 展开/收起与右键菜单同名功能行为一致
- [ ] 打开某报文详情标签并激活 → 点关联 → 树展开父链、该 Block 节点高亮并滚动到可见
- [ ] 激活标签无对应节点（如空面板/工具页）时关联按钮置灰
- [ ] 搜索过滤仍正常（按钮不影响 filter）
- [ ] lint/build EXIT=0 + 眼验通过

## 关联

- 看板：`docs/TASK-BOARD.md` §4.2 fix-19 行
- 界面归属：ICD 工作区左侧项目树（`ICDProjectTree.vue`）

## 二次修复（2026-11-30）：展开/收起"一直不生效"根因排查与修复

### 现象

用户实测（dev 模式）三个小工具"一直不生效"：点展开树纹丝不动、收起无效、关联按钮偶尔"突然全展开"。9f7ad32 的实现（展开/收起直接遍历 `store.nodesMap` 改 `node.expanded`）机制上是对的（Element Plus 2.14.7 的 Node 实例经 `reactive()` 包装，直接赋值可触发渲染），但 CDP 连入真实窗口取证显示：store 状态已变、DOM 冻结，直到某个强触发（setCurrentKey）才一次性刷新。

### 根因（CDP 9222 连入真实窗口取证实锤）

**测试数据 id 冲突 → node-key 覆盖 → 顶层机型节点从 nodesMap 丢失**：

- 数据里机型1 与其下版本 V1 的 id 相同（均为 `"1001"`）
- el-tree 的 `nodesMap` 以 node-key 为索引，同名 key 后注册覆盖先注册：`nodesMap["1001"]` 最终指向 V1，机型1 不在索引中（nodesMap 仅 10 项，树实际 11 节点）
- 按 nodesMap 遍历的展开/收起永远碰不到机型1（顶层收起/展开的开关）→ 顶层机型行不变、子树整棵不可见 → 观感"展开/收起不生效"
- 关联按钮"偶尔像好了"：`setCurrentKey` 沿 parent 链级联展开（`expand(null, true)`）恰好点亮机型1，随后收起又失效
- 右键菜单的展开/收起（b41a510 旧实现走 `store._getAllNodes()`）内部同样基于 nodesMap，同病

排查中排除的两个假象：① Element Plus 渲染同步链固有延迟（reactive → ElTreeNode 内部 watch → 内层 nextTick → 本地 expanded ref → render → CollapseTransition 动画约 300ms），观测等待不足会造成"数据与界面分裂"的错觉；② 多探针并发点击会交叉打断动画造成 transition class 残留。

### 修复（ICDProjectTree.vue 单文件，前端 0d859d3）

1. 新增 `walkStoreNodes`：递归遍历 `store.root.childNodes`（渲染树，与组件持有的节点永远同步），`handleExpandAll`/`handleCollapseAll` 改为经它改 `node.expanded`，不再依赖 nodesMap——天然免疫 node-key 冲突
2. `fetchTree` 加重复 id 检测：发现冲突即 `console.error('[ICDProjectTree] 树节点 id 重复')` 提示

### 验证

- CDP（9222 remote debugging）真实窗口回归 S0~S8：展开=全展开（visRows 11）、收起=只剩机型行（visRows 1）、反复切换稳定、关联=选中/取消切换（D5）、挂起/解除挂起、定位 cur=2005，全部通过
- 逐帧采样确认展开/收起的 CollapseTransition 动画完整走完（enter-from→enter-to→清理；leave→display:none）
- 前端 lint 0 errors、build EXIT=0；诊断探针档案存 `scripts/`（cdp-probe.mjs + probe1~12）

### 数据侧待办

- 测试库需修正重复 id（机型1 与 V1 均为 "1001"，建议后端造数改为唯一）；生产环境雪花 ID 不会冲突

## 第 4 轮修订（2026-11-30，眼验通过后，前端 46628a9）

1. 三小工具加文字标签：「展开」「收起」「定位」（图标+12px 文字，按钮改自适应内边距）
2. 「定位」从「选中/取消切换」改为**跟随开关**：
   - 移除 `:disabled="!hasLocateTarget"`，右侧无打开文件时也可点击，随时切换
   - 生效态由 `isActiveLocate`（选中===目标）改为 `isFollowOn`（`!followSuspended`）：跟随开启时常亮
   - 点击：开启→关闭（挂起并清除树高亮）；关闭→开启（解除挂起，有目标则立即定位）
   - 与展开/收起的既有联动保留（收起→自动关闭跟随，展开→恢复跟随）
3. 验证：CDP 回归（文字/常开可点/开关两态/开启自动定位 cur=2001）+ lint 0 errors + build EXIT=0；无文件场景实机眼验由用户执行

## 第 5 轮修订（2026-11-30，前端 833fe24）

用户澄清第 4 轮需求：文字是**悬浮提示**而非常驻标签。回滚文字标签恢复纯图标，tooltip 固定为「全部展开」「全部收起」「定位」；定位跟随开关行为不变（is-active 常亮保留）。CDP 确认 title 三值与无标签态，lint/build EXIT=0。
