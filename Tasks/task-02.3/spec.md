# task-02.3 任务规格：判读详情页改造（去任务概览 + 飞行阶段底部面板）

状态：**🚧 实施完成，待用户眼验**（F1~F4 完成，lint/build 全绿，前端仓已提交 9b98829；差异见 §9）

> 本文档为执行前快照，内容未随实施改动；实际落地与本文的差异见文末「§9 实施后差异」。

## §0a 上游依据

用户需求（2026-12-03，含两张截图）：

> 「新的task任务：对判读详情页进行改造：图1的内容在template页面中去除，图2的内容单独做一个类似规则编辑界面的属性视图一样的视图；在页面的下方显示，并可收缩调整、最小化、关闭等」

- **图1** = 「任务概览」折叠卡片（`TaskFileDetailPage.vue` 的 `.overview-panel`）：标题「任务概览」+ 收起/展开按钮 + 五项摘要（飞行记录 / 机型·机号 / 规则模板 / 阶段模板 / 判读时间范围）。
- **图2** = 「飞行阶段」面板（`TaskFileDetailPage.vue` 的 `.flight-stage-panel`）：标题「飞行阶段」+ 副标「点击阶段筛选规则结果」+ 阶段色带时间轴（起飞 / 空中飞行 / 降落 / 载荷 / 起飞前 …）。

用户拍板三项（见 §3 D1~D3）。

### 调研结论（2026-12-03 读真实代码）

| 项 | 事实 |
|---|---|
| 主战场文件 | 前端 `src/renderer/src/pages/task/TaskFileDetailPage.vue`（2262 行，单文件承载整页） |
| 图1 位置 | `.overview-panel`（L633-685），含 `.overview-header`（收起/展开按钮）+ `.overview-body`（`.summary-panel` 五格） |
| 图1 状态 | `overviewExpanded = ref(true)`（L43）；`detailMeta`（L35）承载 `recordName` / `recordId` |
| 图2 位置 | `.flight-stage-panel`（L687-741），含 `.flight-stage-header` + `.timeline`（`.stage-track` 色带） |
| 图2 状态 | `selectedStageId`（L39）控制筛选；`stageTimeline`（L164-201）算色带分段；`segmentStyle`（L202）算百分比定位 |
| 结果区 | `.result-panel`（L743-844），内部用 `Splitpanes` 做「结果树 / 属性检查器」**上下**分割（`horizontal`） |
| 检查器面板 | `.inspector-panel`，已有**最大化/还原**（`toggleInspectorMaximize` + `FullScreen`/`ScaleToOriginal` 图标）与**关闭**（`PropertiesCloseButton`） |
| 规则编辑器属性视图（参照实现） | `TemplateLogicWorkspace.vue` L743：`<Pane :size="bottomSize" :min-size="hasProperties ? 18 : 0" max-size="80">` + `<Transition name="properties-panel">` + `.properties-tabs-panel`（`.properties-tab-bar` 标题栏 + `.properties-tabs-content` 内容区），关闭按钮用 `PropertiesCloseButton` |
| 关闭按钮组件 | `src/renderer/components/common/PropertiesCloseButton.vue`（18×18 空心 X，hover 变红，全项目 Properties 共用） |
| 图2 数据来源 | `getTaskAnalysisResultAPI(props.taskId)` → `stageAnalysis` → `stage-analysis/1.0` 契约的 `stages[]`（`recognizedWindows`） |
| 嵌入口径 | 判读详情页以 `taskDetail` 标签池嵌在 `TaskProjectDetailPage.vue` 右侧（`TabPanel v-show` 常驻，标签多开互不干扰） |
| 阶段配色 | `src/renderer/src/utils/stageColor.js` —— 全库唯一来源，注释明列「任务详情时间轴（TaskFileDetailPage）」为使用方，**本任务不得改这个文件** |

### 关键约束与耦合核实

- **图1 移除牵连 `detailMeta`**：`detailMeta` 唯一用途是图1 的 `recordName` / `recordId`。移除图1 后 `detailMeta` 变成只写变量 ⇒ 必须一并清理，否则 ESLint 报 `no-unused-vars`。
- **`rangeText` / `templateText` / `parseTime` 同步失效**：三者只服务图1 的五格摘要，移除后成为死代码，须一并删除（`parseTime` 来自 `@utils/date` 的 import 也要清理）。
- **`.detail-content.inspector-open` 的滚动策略会失效**：现状是「展开检查器时由页面承接纵向滚动」（L2183-2190），`.result-panel` 高度写死 `max(820px, calc(100vh - 220px))`。改为「结果区 + 底部面板」上下排布后，纵向空间由底部面板占用，这个「撑高 + 页面滚动」的补偿逻辑需要重新评估（见 §5）。
- **`Splitpanes` 已在本页**：结果树/检查器分割用的是 `horizontal`（上下）。底部面板要「在页面下方」，**不能再套一层 Splitpanes**（两层 Splitpanes 嵌套会让拖拽手势互相干扰）⇒ 采用「结果区 + 底部面板」为同一 `Splitpanes` 的两个 Pane，与参照实现 `TemplateLogicWorkspace` 的结构完全同构。
- **`inspectorMaximized` 与底部面板的优先级**：检查器最大化（占满结果区 Pane）时，底部面板应保留自身高度不被侵占 —— 两者分属不同 Pane，天然互不干扰。
- **`selectedStageId` 筛选逻辑不变**：阶段筛选仍作用于规则结果树（`stageVisibleRuleRows`），只是入口位置从页面中部移到底部面板。

## §0b 接手的前置问题

无前置问题。看板 §4.2 现存 fix-02 / fix-03 / fix-22 与本任务无关。

## §1 任务目标

### 1.1 做什么

1. **移除图1「任务概览」卡片**：判读详情页不再显示该折叠卡片及其五项摘要，腾出的纵向空间给结果工作台。
2. **图2「飞行阶段」改造为底部独立面板**：视觉与交互参照规则编辑器的属性视图（下区全宽面板 + 标题栏），位于页面**下方**，具备四件套交互：
   - **可拖拽调整高度**（拖上边缘）
   - **可收缩**（折叠为标题条）
   - **可最小化**（只留细标题栏）
   - **可关闭**（完全隐藏）

### 1.2 什么算成

- 判读详情页不再出现「任务概览」卡片与「收起/展开」按钮；五项摘要信息随之消失。
- 页面自上而下：头部 → **规则判读结果工作台** → **飞行阶段底部面板**。
- 底部面板默认**展开**，显示完整阶段色带与「点击阶段筛选规则结果」提示。
- 底部面板标题栏含：标题「飞行阶段」+ 副标 + 阶段筛选状态标 + **收缩 / 最小化 / 关闭**三个按钮。
- 收缩后面板收为一条标题栏（内容区隐藏，标题栏保留）；最小化后面板收为更细的窄条（只留图标与标题）；关闭后面板完全隐藏，结果区占满剩余空间。
- 拖拽面板上边缘可调整高度，且有**上下限**（不越界、不把结果区压没）。
- 阶段筛选行为不变：点色带某阶段 → 规则结果树只显示该阶段的判读项；已筛选时标题栏出现「已筛选」标与「清除筛选」按钮。
- `npm run lint` 无新增 error、`npm run build` EXIT=0；**人工眼验通过**（UI 行为改动，静态检查全绿 ≠ 对）。

### 1.3 本任务不碰

- **后端零改动**：阶段数据仍来自 `getTaskAnalysisResultAPI`（`stage-analysis/1.0` 契约），不改接口、不改契约、不改 `ErrorCodeCatalogTest`。
- **不改阶段筛选语义**：`selectedStageId` / `stageVisibleRuleRows` / `filterTree` 一行不动，只改承载位置与外观。
- **不改结果树 / 检查器**：`TaskResultTree`、`TaskResultProperties`、`inspector-panel`（含其最大化/关闭）全部保留原样。
- **不改 `stageColor.js`**：阶段配色是全库唯一来源，本任务只消费不修改。
- **不改 `TaskProjectDetailPage.vue`**：判读工程包装页（左树 + 右侧标签）不动。
- **不改 `PropertiesCloseButton.vue`**：共用组件，样式与行为不动。
- **不做面板尺寸持久化**：面板高度/展开态只活在本次运行（与项目既有「视图模式记忆」口径一致，避免新增 localStorage 键）。

### 1.4 任务分解（流程 → 步骤）

| 流程 | 名称 | 目标 | 产物 | 验收判据 | 对应 spec 章节 |
|---|---|---|---|---|---|
| F1 | 清理任务概览 | 移除图1 卡片与全部死代码 | `TaskFileDetailPage.vue` 改造 | 页面无「任务概览」；lint 无 unused 变量 | §4.1 |
| F2 | 阶段底部面板 | 新建可拖拽/收缩/最小化/关闭的阶段面板组件 | 新增 `components/TaskStagePanel.vue` | 四件套交互全部可用（人工眼验） | §4.2 |
| F3 | 页面接入 | 结果区与底部面板上下排布，阶段筛选接回 | `TaskFileDetailPage.vue` 改造 | 布局与参照实现同构；筛选行为不变（人工眼验） | §4.3 |
| F4 | 验证与收口 | lint + build + 眼验清单 + 双仓提交 + 文档回填 | commit hash + 看板/文档回填 | 全绿 + 眼验通过 + hash 回填 | §6、§7 |

## §2 规格来源与出入

| 来源 | 原文 | 仓库事实 | 本任务采用 |
|---|---|---|---|
| 用户 | 「图1的内容在template页面中去除」 | 「任务概览」全仓**仅** `TaskFileDetailPage.vue` 一处（`RuleProjectDetail.vue` 是「工程概览」，字段为适用机型/ICD版本/默认阶段，无图1 五项） | 图1 整块从判读详情页移除（D1）；「template 页面」经澄清即指判读详情页所嵌的模板标签工作区 |
| 用户 | 「图2的内容单独做一个类似规则编辑界面的属性视图一样的视图」 | 规则编辑器属性视图 = `TemplateLogicWorkspace.vue` L743 的下区 Pane + `.properties-tabs-panel`（标题栏 + 内容区）+ `PropertiesCloseButton` | 阶段面板按同一结构实现：标题栏 + 内容区 + 关闭按钮复用 `PropertiesCloseButton` |
| 用户 | 「在页面的下方显示」 | 现状图2 在结果区**上方**（页面中部） | 移到页面**底部**，结果区在其上方（与参照实现同构） |
| 用户 | 「并可收缩调整、最小化、关闭等」 | 检查器面板已有最大化/关闭（`toggleInspectorMaximize` / `PropertiesCloseButton`） | 四件套全做：拖拽调高 / 收缩 / 最小化 / 关闭（D3） |

## §3 决策点（已确认）

| # | 决策 | 结论 | 来源 |
|---|---|---|---|
| D1 | 图1「任务概览」卡片去向 | **从判读详情页完全去掉**（含五格摘要与收起/展开按钮）。备选：默认折叠保留 / 压缩成窄摘要条——均否决 | 用户拍板 |
| D2 | 图2 新视图形态 | **独立底部面板**：贴在页面下方，与结果工作台上下排布。备选：与结果区同屏 Splitpanes 分割——否决（页面已有 `Splitpanes`，再套一层会让拖拽手势互相干扰） | 用户拍板 |
| D3 | 面板交互集合与默认态 | **四件套全做、默认展开**：拖拽调高 + 收缩 + 最小化 + 关闭 | 用户拍板 |
| D4 | 「收缩」与「最小化」的区别 | 收缩 = 保留标题栏（含标题/副标/三按钮），内容区隐藏；最小化 = 只留一条细窄条（图标 + 标题，无副标与按钮），占用高度最小 | 实现侧定案（两者若都退化为同一种形态就失去四件套的意义） |
| D5 | 面板高度是否记忆 | **不记忆**，只活在本次运行。不新增 localStorage 键 | 实现侧（与项目既有「视图模式记忆」口径一致，避免散落键） |
| D6 | 面板状态存哪 | 组件内部 `ref`（`collapsed` / `minimized` / `closed` / `height`），父级只管 `closed` 以决定是否渲染 | 实现侧（参照实现的 `hasProperties` 模式） |

## §4 实施范围

**唯一实施对象**：前端仓 `frontend/flight-platform-frontend/`，**后端零改动**。

### 4.1 F1 清理任务概览

`TaskFileDetailPage.vue`：

- 删除 `.overview-panel` 整段模板（L633-685）。
- 删除状态：`overviewExpanded`（L43）。
- 删除只服务图1 的计算属性：`rangeText`（L126-130）、`templateText`（L131-135）。
- 删除 `detailMeta`（L35）及其赋值（`detailMeta.value = detailResponse || {}`，L504）—— 移除图1 后该 ref 只写不读，属死代码。
- 删除 `parseTime` import（L18）；核对 `display` / `formatOffset` / `durationText` 是否还有其他使用方，无则一并清理。
- 删除对应样式：`.overview-panel` / `.overview-header` / `.overview-title` / `.overview-actions` / `.overview-toggle` / `.overview-body` / `.overview-clip` / `.overview-chevron` 及 `.overview-panel .summary-panel` 系列（L1785-1879、L1842-1879、L2090-2113、L2023-2025）。

### 4.2 F2 阶段底部面板

新增文件：`src/renderer/src/pages/task/components/TaskStagePanel.vue`

- props：`stages`（Array，计算好的分段）、`selectedStageId`（String|null）、`loading`（Boolean）、`schemaSupported`（Boolean）、`active`（Boolean，任务是否进行中，用于空态文案）
- emits：`select(stageId)`、`clear-select`
- 结构（照搬参照实现）：
  - `.stage-panel-header`：标题「飞行阶段」+ 副标「点击阶段筛选规则结果」+ `em` 已筛选标 + 「清除筛选」按钮 + 右侧三按钮（收缩 / 最小化 / 关闭）
  - `.stage-panel-content`：`.timeline` + `.stage-track` + `.stage-segment`（沿用现有 `segmentStyle` 百分比定位与 `getStageColor` 配色）
- 交互：
  - **拖拽调高**：面板上边缘 8px 热区，`pointerdown` → `pointermove` → `pointerup`，实时改 `height`（clamp 到 `[120, 60vh]`），松手移除监听
  - **收缩**：`collapsed` 切换 ⇒ 内容区 `v-show=false`，标题栏保留
  - **最小化**：`minimized` 切换 ⇒ 只留细窄条（高度 ~28px，仅图标 + 标题）
  - **关闭**：emit `close` ⇒ 父级置 `stagePanelClosed=true`，面板 `v-if` 移除
  - 关闭后再打开的入口：面板关闭后需能恢复 —— 在结果区面板标题栏右侧放一个「飞行阶段」图标按钮，点击重新打开（否则用户关掉就再也回不来，属死路）

### 4.3 F3 页面接入

`TaskFileDetailPage.vue`：

- 现有 `.result-panel` 内的 `Splitpanes`（结果树/检查器）保留不动。
- **外层**新增一层上下排布：结果区在上、阶段面板在下。

  > 实现取舍：现状 `Splitpanes` 已用于「结果树 / 检查器」上下分割。若再套一层 `Splitpanes`（上=结果区、下=阶段面板），会出现嵌套 Splitpanes —— 参照实现 `TemplateLogicWorkspace.vue` 正是这个结构（上区内部还有一层 Splitpanes），已验证可行，且 splitpanes 3.x 支持嵌套（`:push-other-panes="false"` 防止连带推动）。**采用嵌套方案**，与规则编辑器完全同构。

- 状态：`stagePanelClosed`（Boolean，默认 false）；`stagePanelHeight`（Number，供拖拽）；`stagePanelCollapsed` / `stagePanelMinimized` 传组件内部或由父级持有（父级持有更利于 `closed` 与结果区高度联动）。
- 阶段筛选回调：`selectStage(stageId)` / `clearStageFilter()` 复用现有逻辑，**逻辑一行不改**（`selectStage` 已存在，只改调用方）。
- 移除图1 后，`.detail-content` 的 `gap` 与 `padding` 需重排：现在是「概览 + 阶段 + 结果」三块间距，改成「结果 + 阶段面板」两块。
- `.detail-content.inspector-open` 的「撑高 + 页面滚动」补偿（L2183-2190）需重新评估：底部面板占位后，结果区高度应改为「占满剩余空间」，不再写死 `max(820px, calc(100vh - 220px))`。

## §5 关键行为契约

- **图1 彻底移除**：不保留任何折叠残迹；相关 state / computed / import / style 一并清理干净，lint 无 unused。
- **底部面板默认展开**：`collapsed=false`、`minimized=false`、`closed=false`，初始高度取一个合理默认值（如 180px）。
- **四态互斥优先级**：`closed` > `minimized` > `collapsed` > 展开。关闭后由结果区标题栏的「飞行阶段」按钮恢复（**必须提供恢复入口**，否则关闭即不可逆）。
- **拖拽调高有上下限**：最小 120px（保证色带可见），最大 `60vh`（不侵占结果区全部空间）；拖拽期间禁用文字选中。
- **阶段筛选语义不变**：`selectedStageId` 仍由 `selectStage` 切换（再次点击同阶段 = 取消筛选），`stageVisibleRuleRows` / `filterTree` 不动。
- **面板内容随任务刷新**：阶段数据来自轮询 `loadPage`，面板内容跟随 `stageTimeline` 自动更新；面板自身的展开/最小化/关闭状态不随轮询重置。
- **不持久化**：面板状态只活在组件实例内，刷新页面回到默认展开态。

## §6 验证方案

```bash
# V1 静态检查（新增 error 应为 0；存量 error 数量与 HEAD 基线一致）
cd frontend/flight-platform-frontend && npm run lint

# V2 构建
cd frontend/flight-platform-frontend && npm run build   # 期望 EXIT=0
```

人工眼验清单（UI 行为改动，静态检查全绿 ≠ 对）：

1. 判读详情页不再出现「任务概览」卡片，无「收起/展开」按钮
2. 页面自上而下：头部 → 规则判读结果工作台 → 飞行阶段底部面板
3. 底部面板默认展开，显示完整阶段色带与「点击阶段筛选规则结果」副标
4. 拖拽面板上边缘：高度实时变化，且有上下限（拖到最小不再变小、拖到最大不再变大）
5. 点「收缩」：内容区隐藏，标题栏保留（标题/副标/三按钮都在）
6. 点「最小化」：面板收成细窄条，只剩图标 + 标题
7. 点「关闭」：面板完全消失，结果区占满
8. 关闭后点结果区标题栏的「飞行阶段」按钮：面板重新出现（默认展开态）
9. 点色带某阶段：规则结果树只显示该阶段判读项；标题栏出现「已筛选」标与「清除筛选」按钮
10. 点「清除筛选」：恢复全部规则；再次点同一阶段 = 取消筛选
11. 双击规则行打开检查器：检查器最大化/关闭仍正常，与底部面板互不干扰
12. 窄窗口（<1050px）下布局不溢出

## §7 风险

| # | 风险 | 处置 |
|---|---|---|
| R1 | 移除图1 后 `detailMeta` / `rangeText` / `templateText` / `parseTime` 成为死代码 | 一并清理；lint 校验（`no-unused-vars`） |
| R2 | 嵌套 `Splitpanes` 拖拽手势互相干扰 | 与参照实现 `TemplateLogicWorkspace` 同构（同为「上区内嵌 Splitpanes + 下区 Pane」）；`:push-other-panes="false"` 防止连带推动；实机眼验拖拽手势 |
| R3 | 关闭面板后无法恢复（死路） | 结果区面板标题栏提供「飞行阶段」按钮重新打开 |
| R4 | 底部面板挤占结果区空间 | 高度 clamp `[120px, 60vh]`；结果区改为占满剩余空间而非写死 `820px` |
| R5 | `.detail-content.inspector-open` 的滚动补偿逻辑与新布局冲突 | 改为「结果区 + 底部面板」共用剩余高度，移除写死高度；检查器展开态下底部面板仍可见 |
| R6 | 阶段面板与检查器两个面板同时展开，纵向空间不足 | 两者分属不同 Pane，各自独立；检查器最大化只影响结果区 Pane 内部 |
| R7 | 拖拽时误选中文本 | 拖拽热区加 `user-select: none` + `pointerdown` 阻止默认 |
| R8 | 面板高度写死导致小窗口溢出 | 用 `vh` 上限 + `min-height` 兜底；`@media (max-width: 1050px)` 下收窄 |

## §8 待澄清项

无。

## §9 实施后差异

### 9.1 布局方案：嵌套 Splitpanes → flex + 固定像素高度（覆盖 §4.3 原案）

spec §4.3 原定「外层再套一层 Splitpanes（上=结果区、下=阶段面板）」，实施改为 **flex 方案**：`.detail-content` 保持纵向 flex，结果区 `flex: 1; min-height: 0`，`TaskStagePanel` 固定像素高度 + `flex-shrink: 0`。

**否决嵌套方案的原因**：拖拽调高是像素语义（`update:height` 传 px），Splitpanes 是百分比语义，两者映射会互相打架——拖拽 emit 的像素高度无法可靠换算成 Pane 百分比（尤其窗口 resize 时），且嵌套 Splitpanes 的手势冲突风险（R2）比预想更难兜。flex 方案下高度由页面 `stagePanelHeight` ref 直接驱动，无换算层。

### 9.2 面板状态全部父级持有（修正 D6）

D6 原定「组件内部 ref 持有 collapsed/minimized/closed/height，父级只管 closed」。实施修正为**四个状态全部由父级持有**（`stagePanelHeight` / `stagePanelCollapsed` / `stagePanelMinimized` / `stagePanelClosed` 四个 ref 都在 `TaskFileDetailPage.vue`），组件改为受控 props + emits。原因：高度变化必须实时驱动外层 flex 布局，组件内部持有会把布局决策拆散在两处。

### 9.3 inspector-open 撑高补偿：保留写死高度（修正 §4.3 / R5 预案）

§4.3 原计划「`.detail-content.inspector-open .result-panel` 改占满剩余空间，不再写死 `max(820px, calc(100vh - 220px))`」。实施评估后**保留原补偿**，理由：

- 展开检查器时结果区写死 ≥820px 保证检查器（Splitpanes 50%）有约 410px 可读高度——这是原本就有的可读性下限，改成「占满剩余空间」会让该下限随底部面板高度浮动；
- `.detail-content.inspector-open` 的 `overflow-y: auto` 承接滚动，底部面板（固定高度、`flex-shrink: 0`）跟在结果区之后随页面滚动，仍可见可达；
- 面板拖拽调高在该模式下仍正常（改变总高度 → 滚动区间变化）。

仅将注释更新为说明与底部面板的关系。若眼验发现检查器展开态体验不佳，再回评此项。

### 9.4 实施新增：页面级旧样式残留清理（§4.1 清单之外）

实施时发现 6 处旧版飞行阶段面板的页面级样式残留（早于本任务的 `.stage-panel` 命名与组件冲突，父 scoped 样式会作用于子组件根元素，不清理会覆盖组件样式）：

- `.stage-panel` 基础样式（padding/background/border 与组件冲突，仅 `flex-shrink: 0` 移入组件）
- `.stage-panel` 两处覆盖样式（L1130 / L1240 附近）
- `.stage-panel, .result-table-panel, .inspector-panel` 合并选择器（去掉 `.stage-panel`）
- `.stage-panel .section-heading`（组件内无该类，纯孤儿样式）
- `@media (max-width: 760px)` 内 `.flight-stage-header span`（组件内已有对应处理）

### 9.5 组件 props/emits 与 §4.2 原案的出入

| §4.2 原案 | 实际 | 原因 |
|---|---|---|
| `stages`（分段数组） | `segments`（扁平形状：id/key/name/style/startLabel/endLabel/durationLabel） | 页面用 `stagePanelSegments` computed 桥接（`stageTimeline` + `formatOffset`/`durationText`/`segmentStyle`），组件保持纯展示、零业务 import |
| `loading` + `active` 两个布尔 | `running` 单布尔 | 空态文案只需「执行中与否」一个维度 |
| emit `select(stageId)` + `clear-select` | 仅 `select`（传 `null` = 清除筛选） | 少一个事件，语义一致 |

另：`templateRevision` prop **保留声明**（未在 §4.1 删除清单里，实施时确认父组件 `TaskProjectDetailPage.vue` 仍在传值，删声明会让它 fallthrough 到根 div），加注释说明暂无展示方。

### 9.6 验证结果

- **lint**：两文件单独 lint **0 errors**（仅剩 2 个存量 prettier warning，均在未改动行 L595/L788，属 HEAD 基线）；全仓 776 problems（4 errors, 772 warnings）与基线一致，无新增。
- **build**：`npm run build` EXIT=0（23.33s）。
- **TrendCharts 图标**：已确认存在于 `@element-plus/icons-vue`（`dist/index.js` L5529 导出，main.js 全局注册生效）。
- **提交**：前端仓 `9b98829`（2 files changed, +513/−597，只含本任务 2 个文件）。
- **眼验**：12 项清单已交用户（tasks §5），结果待回填。

### 9.7 第 2 轮眼验反馈改版（f7e2138，覆盖 §1.2 / §4.2 / §4.3 / §5）

用户眼验后提出「还是不对，直接采用规则模板的界面就行了，飞行阶段是一个独立的视图，不依赖于规则模板」——参照系从变量选择视图（TemplateAddVariableDialog）**更正为规则模板编辑器（TemplateLogicWorkspace）的属性视图**，并拍板：交互完全同款（去收缩/最小化）、第一版之后的全部工作区改动先回退再重做。

实施内容（与 `logic-workspace-split` 逐项同构）：

| 要素 | 实施 |
|---|---|
| 布局 | 外层 `Splitpanes.detail-split`（horizontal）：上 Pane 结果区（`78`，min 30）+ 下 Pane 飞行阶段（`22`，min 10 / max 80）；关闭面板 = 下 Pane 移除、上 Pane `100` |
| 调高 | splitter 拖拽（Splitpanes 原生），**废弃**第一版的上边缘 8px 热区 + 像素 clamp 方案 |
| 标题栏 | 26px 标签条：`DpiIcon(properties2-colored.svg)` + 「飞行阶段」+ `PropertiesCloseButton`，配色对齐 `.property-tab.active`（`#e9f2fb` / `#185a91` / 边框 `#b9cee2`）；标签条右侧放副标 + 已筛选标 + 清除筛选 |
| 交互 | 只留拖拽 + X 关闭；收缩/最小化按钮删除（推翻 D3/D4 四件套） |
| 图4 | 页头整条移除（含 statusMap/statusMeta/detailContentEl/scrollInspectorIntoView/inspector-open 撑高补偿全套死代码）；「查看报告/刷新」移入结果标题栏（el-button size=small） |
| 图3 | TaskProjectDetailPage 左树 header 移除；返回列表由侧边栏「任务管理」承担 |
| 结果标题栏 | 26px、白底、下边框 `#c9d8e6`；筛选组恢复基础层 tab 下划线模式（视觉规范层的药丸覆盖删除） |
| 检查器吸附 | `scrollInspectorIntoView` 体系随「页面滚动」模式一并移除（Splitpanes 管高度，无页面滚动） |

验证：三文件 eslint 0 problems（--fix 修缩进）、build EXIT=0（41.16s）、前端提交 `f7e2138`（+345/−716）。

### 9.8 第 3 轮眼验反馈改版（ceeec93）：下区多标签属性视图（覆盖 9.7 的单面板结构）

用户反馈「顶部的返回按钮没了」+「把规则模板的属性视图也加进来，点击对应的 rule、condition 节点可以展开」，拍板：下区做成与规则模板编辑器完全一致的多标签属性视图；左树标题栏恢复精简版。

- **下区** = `.properties-tabs-panel`（视觉逐项对齐 TemplateLogicWorkspace）：26px 标签条上「飞行阶段」为固定标签（独立视图，不依赖模板数据），点击结果树 rule/condition 节点（row-click）新开「属性」标签（重复点击激活已有标签），标签带 `properties2-colored.svg` 图标 + `PropertiesCloseButton`；标签条右侧放副标/已筛选标/清除筛选（仅飞行阶段激活时）
- **内嵌检查器整体移除**：inspectorOpen/inspectorSize/inspectorMaximized/selectedRaw/handleResultSplitResize/closeInspector/toggleInspectorMaximize/statusMetaOf 及全套 inspector 样式（result-split/inspector-panel transition/@media 引用）——属性展示统一走下区标签（TaskResultProperties 复用，`:definition` 取激活标签行）
- **TaskStagePanel 改纯内容组件**：标签条逻辑上移页面，组件只渲染色带/空态（`segments`/`selectedStageId`/`hasStages`/`schemaSupported`/`running` + `select` emit）
- **状态模型**：`propertyTabs`（{id, row}）+ `activeTabId`（'stage' 或 tab.id）+ `stageTabClosed`；`hasDetailTabs` 门控下区 Pane——全部标签关闭后下区收起、结果区 100%；`resetPageState` 同步重置
- **左树标题栏恢复精简版**：只保留「返回列表」按钮（不再显示「判读工程」大标题）
- 验证：三文件 eslint 0 problems、build EXIT=0（39.05s）、前端提交 `ceeec93`（+371/−606）

### 9.9 第 4 轮眼验反馈改版（f3fc0d1）：逐行照搬规则模板属性视图（覆盖 9.8 的手写复刻）

用户反馈「还是不行，先完全把规则模板搬照过来，再以这个基础改造」——V3 的手写近似复刻弃用，改为**逐行照搬** TemplateLogicWorkspace.vue 的属性视图实现，再作判读改造：

- **样式照搬**：`.properties-tabs-panel`（含 `--property-border/-soft/-heading/-text/-header` CSS 变量）、标签条、`.property-tab`、`properties-panel` 过渡、`:deep` 主题全套（properties-title 17px 蓝头、section-header、property-input/select、变量/参数表、条件布局修正等约 40 个选择器）逐行复制——V3 手写块的差异（卡片圆角、字重、无 :deep 主题）全部消除
- **内容组件升级**：属性标签改用规则模板的 `TemplateLogicProperties`（`:editable="false"` 只读模式），判读行构造时补 `nodeClass`（`definition.nodeType` 小写）与 `label`（节点名）适配模板树行结构；V3 用的 `TaskResultProperties` 引用移除
- **结构照搬**：`Transition properties-panel` + `properties-tab-bar` 双层容器（V3 是单层 header+content）；标签机制函数名对齐原版（`activatePropertiesTab`/`closePropertiesTab`/`activePropertiesId`/`hasProperties`）
- **保留的判读页辅助块**（原版没有、判读页特有）：标签条右侧 `properties-header-side`（副标/已筛选标/清除筛选）与 `.stage-clear-filter`
- 验证：三文件 eslint 0 problems、build EXIT=0（33.74s）、前端提交 `f3fc0d1`（+424/−135）

### 9.10 第 5 轮眼验反馈修正（9641e95）：内容组件回正（修正 9.9 的过度照搬）

用户三张截图质疑「这对吗？？？？？」，两个问题均为 9.9 把内容组件也照搬所致：

1. **属性面板窄条残缺**：`TemplateLogicProperties` 期望模板树行（变量引用、绘图配置、阶段选项等上下文字段），判读行只有 `definition` 快照——缺字段的表单骨架在判读数据下渲染成残缺布局（含不该出现的分组绘图配置表单）。
2. **一排同名「属性」标签**：照搬了模板编辑器「所有标签同名」的行为，判读页节点多、连续点击后无法区分。

修正（「以这个基础改造」的正确落点——外壳照搬保留，内容回归判读语义）：

- 属性标签内容换回 **TaskResultProperties**（判读属性只读组件，`:definition` 传入）；其类名体系（`box-header`/`variables-body`/`variable-table`/`signal-name-row`/`section-arrow` 等）本就与照搬的 `:deep` 主题重合（该组件当初按模板属性类名改造），主题自动生效，观感与模板属性视图一致
- 属性标签文字改为**节点名**（`tab.row?.name`，兜底「属性」），同名标签问题消除
- 移除 `TemplateLogicProperties` 引用与 `nodeClass`/`label` 兜底补丁
- 验证：lint 0 problems、build EXIT=0（39.97s）、前端提交 `9641e95`（+10/−13）

### 9.11 第 6 轮眼验反馈改版（d63dd36）：标题栏移除 + 公用属性视图（覆盖 9.10 的多标签模型）

用户两项截图反馈拍板（D17）：

1. **结果标题栏（图1）整条移除**——标题「规则判读结果」/副标/「全部规则·异常检测项」筛选组/「查看报告」「刷新」按钮**全部下线**（刷新靠 1 秒轮询自动更新，报告从任务管理列表进入，异常筛选功能不再可用）；表格直绑 `stageVisibleRuleRows`，`resultFilter`/`abnormalRuleRows`/`visibleRuleRows`/`refreshing`/`canPreviewReport` 系/openReportPreview 与全套孤儿样式（panel-title/section-heading 系，模板零引用）删除。
2. **标签与副标间空白去掉**——`properties-header-side` 的 `margin-left: auto` 改 `12px`，紧跟标签排列。
3. **属性视图公用单视图**——标签条固定两标签：**「飞行阶段」（X 关闭，恢复按钮移至标签条右侧）+「属性」（无 X，公用）**；点击结果树节点 = `selectedRuleRow` 更新 + 自动切到属性标签，内容随之切换，不再新开标签；`propertyTabs` 多标签机制删除；未选节点时空态提示；下区 Pane 恒渲染（size 22 / min 10 / max 80）。

验证：lint 0 problems、build EXIT=0（45.52s）、前端提交 `d63dd36`（+94/−385）。

### 9.12 第 7 轮：判读详情工作区「起步 + 改造完成」（d2d0f86 + 892a333，覆盖 §1.1 的①~③路线）

用户第 2 轮拍板后的路线在第 7 轮落地：**整文件复制规则列表界面（`RuleProjectWorkspace`）为判读详情工作区**，数据列表「详情」按钮弹出该工作区。

- `d2d0f86`（2 files, +1374/−133）：新建 `TaskJudgementWorkspace.vue`（整文件复制规则列表骨架），`TaskFileManagementPage.vue` 接入「详情」按钮 + 弹窗框架
- `892a333`（2 files, +13/−129）：工作区改造 —— 右侧接入判读详情内容，撤掉起步阶段的冗余骨架

⇒ 第 7 轮结束时形成「弹窗形态的判读详情工作区」，这是后续 8~14 轮的基座。

### 9.13 第 8 轮：判读详情标签进标签池（41772bc）

判读详情不再独占弹窗，改为**进标签池**、恢复规则列表界面的完整结构（工作区 + 标签栏）。

- `TaskJudgementWorkspace.vue`（+176/−15）：标签池接入、标签栏渲染
- `TaskFileManagementPage.vue`（+5/−2）：入口改为开标签

### 9.14 第 9 轮：改回路由页面（722fac3，取消弹窗形式）

**回退第 7 轮的弹窗形态**：判读详情改为路由页面。

- `routes.js`（+18/−5）：新增 `TaskJudgementDetail` 路由（`task-files/:taskId/judgement`）
- `TaskFileManagementPage.vue`（+102/−64）：入口由弹窗改 `router.push`

⇒ 至此确立最终形态：**路由页 + 标签池内嵌**。

### 9.15 第 10 轮：工作区只读化 + 返回入口 + embedded 去四周缝隙（5a8f432）

- `TaskFileDetailPage.vue`（+9/−3）、`TaskJudgementWorkspace.vue`（+37/−7）
- 只读化（判读详情不可编辑）、返回入口补齐、embedded 模式去掉四周缝隙

### 9.16 第 11 轮：独立 `judgement` 标签池（7bedc7d，修复判读标签混入规则列表页）

判读详情标签此前**写进了 `templateEdit` 池**（规则模板池）⇒ 判读标签出现在规则列表页。

- `panelStore.js`（+9/−7）：新增独立 `judgement` 标签池
- `TabPanel.vue`（+12/−4）、`TaskJudgementWorkspace.vue`（+42/−27）：标签池切换

⇒ 与 fix-33 共用 `templateEdit` 池的阶段模板方案**并行不冲突**（两个池各自独立）。

### 9.17 第 12 轮：返回按钮与搜索框同行 + 标签栏行高齐平 + 侧边栏保持数据列表选中（03bb1bc）

- `FastViewBar.vue`（+17/−9）、`TabPanel.vue`（+7/−3）：返回按钮与搜索框同行、标签栏行高对齐
- `TaskJudgementWorkspace.vue`（+53/−26）
- `RuleProjectTree.vue`（+60/−16）：侧边栏保持数据列表选中态

### 9.18 第 13 轮：飞行阶段视图按设计图改版（a5ee524）

- `TaskStagePanel.vue`（+301/−48）：**时间轴标题 + 阶段明细表**（替代第 6 轮的单色带）
- `TaskFileDetailPage.vue`（+32/−3）：面板接入

### 9.19 第 14 轮：结果树参照规则列表表格风格 + 左树单工程过滤（57fc276）

- `TaskResultTree.vue`（+72/−6）：结果树改为**表格风格**（顶部筛选框 + 名称列复选框），`filterText` 树形过滤（保留父链）、`checkedIds` 复选框（selection-change 上抛备用）
- `TaskJudgementWorkspace.vue`（+14/−4）：左树按 `ruleProjectName` 匹配过滤（未匹配兜底全量）、挂载时 `onExpandAll` 默认展开
- `routes.js`（+6/−3）、`TaskFileManagementPage.vue`（+53/−17）
- 同批 `a4dbb66`（+16/−1）：数据列表判读结论配色 —— 未通过红 / 通过绿 / 异常琥珀（补齐缺失的 `j-*` 色规则，图标文字一体同色）

### 9.20 收口：审查发现的 6 项问题修复（920bc41）+ 标签栏行高（1600af0）

第 14 轮后做了一次代码审查，修复 6 项问题（`920bc41`，3 files, +99/−34）：

| # | 问题 | 处置 |
|---|---|---|
| 1 | 标签池清池与激活态不同步 | `TabPanel.vue` 标签池清理与激活态同步修正 |
| 2 | 左树匹配失败会回退全量 | `TaskJudgementWorkspace.vue` 匹配失败不再回退全量（保持空态提示） |
| 3 | 取数层未按可见工程收敛 | 取数按可见工程过滤 |
| 4 | 明细表与色带时间口径不统一 | 两处时间口径统一 |
| 5 | `projectStageDirty` 通道失效 | 清理失效通道（与 fix-33 的 `panelStore` 清理同源） |
| 6 | —— | `TaskFileDetailPage.vue` 相应调整（+41/−21） |

`1600af0`（`TabPanel.vue`，+19/−6）：标签栏标签占满面板头部高度 —— 标签 30px + 底部滑条 3px = **33px**，消除标签下方空白（与第 12 轮的行高齐平诉求闭环）。

### 9.21 最终验证结果（2026-12-04 收口）

| 项 | 命令 / 做法 | 结果 |
|---|---|---|
| 前端静态检查 | `npx eslint` 六个 task-02.3 涉及文件（`TaskFileDetailPage.vue` / `TaskJudgementWorkspace.vue` / `TaskStagePanel.vue` / `TaskResultTree.vue` / `TabPanel.vue` / `TaskFileManagementPage.vue`） | **0 problems** |
| 前端全仓 lint | `npm run lint` | 293 problems（**4 errors, 289 warnings**）；4 个 error 全在无关文件（`data/icd/treeContextMenu.js` ×3、`TemplateConditionProperties.vue` ×1），与 task-02.3 无关；warning 由基线 772 降至 289（期间被 `--fix` 清理） |
| 前端构建 | `npm run build` | **EXIT=0**（49.13s） |
| 后端 | 零改动 | 无需编译 / 测试 |
| 提交 | 前端 18 个提交：`9b98829` `f7e2138` `ceeec93` `f3fc0d1` `9641e95` `d63dd36` `d2d0f86` `892a333` `41772bc` `722fac3` `5a8f432` `7bedc7d` `03bb1bc` `a5ee524` `57fc276` `a4dbb66` `920bc41` `1600af0` | 工作区干净 |
| 眼验 | 14 轮用户眼验 + 一次代码审查 | **用户确认闭环（2026-12-04）** |

⚠ **与并发任务的交叉**：`03bb1bc` 同时带入了 `RuleProjectTree.vue` 的 `open-stage` 事件（fix-33 的一半），
`7bedc7d` 同时带入了 `panelStore.js` 移除 `projectStageDirty`（fix-33 的另一半）——
两个任务的提交在文件层面天然交织，回填时按文件归属分别记账，不重复计入。
