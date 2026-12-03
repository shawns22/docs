# fix-33 问题登记：规则列表双击机型节点打开阶段模板 + 阶段模板编辑器并入标签栏

状态：✅ 已闭环（F1~F6 全部完成，用户眼验通过；前端 `37197eb` + `0d143a7`）
关联：[analysis.md](./analysis.md) | [spec.md](./spec.md) | [tasks.md](./tasks.md)

---

## 1. 用户需求原文（2026-12-03）

> 新的fix任务：规则列表双击机型节点要打开这个对应的阶段模板；这个阶段模板的编辑器要和规则模板保持一致，
> 共用同一个标签栏和变脏保存机制

拆成两条：

- **R1 入口**：在规则列表（模板管理页左侧规则工程树）里**双击机型节点**，打开该节点对应的**阶段模板**
- **R2 形态**：阶段模板的编辑器与规则模板**保持一致** —— **共用同一个标签栏**（`templateEdit` 标签池）+ **同一套变脏（dirty）保存机制**

## 2. 术语澄清（用户已确认）

「机型节点」= 规则工程树**顶层的工程节点（PROJECT）** —— 节点上显示「工程名 + 机型名」，右侧有「已绑定默认阶段」小圆点。
前端树只有 `PROJECT` / `FOLDER` / `TEMPLATE` 三种节点类型，**没有独立的机型节点**；
ICD 项目树（`ICDProjectTree.vue`）才有机型节点，但那不是规则列表。

## 3. 用户拍板结论（D1~D4）

| ID | 决策点 | 结论 |
|---|---|---|
| D1 | 「机型节点」指哪个 | **规则工程树顶层的工程节点（带机型名那个）** |
| D2 | 改成标签页后单击工程节点显示什么 | **显示工程概览；双击才开标签** |
| D3 | 阶段模板标签的标题 | **阶段模板名**（需在开标签时取模板名） |
| D4 | 工程还没绑定阶段模板时双击 | **自动初始化并打开** |

## 3-1 用户后续补充（2026-12-03）

> 「阶段模板这个节点在树种不再显示了，直接就是双击工程节点打开，阶段编辑器和这个 project 节点绑定就行了」

拆成三点：

- **阶段模板不作为树节点存在** —— 实测发现工程「3」下仍有一个名为「阶段」的节点，
  定位为**既有 bug**（`refresh()` 先载子树后赋 `projects.value` ⇒ 阶段模板过滤失效），
  本任务一并修复（见 spec §9.3）
- **打开方式 = 双击工程节点**
- **阶段编辑器与该工程节点绑定** —— 树选中/高亮落在工程节点、「开始运行」的机型/ICD 绑定按工程反查

## 4. 现状与差距（详见 analysis.md）

| 维度 | 规则模板（现状） | 阶段模板（现状） | 差距 |
|---|---|---|---|
| 入口 | 双击树上的 TEMPLATE 节点 | 单击工程节点 → 右侧独立渲染 | **无「双击机型节点开阶段模板」入口** |
| 容器 | `TabPanel panel-key="templateEdit"` 标签池 | 工作区内独立 `v-else-if` 分支 | **不在标签栏里** |
| 标签标题 | 树节点名 | 无标签 | — |
| dirty 记录 | `panelStore.setTabDirty('templateEdit', tabId, …)` | 组件内 `dirty` ref + `panelStore.projectStageDirty` 旁路 | **两套 dirty 机制** |
| 关闭/离开确认 | `confirmTabClose`（保存 / 不保存 / 取消） | `confirmStageLeave`（保存 / 不保存） | **两套确认文案与语义** |
| 全局保存按钮 | 看 tab dirty | 额外看 `projectStageDirty` | **旁路** |

## 5. 涉及文件

**前端（`frontend/flight-platform-frontend/`）**

- `src/renderer/src/pages/template/rule-project/RuleProjectTree.vue`（双击处理）
- `src/renderer/src/pages/template/RuleProjectWorkspace.vue`（主战场）
- `src/renderer/src/pages/template/rule-project/RuleProjectDetail.vue`（工程概览补「初始化阶段」入口）
- `src/renderer/src/components/layout/Toolbar.vue`（全局保存按钮去掉 `projectStageDirty` 旁路）
- `src/renderer/src/stores/layout/panelStore.js`（移除 `projectStageDirty`）

**后端（`backend/flight-platform-backend/`）**：**零改动**（理由见 analysis.md §4）

## 6. 禁区与并发核对

- 禁区 Z1~Z7：**均不涉及**（纯前端改动，不碰 MyBatis 配置、契约、错误码、时序语义）
- 并发：本任务只动模板域前端文件，与 fix-28 遗留的 `DrawingToolbar.vue` 无重叠
- 不动 `TemplateEditPage.vue`（遗留未启用文件，路由 `TemplateEdit` 已重定向到 `Template`）
