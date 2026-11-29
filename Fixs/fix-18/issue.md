# fix-18 任务需求：新任务管理视图加入任务统计横幅 + 任务进度列（task-01.3 交付物演进）

立项日期：2026-11-29
过程稿：docs/Fixs/fix-18/
状态：✅ 已闭环（2026-11-29；后端 `f8966808` + 前端 `6708799`，眼验通过；注释任务号清理另含前端 `862e90b`）

> **与 task-01.3 的关系（用户明确要求）**：本 fix 是 task-01.3 交付物（新任务管理视图 + /task-files/page 接口）的功能演进，改动需在 `docs/Tasks/task-01.3/` 留下引用记录，方便后续对 task-01.3 的优化修改知晓此处变化。已按此在 task-01.3/tasks.md 追加「后续演进」节。

## 需求原文（用户 2026-11-29，配旧视图截图两张）

> 考虑把旧的任务管理视图中的任务统计，也加入到新的任务管理视图，放置在表格和最上方的横栏之间，另外把这个任务进度也加上去，把这次的修改也要让 task01.3 引用到，方便后续对 task01.3 优化修改，让他知道此次修改。

图 1 = 旧任务管理页顶部统计横幅（任务总数 34 + 构成条 + 判读成功/判读异常/正在执行）；图 2 = 旧视图「任务进度」列裁剪（进度条 + 阶段文字「规则判读」）。

## 决策记录（用户 2026-11-29 拍板）

| ID | 决策 | 结果 |
|---|---|---|
| D1 | 数据来源：**后端扩展** `/task-files/page`——响应加 `statistics`（复用既有统计口径）+ 每个文件项带最新任务进度 | ✅ |
| D2 | 进度呈现：**表格新列「任务进度」**（每文件行显示最新/活跃任务进度条 + 阶段文字） | ✅ |
| D3 | 统计横幅位置：筛选栏与表格之间（用户原话"表格和最上方的横栏之间"） | ✅ 需求明示 |
| D4 | 进度语义（新页为文件粒度聚合，需定义）：活跃任务（PENDING/RUNNING/CANCELLING）取最新一条的实时进度；无活跃取最新 COMPLETED（通常 100%）；其余（未判读/仅失败取消）为空 → 界面显示「—」 | ✅ 方案冻结（与处理状态三态口径对齐） |
| D5 | 进度算法沿用旧页口径：`AVG(fp_task_step.progress)`（管理页进度是所有步骤 progress 的简单平均值）+ `current_phase` | ✅ 复用既有 SQL 口径 |
| D6 | 眼验反馈第 1 轮（2026-11-29）：① 统计横幅上方空白条——列表视图 `.list-head`（42px 面包屑行）空占位 ⇒ 面包屑行仅树视图渲染；② 横幅高度降低（padding 12/13→7/8、数值 22/30→18/24、间距收紧）；③ 任务进度与处理状态**列序调换**（处理状态在前） | ✅ 用户反馈已修订 |
| D7 | 用户要求代码审阅（task-01.3 + 本 fix）并清理注释中的任务号（2026-11-29）：① **P1 修复**——`DataTaskProgressRow` 由 record 改 @Getter/@Setter 类（项目 DTO 约定；record 无无参构造，MyBatis resultType 运行期绑定有失败风险）+ Service 访问器 record 风格→getter；② **P2**——进度 SQL 相关子查询改派生表 JOIN（fp_task_step 单次 GROUP BY）；③ **P3**——双仓注释 fix-XX/task-01.X 标记全部清除（后端 10 文件、前端 8 文件，约 41 处；仅留技术描述）。范围说明：只清本次审阅涉及/本会话改过的文件，未触碰的历史文件（panelStore 等）任务号注释保留 | ✅ 已执行，compile/lint/build 复绿 |

## 现状快照（已核实 2026-11-29）

| 维度 | 现状 | 证据 |
|---|---|---|
| 统计口径 | `TaskManagementMapper.selectStatistics`（DM8 全表 CASE WHEN：total/completed/failed/running，SQL 不区分 owner） | `TaskManagementMapper.xml:127-133` |
| 统计映射 | `TaskStatisticsResp.from(row)` / `.empty()` 现成 | `TaskStatisticsResp.java` |
| 进度算法 | 旧任务行：`AVG(fp_task_step.progress)` AS calculated_progress + `t.current_phase` | `TaskManagementMapper.xml:57-60` |
| 进度换算 | 前端 0-100 截断 + 一位小数百分比 | `TaskListPage.vue:213-217` |
| 新接口缺口 | `/task-files/page` 无 statistics、TaskFileItem 无进度字段 | `TaskFilePageResp/TaskFileItem.java` |
| 新页数据流 | `TaskFileQueryService` 已按 data_id 全量聚合 fp_judgement_task（任务级量级，task-01.3 既定模式） | `TaskFileQueryService.java:129-155` |

## 改动清单

**后端（flight-platform-app）**：

| # | 文件 | 改动 |
|---|---|---|
| B1 | `mapper/dto/DataTaskProgressRow.java`（新） | dataId/status/currentPhase/progress(BigDecimal 0-100)/createdTime |
| B2 | `TaskFileJudgeMapper.java` + XML | +`selectDataTaskProgress`：全量任务行 + 相关子查询 AVG 步骤进度 |
| B3 | `TaskFileItem.java` | +`progress`（BigDecimal，可空）+`currentPhase` |
| B4 | `TaskFilePageResp.java` | +`statistics`（`TaskStatisticsResp`） |
| B5 | `TaskFileQueryService.java` | 注入 `TaskManagementMapper` 取统计；按 D4 语义聚合进度写入 items |

**前端（flight-platform-frontend）**：

| # | 文件 | 改动 |
|---|---|---|
| F1 | `TaskFileManagementPage.vue` | 统计横幅（复刻旧页 `.statistics` 结构与样式）置于筛选栏与表格之间；表格加「任务进度」列（el-progress + 百分比 + 阶段文字，空值显示 —） |
| F2 | `api/mock/dataFileMock.js` | mockFilePage 补 statistics + 抽样行进度（演示开关开启时可看效果） |

**文档**：task-01.3/tasks.md 追加「后续演进（fix-18）」互链；看板 fix-18 行。

## 验证（集中，紧邻提交）

1. 后端 `mvn -o -pl flight-platform-app -am compile` EXIT=0；涉及 mapper XML 运行期绑定按 01 §10.2 #37 需实库验证（用户环境眼验即覆盖）
2. 前端 lint 0 errors + build EXIT=0
3. 眼验：统计横幅数值与旧任务管理页一致（同库同口径）；进度列在 判读中/已判读/未判读 三种行上分别显示 实时进度/100%/—；mock 开关下亦可预览
4. 三仓提交：后端、前端、docs（含 task-01.3 互链）

## 关联

- 看板：`docs/TASK-BOARD.md` §4.2 fix-18 行
- 前置交付物：task-01.3（本 fix 是其演进，已要求互链）
- 参考实现：旧任务管理页统计横幅与任务进度列（`TaskListPage.vue`）
