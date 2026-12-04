# task-02.4 任务规格：数据列表「规则详情」配置化 + 执行按钮落地

状态：🔨 已立项（D1~D10 + D2-a/D2-b/D6 复核全部拍板，2026-12-04）
关联：[analysis.md](./analysis.md) ｜ 代码基线：前端 `cd1e277`（fix-35）+ fix-36 在途改动、后端 `457dc701`

---

## §0a 上游依据

- 看板：`docs/TASK-BOARD.md` §4.1 task-02.4 行（本次立项）
- 用户 2026-12-04 会话需求（原文与澄清见 analysis.md §0）
- 调研记录：[analysis.md](./analysis.md)（含 5 个只读 JDBC 探针脚本）
- 相关代码：
  - 前端 `src/renderer/src/pages/task/TaskFileManagementPage.vue`（数据列表 + 规则详情弹窗 + 执行按钮）
  - 后端 `.../business/task/submission/`（提交链路）、`.../business/task/controller/response/TaskFileItem.java`、mapper
- 禁区核对（Z1~Z7）：**均不涉及**（不碰 ClickHouse 配置、Keyword 注册、JSON Schema、错误码台账、消息幂等、时间窗语义）

## §0b 接手的前置问题

- 看板 §4.1 现有待处理任务：无（本次为该节第一行）
- 看板 §4.2 待修项 fix-02 / fix-03 / fix-22 与本任务**无文件重叠**
- ✅ **同文件命中已解除**：fix-36 的代码已于 2026-12-04 进仓库（前端 `fd0f37d`），
  **前端工作区 clean** ⇒ 无人在途写 `TaskFileManagementPage.vue` ⇒ §13.4.1 的物理阻塞解除，**可以开工**。
  ⚠ 但 fix-36 **自身尚未闭环**（它的 docs 未提交、待用户眼验）⇒ 本任务改写它的左栏过滤逻辑
  （D11：机型过滤改用 `airCode`）时，须在 spec §9 留痕，并**不代改 fix-36 的文档行**（B2 由其属主关闭）。
  ⚠ 实施前必须**重读** `TaskFileManagementPage.vue` —— fix-36 已大改左栏，本 spec §4 的行号已漂移。
- ⚠ fix-36 的 B2 开放问题（`task:view` 账号读不到机型编码）**对本任务有影响**：
  T3 的「自动过滤到该机型下的工程」依赖 `GET /icd/airplane/list`（需 `icd:view`）。
  本任务按 fix-36 的 D3 口径处理：**缺权限 ⇒ 静默降级，左栏空态给出「无法读取机型信息」提示**，
  用户仍可手动切换工程（不阻塞）。

---

## §1 任务目标

### 1.1 做什么

把数据列表页的「规则详情」从**一次性弹窗**改造成**每份数据一份、可查看可修改的配置**，
并让行内 ▶ 执行按钮**依据这份配置真的发起判读**。

1. **规则详情入口放开**（T0）：任何数据行都能点开；规则详情列显示**已关联的工程名**（不再是「上次判读用的工程」）
2. **配置按数据持久化**（T1）：每份数据一份配置，存 localStorage（D1=B），key = `dataId`
3. **弹窗双模式**（T2）：**查看模式**（看已关联工程与其规则配置，只读）/ **配置模式**（切换工程 + 勾规则 + 生成报告开关）
   —— **判读中的行强制只读**（D2-b=A），未判读 / 已判读可查看可修改
4. **自动关联**（T3）：首次打开且无配置时，自动过滤到该机型下的工程（D2-a=C），用户选一个并记住
5. **执行落地**（T5~T8）：▶ 执行按钮 → 取该行配置 → 提交判读任务 → 提示「已提交 N 个判读任务」→ 跳数据列表
6. **同步到同机型**（T9）：改完配置后确认框点「确认」⇒ 把同机型其他数据的配置写成同一份（纯前端）

### 1.2 什么算成

- 数据列表每一行的「规则详情」列都能点开；未配置过的行显示「+ 选择规则」，配置过的显示**已关联的工程名**
- 同一行反复打开弹窗，**选择保留**；不同行之间**互不覆盖**
- 判读中的行点开是**只读**的（工程不可切、规则不可勾、生成报告开关不可动）；未判读/已判读可改
- 配置改完确认框点「确认」⇒ 同机型其他数据也用上这份配置
- 点 ▶ 执行 ⇒ 真的发起判读 ⇒ 提示「已提交 N 个判读任务」⇒ 跳数据列表，列表里能看到该任务「判读中 xx% + 阶段名」
- 后端 `mvn -o -pl flight-platform-app -am compile` EXIT=0、单测全绿；前端 `npm run lint` 0 error、`npm run build` EXIT=0；**人工眼验通过**

### 1.3 本任务不碰

- 不做 fix-31 的**批量执行**（D10=B）；批量执行对话框维持现状
- 不改判读状态三态派生、进度口径、阶段枚举与推进顺序
- 不改「判读情况」列（fix-35 已闭环）、不改「规则详情」弹窗的**左右两栏形态与复选树**（fix-34 已闭环，只加模式与回填）
- 不改「操作」列的另外两个按钮（预览报告 / 下载报告，仍是预留）
- 不改 `/task-files/page` 的筛选 / 分页 / 排序参数与现有响应字段（只**新增** `flightDataId`）
- 不新建后端表（配置存前端，D1=B）
- 不改 `ScopeType` 之外的提交语义（`generateReport`、幂等 key、权限码名称）

### 1.4 任务分解（流程 → 步骤）

| 流程 | 名称 | 目标 | 产物 | 验收判据 | 对应章节 |
|---|---|---|---|---|---|
| F1 | 决策拍板 | 明确 D1~D10 + D2-a/D2-b/D6 | spec §3 回填 | 用户确认 | §3 |
| F2 | 配置存储层 | localStorage 按 dataId 读写配置 | 前端新增 store | 存/取/删/异常兜底正确 | §5.1 |
| F3 | 入口放开 + 双模式 | 任何行可查看；判读中只读 | 前端 1 文件 | 三态行为符合 §5.2 | §5.2 |
| F4 | 自动关联 + 已配置可视化 | 首次选一次并记住；列上显示工程名 | 前端 1 文件 | 回显正确 | §5.3 |
| F5 | 后端补 `flightDataId` | 行上带飞参数据 id | 后端 3 文件 | 响应含该字段且值正确 | §5.4 |
| F6 | `ScopeType` 加 `TEMPLATE` | 精确表达「勾中的这几条规则」 | 后端 2 文件 | 提交 N 条 ⇒ 恰好 N 个任务 | §5.5 |
| F7 | 执行按钮落地 | ▶ 真的发起判读 | 前端 1 文件 | 提示 + 跳转正确 | §5.6 |
| F8 | 权限放宽 | 提交端点对目标用户可达 | 后端 1 文件 | 契约测试覆盖 | §5.7 |
| F9 | 同步到同机型 | 确认框点确认 ⇒ 同机型共享配置 | 前端 1 文件 | 同步份数提示正确 | §5.8 |
| F10 | 验证与收口 | 编译/lint/build + 眼验 + 文档 + 提交 | hash + 文档回填 | 眼验通过 | §6、§7 |

> **F1 已完成**；**F2~F10 阻塞已解除（fix-36 代码已入库 `fd0f37d`）⇒ 可开工**（§0b）。

---

## §2 规格来源与出入

| 来源 | 原文 / 现状 | 仓库事实 | 本任务采用 |
|---|---|---|---|
| 用户需求 ① | 「点击这个执行按钮后，会根据这个规则详情的选择的工程，以及选择的判读规则去运行」 | ▶ 执行按钮是空壳（`onExecute` 只弹提示） | F5~F8 打通 |
| 用户需求 ② | 「选择的工程以及选择的规则没有保存下来，也不能切换」 | `ruleScope` 是页面级单值 + 每次打开清空 | F2/F3 按 `dataId` 存 + 回填 |
| 用户需求 ③（D2 澄清） | 「规则详情首先是显示已选的工程名，点击可查看……其次才是切换工程以及配置内部的规则」 | 弹窗只有一种模式；列上显示的是**运行时反查**的「上次判读用的工程」 | F3/F4 拆双模式 + 列上显示已关联工程 |
| 用户需求 ④ | 「一个数据入库后，显示在ui时，自动根据机型以及其他配置关联工程以及规则配置」 | **实库无「数据→工程」关联表**；机型1 下 **6 个**未删除工程，`(机型,ICD版本)` 仍不唯一 | D2-a=C：自动过滤到该机型下的工程 + 用户选一次并记住 |
| 用户需求 ⑤ | 「判读中的可以点开查看，但不能修改，因为有任务正在运行」 | 现在两道闸把「判读中」和「未判读」一起挡了 | F3 三态分流 |
| 用户需求 ⑥ | 「修改配置后会有个提示是否应用到其他同机型的数据」 | fix-34 已有该确认框，`syncToOtherTypes` 当前不落库 | F9 落库并真正同步（纯前端） |
| 代码事实 | — | 提交接口要 `flightDataId`（Long），行上只有 `DATA_INFO.data_id`（String） | 映射键 `EXTERNAL_DATA_ID` **已存在** ⇒ F5 只加字段 |
| 代码事实 | — | `ScopeType` 仅 PROJECT/FOLDER | F6 加 TEMPLATE |

**出入**：无。

---

## §3 决策点（已确认）

| ID | 决策 | 备选 | 结果 |
|---|---|---|---|
| D1 | 规则配置存哪儿 | A 页面内存 / B localStorage / C 后端落库 | **B —— localStorage**（key = `dataId`；与「实库无关联表」自洽）。⚠ 二次评审补两条约束：**key 带当前用户 id**（localStorage 同 profile 跨用户共享）+ **清理策略**（见 §5.10）；与 fix-26「刻意不落 localStorage」的口径差异记于 §7 |
| D2 | 规则详情语义 | —— | **用户重新定义**：显示已选工程名 / 点击可查看 / 其次才是切换与配置 / 任何数据可查看 / 入库后按机型+其他配置自动关联 / 改完提示是否应用到其他同机型数据 / **判读中只读，其余可改** |
| D2-a | 自动关联到哪个工程 | A 取第一个 / B 按 ICD 版本过滤 / C 不自动选定，选一次并记住 / D 加「默认工程」标记 | **C → 二次评审升级为 D12（β 机型级偏好 + 记忆）**：不再只靠「本机型选一次」，而是**记住该机型上次用的工程**，同机型其他数据自动命中。仍保留 C 的兜底（无偏好无配置 ⇒ 让用户选一次） |
| D2-b | 判读中「只读」的粒度 | A 全部只读 / B 开关可改 | **A —— 全部只读** |
| D3 | 后端 scope 表达 | S1 `ScopeType.TEMPLATE` / S2 另加 `templateIds` | **S1 —— `ScopeType` 增加 `TEMPLATE`** |
| D4 | 执行走哪条链路 | A `/judgement-task-submissions` / B `/judgement-tasks/execute` | **A —— 提交链路**（批量、幂等、返回 `taskCount`） |
| D5 | 「生成报告」开关 | A 用弹窗里存的 / B 执行时再问 | **A —— 用存的开关值** |
| D6 | 「同步到其他机型」 | A 不做 / B 做 | **B —— 做，纯前端**（原拍 A 是在不知配置归属时定的 ⇒ 已复核） |
| D7 | 勾了文件夹节点 | A 忽略文件夹 key / B 文件夹也当 scope | **A —— 忽略文件夹 key，只用模板 key**（EP 联动已把子模板全勾上；且不能用 FOLDER scope —— 后端 `listByFolder` 不递归子文件夹） |
| D8 | 执行后 | A 提示 + 跳数据列表 / B 跳提交历史页 / C 跳提交重定向页 | **A —— 提示「已提交 N 个判读任务」+ 跳数据列表**（历史页前端不存在，不可行） |
| D9 | 权限 | A 后端放宽 / B 补菜单行 / C 只给 admin | **A —— 后端放宽**（⚠ 放宽只对「已持有该码」的角色生效；菜单表补录是数据侧另议） |
| D10 | 与 fix-31 批量执行的关系 | A 共用 scope 存储 / B 只做行内单条 | **B —— 本任务只做行内单条执行** |
| **D11** | **自动关联的匹配依据**（二次评审新增） | A 沿用 fix-36：前端查 `GET /icd/airplane/list` 把 `air_code`→`air_id`<br>**B 后端给 `RuleProjectResp` 加 `airCode`/`airName`，前端直接按编码匹配** | **B** —— A 需要 `icd:view`，只有 `task:view` 的用户**连规则都选不了**（= fix-36 的 B2）；B 只需 `task:view`，顺带消解 B2、修掉 fix-36 的 `pageSize:200` 漏项隐患 |
| **D12** | **自动关联的实现形态**（二次评审新增） | A 默认工程标记（工程表加 `is_default` + 迁移 SQL）<br>**B 机型级偏好 + 记忆**（localStorage 记 `planeType → projectId`） | **B** —— 零后端改动；A 需要迁移 SQL + 标记长期维护。两者不互斥，将来可叠加优先级 |
| **D13** | **D9 权限放宽的具体口径**（二次评审补拍） | 放宽到哪个码 | **`@ss.hasPermi('task:execute') or @ss.hasPermi('task:view')`** —— 保留 `task:execute`（要跑任务的人）；加上 `task:view`（数据列表页的用户：能读工程、能选规则，就能跑）。`template:view` 与 `ingestion:view` 不再是必须（工程列表已对 `task:view` 开放；本任务用行上的 `flightDataId`，不要求用户自己去选飞参数据） |

---

## §4 实施范围

### 新建

- `docs/Tasks/task-02.4/{analysis,spec,tasks}.md`（analysis 已完成）
- `docs/Tasks/task-02.4/scripts/*.java`（5 个只读 JDBC 探针，已完成）
- 前端 `src/renderer/src/stores/ruleScopeStore.js` —— **Pinia store + localStorage 持久化**
  （响应式读取 + 持久化兼得）
  - **数据级配置**：键 = `<uid>:rule-scope:<dataId>`；值 = `{projectId, projectName, templateIds[], generateReport}`
  - **机型级偏好**（D12）：键 = `<uid>:rule-plane-pref:<planeType>`；值 = `{projectId}`
  - ⚠ `uid` 取当前登录用户 id（localStorage 在同一浏览器 profile 下**跨用户共享**，不加前缀会串号）

### 改动

**前端** `src/renderer/src/pages/task/TaskFileManagementPage.vue`

- **T0 入口放开**：删掉规则详情列的 `v-if="row.ruleProjectName"` 与 `:disabled="row.judgeStatus !== 'judged'"`；
  单元格改为：无配置 ⇒ 「+ 选择规则」可点按钮；已配置 ⇒ 显示**已关联工程名**（可点）
- **T1 配置存储**：接 `ruleScopeStore`；读写以 `row.dataId` 为键
- **T2 双模式**：`ruleModal.mode`（`'view' | 'edit'`）；`view` 模式禁用左栏切换 / 树勾选 / 生成报告开关；
  **判读中的行强制 `view`**（`row.judgeStatus === 'judging'`）；`edit` 模式下仍可看（同一弹窗内切换）
- **T3 自动关联**：打开弹窗时若无配置 ⇒ 左栏自动过滤到该机型下的工程（fix-36 已实现）⇒ 用户选一个并记住
- **T4 已配置可视化**：规则详情列显示已关联工程名 + 已选规则数标记
- **T7 执行落地**：`onExecute(row)` ⇒ 取该行配置 ⇒ 无配置提示「请先在规则详情中配置规则」⇒
  有则组装 `scopes`（每个 `templateId` 一个 `{type:'TEMPLATE'}`）+ `generateReport` ⇒ 提交 ⇒
  `ElMessage.success('已提交 N 个判读任务')` ⇒ `router.push({name:'TaskFileManagement'})`
- **T9 同步到同机型**：确认框点「确认」⇒ 把同 `planeType` 的其他 `dataId` 的配置写成同一份 ⇒ 提示同步份数

**后端** `flight-platform-app/.../business/task/`

- `controller/response/TaskFileItem.java`：新增 `private Long flightDataId;`
- `service/TaskFileQueryService.java`：`page()` 内按 `DATA_INFO.data_id` 批量反查 `fp_flight_data.EXTERNAL_DATA_ID` → `flight_data_id` 并回填
- `mapper/`：新增批量反查（或复用 `fp_flight_data` 全表建 Map；实库该表当前 1 行）
- `submission/SubmissionRequest.java`：`ScopeType` 增加 `TEMPLATE`；`Scope` 增加 `templateId`
- `submission/TaskSubmissionService.java`：TEMPLATE scope 的展开（按模板直取，一个模板一个任务）
- `submission/TaskSubmissionController.java`：按 **D13** 放宽为 `@ss.hasPermi('task:execute') or @ss.hasPermi('task:view')`

**后端** `flight-platform-app/.../business/ruleproject/`（D11）

- `controller/response/RuleProjectResp.java`：新增 `airCode` / `airName` 两个字段 + `from()` 重载（带机型信息）
- `service/impl/RuleProjectServiceImpl.java`：`list()` 里**一次**批量查 `air_plane`
  （`WHERE id IN (...)` ⇒ `Map<airId, {airCode, airName}>`）；`AirPlaneMapper` 已注入 ⇒ 无新依赖、无新表

### 测试改动

- 后端新增契约测试：`ScopeType.TEMPLATE` 的 scope 展开 ⇒ 恰好 N 个任务；`generateReport` 透传；
  `flightDataId` 回填（`/task-files/page` 的响应含该字段）

---

## §5 关键行为契约

### 5.1 F2 配置存储

1. 键 = `dataId`（字符串，UUID 形态）；值 = `{projectId, projectName, templateIds: string[], generateReport: boolean}`
2. `templateIds` 存**模板 id**（不是树的 `TEMPLATE-<id>` key）⇒ 提交时无需再解析
3. 读不出来 / 解析失败 ⇒ 当作**无配置**，不报错、不阻断列表渲染
4. 写失败（配额满 / 隐私模式）⇒ `ElMessage.warning` 提示，**不阻断**当前会话内的使用（内存态仍有效）
5. **不挂行对象** —— 10 秒轮询会整体替换 `items`（fix-31 的教训）

### 5.2 F3 入口与三态分流

| 行状态 | 规则详情列显示 | 可点开 | 弹窗模式 | 可修改 |
|---|---|---|---|---|
| 未判读 `unjudged` | 无配置 ⇒「+ 选择规则」；有配置 ⇒ 已关联工程名 | ✅ | `edit` | ✅ |
| 判读中 `judging` | 同上 | ✅ | **`view`（强制）** | ❌ |
| 已判读 `judged` | 同上 | ✅ | `edit`（默认进 `view`，可点「修改」进 `edit`） | ✅ |

1. 「任何数据都可以查看」⇒ **不再有任何闸门挡住点开**
2. `view` 模式下：左栏工程不可点、树复选框禁用、生成报告开关禁用、全选/展开/收起按钮禁用
3. `view` 模式顶部有「修改配置」入口（仅 `edit` 模式可点开）
4. 切换工程 ⇒ 勾选清空（D2 语义：换工程就是换一套规则）

### 5.3 F4 自动关联与可视化

1. 打开弹窗时：**有配置** ⇒ 直接回显该工程 + 勾选它的规则（`view` 模式只读展示 / `edit` 模式可改）；
   **无配置** ⇒ 左栏自动过滤到该机型下的工程（D2-a=C），用户选一个工程并勾规则后确定 ⇒ 写入配置
2. 机型过滤依赖 `GET /icd/airplane/list`（`icd:view`）—— **缺权限 ⇒ 静默降级**，左栏空态提示
   「无法读取机型信息（需 icd:view 权限），不能按机型过滤规则工程」（与 fix-36 D3 同口径），**不阻断**用户手动切换
3. 规则详情列显示的工程名 = **已关联/已配置的工程名**；无配置时显示「+ 选择规则」
4. 已配置的行，规则详情按钮的 `title` 显示「工程名 · 已选 N 条规则」

### 5.4 F5 `flightDataId` 回填

1. `GET /task-files/page` 的每个 item **新增** `flightDataId`（Long，可空）
2. 映射键：`DATA_INFO.data_id` ≡ `fp_flight_data.EXTERNAL_DATA_ID` ⇒ 反查 `fp_flight_data.flight_data_id`
3. 查不到（数据未在飞参登记表登记）⇒ `flightDataId` 为 null ⇒ 执行时提示「该数据尚未登记为飞参数据，无法执行」
4. **零新增表、零新增接口**；既有字段一律不动

### 5.5 F6 `ScopeType.TEMPLATE`

1. `ScopeType` = `PROJECT` / `FOLDER` / **`TEMPLATE`**；`Scope` 增加 `templateId`
2. 前端组装：`scopes = templateIds.map(id => ({ type: 'TEMPLATE', templateId: id }))`
   —— **忽略文件夹 key**（D7）
3. 后端展开：TEMPLATE scope ⇒ 直接取该模板（校验存在、类型为 JUDGEMENT、未删除）⇒ 一个模板一个任务
4. `templateIds` 为空 ⇒ 不发请求（前端先拦）
5. `generateReport` 透传给每个任务
6. 模板未发布 / 准备失败 ⇒ 沿用现有 `PreparationBlocked` 语义，**整体失败**并回传原因（不静默跳过）

### 5.6 F7 执行按钮

1. 无配置 ⇒ `ElMessage.warning('请先在规则详情中配置规则')`，不提交
2. 有配置但 `flightDataId` 为空 ⇒ 提示「该数据尚未登记为飞参数据，无法执行」
3. 提交中 ⇒ 按钮禁用，防重复提交
4. 成功 ⇒ `ElMessage.success('已提交 N 个判读任务')`（N = 返回的 `taskCount`）⇒ 跳数据列表
5. 失败 ⇒ 统一错误提示（`showRequestError`），**不跳页**
6. 执行**不影响**该行已保存的配置

### 5.7 F8 权限放宽

1. 提交端点当前要求 `task:execute` **and** `template:view` **and** `ingestion:view`
2. D9=A：后端放宽到目标用户可达（具体放宽到哪个码由实施时结合角色现状定，并在 spec §9 记录）
3. ⚠ 放宽**不能**让「实库 `sys_menu` 里根本没有这些码」的问题消失 ⇒ 菜单表补录是**数据侧**事项，登记到 §8

### 5.9 自动关联的优先级链（D11 + D12）

```
① 数据级配置（localStorage: <uid>:rule-scope:<dataId>）存在
      ⇒ 用它（工程 + 勾选的规则模板）
② 否则 机型级偏好（localStorage: <uid>:rule-plane-pref:<planeType>）命中且工程仍存在
      ⇒ 自动关联到该工程，并**预选该工程下的全部判读模板**（工程 = 该工程的规则集）
③ 否则
      ⇒ 回退到「让用户选一次」：左栏按 project.airCode === row.planeType 过滤，
         用户选定工程并勾规则后确定 ⇒ 写数据级配置 + 更新机型级偏好
```

1. 写入时机：用户在**任一**数据上选定工程 ⇒ 同时写「数据级配置」与「机型级偏好」
2. **数据级配置 > 机型级偏好**；两者都在时以数据级为准
3. 偏好命中的工程已被删除 ⇒ 忽略偏好、**清掉该偏好**，回退 ③
4. 数据级配置里的工程已被删除 ⇒ 提示「该工程已不存在，请重新选择」
5. 机型编码为空（数据行没标机型）⇒ 无偏好可用 ⇒ 直接 ③
6. **跨用户隔离**：两级键都带 `<uid>` 前缀 ⇒ 用户 A 的偏好不会套到用户 B 的数据上

### 5.10 存储容量与清理（N1 / 缺口 ⑦）

1. 数据级配置**条数上限**（实现侧判定：取 2000 条）⇒ 超出时淘汰**最久未使用**的
2. **清理**：数据列表拉回后，剔除已不存在的 `dataId` 的配置（避免 ClickHouse 数据目录变动后留垃圾）
3. 写失败（配额满 / 隐私模式）⇒ `ElMessage.warning` + **降级为内存态**（本次会话内仍可用）
4. 读失败 / 解析失败 ⇒ 当作**无配置**，不报错、不阻断列表渲染
5. ⚠ **与 fix-26 的口径差异**：fix-26 刻意**不落** localStorage（避免日期范围指向过期区间）；
   本任务的数据是「配置」而非「筛选条件」，过期只会导致重新选择，不会误导操作 ⇒ 落盘。

### 5.8 F9 同步到同机型

1. 修改配置后弹确认框：「是否将此次规则配置同步到其他机型的数据」（fix-34 已有文案，保留）
2. 点「确认」⇒ 把同 `planeType`（**不含本行**）的其他 `dataId` 的配置写成同一份 ⇒ 提示「已同步到同机型 N 份数据」
3. 点「取消」⇒ **只保存本行**，不同步（fix-34 已拍板语义）
4. 纯前端（localStorage），**不需要后端**

---

## §6 验证方案

| 层级 | 做法 | 期望输出 |
|---|---|---|
| 编译 | 后端 `mvn -o -pl flight-platform-app -am compile` | EXIT=0 |
| 单测 | 后端 `mvn -pl flight-platform-app -am test` | 全绿（注意仓库存在**与本任务无关的存量红**，先记基线） |
| 静态 | 前端 `npm run lint` | 0 error（warning 允许 pre-existing） |
| 构建 | 前端 `npm run build` | EXIT=0 |
| 契约 | 新增后端测试：TEMPLATE scope ⇒ 恰好 N 个任务；`flightDataId` 回填 | 全绿 |
| 实库 | 只读 JDBC 探针核对 `EXTERNAL_DATA_ID` ↔ `DATA_INFO.data_id` 映射 | 一一对应（已核对通过） |
| 眼验 1 | 未判读行 → 规则详情列 | 显示「+ 选择规则」，可点开 |
| 眼验 2 | 判读中行 → 规则详情列 | 可点开，但整窗**只读**（工程/树/开关都不可动） |
| 眼验 3 | 已判读行 → 规则详情列 | 显示已关联工程名，可点开、可修改 |
| 眼验 4 | 同一行反复开弹窗 | 选择**保留**（不丢） |
| 眼验 5 | 行 A 选完 → 行 B 选 | **A 的选择不受影响**（可回看） |
| 眼验 6 | 改配置 → 确认框点「确认」 | 提示同步份数；同机型另一行打开时是同一份配置 |
| 眼验 7 | 点 ▶ 执行 | 提示「已提交 N 个判读任务」→ 跳数据列表 → 该行出现「判读中 xx% + 阶段名」 |
| 眼验 8 | 执行前不配规则直接点 ▶ | 提示「请先在规则详情中配置规则」，不发请求 |
| 眼验 9 | 未判读行 → 配规则 → 执行 | 走通（这是本任务的主场景） |
| 眼验 10 | 数据 A 选工程 X → 打开**同机型**数据 B（无配置） | B 自动关联到工程 X 并预选其全部规则（β 生效） |
| 眼验 11 | 换用户登录 → 打开同机型数据 | **不继承**上一用户的机型偏好（uid 隔离生效） |
| 眼验 12 | 勾选 **超过 100 条**规则后提交 | 明确提示（不静默 400） |
| 眼验 13 | 选一个**机型不匹配**的工程后提交 | 前端提前挡住并提示（不等后端报错） |
| 眼验 14 | 删除已关联的工程后打开该行 | 提示「该工程已不存在，请重新选择」 |
| 回归 | 判读情况列（fix-35）、规则详情弹窗左右两栏与复选树（fix-34）、数据列表筛选/分页 | 照旧 |

⚠ **必须人工眼验**：弹窗双模式、自动关联回显、同步范围这些静态检查看不出来。

---

## §7 风险

| 风险 | 处置 |
|---|---|
| **与 fix-36 同文件命中** | 等 fix-36 收口后开工；实施前**重新读** `TaskFileManagementPage.vue`（fix-36 已大改过左栏） |
| localStorage 容量 / 隐私模式 | 写失败降级为内存态 + `ElMessage.warning`；读失败当作无配置 |
| 配置与真实数据不一致（工程被删/改名） | 打开弹窗时校验工程仍存在；不存在 ⇒ 空态提示「该工程已不存在，请重新选择」 |
| 勾中的模板已被删除 | 后端 `PreparationBlocked` 已有语义 ⇒ 整体失败并回传原因，不静默跳过 |
| 提交端点同步阻塞 120s | 前端按钮禁用防重复；后端是同步返回（沿用现状） |
| 权限放宽后仍 403 | ⚠ 实库 `sys_menu` 无这些码 ⇒ 放宽只对已持有该码的角色生效；菜单表补录登记到 §8 |
| 10 秒轮询覆盖行对象 | 配置按 `dataId` 存，不挂行对象 |
| 「同步到同机型」误伤 | 只写**同 `planeType`** 且**不含本行**的其他 `dataId` |
| **localStorage 跨用户共享**（N1） | 两级键都带 `<uid>` 前缀 |
| **localStorage 体积**（缺口 ⑦） | 条数上限 + 淘汰最久未用 + 数据目录变动时清理 |
| **D11 改写 fix-36 已入库的左栏过滤**（N3） | fix-36 收口后在本任务内改写（不是篡改在途改动）；spec §9 记录；fix-36 的 B2 由**其属主**关闭 |
| **D13 权限放宽后仍 403** | 实库 `sys_menu` 无这些码 ⇒ 放宽只对已持有该码的角色生效；菜单表补录是数据侧另议（§8） |

---

## §8 待澄清项

- **`sys_menu` 缺业务域权限码**（`task:execute` / `template:view` / `ingestion:view` 命中数均为 0）：
  D9=A 的「后端放宽」只能解决「角色已有该码但端点卡住」的情形；**给普通角色开通这些权限仍需补菜单行 + 关联角色（数据变更）**。
  ⇒ 登记为将来任务（看板编号待定），本任务不代改 `sys_menu`。
- **owner 不匹配导致提交/详情 404** —— `selectOwnedDetail` 等按 owner 过滤，与「已判读」分支同源的既有行为，本任务不扩大处理。
- **「本次配置」是否要跨会话保留** —— D1=B 选的是 localStorage（跨会话保留）；若用户后续要求「重启归零」，改回内存态即可（store 单一入口，改动小）。
- **fix-36 的 B2 与在途代码**（N3）—— 本任务的 D11 会连带消解 B2，但 **B2 是 fix-36 属主登记的行**，
  按 §13.3.3 不代改 ⇒ 已在看板 §4.3 登记 B3 说明，关闭由 fix-36 属主回填。

---

## §9 实施后差异

> 2026-12-04 实施完成（fix-36 已收口，阻塞解除），用户实测功能通过。

### 9.1 后端改动（11 文件 + 1 新文件）

| 文件 | 改动 | 对应 |
|---|---|---|
| `.../icd/mapper/AirPlaneMapper.java` + `mapper/icd/AirPlaneMapper.xml` | 新增 `selectAirPlanesByIds`（按主键批量查机型） | D11 |
| `.../ruleproject/controller/response/RuleProjectResp.java` | 加 `airCode` / `airName` 字段 + `from(project, airPlane)` 重载 | D11 |
| `.../ruleproject/service/impl/RuleProjectServiceImpl.java` | `list()` 里**一次**批量查 `air_plane`（`airPlanesById()`，按去重 air_id） | D11 |
| `.../task/controller/response/TaskFileItem.java` | 加 `Long flightDataId` | F5 |
| `.../task/mapper/TaskFileJudgeMapper.java` + `mapper/task/TaskFileJudgeMapper.xml` | 新增 `selectFlightDataIds`（`fp_flight_data.external_data_id` → `flight_data_id`） | F5 |
| `.../task/mapper/dto/FlightDataIdRow.java`（**新建**） | 外部 id ↔ 本地 id 的行 DTO | F5 |
| `.../task/service/TaskFileQueryService.java` | `page()` 回填 `flightDataId`；`flightDataIdsByDataId()` 批量反查（**分批 500**） | F5 |
| `.../task/submission/SubmissionRequest.java` | `ScopeType` 增 `TEMPLATE`；`Scope` 增 `templateId` | F6 |
| `.../task/submission/TaskSubmissionService.java` | TEMPLATE scope 展开：模板反查工程 → 并入候选 → **一个模板一个任务**；`normalize()` 的 id 互斥校验与排序键适配第三种类型 | F6 |
| `.../task/submission/TaskSubmissionController.java` | preview / submit 放宽为 `task:execute` **or** `task:view` | D13 / F8 |
| `test/.../ruleproject/RuleProjectDamengIT.java` | 3 处 `Scope` 构造器补 `templateId` 参数 | 编译适配 |

⚠ **未新增错误码**（Z5 禁区：错误码台账与代码逐条一致，加码不账会让契约测试由绿转红）——
模板不可用等情形一律用既有的 `PreparationBlocked`。

### 9.2 前端改动（2 文件 + 1 新文件）

| 文件 | 改动 | 对应 |
|---|---|---|
| `stores/ruleScopeStore.js`（**新建**） | 两级存储：数据级配置 `fp-rule-scope:<uid>:<dataId>`、机型级偏好 `fp-rule-plane-pref:<uid>:<planeType>`；uid 隔离、条数上限 2000 + 淘汰最久未用、读写失败降级内存态、`uid` 变化时重新 hydrate | F2 / D12 |
| `stores/index.js` | 导出新 store | F2 |
| `pages/task/TaskFileManagementPage.vue` | ① 规则详情列去掉两道闸、显示**已关联的工程名**；② 弹窗拆「查看 / 修改」双模式（查看模式：树与开关禁用、只能「修改配置」/「关闭」，**判读中强制只读**）；③ 机型过滤改用 `project.airCode`（**不再调 `GET /icd/airplane/list`**）；④ 自动关联（数据级配置 → 机型级偏好 → 让用户选一次）；⑤ ▶ 执行接提交链路；⑥ 同步到同机型 | F3 / F4 / T7 / F9 |

### 9.3 实施中修正的 5 处（与 §5 契约的偏差）

| # | 偏差 | 原因 |
|---|---|---|
| 1 | **取消「按数据存在性」的 prune**（§5.10 第 2 条） | `/task-files/page` 是**服务端分页**，只返回**当前页**的 items ⇒ 用它判断「哪些数据还在」会把其它页的配置全删掉。体积只靠**条数上限 + 淘汰最久未用**控制 |
| 2 | **缺口⑤（机型一致性提前挡）不再单独实现** | D11 之后左栏**只列该机型下的工程**（按 `airCode` 过滤）⇒ 用户根本选不到别的机型的工程，天然满足 |
| 3 | **执行成功后把「处理状态」筛选切回「全部」**（缺口⑧） | 筛选停在「已判读」时，新提交任务的数据行会被挡住，看不到「判读中」。只动这一项，机型/机号/日期等筛选保留 |
| 4 | **「同步到同机型」的范围 = 当前列表已加载的数据**（缺口⑨） | 同上，服务端分页拿不到跨页数据 ⇒ 提示语如实写「当前列表中同机型的 N 份数据」，不谎报 |
| 5 | **「同步到其他机型」是同步*配置*，不是同步*执行*** | 同步执行会一次产生 M×N 个任务，属另一个工作项 |

### 9.4 实施中自查出的 3 个真 bug（已修）

| # | bug | 后果 | 修法 |
|---|---|---|---|
| 1 | **`userInfo.id` 恒为空** —— RuoYi 的 `/getInfo` 返回的用户对象里 id 字段叫 **`userId`** | uid 退化成 `'anonymous'` ⇒ **所有用户共享同一批配置**（跨用户串号） | 改用 `userInfo.userId \|\| userInfo.id` |
| 2 | **uid 晚于页面加载到位** | 用 `'anonymous'` 的键读写，随后真实 uid 到位又读不到之前那批配置 | store 内 `watch(uid)` ⇒ 清缓存后重新 hydrate |
| 3 | **模板里调 `getScope` 会在渲染期写响应式对象** | 多触发一轮重渲染 | 读路径改为「只读非响应式 cache」，响应式 `scopes` 只在写路径更新；页面 `onMounted` 调 `hydrate()` 预载 |

另修两处工程性问题：脚本写入把文件转成 **CRLF**（仓库是 LF、prettier 要求 LF ⇒ 2817 个 `Delete ␍` warning），已全部回滚为 LF；
`IN (...)` 一次性带上万个参数（数据文件是 ClickHouse 全表）⇒ **分批 500**。

### 9.5 验证结果（2026-12-04）

| 项 | 命令 / 做法 | 结果 |
|---|---|---|
| 后端编译 | `mvn -o -pl flight-platform-app -am compile` | **BUILD SUCCESS**（EXIT=0） |
| 后端全量测试 | `mvn -pl flight-platform-app -am test -Dspring.data.redis.port=6379` | **77 run / 0 failures / 0 errors / 1 skipped**（BUILD SUCCESS），含 `RuleProjectRbacTest` 2/2、`TaskSubmissionTreeTest` 4/4 |
| 前端 lint（改动文件） | `npx eslint` 三个改动文件 | **0 problems**（EXIT=0） |
| 前端 lint（全仓） | `npm run lint` | 280 problems（**4 errors, 276 warnings**）；4 个 error 全在**无关文件**（`data/icd/treeContextMenu.js` ×3、`RuleProjectWorkspace.vue` ×3、`TemplateConditionProperties.vue` ×1）⇒ **本任务零新增 error** |
| 前端构建 | `npm run build` | **EXIT=0** |
| **人工眼验** | spec §6 的 14 项 | ✅ **用户实测「功能没问题」**（2026-12-04） |

⚠ 眼验时需**重启后端**（改了 `RuleProjectResp` / `TaskFileItem` / `ScopeType` / 提交端点权限）。
⚠ 4 个 lint error 中 `RuleProjectWorkspace.vue` 的 3 个来自 2026-12-04 `f1852a5`（eliot 的提交），**非本任务引入**。
