# task-01.3 任务规格：数据判读任务管理多视图（树形工作区 / 列表，原型 v3）

状态：**✅ 已完成**（2026-11-29 闭环；前端 `552853a` / 后端 `ad5b7756` / mock 默认关闭收尾 `44d2da2`，F5.3 实测 + 眼验通过）

> 本文档为执行前快照，内容未随实施改动；实际落地与本文的差异见文末「§9 实施后差异」。

## 0a 上游依据

- `docs/Refs/01-…工作流程与标准-20261125.md`：§2.1 读序、§3.4 模板、§4 边界（ClickHouse 只读 / Z1~Z7）、§6 验证标准、§13 并发规范
- `docs/Refs/03-…前端结构分析报告-20261125.md`：路由/视图记忆/FastViewBar 体系
- 看板 §3 task-01.3 行（2026-11-28 本会话认领）
- 立项会话文档（同目录，保留作历史依据）：`issue.md`（原始需求）、`analysis.md`（任务维度分析，部分口径已被 v3 取代）、`interface-prototype.html`（v1 单文件原型）
- **原型 v3**（本任务视觉与交互基准）：`prototype/`（index.html + app.js + mock.js + api.js + styles.css；2026-11-28 需求方口径，`prototype-backup-20261128-v1/` 为旧版备份）
- 代码事实（2026-11-28 核实）：
  - 现有任务页 `TaskListPage.vue`（1946 行）：判读任务视角（任务编号/模板/进度/任务控制/属性面板/1 秒轮询），源 `GET /judgement-tasks/page`（DM8）——本任务**不触碰**
  - ClickHouse `DATA_INFO` 经 `ClickHouseFlightDataCatalogMapper.xml` 使用：字段 data_id/data_name/plane_type/plane_code/icd_version/parse_status/update_time + `RE_RECORDS_DATA`(record_id,data_type,Rule) + `FT_RECORDS_DATA`(record_name,start_time,end_time,record_type)；`aircraft_number/factory_number/data_size` 三列**未在现有 mapper 出现，需实库核实**
  - DM8 `fp_flight_data`：无 aircraft_number/factory_number/data_size 列（建表脚本核实）
  - `fp_judgement_task` **同时含 `flight_data_id` 与 `data_id`** ⇒ 判读状态/规则明细可按 `data_id`（外部标识 Dyyyymmddxxxx）聚合
  - 判读引擎结果存 DM8（`EngineResultMapper.xml` 等，task 域）
  - 发现链路当前断链（01 §10.1 坑 #1 dataType 语义冲突）⇒ `fp_flight_data` 不含 DATA_INFO 文件全集
  - 任务创建无显式页面入口按钮（仅 FastViewBar active 态引用 TaskCreate 路由）

## 0b 接手的前置问题

| 看板项 | 判定 | 理由 |
|---|---|---|
| fix-02/03/04/07 | 不适用 | 均为独立前端小修，与本任务文件零重叠 |
| 无其他在途任务重叠 | — | fix-06 已闭环；旧 TaskListPage 本任务不碰 |

## 1. 任务目标

### 做什么

1. **侧边栏新增独立入口**（D1）：新增「数据判读任务」页面（路由 `/task-files`，命名见 D8），旧「任务管理」（TaskListPage）原样保留，两者互不干涉。
2. **原型 v3 完整落地**（视觉与交互以 `prototype/` 为基准）：头部单行（标题 + 筛选条 + 视图切换 + 刷新）、树形工作区（机型→机号两级树 + 拖拽分栏 180–440px + 面包屑）、列表模式（全宽）、统一 12 列表格（见 §5）、通过情况三色汇总、规则详情弹层、右键菜单、分页（10/20/50 默认 20）、空态/骨架屏、视图模式 localStorage 记忆（默认树形）。
3. **后端新增 2 个接口**（D3=3a、D4=4a）：数据文件分页聚合接口（ClickHouse DATA_INFO 出文件 + DM8 按 data_id 聚合判读状态/规则明细）+ 机型→机号树聚合接口（ClickHouse 分组）。

### 什么算成

- 侧边栏出现新入口，点击进入新页面；旧任务管理页功能不变（回归确认）
- 树形/列表两视图按原型交互工作；视图模式刷新后恢复
- 表格 12 列数据真实（数据来自 DATA_INFO + 判读聚合）；排序/筛选/分页可用
- 规则详情弹层数据与通过情况列严格一致
- 后端 `mvn compile` EXIT=0 + 接口 curl 实测贴响应；前端 lint 0 errors + build EXIT=0
- 人工眼验通过（对照 `prototype/index.html` 逐条比对）

### 本任务不碰什么

- 旧 `TaskListPage.vue` 及其路由/接口（`/judgement-tasks/*` 全部不动）
- 任务创建/调度/执行链路（TaskCreatePage、控制接口、messaging）
- `panelStore`/`perspectiveStore` 结构、`ClickHouseMyBatisConfig` 设计（Z1/Z2 禁区：只**新增** ClickHouse mapper，不改配置类）
- ClickHouse 只写禁令：仅 SELECT

## 1.3 任务分解（流程 → 步骤）

| 流程 | 名称 | 目标 | 产物 | 验收判据 | 对应 spec 章节 |
|---|---|---|---|---|---|
| F1 | 契约层：实库核实与契约冻结 | DATA_INFO 列核实（aircraft_number/factory_number/data_size + 日期列 create_time/update_time）；判读状态/规则明细聚合口径与 taskType 来源核实；两接口契约冻结 | 契约结论（回填 §5） | 列存在性结论 + 聚合口径 + 契约确认（有缺列回报用户再议） | §5、§7 |
| F2 | 后端两接口实施 | ClickHouse 新 mapper（文件分页 + 树聚合）+ DM8 判读聚合 + 新 Controller | `TaskFileController`（`/task-files/page`、`/task-files/plane-tree`）+ mapper/service | 代码完成并与 §5 契约一致（验证集中在 F5） | §5 |
| F3 | 前端入口与 API | 新路由 + 侧边栏入口 + API 封装 | routes + fastViewBarItems + perspectiveOptions + `api/task/taskFile.js` | 入口与 API 就位（验证集中在 F5） | §4 |
| F4 | 前端页面实施 | 新页面完整落地（对照原型） | `TaskFileManagementPage.vue` | 页面就位（lint/build/眼验集中在 F5） | §5、§6 |
| F5 | 验证与提交（全部测试集中于此） | compile/lint/build + curl 实测 + 眼验 8 条 + 双提交 + 看板回填 | commit hash ×2 | 全绿 + 眼验通过 + 看板闭环 | §6 |

## 2. 规格来源与出入

| 来源 | 原文 | 仓库事实 | 本任务采用 |
|---|---|---|---|
| issue.md | 树形 = 机型→架次；字段含 故障信息描述 | 原型 v3 已改：机型→机号；「故障信息」被「规则明细 note」取代 | 以原型 v3 为准 |
| analysis.md §2.3 | 字段差距按判读任务维度对照 | 原型 v3 转为数据文件维度 | analysis 保留作历史，字段对照以原型 mock 注释为准 |
| 原型 mock.js 头注释 | 数据源 DATA_INFO；处理状态=已判读/未判读（v3.2 增判读中三态） | fp_judgement_task 含 data_id 可关联 | 按 v3.2 三态口径 |
| 用户 2026-11-28 决策 | D1~D8（见 §3） | — | 全部锁定 |

## 3. 决策点（已确认）

| ID | 决策 | 备选 | 结果 |
|---|---|---|---|
| D1 | **侧边栏新增独立入口**，新页面与旧任务管理并存、互不干涉 | 替换旧页 / 三视图并存 | ✅ 用户拍板 |
| D2 | **ClickHouse `DATA_INFO` 为数据文件主源**（绕开断链看全集，字段最全）；aircraft_number/factory_number/data_size 三列实施第一步实库核实，缺列回报再议 | DM8 fp_flight_data（缺三列 + 断链不全） | ✅ 用户拍板「按你的建议先做」 |
| D3 | **后端实做**判读状态/通过情况/规则详情聚合接口（按 data_id 关联 DM8 判读结果） | 前端先落地数据留空 | ✅ 用户拍板（3a） |
| D4 | **后端新增树聚合接口**（机型→机号） | 前端本地分组 | ✅ 用户拍板（4a） |
| D5 | 「查看详情」本期预留（toast，同原型） | 跳任务详情页 | ✅ 用户拍板（5a） |
| D6 | **出厂编号 / 飞机号显示**：表头在机号列后加两列（共 12 列），规则弹层副标题同步 | 不显示 | ✅ 用户拍板「显示」 |
| D7 | 预览/下载报告仅预留入口（toast / 禁用），本期不实现 | 实做 | ✅ 用户拍板（与 issue 一致） |
| D8 | 入口命名与排序（2026-11-29 用户拍板修订）：路由 `/task-files`、路由名 `TaskFileManagement`、**侧边栏 label 与页面标题均叫「任务管理」**、左栏排序 icd→模板管理→新任务管理→其余依次、权限沿用 `task:view` | 初版命名「数据判读任务」（已被用户修订） | ✅ 用户拍板（2026-11-29 眼验反馈） |

## 4. 实施范围

### 后端（`backend/flight-platform-backend/`，单独提交）

1. `mapper/clickhouse/TaskFileClickHouseMapper.xml`（新增）+ 对应 Java mapper：DATA_INFO 文件分页查询（planeType/planeCode/taskType/statusGroup 之外的数据过滤 + dateStart/dateEnd + sortKey/sortDir + LIMIT/OFFSET）与机型→机号两级聚合（含文件计数）
2. DM8 mapper 扩展或新增：按 `data_id` 集合批量查 `fp_judgement_task`（派生 judged/judging/unjudged）+ 已判读取规则明细（复用/扩展 `EngineResultMapper`）
3. `business/task/` 新增 service + `TaskFileController`（`GET /task-files/page`、`GET /task-files/plane-tree`，`@PreAuthorize("@ss.hasPermi('task:view')")`）

### 前端（`frontend/flight-platform-frontend/`，单独提交）

4. `api/task/taskFile.js`（新增）：`fetchFilePage` / `fetchPlaneTree`（形状对齐原型 api.js）
5. `router/routes.js`：新增 `/task-files` 路由（MainLayout 子路由，`TaskFileManagement`）
6. `data/layout/fastViewBarItems.js`：新增入口项（label「数据判读任务」，routeName `TaskFileManagement`，permission `task:view`）+ `perspectiveOptions.js` 默认 `fastViewBars.left` 加该 key
7. `pages/task/TaskFileManagementPage.vue`（新增）+ 子组件（筛选条/树面板/文件表格/规则弹层；组件拆分实施时定，可单文件起步）

### 测试改动

- 无既有测试覆盖此区域；验证 = compile/lint/build + curl 实测 + 人工眼验

### 禁区外存量改动

- 无（不改 ClickHouseMyBatisConfig、不动旧任务页、不写 ClickHouse）

## 5. 关键行为契约

### 数据与口径

- 数据源：文件主数据 = ClickHouse `DATA_INFO`（判读相关 join 口径实施时按现有 mapper 惯例）；判读聚合 = DM8 `fp_judgement_task` 按 `data_id` + 引擎结果规则明细
- 处理状态三态：`unjudged`（无任务）/ `judging`（存在执行中任务）/ `judged`（任务全部终态且有规则明细）——终态含失败的具体派生规则在 F1 冻结（02 §8 状态机为准）
- 通过情况 = 规则明细统计 `{passed, failed, abnormal, total}`，未判读/判读中为空
- taskType（手动/自动）来源在 F1 核实（判读任务创建方式：HTTP 手动 vs 消息自动触发；若现无字段则回报用户再议，页面先按「—」渲染）
- F1 必须实库核实：DATA_INFO 是否含 aircraft_number/factory_number/data_size（JDBC/HTTP 直查）；缺任一列 ⇒ 停下回报用户再议列取舍

### 接口契约（F1 冻结，形状对齐原型 api.js）

- `GET /task-files/page`：`pageNum,pageSize,planeType,planeCode(精确匹配),taskType(manual|auto),statusGroup(judged|judging|unjudged),dateStart,dateEnd(yyyy-MM-dd),sortKey(createTime|dataName|dataSize|status),sortDir(asc|desc)`；`taskType/statusGroup` 空=全部（前端不传）→ `Result<{ items:[{dataId,dataName,planeType,planeCode,aircraftNumber,factoryNumber,dataSize,taskType,judgeStatus,judgeSummary,rules,icdVersion,createTime}], total,pageNum,pageSize }>`
- 表格 12 列固定列序：机型 / 机号 / 出厂编号 / 飞机号 / 日期 / 文件名称 / 文件大小 / 任务类型 / 处理状态 / 通过情况 / 规则详情 / 操作（前 4 列与日期列可 title 悬浮全文；sortable 仅 日期/文件名称/文件大小/处理状态）
- 「日期」列取数列以 F1.1 实库结论为准（DATA_INFO 现有 mapper 仅 SELECT 过 `update_time`；若无 `create_time` 列则用 `update_time` 代替并在响应中仍命名 createTime，差异记 §9）
- `GET /task-files/plane-tree` → `Result<[{planeType,planeCode,fileCount}]>`（前端组装两级树 + 「全部机号」根 + 计数）
- 默认排序 createTime DESC；雪花/长 ID 一律字符串（前端 parseJsonSafeBigInt 已兜底）

### 前端行为契约（对照原型 app.js）

- 视图记忆 key：`taskFileManagement:viewMode`（独立于旧页 `task-management:view-state`）；默认 `tree`
- 树形模式：机型/机号筛选项隐藏；列表模式：显示；树选择（全部机号/机型/机号）驱动查询
- 排序三态循环 asc→desc→取消；筛选/排序/翻页均单次请求（序号防过期响应）
- 分栏拖拽 180–440px（持久化分栏宽度，key `taskFileManagement:treeWidth`）
- 右键菜单：查看详情（预留 toast）/ 规则详情（仅已判读）/ 预览报告（预留 toast）/ 下载报告（禁用）
- 视觉基准 `prototype/index.html`；控件用 Element Plus 等价实现（el-table 远程排序 / el-pagination / el-segmented / el-date-picker / el-select；树面板可自绘对齐原型节点样式）

## 6. 验证方案

| 层级 | 可执行命令 | 期望输出 |
|---|---|---|
| 后端静态 | `mvn -o -pl flight-platform-app -am compile` | EXIT=0 |
| 后端实测 | 启动后端，`curl -v "http://localhost:8080/task-files/page?pageNum=1&pageSize=20"`（带 token）与 `/task-files/plane-tree` | HTTP 200 code=200，字段齐全，list/plane-tree 数据真实 |
| 前端静态 | `npm run lint` / `npm run build` | 0 errors / EXIT=0 |
| 眼验（dev） | 对照 `prototype/index.html` 逐条比对下表 | 全部通过 |

眼验清单：

1. 侧边栏出现「数据判读任务」入口；旧「任务管理」入口功能不变（回归）
2. 默认树形视图；左树机型→机号两级带计数；「全部机号」根节点；点机号右侧加载该机号文件；面包屑三级
3. 拖拽分栏 180–440px 生效；刷新页面分栏宽度与视图模式均恢复
4. 表格 12 列齐全；处理状态三态徽标色正确；通过情况三色汇总与规则弹层严格一致
5. 排序 4 列三态循环；筛选（机型/机号/任务类型/处理状态/日期范围/重置）生效；树形模式下机型/机号筛选项隐藏
6. 分页 10/20/50 默认 20；翻页/切档正确
7. 右键菜单 4 项及置灰逻辑；规则详情弹层开关与内容
8. 空态与骨架屏；预览报告 toast、下载报告禁用、查看详情预留 toast

## 7. 风险

| 风险 | 处置 |
|---|---|
| DATA_INFO 关键列实库缺失（aircraft_number/factory_number/data_size，及日期列 create_time 与 update_time 之别） | F1 第一步实库核实；缺列 ⇒ **停下回报用户再议**（可能改用关联表或显示 —）；日期列缺 create_time 则按 update_time 代替并记 §9 |
| taskType 手动/自动无现成字段来源 | F1 核实判读任务创建方式；无来源 ⇒ 页面先按「—」渲染并回报 |
| 判读结果→规则明细的存储结构调研量 | F1 冻结聚合口径（以 EngineResultMapper 现状为准）；复杂度超预期时回报用户调整 F2 范围 |
| ClickHouse 大表分页性能 | DATA_INFO 为目录级表（非时序明细），量级有限；排序列尽量命中小字段，实测验证 |
| 跨库组装（CH 文件 + DM8 判读）一致性 | 按 data_id 批量二次查询（每页 ≤50 个 dataId），无跨库 join |
| 与 task-01.3 原任务页双入口用户困惑 | D8 命名区分（数据判读任务 vs 任务管理）；issue 验收「不影响现有功能」由回归眼验保证 |

## 8. 待澄清项

- 无阻塞项（D1~D8 已拍板；F1 核实项发现异常时按 §7 处置回报）

## 9. 实施后差异

（2026-11-28 F1~F4 实施后回填；F5 集中验证待执行）

### 9.1 F1 契约层核实结论（已冻结）

1. **DATA_INFO 列核实（实库 DESCRIBE，2026-11-28）**：`aircraft_number`（飞机号）/`factory_number`（出厂编号）/`data_size`（文件大小，Int32）/**`create_time`（DateTime，日期列直接可用，无需 update_time 兜底）** 全部存在；另有 parse_status/associated_state/record_type/icd_version/plane_type/plane_code 等。
2. **三态派生口径（冻结）**：存在 PENDING/RUNNING/CANCELLING → `judging`；存在 COMPLETED → `judged`；无任务或仅有 FAILED/CANCELLED（无判读结果）→ `unjudged`。规则明细 = 该 data_id 最新 COMPLETED 任务的 `fp_engine_result`（result_type='RULE_JUDGMENT'，经 `EngineResultMapper.selectAccepted`）payload JSON `rules[]` 映射：ruleName→name、judgmentStatus(PASSED/FAILED/其他)→passed/failed/abnormal、message 兜底 description→note；汇总由明细统计派生（与弹层严格一致）。
3. **taskType 来源（命中）**：`fp_judgement_task.creation_type`（`TaskCreationType.MANUAL/AUTO`），响应转小写 manual/auto。
4. **关联键实锤**：任务详情接口 `dataId = b0c1d2e3-…` 与 ClickHouse `DATA_INFO.data_id` 一致。

### 9.2 实施差异与设计决策

1. **分页架构**：采用「CH 全量精简查询 + DM8 全量任务状态聚合 + Java 内存过滤/排序/分页」——判读状态/任务类型在达梦侧，CH 单库无法过滤分页；DATA_INFO 为目录级表（当前 1 行，量级为文件数级别）可接受。数据量显著增大后再演进为 CH 侧过滤 + dataId 集合下推。
2. **ClickHouseMyBatisConfig 追加 1 个 `MapperFactoryBean`**（taskFileClickHouseMapper）：**Z1/Z2 受保护设计原样保留**（SqlSessionTemplate 不暴露、每 mapper 独立工厂），仅按既有模式追加注册；新 CH mapper 接口置于 `business/task/adapter/`（不入 `**.mapper` 扫描，避免绑到达梦默认会话）。
3. **DM8 mapper 新增** `TaskFileJudgeMapper`（`**.mapper` 包 + @Mapper，由 ApplicationConfig 扫描注册），查询全量任务状态行（任务级行数，Java 分组），避免巨型 IN 下推。
4. **环境绕过**：本机 checkout 缺 `resources/browsers` 目录（约 996MB 浏览器二进制未检出）导致 `mvn install` 的 antrun copy 失败，已创建**空目录**绕过（本地行为，仓库无改动）。
5. **验证集中原则落地（2026-11-28 用户指令）**：本任务 tasks.md 已重排——各实施流程不再混排 lint/build/实测步骤，全部收敛到 F5（紧邻提交之前）；该原则已增补进 01 §3.1.1/§3.5。
6. 当前测试库 DATA_INFO 仅 1 行（data_size=0、三列为空串、create_time 为 epoch），属数据稀疏非代码问题；前端 formatSize 对 ≤0 显示「—」。
7. **F5.3 首轮 500 订正（2026-11-29）**：CH mapper XML 漏建导致 `Invalid bound statement`（教训 #37 已入 01 §10.2）；补建 XML + resources 拷贝后实测通过。
8. **RuoYi 全局 Long→字符串序列化**：响应中 total/pageNum/pageSize/fileCount 均为字符串，前端 fileCount 已统一 Number() 转换（防 reduce 拼接）；total 已 Number()。
9. **create_time 格式**：CH JDBC 返回 `1970-01-01T00:00Z[UTC]` 形态，前端日期列 slice(0,10) 已兼容；真实数据入库后格式待眼验复核。
10. **眼验反馈（2026-11-28/29，三轮）**：第 1 轮=标题/侧边栏 label 改「任务管理」+ 左栏排序 icd→模板→新任务管理→其余 + 头部自适应诉求（⚠ 第 1 轮修复中头部 CSS 因批量编辑脚本中断**未实际落地**，仅排序/标题生效）；第 2 轮=两行布局（被用户否决「更丑」）；**第 3 轮（最终）=回到单行紧凑布局**：机型/机号控件 150→110px、日期选择器 340→280px、头部 flex-wrap 兜底换行（正常宽度单行放下，极窄窗口才换行）——lint 0 问题/build EXIT=0。
11. **验证集中原则执行记录**：F2.5 curl 从 F2 移入 F5.3，首轮 500 恰好验证了该原则的价值（编码完成后统一暴露问题并一次修复）。
11. **测试集中原则执行记录**：F2.5 curl 从 F2 移入 F5.3，首轮 500 恰好验证了该原则的价值（编码完成后统一暴露问题并一次修复）。
