# fix-11 技术方案：模板编辑器脏标签关闭守卫

立项日期：2026-11-29 ｜ 状态：🚧 已评审（D1~D3 用户拍板，待实施）

## §1 背景与根因

模板编辑页两条离开路径守卫不一致：

- 「返回模板管理」→ 路由导航 → `onBeforeRouteLeave → confirmLeave()` → 弹「保存并离开/不保存」（`TemplateEditPage.vue:475-498`）✅
- 标签 X / 右键「关闭 / 关闭其他 / 关闭全部」→ TabPanel 四条路径直连 `panelStore.removeTab()`，零 dirty 检查（`TabPanel.vue:42-44,122-148`）❌ 未保存修改静默丢失

关闭标签不走路由，路由守卫天然拦不到；`*` 脏前缀仅显示（`TabPanel.vue:250`），未参与关闭判定。

## §2 目标与非目标

**目标**：模板编辑器（templateEdit 面板）脏标签经任一关闭路径关闭时弹出保存确认；取消或保存失败则标签保留。

**非目标（范围外，不改）**：

- ICD 编辑器（main 面板）同类问题——用户拍板不在此次范畴，不动其任何行为与组件
- 侧边栏 / 底部面板的关闭行为
- 程序性关闭（`TemplateEditVersionList` 等内部 `removeTab` 调用）维持现状
- 「返回模板管理」既有 `confirmLeave` 流程

## §3 方案设计（冻结）

### D1 守卫层级：TabPanel 可选钩子，仅模板编辑器传入

TabPanel 被 4 处挂载（`IcdWorkspace` main / `MainLayout` sidebar+main / `TemplateEditPage` templateEdit），**不能**无条件集中守卫（会越权改到 ICD）。改为：

- TabPanel 新增可选 prop `beforeTabClose: Function`（async `(tab) => boolean`，返回 false 中止关闭）；
- X 与右键三条关闭路径统一先过钩子；
- 只有 `TemplateEditPage.vue` 传入 ⇒ 其余三处挂载行为零变化（无 prop = 无守卫）。

### D2 弹窗口径：三选项（用户拍板）

`ElMessageBox.confirm` + `distinguishCancelAndClose`（与 `confirmLeave` 同风格）：

| 按钮 | 行为 |
|---|---|
| 保存并关闭 | 激活该标签 → 复用现成 `saveTab(tab, { notify: false })`；**保存失败返回 false，标签保留不关闭**；成功清 dirty 后关闭 |
| 不保存关闭 | 清 dirty 标记后关闭（放弃修改） |
| 取消（弹窗 X / ESC） | 中止关闭，标签与内容原样保留 |

守卫谓词与 `confirmLeave` 完全同口径：`isEditableLogicTab(tab) && isDirtyTab(tab)`（含 `template:edit` 权限与版本可编辑态）——只读用户/只读版本标签不受守卫。

### D3 批量关闭：逐个弹确认（用户拍板）

右键「关闭其他 / 关闭全部」：按标签顺序逐个过同一守卫；干净标签直接关；任一脏标签被取消 → **中止剩余关闭**（已关的不回滚）。

### 复用清单（零新造轮子）

| 能力 | 现成落点 |
|---|---|
| 守卫谓词 | `isEditableLogicTab` + `isDirtyTab`（TemplateEditPage.vue:111-123） |
| 单标签保存 | `saveTab(tab, {notify})`（TemplateEditPage.vue:189-203，成功自动清 dirty/写校验/刷新横幅） |
| 后台标签保存前激活 | `saveAllDirtyLogicTabs` 的激活先行机制（TemplateEditPage.vue:465） |
| 弹窗风格 | `confirmLeave` 的 `distinguishCancelAndClose` 三态（TemplateEditPage.vue:481-487） |
| 工作区 save | `TemplateLogicWorkspace` 已 `defineExpose({ save, … })`（:696） |

## §4 改动清单

| # | 文件 | 改动 | 规模 |
|---|---|---|---|
| 1 | `src/renderer/src/components/layout/TabPanel.vue` | +prop `beforeTabClose`；四条关闭路径接入守卫（无 prop 行为不变） | 约 +20 行 |
| 2 | `src/renderer/src/pages/template/TemplateEditPage.vue` | +`confirmTabClose(tab)` 守卫实现；模板给 TabPanel 传 `:before-tab-close` | 约 +25 行 |

不碰：ICD 三个详情组件、panelStore、MainLayout、IcdWorkspace、TemplateLogicWorkspace。

## §5 验证与验收（测试集中，紧邻提交——01 §3.1.1/§3.5）

1. `npm run lint` → 0 errors
2. `npm run build` → EXIT=0
3. 人工眼验：
   - ① 脏标签点 X → 弹三选项；「取消」标签保留内容不丢；「不保存关闭」直接关；「保存并关闭」落库后关、`*` 消失
   - ② 右键 关闭 / 关闭其他 / 关闭全部：逐个提示；取消中止剩余；干净标签无多余弹窗
   - ③ 「保存并关闭」真实落库（重开标签内容还在）
   - ④ 只读用户/只读版本标签关闭不受守卫
   - ⑤ ICD 编辑器 + 侧边栏/底部面板行为零变化；「返回模板管理」既有提示不回归
4. 前端仓库单独提交 `fix(template): …（fix-11）`
5. 看板回填：fix-11 移 §5 归档 + hash

## §6 风险与回归

| 风险 | 对策 |
|---|---|
| 守卫越权改到 ICD/侧边栏 | 钩子为可选 prop，仅 templateEdit 挂载传入；验收⑤回归确认 |
| 批量关闭中途取消状态不一致 | 快照迭代 + 逐个确认；已关不回滚（拍板口径）；removeTab 对不存在 id 本身幂等 |
| 保存失败后误关丢数据 | `saveTab` 失败返回 false → 不关闭 |
| el-tabs 内置关闭事件冲突 | 无——X 是自定义 `PropertiesCloseButton`，el-tabs 未开 closable |

## §9 实施记录

（实施时回填）
