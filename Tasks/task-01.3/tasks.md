# task-01.3 任务清单：数据判读任务管理多视图（原型 v3）

状态：✅ 已闭环（2026-11-29；前端 `552853a` / 后端 `ad5b7756` / mock 收尾 `44d2da2`，F1~F5 全部完成，眼验通过）

## §流程进度总览

| 流程 | 名称 | 状态 | 落点 |
|---|---|---|---|
| F1 | 契约层（实库核实 + 契约冻结） | ⏳ | spec §5/§7、tasks §1 |
| F2 | 后端两接口实施 | ⏳ | 后端仓库 |
| F3 | 前端入口与 API | ⏳ | routes/fastViewBarItems/perspectiveOptions/api |
| F4 | 前端页面实施 | ⏳ | TaskFileManagementPage 等 |
| F5 | 验证与提交（全部测试集中于此，紧邻提交） | ⏳ | 两仓 + 看板回填 |

## §0 开工前基线

- 前端 / 后端独立仓库各自提交；工作区他人未提交改动视而不见（01 §13.4）
- 原型基准：`docs/Tasks/task-01.3/prototype/`（v3）；旧 `interface-prototype.html` 与 `analysis.md` 为历史依据
- 用户决策 D1~D8 已全部拍板（详见 spec §3）：
  - D1 侧边栏新增独立入口，旧任务管理页保留互不干涉
  - D2 数据源 = ClickHouse DATA_INFO（三列实库核实，缺列回报）
  - D3=3a 后端实做判读聚合接口；D4=4a 后端树聚合接口
  - D5 查看详情预留；D6 出厂编号/飞机号显示（表头 12 列）；D7 报告操作预留
  - D8 命名：路由 `/task-files`、入口「数据判读任务」、标题「数据判读任务管理」、权限 task:view

## §1 流程 F1：契约层（实库核实 + 契约冻结）

| 步骤 | 内容 | → 期望 | 状态 |
|---|---|---|---|
| F1.1 | 实库核实 DATA_INFO 列：aircraft_number / factory_number / data_size 是否存在（JDBC/HTTP 直查 `DESCRIBE TABLE` 或 SELECT 1 行） | 三列存在性结论回填 spec §5；缺任一列 ⇒ **停下回报用户** | ⏳ |
| F1.2 | 核实判读状态/规则明细聚合口径：`fp_judgement_task` 按 data_id 的状态分布 + `EngineResultMapper` 规则明细结构；冻结三态派生规则（终态含失败怎么算） | 聚合口径写入 spec §5（实施后回填） | ⏳ |
| F1.3 | 核实 taskType（手动/自动）来源：判读任务创建方式（HTTP 手动 vs 消息自动触发）有无可判字段 | 结论回填；无来源 ⇒ 页面先按「—」渲染并回报 | ⏳ |
| F1.4 | 两接口契约冻结（`/task-files/page`、`/task-files/plane-tree` req/resp 形状 = spec §5） | 契约确认，进入 F2 | ⏳ |

## §2 流程 F2：后端两接口实施

| 步骤 | 内容 | → 期望 | 状态 |
|---|---|---|---|
| F2.1 | 新增 ClickHouse mapper：DATA_INFO 文件分页查询（过滤/日期/排序/分页） | XML + Java mapper，语法正确 | ⏳ |
| F2.2 | 新增 ClickHouse mapper：机型→机号两级聚合（含文件计数） | 同上 | ⏳ |
| F2.3 | DM8 侧：按 data_id 批量查判读任务派生三态 + 已判读取规则明细（复用/扩展 EngineResultMapper） | service 组装口径正确（F2.5 curl 实测验证） | ⏳ |
| F2.4 | `TaskFileController`：`GET /task-files/page`、`GET /task-files/plane-tree`，`@PreAuthorize task:view` | 代码完成并与 spec §5 契约一致（编译/实测集中在 F5） | ✅ |

## §3 流程 F3：前端入口与 API

| 步骤 | 内容 | → 期望 | 状态 |
|---|---|---|---|
| F3.1 | `api/task/taskFile.js`：`fetchFilePage` / `fetchPlaneTree`（形状对齐原型 api.js） | 函数与契约一致（lint 集中在 F5） | ✅ |
| F3.2 | `router/routes.js`：`/task-files` → `TaskFileManagement`（MainLayout 子路由） | 路由就位（可达性验证集中在 F5） | ✅ |
| F3.3 | `fastViewBarItems.js` 新入口项 + `perspectiveOptions.js` 默认 left 加 key（permission task:view） | 入口就位（可见性验证集中在 F5） | ✅ |

## §4 流程 F4：前端页面实施

| 步骤 | 内容 | → 期望 | 状态 |
|---|---|---|---|
| F4.1 | `TaskFileManagementPage.vue`：头部（标题/筛选条/视图切换/刷新）+ 筛选逻辑（机型/机号防抖/任务类型段选/状态段选/日期范围/重置） | 筛选交互就位（验证集中在 F5） | ✅ |
| F4.2 | 树面板：机型→机号两级树（计数/展开折叠/选中）+ 拖拽分栏 180–440 + 面包屑 + 树形模式隐藏机型/机号筛选 | 交互就位（与原型比对集中在 F5） | ✅ |
| F4.3 | 文件表格：12 列（含出厂编号/飞机号）+ 远程排序三态循环 + 通过情况三色 + 规则详情按钮置灰逻辑 + 行选中 | 交互就位（与原型比对集中在 F5） | ✅ |
| F4.4 | 规则详情弹层（汇总 + 逐条清单）+ 右键菜单 4 项 + 分页（10/20/50 默认 20）+ 空态/加载态 + toast | 交互就位（与原型比对集中在 F5） | ✅ |
| F4.5 | 视图切换 + localStorage 记忆（`taskFileManagement:viewMode` 默认 tree）+ 分栏宽度记忆（`taskFileManagement:treeWidth`） | 恢复逻辑就位（验证集中在 F5） | ✅ |

## §5 流程 F5：验证与提交

| 步骤 | 内容 | → 期望 | 状态 |
|---|---|---|---|
| F5.1 | 后端 `mvn -o -pl flight-platform-app -am compile` | EXIT=0 | ✅（2026-11-28，F2 编码后即验） |
| F5.2 | 前端 `npm run lint`（5 个改动文件 0 problems）+ `npm run build` EXIT=0 | 全绿 | ✅（2026-11-28，F3/F4 编码后即验） |
| F5.3 | 用户重启后端加载新代码后，curl 实测 `/task-files/page`、`/task-files/plane-tree`（带 token），贴真实响应 | code=200，数据真实、契约一致 | ✅（2026-11-29 实测 code=200：plane-tree 返回 机型1/B737/1 文件；page 返回该文件 judgeStatus=judged + judgeSummary{1通过,2未通过,0异常,total:3} + rules[] 3 条真实明细 + taskType=manual；首轮 500 根因为 CH mapper XML 漏建（教训 #37），补建后实测通过） |
| F5.4 | 人工眼验 spec §6 清单 8 条（对照 prototype/index.html） | 全部通过 | ✅（2026-11-29 用户确认「我验证过，没问题」；眼验共 5 轮反馈全部修复，详见 §实施记录/关键证据） |
| F5.5 | 后端提交（`feat(task): …`）+ 前端提交（`feat(task): …`），各自 `git add` 具体文件 | 两个 commit hash | ✅（2026-11-29：后端 `ad5b7756`（16 文件 +674，未夹带他人改动）/ 前端 `552853a`（8 文件 +1561）；mock 默认关闭收尾 `44d2da2`） |
| F5.6 | 看板回填：task-01.3 行移 §2 + hash；spec §9 / tasks 勾选；教训追加 01 §10（如有） | 看板与文档一致 | ✅（2026-11-29：移 §2（已闭环 7→8、执行中 1→0）；教训 #36/#37 已入 01 §10.2） |

## §未完成/移交项

| 项 | 原因 | 移交给 | 看板编号 |
|---|---|---|---|
| （实施中如发现再补） | | | |

## §决策记录

| ID | 决策 | 结果 |
|---|---|---|
| D1~D8 | 见 spec §3（2026-11-28 用户逐项拍板） | ✅ 全部锁定 |

## §关键证据（接手版）

- 提交（2026-11-29 闭环）：后端 `ad5b7756` feat(task)（16 文件 +674：Controller/Service/CH+DM mapper/DTO/XML/配置 Bean）；前端 `552853a` feat(task)（8 文件 +1561：页面/路由/入口/API/mock 层）；mock 默认关闭收尾 `44d2da2`
- 眼验结论（F5.4）：共 5 轮反馈全部修复——①标题/侧边栏命名「任务管理」+排序 icd→模板→新→旧→其余；②头部单行紧凑布局（机型/机号 110px、日期 280px）；③「重置」标准按钮；④dev 模拟数据层（39 文件，两处覆盖）；⑤CH mapper XML 漏建 500 修复。用户最终确认「我验证过，没问题」


- curl 实测（2026-11-29，F5.3）：`GET /task-files/plane-tree` → `{"code":200,"data":[{"planeType":"机型1","planeCode":"B737","fileCount":"1"}]}`；`GET /task-files/page?pageNum=1&pageSize=20` → 该文件 judgeStatus=judged、judgeSummary={passed:1,failed:2,abnormal:0,total:3}、rules 3 条（Rule 1 failed/Rule 2 passed/Rule 3 failed）、taskType=manual、dataId 与 CH DATA_INFO 一致
- 眼验反馈（2026-11-28/29，三轮）：第 1 轮=页面名/侧边栏 label 改「任务管理」✅、侧边栏排序 icd→模板→新任务管理→其余 ✅（FastViewBar 固定数组重排）、头部自适应诉求——⚠ 当轮批量编辑脚本在第 3 步断言失败中断，**头部 CSS 改动未实际落地**（流程记录误记为已修复，此处订正）；第 2 轮=两行布局（用户否决「更丑」）；**第 3 轮（最终，2026-11-29）=回单行紧凑布局**：机型/机号 150→110px、日期 340→280px、头部 flex-wrap 兜底，lint 0 问题/build EXIT=0
- F5.3 首轮 500 教训：CH mapper XML 漏建（教训 #37 已入 01 §10.2）；RuoYi Long→字符串序列化导致前端 fileCount 聚合拼接，已在 planeTreeEntries 统一 Number() 转换
- 眼验反馈第 4 轮（2026-11-29）：「重置」从文字链接改为标准按钮（与「刷新」同款式）；语义确认为重置全部筛选条件（机型/机号/任务类型/处理状态/日期范围回默认并回第 1 页），非仅日期——已向用户说明；lint 0 问题/build EXIT=0
- 闭环后代码审阅（2026-11-29）：多角度复审发现 P2-1「mapRuleResult 死三元」（executionStatus 两分支同值，逻辑简化残留；compile/眼验均拦不住的纯可读性问题）——已简化为直接 return abnormal（后端 `bfa06cce`，行为零变化）；P2-2 任务全表扫描量级边界已记录 spec §9.2.1，量大时做 GROUP BY 下推（登记候选）
- 眼验反馈第 5 轮（2026-11-29）：用户要求前端模拟数据以便眼验（真实库仅 1 行稀疏数据）。落地 `api/mock/dataFileMock.js`（移植原型 mock.js：39 文件/4 机型/10 机号/三态/规则明细，确定性生成），**同时覆盖两处**：数据判读任务管理（fetchFilePage/fetchPlaneTree）与选择数据源弹窗（listFlightData）；开关 `localStorage 'dataFileMock'`，dev 且 ≠'0' 时启用、生产构建永不生效；⚠ 开启期间绘图页/模板逻辑树同样读到模拟列表（同一 API），提交前将把默认值切回关闭并按真实接口复测；lint 0 问题/build EXIT=0
- F5.3 首轮 500 教训：CH mapper XML 漏建（教训 #37 已入 01 §10.2）；RuoYi Long→字符串序列化导致前端 fileCount 聚合拼接，已在 planeTreeEntries 统一 Number() 转换

（执行后填写：F1 实库核实结论、curl 实测输出、lint/build 输出、眼验记录）

## §实施记录

（执行后填写：踩坑、订正、临时代码去向）

## §后续演进（闭环后的增量修改记录）

> 本节供后续对 task-01.3 做优化/修改的 Agent 快速了解交付物在闭环后发生的变化，避免按闭环时点的认知动手。

| 日期 | fix | 交付物变化 | 位置 |
|---|---|---|---|
| 2026-11-29 | fix-13 | 页脚单页数量选择器补宽度 `.pagination :deep(.el-select){width:100px}`（EP v2 裸 select 无默认宽度，flex 内塌缩） | `TaskFileManagementPage.vue` 样式段 |
| 2026-11-29 | fix-14 | 页面文字色随全应用加深：`#64748b→#475569`（筛选标签/页脚统计等）——后续若再调色以 `assets/base.css` 的 token 为准 | 本页多处样式 |
| 2026-11-29 | fix-16 | 机型/机号列 `align="center"`（贴左修正） | 表格前两列 |
| 2026-11-29 | fix-18 | **接口扩展**：`/task-files/page` 响应新增 `statistics`（口径=旧任务管理页 selectStatistics）+ `TaskFileItem` 新增 `progress`（BigDecimal 0-100，口径=AVG(fp_task_step.progress)）/`currentPhase`；**页面新增**：统计横幅（筛选栏与表格之间）+「任务进度」列（任务类型与处理状态之间）；mock 层同步补 statistics/进度。语义：进度取「活跃任务优先、其次最新完成」，未判读为 null | 后端 `TaskFileQueryService/TaskFileJudgeMapper(+XML)/TaskFileItem/TaskFilePageResp/DataTaskProgressRow(新)`；前端 `TaskFileManagementPage.vue/api/mock/dataFileMock.js` |
