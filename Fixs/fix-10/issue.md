# fix-10 任务需求：模板编辑页创建规则/拖拽条件后自动弹出属性视图 +「Properties」改名「属性」

立项日期：2026-11-29
过程稿：docs/Fixs/fix-10/
状态：🚧 已立项（需求明确，待「开始实施」）

## 需求原文（用户 2026-11-29）

> 在这个模板管理界面，空的模板页，在创建 rule 或拖拽创建条件，自动把下面的属性视图弹出，以及这个 proprites 改名中文属性。

配图：① 空模板编辑页（暂无规则逻辑树 + 右侧条件库）；② 手动创建 Rule 1 后底部 Properties 标签页（红框标注）与 Rule 1 属性表单（名称/逻辑类型/注释/阶段）。

## 现状快照（已核实 2026-11-29）

| 维度 | 现状 | 证据 |
|---|---|---|
| 弹层能力 | 已存在：`showSelectedProperties(forceOpen)` → `emit('row-click')` → Workspace `showProperties(row)` 打开底部 Properties 多标签面板 | `TemplateLogicTreeCanvas.vue:613-616`、`TemplateLogicWorkspace.vue:291,757` |
| 新增规则 | `createRuleRow` 走命令插入（新增规则/新增阶段），**未调用强制弹出**——空页创建后面板不自动出现 | `TemplateLogicTreeCanvas.vue:1157-1165` |
| 拖拽创建条件 | 条件库拖入 `handleKeywordDrop` → `addKeywordConditions`，**未调用强制弹出** | `TemplateLogicTreeCanvas.vue:1129-1149` |
| 标签命名 | 底部标签页文本写死 `'Properties'`（validation 除外显示「问题」）；3 个属性组件的兜底标题也是 'Properties' | `TemplateLogicWorkspace.vue:802`、`TemplateRuleProperties.vue:35`、`TemplateLogicProperties.vue:41-42`、`TemplateKeywordProperties.vue:12` |
| 注 | 无 dockview——底部多标签面板为 Workspace 自绘（propertiesTabs + activePropertiesId） | `TemplateLogicWorkspace.vue:90-96` |

## 需求拆解

1. **自动弹出**：空页「新增规则」与「拖拽条件创建」两条路径完成后，自动弹出底部属性视图并跟随新创建行的属性（双击行为已具备同等能力，复用 `showSelectedProperties(true)` 机制）。
2. **改名**：底部标签页与组件兜底标题 `'Properties'` → `'属性'`（validation「问题」保持不变）。

## 验收标准

- [ ] 空模板页新增规则 → 底部自动弹出属性视图，显示新规则的名称/逻辑类型/注释/阶段表单
- [ ] 拖拽条件库条件到画布 → 同样自动弹出并定位到目标行
- [ ] 标签页显示「属性」（不再出现英文 Properties）；问题标签不受影响
- [ ] 已有多行时的既有行为不回归（单击跟随、双击强制弹出、多标签并存、关闭按钮）
- [ ] `npm run lint` 0 errors、`npm run build` EXIT=0
- [ ] 人工眼验通过

## 关联

- 看板：`docs/TASK-BOARD.md` §4.2 fix-10 行
- 界面归属：模板管理编辑页（`TemplateEditPage.vue` / `TemplateLogicWorkspace.vue` / `TemplateLogicTreeCanvas.vue`）
