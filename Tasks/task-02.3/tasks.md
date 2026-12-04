# task-02.3 任务清单：判读详情页改造（去任务概览 + 飞行阶段底部面板）

> 状态：**✅ 已闭环（2026-12-04）**（14 轮用户眼验迭代 + 一次代码审查收尾；lint/build 全绿；前端仓已提交 18 个提交：9b98829 + f7e2138 + ceeec93 + f3fc0d1 + 9641e95 + d63dd36 + d2d0f86 + 892a333 + 41772bc + 722fac3 + 5a8f432 + 7bedc7d + 03bb1bc + a5ee524 + 57fc276 + a4dbb66 + 920bc41 + 1600af0）
> 范围：**纯前端**（判读详情页 + 新增 2 个组件 + 布局层 TabPanel/FastViewBar），后端零改动。
> 迭代过程见 §8~§21；最终形态与验证结果见 spec §9.12~§9.21。

## §0 流程进度总览

| 流程 | 名称 | 状态 | 验收判据 |
|---|---|---|---|
| F1 | 清理任务概览 | ✅ 完成 | 页面无「任务概览」；相关死代码清理干净；lint 无 unused |
| F2 | 阶段底部面板 | ✅ 完成 | 四件套（拖拽调高/收缩/最小化/关闭）全部可用 |
| F3 | 页面接入 | ✅ 完成 | 结果区 + 底部面板上下排布；阶段筛选行为不变 |
| F4 | 验证与收口 | ✅ 完成 | lint/build EXIT=0、眼验通过（14 轮）、双仓提交、文档回填、看板归档 |

## §1 F1 清理任务概览

- [x] F1.1 删除 `.overview-panel` 整段模板（`TaskFileDetailPage.vue` L633-685）
      → 期望：页面不再出现「任务概览」卡片与收起/展开按钮
- [x] F1.2 删除状态 `overviewExpanded`（L43）
      → 期望：无残留引用
- [x] F1.3 删除只服务图1 的计算属性 `rangeText`（L126-130）、`templateText`（L131-135）
      → 期望：无其他使用方（用 Grep 逐个确认）
- [x] F1.4 删除 `detailMeta`（L35）及其两处赋值（loadPage 内）
      → 期望：移除后该 ref 不再只写不读
- [x] F1.5 清理 import：`parseTime`；核对 `display` / `formatOffset` / `durationText` 的其他使用方
      → 期望：eslint `no-unused-vars` 零命中
- [x] F1.6 清理样式：`.overview-*` 全系 + `.summary-panel`/`.summary-section`（含 @media 块内引用）
      → 期望：无孤儿样式残留
- [x] F1.7 `templateRevision` prop 保留声明（父组件 `TaskProjectDetailPage.vue` 仍传值，删声明会 fallthrough 到根 div），加注释说明

## §2 F2 阶段底部面板

- [x] F2.1 新建 `src/renderer/src/pages/task/components/TaskStagePanel.vue`
      → 期望：`<script setup>` + 纯 JS，PascalCase 文件名，与 `pages/task/components/` 同风格
- [x] F2.2 标题栏结构：标题「飞行阶段」+ 副标「点击阶段筛选规则结果」+ `em` 已筛选标 + 「清除筛选」按钮 + 右侧三按钮
      → 期望：与参照实现 `TemplateLogicWorkspace` 的属性视图同构（标题栏 + 内容区 + `PropertiesCloseButton`）
- [x] F2.3 内容区：`.timeline` + `.stage-track` + `.stage-segment`，沿用百分比定位与 `getStageColor` 配色
      → 期望：色带样式与改造前一致（阶段配色唯一来源 `stageColor.js` 不改）
- [x] F2.4 **拖拽调高**：上边缘 8px 热区，`pointerdown/move/up`，clamp `[120px, 60vh]`，拖拽期 `user-select:none` + preventDefault
      → 期望：拖拽实时生效且有上下限
- [x] F2.5 **收缩**：`collapsed` 切换，内容区隐藏、标题栏保留（最小化态下点收缩 = 还原展开）
- [x] F2.6 **最小化**：`minimized` 切换，收成 30px 细窄条（横线图标 + 标题；复用 `assets/common/最小化.svg`，此前零引用）
- [x] F2.7 **关闭**：emit `close`，由父级 `v-if` 移除面板
- [x] F2.8 关闭按钮复用 `PropertiesCloseButton`（共用组件，不改它）
      → 期望：与全项目 Properties 的关闭按钮视觉一致
- [x] F2.9 组件 `.stage-panel` 加 `flex-shrink: 0`（父页面 `.detail-content` 为纵向 flex，面板高度自持不被压缩）

## §3 F3 页面接入

> 实施差异：F3.1 由 spec 原案的「嵌套 Splitpanes」改为 **flex + 固定像素高度**（`.detail-content` 纵向 flex：结果区 `flex:1` + 面板固定高度 `flex-shrink:0`）。原因：面板高度由拖拽像素值直接控制，与 Splitpanes 的百分比控制语义互相打架；spec §9.2 已记录。

- [x] F3.1 外层上下排布：flex 方案（见上）
      → 期望：结果区占满剩余空间，面板固定高度
- [x] F3.2 新增状态 `stagePanelClosed` / `stagePanelHeight`(180) / `stagePanelCollapsed` / `stagePanelMinimized`（全部父级持有）
      → 期望：默认 `false` / `180px` / `false` / `false`
- [x] F3.3 阶段筛选接回：`selectStage(stageId)`（null = 清除筛选）复用现有逻辑，`stageVisibleRuleRows` / `filterTree` 一行不改
      → 期望：`stageVisibleRuleRows` / `filterTree` 不动
- [x] F3.4 结果区标题栏加「飞行阶段」恢复按钮（`stagePanelClosed` 门控显示，TrendCharts 图标；已确认存在于 `@element-plus/icons-vue`）
      → 期望：关闭后可重新打开
- [x] F3.5 页面接 `stagePanelSegments` computed 桥接（`stageTimeline` + `formatOffset`/`durationText`/`segmentStyle` → 组件所需扁平形状）
- [x] F3.6 `.detail-content.inspector-open` 撑高补偿：评估后**保留写死高度**（与新布局兼容，spec §9.3 记录取舍），仅更新注释
- [x] F3.7 清理页面级旧版飞行阶段样式残留 6 处（`.stage-panel`×4 / `.flight-stage-header span` @media / 合并选择器），避免与组件 scoped 样式冲突

## §4 F4 验证与收口

- [x] F4.1 `npm run lint` → 实测：全仓 776 problems（4 errors, 772 warnings）与基线一致；两文件单独 lint **0 errors**（仅剩 2 个存量 prettier warning，均在未改动行 L595/L788）
- [x] F4.2 `npm run build` → 实测：EXIT=0（23.33s）
- [x] F4.3 输出人工眼验清单（§5 的 12 项）交用户逐条核验
- [x] F4.4 前端仓单独一次提交（**9b98829**，2 files changed, +513/−597）+ docs 仓回填（spec §9 / tasks 勾选 / 看板状态）

## §5 眼验清单（交用户逐条核验）

1. 判读详情页不再出现「任务概览」卡片，无「收起/展开」按钮
2. 页面自上而下：头部 → 规则判读结果工作台 → 飞行阶段底部面板
3. 底部面板默认展开，显示完整阶段色带与「点击阶段筛选规则结果」副标
4. 拖拽面板上边缘：高度实时变化，且有上下限
5. 点「收缩」：内容区隐藏，标题栏保留（标题/副标/三按钮都在）
6. 点「最小化」：面板收成细窄条，只剩图标 + 标题
7. 点「关闭」：面板完全消失，结果区占满
8. 关闭后点结果区标题栏的「飞行阶段」按钮：面板重新出现（默认展开态）
9. 点色带某阶段：规则结果树只显示该阶段判读项；标题栏出现「已筛选」标与「清除筛选」按钮
10. 点「清除筛选」：恢复全部规则；再次点同一阶段 = 取消筛选
11. 双击规则行打开检查器：检查器最大化/关闭仍正常，与底部面板互不干扰
12. 窄窗口（<1050px）下布局不溢出

## §6 移交项

| 项 | 说明 | 去向 |
|---|---|---|
| 面板状态不持久化 | 高度/展开态只活在本次运行，刷新回默认 | 已与用户确认口径（D5） |
| 阶段面板尺寸记忆 | 若后续需要跨会话记忆，需新增 localStorage 键 | 后续任务 |
| 图1 五项摘要信息 | 移除后判读详情页不再显示飞行记录/机型机号/规则模板/阶段模板/判读时间范围 | 用户拍板移除（D1） |

## §7 决策记录

| # | 决策 | 结论 | 来源 |
|---|---|---|---|
| D1 | 图1 去向 | 从判读详情页完全去掉 | 用户拍板 |
| D2 | 图2 新视图形态 | 独立底部面板，与结果区上下排布 | 用户拍板 |
| D3 | 交互集合与默认态 | 四件套全做、默认展开 | 用户拍板 |
| D4 | 收缩 vs 最小化 | 收缩保留标题栏；最小化只留细窄条 | 实现侧 |
| D5 | 高度是否记忆 | 不记忆，只活在本次运行 | 实现侧 |
| D6 | 面板状态归属 | 组件内部持有，父级只管 `closed` | 实现侧 |
| D7 | 面板状态归属实施修正 | **全部由父级持有**（`height`/`collapsed`/`minimized`/`closed` 四个 ref 都在页面，组件改为受控 props+emits）：拖拽调高需直接驱动外层 flex 布局，`closed` 也由父级 `v-if` 门控 | 实施修正（覆盖 D6 的「组件内部持有」） |
| D8 | 布局方案 | flex + 固定像素高度（spec 原案嵌套 Splitpanes 否决），理由见 spec §9.2 | 实施修正 |
| D9 | 第 2 轮眼验反馈：界面形式 | **完全采用规则模板编辑器（TemplateLogicWorkspace）属性视图的形式**：外层 Splitpanes 上下分割 + splitter 拖拽调高 + 26px 标签条（图标+标题+X）。变量选择视图参照系否决（用户澄清「直接采用规则模板的界面」） | 用户拍板（2026-12-03） |
| D10 | 第 2 轮眼验反馈：交互集合 | **完全同款**：去掉收缩/最小化按钮，只留 splitter 拖拽 + 标签 X 关闭（推翻第一版 D3/D4 的四件套） | 用户拍板 |
| D11 | 第 2 轮眼验反馈：图3/图4 去除 | 图3（左树「判读工程」标题栏）+ 图4（详情页头部）移除；「查看报告/刷新」移入结果标题栏；返回列表由侧边栏「任务管理」承担 | 用户拍板 |
| D12 | 第 2 轮眼验反馈：处置方式 | 第一版之后的全部工作区改动**先 git checkout 回退**，再按新方案重做（避免新旧方案混杂） | 用户拍板 |
| D13 | 第 3 轮眼验反馈：下区多标签 | **下区做成规则模板编辑器完全一致的多标签属性视图**：「飞行阶段」为固定标签（独立视图），点击结果树 rule/condition 节点新开「属性」标签（X 关闭）；原内嵌检查器整体移除 | 用户拍板（2026-12-03） |
| D14 | 第 3 轮眼验反馈：返回按钮 | 左树标题栏恢复**精简版**：只保留「返回列表」按钮，不显示「判读工程」大标题 | 用户拍板 |
| D15 | 第 4 轮眼验反馈：照搬方式 | 「还是不行，先完全把规则模板搬照过来，再以这个基础改造」——**逐行照搬** TemplateLogicWorkspace 的属性视图实现（外壳/标签条/CSS 变量/:deep 主题），不再手写近似复刻；内容组件改用 **TemplateLogicProperties**（editable=false 只读） | 用户拍板（2026-12-03） |
| D16 | 第 5 轮眼验反馈：内容组件回正 | 用户截图三张质疑「这对吗？？？？？」——图1 属性面板窄条残缺（TemplateLogicProperties 期望模板树行，判读行只有 definition 快照，缺字段表单骨架渲染成残缺布局）；图2 一排同名「属性」标签无法区分。修正：**外壳保留照搬，内容换回 TaskResultProperties**（判读属性只读组件，其类名 box-header/variable-table 等与照搬的 :deep 主题天然重合，观感一致）；标签文字改**节点名** | 用户拍板 |
| D17 | 第 6 轮眼验反馈：标题栏移除 + 公用属性视图 | ①图1（结果标题栏：标题/副标/筛选组/查看报告/刷新）**整条移除，功能全部下线**（刷新靠轮询、报告从任务管理列表进、异常筛选不再可用）；②图2 标签与右侧副标间大段空白去掉（margin-left:auto → 紧跟排列）；③**属性视图公用单视图**：点击不同节点自动切换内容，不新开标签 | 用户拍板（2026-12-03） |
| D18 | 第 7 轮路线：判读详情工作区的形态 | ①整文件复制规则列表界面为弹窗工作区 ②右侧接入判读详情内容 | 用户拍板 |
| D19 | 第 8 轮：判读详情进标签池 | 进标签池、恢复规则列表界面完整结构 | 用户拍板 |
| D20 | 第 9 轮：弹窗形态回退 | **改回路由页面**（取消第 7 轮的弹窗形式），确立「路由页 + 标签池内嵌」终态 | 用户拍板 |
| D21 | 第 10~12 轮：只读化 / 独立标签池 / 布局细节 | ①工作区只读化 + 返回入口 + embedded 去缝隙 ②**独立 `judgement` 标签池**（不与 `templateEdit` 混用）③返回按钮与搜索框同行、标签栏行高齐平、侧边栏保持数据列表选中 | 用户拍板 |
| D22 | 第 13~14 轮：飞行阶段视图 + 结果树 | ①飞行阶段按设计图改版（时间轴标题 + 阶段明细表）②结果树参照规则列表表格风格（筛选框 + 复选框）、左树只显示数据选择的工程并默认展开 | 用户拍板 |
| D23 | 收口：代码审查发现的 6 项问题 | 标签池清池与激活态同步、左树匹配失败不回退、取数按可见工程、明细表与色带时间口径统一、清理失效 `projectStageDirty` 通道 | 实施侧判定（用户已确认闭环） |

## §21 收口：审查 6 项问题修复（920bc41）+ 标签栏行高（1600af0）+ 归档

- [x] R1 标签池清池与激活态同步（`TabPanel.vue`）
- [x] R2 左树匹配失败不再回退全量（`TaskJudgementWorkspace.vue`）
- [x] R3 取数层按可见工程收敛
- [x] R4 明细表与色带时间口径统一
- [x] R5 清理失效的 `projectStageDirty` 通道（与 fix-33 的 `panelStore` 清理同源）
- [x] R6 `TaskFileDetailPage.vue` 相应调整
- [x] R7 标签栏标签占满面板头部高度：标签 30px + 底部滑条 3px = 33px，消除标签下方空白（`1600af0`）
- [x] R8 **最终验证**：`npx eslint` 六个涉及文件 **0 problems**；`npm run lint` 全仓 4 errors 全在无关文件；`npm run build` **EXIT=0**（49.13s）
- [x] R9 前端提交 **920bc41**（3 files, +99/−34）+ **1600af0**（1 file, +19/−6）
- [x] R10 文档回填：spec §9.12~§9.21 + tasks §13~§21 + 看板 §3 → §2 归档

## §20 第 14 轮：结果树参照规则列表表格风格 + 左树单工程过滤（57fc276 + a4dbb66）

- [x] R1 `TaskResultTree.vue`（+72/−6）改**表格风格**：顶部筛选框 + 名称列复选框；`filterText` 树形过滤（保留父链）、`checkedIds` 复选框（selection-change 上抛备用）
- [x] R2 `TaskJudgementWorkspace.vue`（+14/−4）：左树按 `ruleProjectName` 匹配过滤（未匹配兜底全量）、挂载时 `onExpandAll` 默认展开
- [x] R3 `routes.js`（+6/−3）、`TaskFileManagementPage.vue`（+53/−17）
- [x] R4 同批 `a4dbb66`（+16/−1）：数据列表判读结论配色 —— 未通过红 / 通过绿 / 异常琥珀（补齐缺失的 `j-*` 色规则，图标文字一体同色）
- [x] R5 lint 0 problems + build EXIT=0
- [x] R6 前端提交 **57fc276**（4 files, +127/−18）+ **a4dbb66**（1 file, +16/−1）

## §19 第 13 轮：飞行阶段视图按设计图改版（a5ee524）

- [x] R1 `TaskStagePanel.vue`（+301/−48）：**时间轴标题 + 阶段明细表**（替代第 6 轮的单色带）
- [x] R2 `TaskFileDetailPage.vue`（+32/−3）：面板接入
- [x] R3 lint 0 problems + build EXIT=0
- [x] R4 前端提交 **a5ee524**（2 files, +285/−48）

## §18 第 12 轮：返回按钮与搜索框同行 + 标签栏行高齐平 + 侧边栏保持数据列表选中（03bb1bc）

- [x] R1 `FastViewBar.vue`（+17/−9）、`TabPanel.vue`（+7/−3）：返回按钮与搜索框同行、标签栏行高对齐
- [x] R2 `TaskJudgementWorkspace.vue`（+53/−26）
- [x] R3 `RuleProjectTree.vue`（+60/−16）：侧边栏保持数据列表选中态
      ⚠ 本提交同时带入 fix-33 的 `open-stage` 事件（`RuleProjectTree.vue`），回填时按文件归属分别记账
- [x] R4 lint 0 problems + build EXIT=0
- [x] R5 前端提交 **03bb1bc**（4 files, +88/−49）

## §17 第 11 轮：独立 `judgement` 标签池（7bedc7d）

- [x] R1 `panelStore.js`（+9/−7）：新增独立 `judgement` 标签池 —— 修复判读标签混入规则列表页
      ⚠ 本提交同时带入 fix-33 的「移除 `projectStageDirty`」（`panelStore.js`），回填时按文件归属分别记账
- [x] R2 `TabPanel.vue`（+12/−4）、`TaskJudgementWorkspace.vue`（+42/−27）：标签池切换
- [x] R3 lint 0 problems + build EXIT=0
- [x] R4 前端提交 **7bedc7d**（3 files, +36/−27）

## §16 第 10 轮：工作区只读化 + 返回入口 + embedded 去四周缝隙（5a8f432）

- [x] R1 `TaskFileDetailPage.vue`（+9/−3）、`TaskJudgementWorkspace.vue`（+37/−7）
- [x] R2 只读化（判读详情不可编辑）、返回入口补齐、embedded 模式去掉四周缝隙
- [x] R3 lint 0 problems + build EXIT=0
- [x] R4 前端提交 **5a8f432**（2 files, +39/−7）

## §15 第 9 轮：改回路由页面，取消弹窗形式（722fac3）

- [x] R1 `routes.js`（+18/−5）：新增 `TaskJudgementDetail` 路由（`task-files/:taskId/judgement`）
- [x] R2 `TaskFileManagementPage.vue`（+102/−64）：入口由弹窗改 `router.push`
- [x] R3 lint 0 problems + build EXIT=0
- [x] R4 前端提交 **722fac3**（2 files, +56/−64）

## §14 第 8 轮：判读详情标签进标签池（41772bc）

- [x] R1 `TaskJudgementWorkspace.vue`（+176/−15）：标签池接入、标签栏渲染
- [x] R2 `TaskFileManagementPage.vue`（+5/−2）：入口改为开标签
- [x] R3 lint 0 problems + build EXIT=0
- [x] R4 前端提交 **41772bc**（2 files, +164/−17）

## §13 第 7 轮：判读详情工作区起步 + 改造完成（d2d0f86 + 892a333）

- [x] R1 `d2d0f86`（2 files, +1374/−133）：新建 `TaskJudgementWorkspace.vue`（整文件复制规则列表骨架），`TaskFileManagementPage.vue` 接入「详情」按钮 + 弹窗框架
- [x] R2 `892a333`（2 files, +13/−129）：右侧接入判读详情内容，撤掉起步阶段的冗余骨架
- [x] R3 lint 0 problems + build EXIT=0
- [x] R4 前端提交 **d2d0f86** + **892a333**

## §12 第 6 轮眼验反馈改版（d63dd36）

- [x] R1 结果标题栏整条移除：panel-title/筛选组（resultFilter/abnormalRuleRows/visibleRuleRows/selectResultFilter）/查看报告（canPreviewReport 系/openReportPreview/openReport import）/刷新按钮（refreshing/showSuccess 参数）全部下线，表格直绑 `stageVisibleRuleRows`
- [x] R2 下区标签条改两固定标签：「飞行阶段」（X 关闭，恢复按钮移到标签条右侧 header-side）+「属性」（无 X，公用）；下区恒显示（Pane 恒渲染，size 22 / min 10 / max 80）
- [x] R3 公用属性视图：`propertyTabs` 多标签机制删除；点击结果树节点 = `selectedRuleRow` 更新 + 自动切到属性标签；未选节点显示「点击结果树节点查看属性」空态
- [x] R4 去间隙：`.properties-header-side` margin-left auto → 12px（副标/恢复按钮紧跟标签）
- [x] R5 孤儿样式清理：panel-title/section-heading/section-title 全套（模板零引用）+ result-filters 系 + report/refresh 按钮样式 + @media 引用；isAbnormalJudgment import 移除
- [x] R6 lint 0 problems + build EXIT=0（45.52s）
- [x] R7 前端提交 **d63dd36**（1 file changed, +94/−385）+ 本文档回填

## §11 第 5 轮眼验反馈修正（9641e95）

- [x] R1 属性标签内容：TemplateLogicProperties → **TaskResultProperties**（`:definition="activePropertiesTab.row?.definition"`）；移除 TemplateLogicProperties 引用与 nodeClass/label 兜底补丁
- [x] R2 属性标签文字：「属性」→ **节点名**（`tab.row?.name`，兜底「属性」）；飞行阶段标签不变
- [x] R3 确认 TaskResultProperties 根元素 `.task-properties { height:100%; display:flex; overflow:auto }` 与新容器 `.properties-tabs-content`（flex:1/overflow:hidden）兼容
- [x] R4 lint 0 problems + build EXIT=0（39.97s）
- [x] R5 前端提交 **9641e95**（1 file changed, +10/−13）+ 本文档回填

## §10 第 4 轮眼验反馈改版（f3fc0d1）

- [x] R1 样式照搬：`.properties-tabs-panel`（含 `--property-*` CSS 变量）/ `.properties-tab-bar` / `.properties-tabs-header` / `.property-tab` / `.properties-panel` 过渡 / `:deep` 主题全套（properties-title 蓝头、section-header、property-input、变量表、条件布局等约 40 个选择器）自 TemplateLogicWorkspace.vue 逐行复制
- [x] R2 结构照搬：`Transition properties-panel` + `properties-tab-bar` 双层容器 + `properties-tabs-header`（overflow-x auto 横滚、::webkit-scrollbar 隐藏），V3 手写的单层结构弃用
- [x] R3 内容组件：属性标签改用 `TemplateLogicProperties`（`:editable="false"` 只读），判读行补 `nodeClass`（definition.nodeType 小写）/`label`（row.name）兜底字段适配模板树行结构；TaskResultProperties 引用移除
- [x] R4 判读页辅助块保留：`properties-header-side`（副标/已筛选标/清除筛选，仅 stage 标签激活时显示）+ `stage-clear-filter`
- [x] R5 script 标签机制对齐原版命名：`activatePropertiesTab` / `closePropertiesTab` / `activePropertiesId` / `hasProperties`
- [x] R6 lint 三文件 0 problems + build EXIT=0（33.74s）
- [x] R7 前端提交 **f3fc0d1**（1 file changed, +424/−135）+ 本文档回填

## §9 第 3 轮眼验反馈改版（ceeec93）

- [x] R1 TaskStagePanel.vue 改纯内容组件：标签条上移页面统一渲染（多标签并排），组件只渲染色带与空态；去 close emit
- [x] R2 页面下区改多标签属性视图：`propertyTabs`（{id, row}）+ `activeTabId`（'stage' 或 tab.id）+ `stageTabClosed`；`hasDetailTabs` 门控下区 Pane（全关收起、上区 100）
- [x] R3 点击结果树节点（row-click）= 选中 + 开属性标签（重复点击激活已有标签）；@row-dblclick 移除
- [x] R4 属性标签内容 = TaskResultProperties（`:definition="activePropertyTab.row.definition"`）；标签文本「属性」+ properties2 图标 + PropertiesCloseButton，样式逐项对齐 `.property-tab`
- [x] R5 内嵌检查器整体移除：inspectorOpen/inspectorSize/inspectorMaximized/selectedRaw/handleResultSplitResize/closeInspector/toggleInspectorMaximize/statusMetaOf + inspector 全套样式（8 处）+ result-split 系 + inspector-panel transition + @media 引用
- [x] R6 左树标题栏恢复精简版（只「返回列表」按钮 + border-bottom）
- [x] R7 lint 三文件 0 problems + build EXIT=0（39.05s）
- [x] R8 前端提交 **ceeec93**（3 files changed, +371/−606）+ 本文档回填

## §8 第 2 轮眼验反馈改版（f7e2138）

- [x] R1 工作区改动全部回退（TaskFileDetailPage / TaskProjectDetailPage / TaskStagePanel 三个文件 checkout 到 9b98829；其他 AI 在途文件未触碰）
- [x] R2 TaskStagePanel.vue 重写：属性视图同款（26px 标签条 + `properties2-colored.svg` 图标 + `PropertiesCloseButton`；内容区色带保留）；去 height/collapsed/minimized props
- [x] R3 页面布局改外层 Splitpanes（`detail-split` horizontal：结果区 78 / 飞行阶段 22，min 10 / max 80），与 `logic-workspace-split` 同构；关闭面板 = 下 Pane 移除、上 Pane 100
- [x] R4 图4 移除：页头整条删（statusMap/statusMeta/ArrowLeft/detailContentEl/scrollInspectorIntoView/inspector-open 补偿全套清理），「查看报告/刷新」移入结果标题栏（size=small，24px）
- [x] R5 图3 移除：TaskProjectDetailPage 左树 header 删（back-button/header-divider/h1 样式清理；router 另有他用保留）
- [x] R6 结果标题栏 26px 属性视图视觉语言（#c9d8e6 边框系），筛选组恢复 tab 下划线模式
- [x] R7 lint 三文件 0 problems（--fix 后）+ build EXIT=0（41.16s）
- [x] R8 前端提交 **f7e2138**（3 files changed, +345/−716）+ 本文档回填
