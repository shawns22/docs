# fix-11 任务清单：模板编辑器脏标签关闭守卫（保存确认）

状态：✅ 已闭环（2026-11-29；前端 `3207047`，F1~F2 全部完成，眼验通过）

## §流程进度总览

| 流程 | 名称 | 状态 | 落点 |
|---|---|---|---|
| F1 | 守卫实施（仅编码） | ✅ | `TabPanel.vue` / `TemplateEditPage.vue` |
| F2 | 验证与提交（测试集中，紧邻提交） | 🚧 | lint/build ✅ → 眼验/提交/看板回填 ⏳ |

## §0 开工前基线

- 关闭路径四条全在 `TabPanel.vue`：`handleTabRemove`（X，:42-44）、`handleClose`（:122-127）、`handleCloseOthers`（:130-139）、`handleCloseAll`（:142-148），均直连 `removeTab` 无守卫
- TabPanel 挂载 4 处（ICD main ×2 / sidebar / templateEdit）⇒ 守卫必须可选 prop，仅模板传入
- 模板侧现成能力：守卫谓词 `isEditableLogicTab && isDirtyTab`、`saveTab(tab,{notify})`、激活先行、`distinguishCancelAndClose` 弹窗三态（spec §3 复用清单）
- 无自动化测试覆盖；验证 = lint/build + 人工眼验

## §1 流程 F1：实施（仅编码，验证集中 F2）

| 步骤 | 内容 | → 期望 | 状态 |
|---|---|---|---|
| F1.1 | `TabPanel.vue`：+可选 prop `beforeTabClose`（async `(tab) => boolean`，false 中止）；X 与右键 关闭/关闭其他/关闭全部 统一先过钩子；无 prop 行为完全不变 | 四条路径接入守卫，其他面板零影响 | ✅（2026-11-29，+`confirmTabRemove`/`removeTabWithGuard`，批量两路径改逐个守卫迭代，菜单先关再弹窗） |
| F1.2 | `TemplateEditPage.vue`：+`confirmTabClose(tab)`——非可编辑逻辑标签或非脏直接放行；脏则三选项弹窗（保存并关闭=激活+`saveTab(tab,{notify:false})`，失败不关；不保存关闭=清 dirty 后关；取消/X/ESC=中止）；批量路径逐个确认、取消中止剩余 | D2/D3 口径落地 | ✅（2026-11-29，置于 confirmLeave 之前，谓词同源） |
| F1.3 | `TemplateEditPage.vue` 模板：TabPanel 传 `:before-tab-close="confirmTabClose"` | 守卫仅对 templateEdit 生效 | ✅（2026-11-29） |

## §2 流程 F2：验证与提交（测试集中，紧邻提交）

| 步骤 | 内容 | → 期望 | 状态 |
|---|---|---|---|
| F2.1 | `npm run lint` | 0 errors | ✅（2026-11-29，两改动文件 eslint 直跑 0 problems） |
| F2.2 | `npm run build` | EXIT=0 | ✅（2026-11-29，built in 31.73s，EXIT=0） |
| F2.3 | 人工眼验（spec §5 第 3 条①~⑤：三选项两态、批量逐个、真实落库、只读不受守卫、ICD/其他面板零回归、返回模板管理不回归） | 全部通过 | ✅（2026-11-29 用户确认「效果可以，可以闭环了」） |
| F2.4 | 前端仓库单独提交（`fix(template): …（fix-11）`，只 add 2 个改动文件） | commit hash | ✅（2026-11-29：前端 `3207047`，2 文件 +60/−11） |
| F2.5 | 看板回填：fix-11 行移 §5 归档 + hash + 计数更新 | 看板与文档一致 | ✅（2026-11-29） |

## §决策记录

| ID | 决策 | 结果 |
|---|---|---|
| D1 | 守卫层级：TabPanel 可选钩子 prop，仅 TemplateEditPage 传入（范围收缩后修正——无条件集中会越权改到 ICD） | ✅ 用户拍板（2026-11-29「只用管模板编辑器」） |
| D2 | 弹窗口径：三选项「保存并关闭 / 不保存关闭 / 取消」（`distinguishCancelAndClose`）；保存失败不关闭 | ✅ 用户拍板（AskUserQuestion 选推荐项） |
| D3 | 批量关闭（关闭其他/关闭全部）：逐个弹确认，任一取消中止剩余（已关不回滚） | ✅ 用户拍板（AskUserQuestion 选推荐项） |
| D4 | 守卫谓词与 `confirmLeave` 同口径（`isEditableLogicTab && isDirtyTab`）——只读用户/只读版本标签不受守卫 | ✅ 方案冻结（与既有离开守卫一致性优先） |
| D5 | 程序性关闭（版本列表等内部 removeTab）不在守卫范围，维持现状 | ✅ 方案冻结（用户诉求仅点 X 场景） |

## §关键证据

- 改动（2026-11-29）：2 文件 +60/−11——TabPanel 可选 `beforeTabClose` 钩子 + 四条关闭路径接入（`confirmTabRemove`/`removeTabWithGuard`，批量两路径逐个守卫迭代）；TemplateEditPage `confirmTabClose` 守卫实现 + `:before-tab-close` 传入
- lint/build：两文件 eslint 直跑 0 problems；build EXIT=0（31.73s）
- 提交：前端 `3207047` fix(template)；docs `82aaa83`（立项+F1）、闭环 docs 提交见看板
- 眼验（F2.3）：用户确认「效果可以，可以闭环了」
- 范围纪律：ICD 三个详情组件 / panelStore / MainLayout / IcdWorkspace / TemplateLogicWorkspace 零改动（用户拍板 ICD 不在本次范畴）
