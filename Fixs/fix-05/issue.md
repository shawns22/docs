# fix-05 任务需求：添加互为余度报文弹窗可调节宽度 + 底部按钮一行 + 高度随数据调整

立项日期：2026-11-27
过程稿：docs/Fixs/fix-05/
状态：🚧 执行中（issue/spec/tasks 已落地，待开发）

## 问题现状

| 维度 | 现状 | 证据 |
|---|---|---|
| 弹窗宽度 | `el-dialog` 固定 `width="720px"`，不可拖拽调整 | `RedundancyPeerMultiAddDialog.vue:145` |
| 弹窗高度 | `multi-add-body height: 56vh`，min-height 300px，固定视口比例，不随数据量调整 | 同上 `:230-237` |
| 底部按钮 | `el-dialog` 默认 footer，取消 / 添加 两个按钮紧挨在右侧，且 `footer-tip` 用 `float: left` 与按钮同行 | 同上 `:211-225`、`:276-281` |

用户反馈（2026-11-27）：
1. 弹窗宽度应可拖拽调整；
2. 底部「取消」与「添加」按钮应放在同一行、右下方，中间留一点间距；
3. 默认高度应根据已查出的候选数据数量调整（数据少则更矮、数据多则更高，有上下限）。

## 代码事实（已核实）

- 组件：`frontend/flight-platform-frontend/src/renderer/src/components/icd/RedundancyPeerMultiAddDialog.vue`
- 候选数据接口：`getRedundancyPeerCandidates(blockId)` → `GET /icd/block/{id}/redundancy-peer-candidates`（`api/icd/icdApi.js:131`）
- 每次打开弹窗都会重新拉候选列表（`:66-73` `watch(modelValue)`）
- 表格用 `el-table` + `filteredCandidates`（按报文名搜索过滤），`row-key="blockId"`，多选 `selectedRows`
- 提交：`addRedundancyPeers(blockId, peerBlockIds)` → `POST /icd/block/{id}/redundancy-peers`

## 实施范围（仅此文件）

- 模板：`el-dialog` 去固定 `width="720px"`，改为可拖拽宽度（绑定 `:width="dialogWidth"`）；底部按钮改为同一行右对齐、中间间距；移除 `footer-tip` 的 `float: left`，改为 flex 右侧区域
- script：新增 `dialogWidth`（记忆/默认）、`dialogHeight`（根据 `filteredCandidates.length` 计算，带上下限）、拖拽鼠标事件（右侧边缘热区）
- style：调整 `.multi-add-body` 高度逻辑、`::-webkit-scrollbar`、footer 按钮间距

## 不做

- 不改 `getRedundancyPeerCandidates` 接口及后端
- 不改搜索过滤逻辑
- 不改提交/成功提示逻辑
- 不碰其他余度相关弹窗（RedundancyPeerPairDialog / VariableGroupManageDialog / RedundancyGroupMembersDialog）

## 验收标准

- [ ] 弹窗右侧边缘可拖拽调整宽度，有合理上下限（如 640–1200px）
- [ ] 底部「取消」与「添加」按钮同一行、右对齐、中间有间距
- [ ] 打开时高度根据候选数据条数自适应（数据少更矮、多更高，在上下限内）
- [ ] `npm run lint` 0 errors、`npm run build` EXIT=0
- [ ] 人工眼验通过

## 编号说明

用户原请「立项 fix-02」，但 `fix-02` 已被看板 §4.2 占用（应用用户数据目录问题，来自 task-01.1，状态待承接）。按看板「不删除任何编号行」的铁律，本改动改用 `fix-05`。

## 关联

- 看板：`docs/TASK-BOARD.md` §4.2 问题登记（fix-05 行）
- 组件：`components/icd/RedundancyPeerMultiAddDialog.vue`
