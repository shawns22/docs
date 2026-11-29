# fix-19 任务需求：ICD 项目树搜索框右侧增加小工具（展开 / 收起 / 关联当前文件）

立项日期：2026-11-29
过程稿：docs/Fixs/fix-19/
状态：🚧 已立项（D1~D3 已拍板，直接实施）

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
