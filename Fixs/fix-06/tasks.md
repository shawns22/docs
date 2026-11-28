# fix-06 · 任务清单

> 依赖 `analysis.md` §4 的运行时诊断结论——S1 完成前不动代码。

## 步骤

- [ ] S1 · 运行时定位：按 analysis.md §4 用 DevTools 确认白框元素 identity 与根因（R1/R2/R3 三选一），把结论回填到 analysis.md §3
- [ ] S2 · 按 §5 修复方向实施对应修复（改前明确改动文件与影响面）
- [ ] S3 · 回归：analysis.md §6 口径（主页恢复 + 其他 Splitpanes 页面抽查），lint + build 全绿
- [ ] S4 · 用户眼验通过后：看板闭环回填、提交（`fix(task): <修复主页下方空白方框遮挡>`）

## 不做

- 不改任务管理业务逻辑与接口；
- 不顺手重构 Splitpanes 相关其他页面；
- 不在本 fix 内处理 task-01.3 原型页事务。

## 备注

- 用户指令（2026-11-28）：立项 + 分析文档落地即停，实施另行确认。

---

## 接手补记（2026-11-28，接手会话）

- **S1 已完成**：未经 DevTools，由用户运行时验证 + 代码闭环完成定位——根因为底面板（bottom Pane）展开且 TabPanel 无标签页呈空灰区，唯一收起开关在右侧栏「底部区」图标（结论与 R1/R2/R3 收敛关系见 issue.md 接手补记）。
- S2~S4 由本目录新增的 `spec.md`（§1.3 流程 F1~F3）与下方「实施步骤（接手版）」取代；analysis.md/issue.md 原内容保留作历史依据。

## 实施步骤（接手版，待用户「开始实施」）

| 步骤 | 内容 | → 期望 | 状态 |
|---|---|---|---|
| F1.1 | `MainLayout.vue` 模板：删除 center Splitpanes 的 bottom `<Pane>`（含 `<slot name="bottom">` + `<TabPanel panel-key="bottom" />`） | 模板仅剩 main Pane；build EXIT=0 | ✅（2026-11-28，主 Pane 改恒 `:size="100"`，见 spec §9.1） |
| F1.2 | `MainLayout.vue` script：删除 `bottomPaneSize` computed 与 `onContentResized` 的 `index === 1` 分支 | 无残留引用，lint 通过 | ✅（2026-11-28，`mainPaneSize` 一并移除 + 动态类清理，见 spec §9.1/9.2） |
| F1.3 | `fastViewBarItems.js`：`bottom` 注册项加下线注释（保留注册项供未来控制台功能恢复） | 注释就位 | ✅（2026-11-28） |
| F2.1 | `perspectiveOptions.js`：`fastViewBars.right: ['bottom']` → `[]`（`panelStates.bottom` 保留） | 右侧栏不再渲染「底部区」图标 | ✅（2026-11-28，附恢复指引注释） |
| F3.1 | `npm run lint` | 0 errors（本 fix 文件 0 warnings） | ✅（2026-11-28，3 文件单独 lint 0 problems） |
| F3.2 | `npm run build` | EXIT=0 | ✅（2026-11-28，✓ built in 19.20s） |
| F3.3 | 人工眼验 5 条（任务页满高无灰区无分隔线 / 右侧栏无「底部区」图标且其余入口正常 / 各页回归满高 / 旧 localStorage 快照重启灰区不复活 / 右栏其余功能正常） | 全部通过 | ✅（2026-11-28 用户确认「没问题，可以提交闭环」） |
| F3.4 | 前端仓库单独提交（`git add` 3 个具体文件，`fix(layout): <下线空底面板移除任务页遮挡灰区>`） | commit hash | ✅（2026-11-28：前端 `6765a52`，3 文件 +10/−34） |
| F3.5 | 看板回填：fix-06 行移入 §5 已闭合归档 + hash；§1 计数补齐；spec §9 / tasks 勾选 | 看板与文档一致 | ✅（2026-11-28） |

## 不做（沿承 + 接手确认）

- 不改任务管理业务逻辑与接口（沿承原 S 范围）；
- 不触碰 `TaskListPage.vue`（task-01.3 领地；用户拍板单独先行，文件级零重叠）；
- 不动 panelStore/perspectiveStore 的 bottom 数据结构与持久化（最小侵入，未来控制台功能可恢复）；
- 不处理 task-01.3 原型页事务（沿承）。

## §关键证据（接手版）

- lint（2026-11-28）：3 个改动文件 `npx eslint MainLayout.vue perspectiveOptions.js fastViewBarItems.js` → **0 problems**（perspectiveOptions 第 15 行既有格式告警随 `--fix` 一并修复）
- build（2026-11-28）：`npm run build` → **✓ built in 19.20s**，EXIT=0
- 提交（F3.4）：前端 `6765a52` fix(layout)（3 文件，+10/−34），git status 与 spec §4（含 §9.1 必要修正）逐条一致
- 眼验（F3.3）：用户确认「没问题，可以提交闭环」

## §实施记录（接手版）

- 实施超出 spec §4 原列范围的一处必要修正：`mainPaneSize` computed 一并移除、主 Pane 绑定改恒 `:size="100"`——底面板删除后 center 区仅剩单 Pane，旧 localStorage 快照（`main.isMinimized/savedSize`）若仍绑定会把主 Pane 渲染成 0%/70% 开天窗；详见 spec §9.1
- `perspectiveOptions.js` 第 15 行 `[` 后空格为文件既有格式问题，随本 fix `--fix` 修复（文件在 fix 范围内）

## 移交项（接手版）

| 项 | 原因 | 移交给 | 看板编号 |
|---|---|---|---|
| `PanelActions.vue` 无任何使用方（备用组件，头部自注释声明保留） | 经复核为有意保留的备用件；2026-11-28 用户拍板**删除**（底面板已下线，服务对象消失） | 已执行 | 前端 `845aa5c`（登记行 fix-09 已随之撤销） |
| 达梦 `fp_flight_data` 缺 `(status, parsed_time)` 索引（task-01.8 移交项） | 独立后端问题；2026-11-28 用户拍板**撤销登记不立项**（实库仅 1 行无压力） | 已撤销 | 原 fix-08 登记行已删除（详情见 docs/Tasks/task-01.8/ spec §9.7） |
