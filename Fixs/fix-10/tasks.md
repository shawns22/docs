# fix-10 任务清单：创建/拖拽后自动弹出属性视图 + Properties 改名「属性」

状态：✅ 已闭环（2026-11-29；前端 `103b657`，F1~F2 全部完成，眼验通过）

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
| F1.1 | 新增节点路径：插入命令完成后调用 `showSelectedProperties(true)`（插入命令 redo 已自动 `selectRow` 新行）。**行为口径（用户 2026-11-29 精化）**：面板未弹出 → 自动弹出；已显示 → 仅定位/跟随到新创建的行 | 两态表现符合口径 | ✅（2026-11-29；**第 2 轮眼验反馈修订：阶段模板同样生效**，去掉 isRuleTree 限定） |
| F1.2 | 拖拽条件路径：`addKeywordConditions` 完成后按同一口径处理 | 定位到**新创建的条件行**（非上级） | ✅（2026-11-29 **第 2 轮眼验反馈修订**：首轮误加 `selectRow(targetRow)` 把选中改回上级 rule——insertion 命令 redo 本已 `adapter.select(rows)` 选中新行，删除该行即修复） |
| F1.3 | 标签命名：Workspace 标签 `'Properties'` → `'属性'`（validation「问题」不变）；3 个属性组件兜底标题同步 | 界面无英文 Properties 残留 | ✅（2026-11-29，Workspace + TemplateRule/Logic/KeywordProperties 共 5 处） |

## §2 流程 F2：验证与提交（测试集中，紧邻提交）

| 步骤 | 内容 | → 期望 | 状态 |
|---|---|---|---|
| F2.1 | `npm run lint` | 0 errors | ✅（2026-11-29，两轮均 0 problems） |
| F2.2 | `npm run build` | EXIT=0 | ✅（2026-11-29 两轮：23.06s / 1m44s 均 EXIT=0） |
| F2.3 | 人工眼验：① 空页新增规则/阶段自动弹出（两种模板）；② 拖拽条件定位到**新条件行**；③ 标签「属性」；④ 右键菜单第一项「新建规则」/「新建阶段」；⑤ 既有行为不回归（单击跟随/双击弹出/多标签/关闭） | 全部通过 | ✅（2026-11-29 用户确认「效果可以」；共 2 轮反馈迭代） |
| F2.4 | 前端仓库单独提交（`feat(template): …（fix-10）`） | commit hash | ✅（2026-11-29：前端 `103b657`，5 文件 +17/−13） |
| F2.5 | 看板回填：fix-10 行移 §5 归档 + hash | 看板与文档一致 | ✅（2026-11-29） |

## §决策记录

| ID | 决策 | 结果 |
|---|---|---|
| D1 | 复用既有 `showSelectedProperties(true)` 强制弹出机制，不新造弹层状态 | ✅ 实施方案（锚点已核实） |
| D2 | 编号顺延为 fix-10（fix-08/09 已作废留档不复用） | ✅ 避免历史歧义 |
| D3 | 弹出/定位口径（用户 2026-11-29 精化）：面板未弹出 → 自动弹出并显示新行属性；已显示 → 仅定位跟随到新创建的行，不重复弹 | ✅ 用户拍板 |
| D3-注 | 实现口径：`showSelectedProperties(true)` 单调用即可覆盖两态（forceOpen 在面板已开时等价于跟随定位），实现时按 D3 验收两态表现 | ✅ 实施方案 |
| D4 | 右键菜单第一项改名（用户 2026-11-29 新增需求）：rule 树 `Rule` →「新建规则」（4 处）、stage 树 `Stage` →「新建阶段」（4 处）；自动命名的 Rule N/Stagen 不变 | ✅ 已实施 |

## §关键证据

- 改动（2026-11-29）：5 文件 +17/−13——canvas 两路径自动弹出（rule/阶段均生效）、拖拽定位修正（删除误加的 `selectRow(targetRow)`，复用 insertion 命令 redo 自动选中新行）、Workspace 标签与 3 组件兜底标题改名「属性」、右键菜单首项「新建规则」×4/「新建阶段」×4
- lint/build：5 文件单独 lint 0 problems；build 两轮均 EXIT=0（23.06s / 1m44s）
- 提交：前端 `103b657` feat(template)
- 眼验（F2.3）：用户确认「效果可以」；随后否决了文案集中化提案（暂不做，保持组件内写死的全项目惯例）

## §实施记录

- 首轮实现曾在拖拽路径误加 `selectRow(targetRow)`——insertion 命令 redo 已 `adapter.select(rows)` 选中新插入行，多加的反把选中改回上级（用户眼验发现「选中了上级 rule」）；删除即修复
- 教训沉淀：批量编辑脚本断言失败会静默跳过后续步骤（第 1 轮头部 CSS 未落地的同一教训，已入 01 §10.2 相关条目的实践印证）
