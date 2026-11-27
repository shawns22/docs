# fix-05 任务规格：添加互为余度报文弹窗可调节宽度 + 底部按钮一行 + 高度随数据调整

状态：**✅ 已闭环**（2026-11-27，前端提交 7b390cc；实施后差异见 §9）

> 本文档为执行前快照，内容未随实施改动；实际落地与本文的差异见文末「§9 实施后差异」。

## 0a 上游依据

- `docs/Refs/01-飞参判读平台后端AI协作工作流程与标准-20261125.md`：§3.3 动手前先判定（真的要改代码吗）、§3.4 spec 模板、§5/§6 验证标准（代码为准）
- `docs/Refs/03-flight-platform-frontend-项目结构分析报告-20261125.md`：§11 验证命令（`npm run lint` / `npm run build`）、§9 非明显坑
- 看板 `docs/TASK-BOARD.md` §4.2：fix-02 已被占用（应用用户数据目录问题，待承接），本改动改用 fix-05
- 代码事实（均已核实，2026-11-27）：
  - `components/icd/RedundancyPeerMultiAddDialog.vue:145`：`el-dialog` 固定 `width="720px"`，`top="10vh"`
  - 同文件 `:230-237`：`.multi-add-body height: 56vh; min-height: 300px`，固定视口比例高度
  - 同文件 `:211-225`：footer 内 `footer-tip` 浮动左侧，取消 / 添加 按钮紧挨右侧
  - `api/icd/icdApi.js:131`：`getRedundancyPeerCandidates(id)` → `GET /icd/block/{id}/redundancy-peer-candidates`

## 0b 接手的前置问题

| 看板项 | 判定 | 理由 |
|---|---|---|
| fix-02 | 不认领 | 已被 task-01.1 的应用数据目录问题占用，状态待承接，与本 fix 无关；本 fix 改用 fix-05 |

## 1. 任务目标

### 做什么

1. **弹窗宽度可拖拽调整**：右侧边缘拖拽热区，宽度上下限（默认 720px，范围 640–1200px），不超视口。
2. **底部按钮同一行右对齐**：「取消」与「添加」按钮同一行、位于右下方、中间留一点间距；移除 `footer-tip` 的左浮动，提示语整体右侧布局或保留在左侧不与按钮抢位。
3. **默认高度随数据数量调整**：打开时根据候选数据条数计算弹窗/表格高度，数据少则更矮、数据多则更高，设上下限（如最小 400px、最大 700px），无数据时保持最小高度。

### 什么算成

- 右侧边缘可拖拽改宽，上下限生效（人工眼验）
- 底部「取消」与「添加」同一行右对齐、中间有间距（人工眼验）
- 打开弹窗时高度随 `filteredCandidates.length` 自适应，在上下限内（人工眼验）
- `npm run lint` 0 errors、`npm run build` EXIT=0
- 人工眼验通过（改 UI 行为，必须逐条眼验）

### 本任务不碰什么

- `getRedundancyPeerCandidates` 接口及后端
- 搜索过滤、提交、成功提示逻辑
- 其他余度相关弹窗（RedundancyPeerPairDialog / VariableGroupManageDialog / RedundancyGroupMembersDialog）

## 1.3 任务分解（单流程）

| 流程 | 名称 | 目标 | 产物 | 验收判据 | 对应 spec 章节 |
|---|---|---|---|---|---|
| F1 | 弹窗 UI 改造 | 宽度可拖拽、底部按钮同一行右对齐、高度随数据调整 | `RedundancyPeerMultiAddDialog.vue` 模板 + script + style | lint/build 全绿；人工眼验 3 条通过 | §5、§6 |
| F2 | 验证与登记 | lint/build、人工眼验、看板 §4.2 fix-05 登记 | commit hash | 看板 fix-05 行当场补齐 | §6、§8 |

## 2. 规格来源与出入

| 来源 | 原文 | 仓库事实 | 本任务采用 |
|---|---|---|---|
| 用户 2026-11-27 需求 | 可调节宽度；添加/取消一行右下方中间间隔；默认高度按数据数量调整 | 弹窗固定 720px / 56vh / 按钮紧挨 | 按 D1~D3 决策落地 |

## 3. 决策点（已确认）

| ID | 决策 | 备选 | 结果 |
|---|---|---|---|
| D1 | 宽度默认 720px，可拖拽范围 640–1200px，右侧边缘 6px 热区 | 全边拖拽 / 无上下限 | 实施细节 |
| D2 | 底部按钮同一行右对齐，「取消」|「添加」中间 12px 间距 | 按钮分两行 / 左对齐 | 用户明确「一行、右下方、中间稍微间隔」 |
| D3 | 高度按 `filteredCandidates.length` 计算：每行约 34px + 固定头部/页脚，范围 400–700px，无数据时 400px | 固定 56vh / 完全由表格撑开 | 用户要求「根据数据数量调整」 |
| D4 | 编号 fix-05（fix-02 已被占用） | fix-02 | 看板铁律不得占用已有编号 |

## 3.1 领取时变更（2026-11-27，用户反馈 + 工作区半成品现状）

| ID | 变更 | 结果 |
|---|---|---|
| D1-变更 | 工作区已有半成品实现（宽/高/角三热区拖拽 + dialogWidth/dialogHeight 状态），接手完成而非重写；**修正 TS 语法错误**：`ref<'width'...>` 泛型在纯 JS 项目非法 | 修正为 `ref(null)` |
| D3-变更 | 最小高度上调：`DIALOG_HEIGHT_MIN` 400 → **480**（用户反馈「最小高度太小」） | 480，上限 700 不变 |
| D5-新增 | **高度可拖拽**（用户「上下左右都能拖」）：底缘热区（高）、右缘热区（宽）、右下角热区（宽+高），拖拽范围 480–700 且不超视口 90% | 采纳 |
| D6-新增 | footer 提示文字显式 **`text-align: left`**（截图显示换行居中，Element footer 默认对齐继承干扰） | 采纳 |
| D7-新增 | 「添加（N）」按钮**缩窄**：减水平 padding（15px → 10px），与取消按钮同高 | 采纳 |
| D8-新增 | **高度自适应链修复**：dialog 根 `display:flex; flex-direction:column` + `.el-dialog__body { flex:1; overflow:hidden }`（非 scoped 样式块，append-to-body 下 scoped 打不中 EP 内部元素），否则根 height 不传导到表格区 | 采纳 |
| D9-新增 | **高度重算时机**：`loadCandidates` 成功后 + `filteredCandidates` 变化（搜索过滤）时重算（拖拽进行中除外）；重开弹窗重置 | 采纳 |

## 4. 实施范围

### 修改

- `frontend/flight-platform-frontend/src/renderer/src/components/icd/RedundancyPeerMultiAddDialog.vue`：
  1. script：新增 `dialogWidth`（默认 720，可拖拽，范围 640–1200）、`dialogHeight`（按 `filteredCandidates.length` 计算，范围 400–700）、拖拽鼠标事件（`mousedown`/`mousemove`/`mouseup` 绑定 document）
  2. template：`el-dialog` `:width="dialogWidth"`、`:height="dialogHeight"`，去固定 `width="720px"`；footer 改为 flex 容器，`footer-tip` 不再浮动，取消/添加按钮右对齐中间间距；表格容器高度随 `dialogHeight` 自适应
  3. style：拖拽光标、`.multi-add-body` 高度逻辑、footer 按钮间距、表格内滚动条

### 测试改动

- 无（该组件无单测覆盖；按 lint + build + 人工眼验）

### 禁区外存量改动

- 无

## 5. 关键行为契约

- 常量：`DIALOG_DEFAULT_WIDTH = 720`，`DIALOG_WIDTH_MIN = 640`，`DIALOG_WIDTH_MAX = 1200`；`DIALOG_HEIGHT_MIN = 400`，`DIALOG_HEIGHT_MAX = 700`；每行高度约 34px，固定头部/搜索/页脚预留约 160px
- 高度公式：`dialogHeight = clamp(160 + filteredCandidates.length * 34, 400, 700)`，`filteredCandidates.length = 0` 时取 400
- 宽度拖拽：仅右侧边缘热区（6px），`mousedown` 后 document 监听 `mousemove`/`mouseup`，松开后移除监听；宽度不超视口 95%
- 底部按钮：footer 容器 `display: flex; justify-content: flex-between`，`footer-tip` 左侧（或隐藏在提示区），取消按钮与添加按钮右侧同一行，中间 `gap: 12px`
- 打开时重新计算高度（复用现有 `watch(modelValue)` 打开时 `loadCandidates()`，数据返回后重算 `dialogHeight`）

## 6. 验证方案

| 层级 | 可执行命令 | 期望输出 |
|---|---|---|
| 前端静态检查 | `cd frontend/flight-platform-frontend && npm run lint` | 0 errors 0 warnings |
| 前端构建 | `npm run build` | EXIT=0 |
| 人工眼验（dev） | `npm run dev` 后逐条核对下表 | 全部通过 |

眼验清单：

1. 打开弹窗：宽度 720px，高度根据候选条数在 400–700px 之间，无数据时 400px
2. 拖拽右侧边缘：宽度随鼠标变化，最小 640px、最大 1200px
3. 底部按钮：「取消」与「添加」同一行、右对齐、中间有间距，不与提示语抢位
4. 切换数据量（如搜索过滤后条数变化）：弹窗高度随之调整，在上下限内
5. 关闭后重新打开：宽度恢复默认 720px（或按需记忆，本 fix 不记忆尺寸），高度重新按当前数据计算

## 7. 风险

| 风险 | 处置 |
|---|---|
| `el-dialog` 自带 `width` 属性与 `:height` 的交互，高度变化可能影响 dialog 居中/定位 | `top="10vh"` 保留，`:height` 绑定计算值，eye-verify 第 1 条关注 |
| 拖拽时 `mousemove` 频繁触发导致重绘 | 宽度改变仅设 `dialogWidth`，不触发重渲染表格，性能可接受 |
| 高度计算后表格内滚动条出现/消失导致抖动 | `.candidate-table-wrap` 已 `overflow-y: auto; flex: 1; min-height: 0`，稳定 |

## 8. 待澄清项

- 无

## 9. 实施后差异

- **最小高度 480**（D3-变更）：快照写的 400 上调；`FIXED_OFFSET=160` + 条数×34 的公式不变
- **热区三处**（D5-变更）：快照只写了右缘 6px 宽度热区，实际为右缘（宽）/ 底缘（高）/ 右下角（双向）三热区，且覆盖**弹窗最外层四边**（相对 `.el-dialog` 根定位）而非 body 内部——用户领取时明确
- **全局样式块**（D8-变更）：append-to-body 下 scoped 打不中 EP 内部元素，新增非 scoped `<style>` 块建立根 flex column 高度传导链；快照 §4 写的 `:height` 绑定实际用 `:style="{ height }"`（el-dialog 无 height prop）
- **审阅修复 3 项**：孤立 `}`、immediate watch const TDZ（挂载必炸）、header/footer flex-shrink: 0——详见 tasks.md §审阅记录
- **新增 footer 行为**：提示文字 `text-align: left`（D6）、添加按钮 padding 15→10px（D7）
- 提交：前端 `7b390cc`（仅 RedundancyPeerMultiAddDialog.vue，136+/34-）
