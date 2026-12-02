# fix-24 数据列表页：列精简、判读信息合并与密度优化

立项日期：2026-12-01
过程稿：docs/Fixs/fix-24/
状态：✅ 已闭环（2026-12-02 用户眼验通过；第三轮迭代同日验证通过并提交）
关联：task-01.3（「新任务管理多视图」交付物，本页是其实例）｜fix-18（统计横幅与「任务进度」列的来源）

## 1. 需求原文（用户 2026-12-01）

> 新的fix任务：数据列表页面
> 1. 去除飞机号列，把机号改为飞机号；
> 2. 处理状态、任务进度、通过情况合并一列显示；
> 3. 任务类型不再显示为手动或自动，而是有其他类型，取决于数据类型，暂时可先预留，不做具体的接口；
> 4. 查询一下这个表格一行的所占的高度，然后降低这个高度；
> 5. 图1这个高度也要降低，把每格的内容尽量一行显示；
> 先分析出文档吧

图 1 = 页面顶部「任务统计横幅」截图：任务总数 2 个任务 + 构成条；判读成功 1（50%）；判读异常 1（50%）；正在执行 0。

## 2. 现状快照（2026-12-01 代码核实）

### 2.1 页面与视图

- 路由名 `TaskFileManagement`（默认首页 `/`），组件 [TaskFileManagementPage.vue](../../../frontend/flight-platform-frontend/src/renderer/src/pages/task/TaskFileManagementPage.vue)。
- 两种视图：树形工作区 / 列表模式；**统计横幅与表格两个视图共用**。

### 2.2 表格现有 13 列（L190-308）

| 顺序 | 列名 | 字段 | 宽度 | 备注 |
|---|---|---|---|---|
| 1 | 机型 | planeType | 90 | 居中 |
| 2 | 机号 | planeCode | 90 | 居中 |
| 3 | 出厂编号 | factoryNumber | 110 | |
| 4 | 飞机号 | aircraftNumber | 110 | ← 需求 1 要求去除 |
| 5 | 日期 | createTime | 110 | 可排序 |
| 6 | 文件名称 | dataName | min 200 | 可排序，蓝色文件名 |
| 7 | 文件大小 | dataSize | 100 | 可排序 |
| 8 | 任务类型 | taskType | 90 | 手动/自动徽标 ← 需求 3 |
| 9 | 处理状态 | judgeStatus | 105 | 可排序 ← 需求 2 合并源 |
| 10 | 任务进度 | progress/currentPhase | 150 | 两行（进度条+阶段）← 需求 2 合并源 |
| 11 | 通过情况 | judgeSummary | 190 | ← 需求 2 合并源 |
| 12 | 规则详情 | — | 95 | 按钮 |
| 13 | 操作 | — | 100 | 预览/下载 |

固定宽度合计（不含文件名称 min 200）= **1340px**，加文件名称 200 ⇒ **1540px**。

### 2.3 行高实测（需求 4）

依据 Element Plus 2.x 主题 CSS（`node_modules/element-plus/theme-chalk/el-table.css`）与页面自定义样式：

| 项 | 规则 | 高度 |
|---|---|---|
| 单元格 | `.el-table--default .el-table__cell { padding: 8px 0 }` | 上下 16px |
| 单元格内容 | `.el-table .cell { line-height: 23px }` | 23px |
| **单行行高** | 16 + 23 | **39px** |
| 「任务进度」内容 | `.progress-meter{line-height:18px}` + `.progress-cell{gap:3px}` + `.phase-text{line-height:16px}` | 37px |
| **有进度的行** | 16 + 37 | **53px** |

结论：当前行高在 **39–53px 之间跳变**——有进度的行被两行内容撑高 14px，表格视觉不齐且浪费纵向空间。

### 2.4 统计横幅高度实测（需求 5，即「图 1」）

| 项 | 规则 | 高度 |
|---|---|---|
| 单元格 padding | `.stat-overview/.stat-figure { padding: 7px 18px 8px }` | 15px |
| 标签行 | `.stat-label { height:16px; line-height:16px }` | 16px |
| 标签与数值间距 | `.stat-value { margin-top:5px }` | 5px |
| 数值 | overview `24px × 1.15 ≈ 27.6px`；figure `18px × 1.15 ≈ 20.7px` | 27.6px |
| 构成条 | `.stat-composition { height:4px; margin-top:7px }` | 11px |
| **overview 单元格** | 15+16+5+27.6+11 | **≈74.6px** |
| **网格行高（被 overview 撑高）** | — | **≈75px** |

结论：横幅约 **75px**，且每格是「标签一行 + 数值一行」的两行结构。

### 2.5 字段来源（后端，本任务无需改动）

- 响应项 `TaskFileItem`：`planeCode`（机号）、`aircraftNumber`（飞机号）、`taskType`（manual/auto，取最新任务 creationType）、`judgeStatus`、`progress`、`currentPhase`、`judgeSummary`、`rules`、`recordType`（数据类型，如「例行试飞」）。
- `taskType` 由 `TaskFileQueryService.toItem` 从最新任务的 `creationType`（MANUAL/AUTO）转小写得到。
- `recordType` 来自 ClickHouse DATA_INFO，是现有字段，可作为「数据类型」的现成来源。

## 3. 范围

**做**（仅前端 1 个页面文件，必要时含 mock）：

- 删除「飞机号」（aircraftNumber）列；「机号」列标题改为「飞机号」（数据仍是 planeCode）。
- 「处理状态 + 任务进度 + 通过情况」三列合并为一列。
- 「任务类型」列改为预留占位（不再展示手动/自动）；移除无意义的手动/自动筛选。
- 表格行高由 39–53px 降到约 28px。
- 统计横幅由约 75px 降到约 37px，单元格内容单行化。

**不做**：

- 不改后端接口与字段（`taskType` / `aircraftNumber` 仍在响应里，前端不用而已）。
- 不做「任务类型」的真实分类映射（需求明确要求预留、不接接口）。
- 不动树形工作区、面包屑、分页、筛选的其他项、规则详情弹层与操作列。
- 不动其他页面与 ICD 相关表格。

## 4. 待确认决策

| # | 决策点 | 结论（2026-12-01 用户确认） |
|---|---|---|
| D1 | 合并列列名 | ✅ **「判读情况」** |
| D2 | 合并列呈现 | 单行 flex：状态徽标 + 进度（判读中→百分比+阶段；已判读→100%）+ 通过/未通过/异常计数；未判读仅徽标 |
| D3 | 进度展示规则 | ✅ **仅判读中显示进度**：进度与「判读中」标签一体化（徽标背景按百分比填充）；已判读不显示进度 |
| D3' | 通过情况展示 | ✅ **不显示具体数字**：已判读只给结论「未通过 > 异常 > 通过」 |
| D4 | 合并列是否保留排序 | 保留，`sortable="custom"` + `prop="judgeStatus"`（点表头按状态排） |
| D5 | 「任务类型」列处理 | ✅ **取自 ClickHouse `DATA_INFO.record_type` 原值展示**（不做映射）；空值显示 `—` |
| D6 | 「任务类型」筛选项 | 移除「全部/手动/自动」分段控件及相关查询参数（选项已无意义；后续类型定义清楚再加回） |
| D7 | 「机号」文案一致性 | ✅ **全页同步改为「飞机号」**：表头、列表模式筛选标签、树 tooltip、面包屑、规则弹层副标题 |

## 5. 验收口径（摘要）

- 表头：无「飞机号(aircraftNumber)」列；原「机号」列标题显示为「飞机号」。
- 判读情况列：未判读 / 判读中 / 已判读三态均**单行**完整可读；判读中 = 「判读中 xx%」一体徽标（背景按进度填充）+ 阶段；已判读 = 状态 + 结论（通过/未通过/异常，不显示数字）；未判读 = 仅状态。
- 任务类型列：直接展示 `DATA_INFO.record_type` 原值，空值显示 `—`；不再出现「手动/自动」字样。
- 行高：DevTools 实测数据行 ≈ 28px（原 39–53px）。
- 统计横幅：已整体移除（见 §6 第三轮迭代）。
- `npm run lint` 无新增 error；`npm run build` EXIT=0；三态行人工眼验。

## 6. 第三轮迭代（2026-12-02，用户口头需求，过程稿不再单独建目录）

1. **任务类型底色**：按 `record_type` 值哈希取 8 色粉彩底（`rt-0..rt-7`，`rt-badge`），空值仍 `—`。
2. **任务类型可筛选**：表头「任务类型 ▾」点击弹出复选面板，选中即过滤（跨分页正确）；选项来自后端 `/task-files/page` 响应新增的 `recordTypeOptions`（全量 DATA_INFO 去重排序）；筛选参数 `recordTypes`（逗号分隔），服务层内存过滤；过滤中表头高亮蓝色。
3. **移除统计横幅**：两种视图共用的「任务总数 + 判读成功/判读异常/正在执行」横幅整体删除（模板、script 计算属性、CSS 同步清理）；后端 `statistics` 字段保留（前端不再消费）。

### 第三轮改动面

| 仓库 | 文件 | 内容 |
|---|---|---|
| 后端 | `TaskFileController` / `TaskFileQueryService` / `TaskFilePageResp` | `recordTypes` 参数 + 服务层过滤 + `recordTypeOptions` 响应字段；`page()` 签名变更（无测试引用，test-compile EXIT=0） |
| 前端 | `TaskFileManagementPage.vue` | 表头 popover 复选筛选、`rt-badge` 哈希底色、统计横幅移除 |
| 前端 | `api/mock/dataFileMock.js` | mock 契约同步（`recordTypes` 过滤 + `recordTypeOptions`） |

验收补充：表头点「任务类型」弹复选框 → 勾选后仅显示所选类型（翻页仍正确）、清除后恢复；不同类型行徽标底色不同且同类型恒定；表格上方无任务总数/判读成功等统计行。

