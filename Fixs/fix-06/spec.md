# fix-06 任务规格：下线空底面板，移除任务页遮挡灰区

状态：**🟡 待实施**（2026-11-28 接手并完成根因闭环 + 用户拍板；spec 落地，待用户「开始实施」）

> 本文档为执行前快照，内容未随实施改动；实际落地与本文的差异见文末「§9 实施后差异」。

## 0a 上游依据

- `docs/Refs/01-飞参判读平台后端AI协作工作流程与标准-20261125.md`：§3.2 修问题读序、§4 改动边界、§6 验证标准、§13 并发规范
- `docs/Refs/03-flight-platform-frontend-项目结构分析报告-20261125.md`：MainLayout 布局壳、panelStore/perspectiveStore 面板体系
- 看板 `docs/TASK-BOARD.md` §4.2 fix-06 行（2026-11-28 立项：大面积空白方框遮挡）
- 立项会话文档（同目录，保留作历史依据）：`issue.md`（现象）、`analysis.md`（R1/R2/R3 候选根因 + 排除项，d277637）、`tasks.md`（S1~S4，原版）
- **接手依据**：用户 2026-11-28 指令「接手 fix-06，继续分析这个问题（附截图）」；S1 运行时定位由用户验证 + 代码闭环完成（免 DevTools），结论见 issue.md/tasks.md 接手补记
- 代码事实（均已核实，2026-11-28）：
  - `MainLayout.vue:32-40`：`mainPaneSize`/`bottomPaneSize` 按 `panelStates.bottom.isMinimized` 分派；`:99-123` center Splitpanes 含 main/bottom 两 Pane，bottom Pane 内 `<TabPanel panel-key="bottom" />`
  - `MainLayout.vue:47-51`：`onContentResized` 把分隔线拖拽结果写回 `panelStates.main/bottom.savedSize`
  - `perspectiveOptions.js:17-26`：默认透视图 `fastViewBars.right: ['bottom']`、`panelStates.bottom: { isMinimized: true, savedSize: 20 }`
  - `fastViewBarItems.js`：`bottom: { label: '底部区', icon: 控制台.svg }`（无 routeName ⇒ 点击即 `toggleMinimize('bottom')`）
  - `TabPanel.vue`：`panel.tabs = []` 时不渲染任何内容
  - 影响面核查：全仓**无任何 `addTab('bottom', …)` 调用方**；`PanelActions.vue` 无使用方（死代码，登记不代删）
  - 用户运行时验证（2026-11-28）：灰区顶部有可拖拽分隔线（pane 边界实锤）；底部 32px 条点击/双击无法收起灰区

## 0b 接手的前置问题

| 看板项 | 判定 | 理由 |
|---|---|---|
| fix-08（fp_flight_data 索引，task-01.8 移交项） | 不适用 | 后端数据库问题，与本前端布局 fix 无关；**2026-11-28 撞号订正**：原误登记为 fix-06（与本项目撞号），已改号 fix-08 |
| fix-07（EP 英文文案） | 不适用 | 文案本地化问题；本页分页文案为页面自写中文，不受影响 |
| task-01.3（任务管理页多视图） | 重叠声明 | 目标区域同在任务管理页。**用户已拍板本 fix 单独先行**（2026-11-28），task-01.3 在其成果之上重构；本 fix 不触碰 `TaskListPage.vue`，文件级零重叠 |

## 1. 任务目标

### 做什么

1. **下线底面板**：删除布局壳 center Splitpanes 的 bottom `<Pane>`（含其内 `<slot name="bottom">` + `<TabPanel panel-key="bottom" />`），主 Pane 恒满高，空灰区与分隔线物理消失。
2. **移除「底部区」入口**：默认透视图 `fastViewBars.right` 移除 `'bottom'`，右侧栏不再渲染该图标（唯一开关消失，杜绝再展开）。
3. **清理死分支**：`MainLayout.vue` 的 `bottomPaneSize` computed 与 `onContentResized` 的 bottom 分支随 Pane 删除一并移除。

### 什么算成

- 任务管理页（及其他页面）主内容恒满高，无灰区、无分隔线
- 右侧栏无「底部区」图标，其余入口不受影响
- 携带旧 localStorage 快照（bottom 展开态）重启，灰区不复活（Pane 已不存在，状态无消费者）
- `npm run lint` 0 errors、`npm run build` EXIT=0；人工眼验通过

### 本任务不碰什么

- `panelStore.js` / `perspectiveStore.js` 的 bottom 数据结构与持久化逻辑（保留，未来「控制台」功能可低成本恢复）
- `fastViewBarItems.js` 的 `bottom` 注册项（保留 + 加下线注释，防误复用）
- `TabPanel.vue`、`PanelActions.vue`（后者为无使用方死代码，移交项登记）
- `TaskListPage.vue`（task-01.3 领地）
- 底部 32px `layout-bottom-bar`（属 UI 底栏，非遮挡物，保留）

## 1.3 任务分解（流程 → 步骤）

| 流程 | 名称 | 目标 | 产物 | 验收判据 | 对应 spec 章节 |
|---|---|---|---|---|---|
| F1 | 布局壳下线底面板 | 删 bottom Pane 及死分支 | `MainLayout.vue` + `fastViewBarItems.js` | build EXIT=0；主内容满高（人工眼验） | §4、§5 |
| F2 | 移除入口 | 右侧栏不再出现「底部区」 | `perspectiveOptions.js` | 右侧栏无该图标 | §4 |
| F3 | 验证与提交 | lint/build + 眼验 5 条 + 看板回填 | commit hash | 看板 §4.2 fix-06 行闭环移 §5 | §6 |

## 2. 规格来源与出入

| 来源 | 原文 | 仓库事实 | 本任务采用 |
|---|---|---|---|
| 立项会话 issue.md §1 | 白框「盖住左栏图标右半、筛选条/表格不可见」 | 接手时点用户截图与运行时验证：统计/筛选/表格可见仅 2 行，灰区在卡片下方，左栏未遮挡 | 以运行时验证现象为准；两读法并存记录于 issue.md 补记 |
| analysis.md §3 | R1 pane 宽度失控 / R2 高度链塌陷 / R3 Teleport 残留 | R1 方向正确（pane 分配异常）但实为 bottom pane 展开非宽度失控；R2 实为主 Pane 被压缩；R3 排除 | 根因收敛为「底面板展开 + 空 TabPanel + 无可用收起交互」 |
| 用户 2026-11-28 | 「我要的是去掉那个遮挡页」 | 底面板无内容生产者，展开必为纯遮挡 | 直接下线（D1），非双击收起/占位提示 |

## 3. 决策点（已确认）

| ID | 决策 | 备选 | 结果 |
|---|---|---|---|
| D1 | **下线底面板**（删 Pane + 移除入口），视觉彻底移除 | 双击收起 + 占位提示（接手会话曾推荐，被用户否决） | ✅ 用户拍板「去掉遮挡页」（2026-11-28） |
| D2 | **最小侵入**：只删 Pane 与入口，保留 store 的 bottom 数据结构 | 彻底删 store/perspective 的 bottom 结构 | ✅ 实施细节：改动集中 2 文件；未来恢复「控制台」功能成本低；彻底删除影响面大（持久化兼容、数据结构） |
| D3 | 保留底部 32px `layout-bottom-bar` | 一并删除 | ✅ 实施细节：属 UI 底栏非遮挡物，用户未提；不动 |
| D4 | 单独做，不并入 task-01.3 | 并入多视图重构 | ✅ 用户拍板（2026-11-28）；本 fix 不触碰 TaskListPage.vue，文件级零重叠 |

## 4. 实施范围

### 修改（前端 `frontend/flight-platform-frontend/`，单独提交）

1. `src/renderer/src/components/layout/MainLayout.vue`
   - 模板：删除 center Splitpanes 的 bottom `<Pane>`（`113-122` 行区域，含 `<slot name="bottom">` + `<TabPanel panel-key="bottom" />`）
   - script：删除 `bottomPaneSize` computed（`37-40`）；`onContentResized` 删除 `index === 1` 分支（`50`）
2. `src/renderer/src/data/perspective/perspectiveOptions.js`
   - `fastViewBars.right: ['bottom']` → `[]`；`panelStates.bottom` 配置保留不动

### 注释性改动

3. `src/renderer/src/data/layout/fastViewBarItems.js`：`bottom` 注册项上方加一行注释「已下线（fix-06），入口与底面板已移除，保留注册项供未来控制台功能恢复」

### 测试改动

- 无（该布局无自动化测试；lint + build + 人工眼验）

### 禁区外存量改动

- 无（不触碰 store/持久化/TaskListPage）

## 5. 关键行为契约

- center Splitpanes 仅剩 main Pane ⇒ 主内容区恒 100% 高，splitter 不再渲染
- `panelStates.bottom` 仍会被 perspectiveStore 持久化/恢复，但**无任何消费者**（无 Pane、无入口）⇒ 旧快照中的展开态不再产生任何视觉影响
- 右侧栏图标列表由 `fastViewBars.right` 驱动，移除 `'bottom'` 后该项不渲染；`fastViewBarItems.bottom` 注册项保留但不被引用
- 底部 32px `layout-bottom-bar` 与 `fastViewBarStates.bottom`（条高）语义不变

## 6. 验证方案

| 层级 | 可执行命令 | 期望输出 |
|---|---|---|
| 静态检查 | `cd frontend/flight-platform-frontend && npm run lint` | 0 errors（本 fix 文件 0 warnings） |
| 构建 | `npm run build` | EXIT=0 |
| 人工眼验（dev） | `npm run dev` 逐条核对下表 | 全部通过 |

眼验清单：

1. 任务管理页：表格满高（约 20 行可视），无灰区、无可拖拽分隔线；拖拽窗口大小表格自适应
2. 右侧栏：无「底部区」图标；ICD/任务/模板/报告/系统/监控入口齐全且可点击
3. 页面回归：ICD、模板、报告、系统管理页主内容均满高无灰区
4. 持久化兼容：关闭应用重开（旧 localStorage 快照含 bottom 展开态），灰区不复活
5. 主右分割、右栏其余功能不受影响

## 7. 风险

| 风险 | 处置 |
|---|---|
| 未来要做「控制台」时需恢复底面板 | D2 保留全部数据结构，恢复 = 还原 Pane 模板 + `fastViewBars.right` 加回 `'bottom'`，成本低；git 历史可查 |
| splitpanes 单 Pane 渲染兼容性 | splitpanes 支持单 Pane（task-splitpanes 已有 propertiesOpen=false 单 Pane 先例）；build + 眼验覆盖 |
| 旧快照残留脏状态 | 状态无消费者，仅占 localStorage 数字节，无害 |
| 立项会话现象描述（盖住左栏）与接手现象（灰区在下方）不完全一致 | 两读法并存记录（issue.md 补记 + 本 spec §2）；修复方案对两种表现同样成立（底面板下线后均消失）；眼验以本 spec §6 清单为准 |

## 8. 待澄清项

- 无（D1~D4 已确认）

## 9. 实施后差异

（2026-11-28 F1~F2 实施后回填；F3 眼验/提交待用户）

1. **`mainPaneSize` computed 一并移除 + 主 Pane 绑定改恒 `:size="100"`**（超出 §4 原列的 `bottomPaneSize` 范围，属必要修正）：底面板删除后 center 区仅剩单 Pane，若继续绑定旧快照的 `main.isMinimized/savedSize`（历史 localStorage 可能为 true/70），主 Pane 会被渲染成 0%/70% 直接开天窗；恒 100 是单 Pane 布局的正确性要求，非可选清理。
2. center Splitpanes 的 `:class` 中 `main-minimized`/`bottom-minimized` 动态类一并移除（消费对象已不存在）。
3. `onContentResized` 保留 main 分支，仅删 bottom 分支；单 Pane 下该事件实际不再触发，保留接线供未来恢复底面板。
4. 其余与 §4 一致：`fastViewBarItems.js` 下线注释、`perspectiveOptions.js` `fastViewBars.right: []`（均附恢复指引注释）。
5. 静态验证：3 个改动文件单独 lint **0 problems**；`npm run build` **EXIT=0**（✓ built in 19.20s）。
