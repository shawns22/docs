# fix-10 任务清单：创建/拖拽后自动弹出属性视图 + Properties 改名「属性」

状态：🟡 待实施（2026-11-29，需求与锚点已核实，待用户「开始实施」）

## §流程进度总览

| 流程 | 名称 | 状态 | 落点 |
|---|---|---|---|
| F1 | 自动弹出 + 改名实施 | ⏳ | `TemplateLogicTreeCanvas.vue` / `TemplateLogicWorkspace.vue` / 3 个属性组件 |
| F2 | 验证与提交（测试集中） | ⏳ | lint/build/眼验/提交/看板回填 |

## §0 开工前基线

- 弹层机制现成：canvas `showSelectedProperties(forceOpen)` → `emit('row-click')` → Workspace `showProperties(row)`（`TemplateLogicTreeCanvas.vue:613-616`）
- 缺口：新增规则（`createRuleRow` 插入后）与拖拽条件（`handleKeywordDrop → addKeywordConditions` 后）未调用强制弹出
- 标签命名：`TemplateLogicWorkspace.vue:802` 写死 `'Properties'`；3 个属性组件兜底标题同名
- 无既有自动化测试覆盖；验证 = lint/build + 人工眼验

## §1 流程 F1：实施

| 步骤 | 内容 | → 期望 | 状态 |
|---|---|---|---|
| F1.1 | 新增规则路径：插入命令完成后对新行调用强制弹出（并使新行成为当前行） | 空页新增规则后底部自动弹出且显示新规则属性 | ⏳ |
| F1.2 | 拖拽条件路径：`addKeywordConditions` 完成后对目标行调用强制弹出 | 拖入条件后底部自动弹出并定位目标行 | ⏳ |
| F1.3 | 标签命名：Workspace 标签 `'Properties'` → `'属性'`（validation「问题」不变）；3 个属性组件兜底标题同步 | 界面无英文 Properties 残留 | ⏳ |

## §2 流程 F2：验证与提交（测试集中，紧邻提交）

| 步骤 | 内容 | → 期望 | 状态 |
|---|---|---|---|
| F2.1 | `npm run lint` | 0 errors | ⏳ |
| F2.2 | `npm run build` | EXIT=0 | ⏳ |
| F2.3 | 人工眼验：① 空页新增规则自动弹出；② 拖拽条件自动弹出并定位；③ 标签「属性」；④ 既有行为不回归（单击跟随/双击弹出/多标签/关闭） | 全部通过 | ⏳ |
| F2.4 | 前端仓库单独提交（`feat(template): …（fix-10）`） | commit hash | ⏳ |
| F2.5 | 看板回填：fix-10 行移 §5 归档 + hash | 看板与文档一致 | ⏳ |

## §决策记录

| ID | 决策 | 结果 |
|---|---|---|
| D1 | 复用既有 `showSelectedProperties(true)` 强制弹出机制，不新造弹层状态 | ✅ 实施方案（锚点已核实） |
| D2 | 编号顺延为 fix-10（fix-08/09 已作废留档不复用） | ✅ 避免历史歧义 |

## §关键证据

（执行后填写）

## §实施记录

（执行后填写）
