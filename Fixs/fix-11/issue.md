# fix-11 任务需求：模板编辑器脏标签点 X 直接关闭无保存提示（与「返回模板管理」行为不一致）

立项日期：2026-11-29
过程稿：docs/Fixs/fix-11/
状态：🚧 已立项（根因已定位，D1~D3 已拍板 2026-11-29，待开始实施）

> **范围界定（用户 2026-11-29 拍板）**：本次只管**模板编辑器**（templateEdit 面板）。
> ICD 编辑器（main 面板）存在同类问题，但**不在此次任务范畴**，不改动其任何行为与组件。

## 需求原文（用户 2026-11-29）

> 新的修改需求，在两类编辑器编辑时，编辑器会变脏，点击「返回模板管理」，会弹出保存提示，但是点击「X」，会直接退出没有弹出保存提示。
> （后追加）这次的只用管模板编辑器，icd 编辑器不在此次任务范畴内。

配图：模板编辑页顶部脏标签 `* DRAFT_2XE8NJNLFPJ4`（带 ✕ 关闭按钮），画布内已拖入 Stage 1 + 条件 1（未保存状态）。

## 现状快照（已核实 2026-11-29）

| 维度 | 现状 | 证据 |
|---|---|---|
| 脏标记 | `panelStore.dirtyTabs`（Set，`"panelKey:tabId"`）；标签栏仅用于显示 `* ` 前缀 | `panelStore.js:192-204`、`TabPanel.vue:250` |
| 路由离开（有提示） | 「返回模板管理」= `router.push` → `onBeforeRouteLeave` → `confirmLeave()` → ElMessageBox「保存并离开/不保存」 | `TemplateEditPage.vue:475-498` |
| 标签 X（无提示） | `handleTabRemove` 直接 `panelStore.removeTab()`，零 dirty 检查 | `TabPanel.vue:42-44` |
| 右键菜单（无提示） | 关闭 / 关闭其他 / 关闭全部 三项同样直接 removeTab | `TabPanel.vue:122-148` |
| 守卫谓词（现成） | `dirtyEditableLogicTabs` = `isEditableLogicTab(tab) && isDirtyTab(tab)`（含 `template:edit` 权限 + 版本可编辑状态） | `TemplateEditPage.vue:111-123` |
| 单标签保存（现成） | `saveTab(tab, {notify})`：调 TabPanel `saveTab(id)` → 工作区实例 `save()`（TemplateLogicWorkspace 已 defineExpose），成功后清 dirty、按版本写校验、刷新待补齐横幅 | `TemplateEditPage.vue:189-203`、`TemplateLogicWorkspace.vue:696` |
| 批量保存先例（现成） | `saveAllDirtyLogicTabs`：逐个激活后台标签再保存（激活先行与 handleSave 的失焦提交同一套机制） | `TemplateEditPage.vue:461-473` |
| TabPanel 共用 | `IcdWorkspace.vue`（main）、`MainLayout.vue`（sidebar/main）、`TemplateEditPage.vue`（templateEdit）四处挂载 ⇒ 守卫**不能**无条件写进 TabPanel，否则越权改到 ICD | `IcdWorkspace.vue:22`、`MainLayout.vue:74,92` |

## 根因

关闭标签不走路由（无 `onBeforeRouteLeave` 可拦），TabPanel 四条关闭路径（X / 右键关闭 / 关闭其他 / 关闭全部）全部直连 `removeTab`，脏标记只用于显示 `*`，未参与任何关闭守卫 ⇒ 未保存修改静默丢失。

## 需求拆解（范围：仅 templateEdit 面板）

1. **关闭守卫（模板编辑器专用）**：TabPanel 增加可选的关闭前置钩子（prop 传入），四条关闭路径统一经过；只有 TemplateEditPage 传入 ⇒ ICD/侧边栏/底部面板行为零变化。
2. **弹窗口径（D2，已拍板）**：三选项「保存并关闭 / 不保存关闭 / 取消」（`distinguishCancelAndClose`，与 confirmLeave 同风格）；「保存并关闭」复用现成 `saveTab(tab)`，保存失败则标签保留不关闭。
3. **批量关闭口径（D3，已拍板）**：右键「关闭其他/关闭全部」遇脏标签**逐个弹确认**；任一步取消 → 中止剩余关闭（已关的不回滚）；干净标签直接关。
4. **守卫谓词**：与 `confirmLeave` 完全同口径（`isEditableLogicTab && isDirtyTab`）——只读用户/只读版本标签不受守卫，行为一致。

## 验收标准（草案，spec 阶段冻结）

- [ ] 模板编辑器脏标签点 X → 弹「保存并关闭/不保存关闭/取消」；取消或保存失败则标签保留、内容不丢
- [ ] 「保存并关闭」真实落库（暂存成功、`*` 消失、标签关闭）
- [ ] 右键 关闭 / 关闭其他 / 关闭全部 对脏标签同样受守卫，逐个提示，取消中止剩余
- [ ] 干净标签点 X 行为不变（无多余弹窗）；只读用户/只读版本标签不受守卫
- [ ] ICD 编辑器与侧边栏/底部面板行为零变化（回归确认）
- [ ] 「返回模板管理」既有提示不回归
- [ ] `npm run lint` 0 errors、`npm run build` EXIT=0
- [ ] 人工眼验通过

## 关联

- 看板：`docs/TASK-BOARD.md` §4.2 fix-11 行
- 界面归属：`TabPanel.vue`（增加可选钩子）、`TemplateEditPage.vue`（传入守卫实现）
- 明确不在本次范围：ICD 编辑器（main 面板）同类问题——如需处理另行立项
