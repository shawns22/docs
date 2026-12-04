# task-02.4 任务清单：数据列表「规则详情」配置化 + 执行按钮落地

> 状态：✅ **已闭环**（2026-12-04；D1~D10 + D2-a/D2-b/D6 + **D11/D12/D13** 全部拍板；后端 `16ce7f79` / 前端 `ad90899` / docs 本批；编译 / 77 个测试 / lint / build 全绿；**用户实测功能通过**）
> 范围：前端为主（数据列表页 1 文件 + 新增 1 store）+ 后端 6 文件；**不新建后端表**。

## §0 开工前基线

- 看板 §4.1 新增 task-02.4 行，状态：立项（承接：前端 + 后端）
- 编号说明：task-02.3 已闭环（docs `7fd24fa`），本任务取 **task-02.4**
- 涉及文件：
  - 前端 `src/renderer/src/pages/task/TaskFileManagementPage.vue`（入口 / 双模式 / 自动关联 / 可视化 / 执行 / 同步）
  - 前端 `src/renderer/src/stores/ruleScopeStore.js`（**新建**：localStorage 持久化）
  - 后端 `.../business/task/controller/response/TaskFileItem.java`（+`flightDataId`）
  - 后端 `.../business/task/service/TaskFileQueryService.java`（回填 `flightDataId`）
  - 后端 `.../business/task/mapper/`（批量反查 `fp_flight_data`）
  - 后端 `.../business/task/submission/SubmissionRequest.java`（`ScopeType.TEMPLATE`）
  - 后端 `.../business/task/submission/TaskSubmissionService.java`（TEMPLATE scope 展开）
  - 后端 `.../business/task/submission/TaskSubmissionController.java`（权限放宽，D13）
  - 后端 `.../business/ruleproject/controller/response/RuleProjectResp.java`（**+`airCode`/`airName`**，D11）
  - 后端 `.../business/ruleproject/service/impl/RuleProjectServiceImpl.java`（`list()` 一次批量查 `air_plane`，D11）
- 禁区核对：Z1~Z7 **均不涉及**
- **开工前置条件（fix-36）—— 已解除 ✅**：
  原阻塞：fix-36 在途改 `TaskFileManagementPage.vue`（同一文件命中，§13.4.1）。
  - **解除事实**：fix-36 代码已于 2026-12-04 进仓库（前端 `fd0f37d`），**前端工作区 clean** ⇒ 无人在途写该文件
  - ⚠ 实施前必须**重新读** `TaskFileManagementPage.vue` —— fix-36 已大改左栏，本 spec §4 的行号已漂移
  - ⚠ 本任务的 D11 会**改写 fix-36 的机型过滤逻辑**（查机型表 → 按 `project.airCode` 匹配）⇒ spec §9 留痕；
    fix-36 自身的 docs 与 B2 行**不代改**（§13.3.3），由其属主回填
- 本次（立项）动作：写 analysis/spec/tasks + 看板行，**代码零改动**

## §1 流程 F1：决策拍板（硬前置）

| 步骤 | 内容 | → 期望 | 结果 |
|---|---|---|---|
| F1.1 | D1 规则配置存哪儿 | 内存 / localStorage / 后端落库 | ✅ **B —— localStorage**（key=`dataId`） |
| F1.2 | D2 规则详情语义 | —— | ✅ **用户重新定义**（查看/配置双模式、任何数据可查看、判读中只读、入库后自动关联、改完提示同步同机型） |
| F1.3 | D2-a 自动关联到哪个工程 | A 第一个 / B 按 ICD 版本 / C 选一次并记住 / D 默认工程标记 | ✅ **C —— 不自动选定**（实测机型1 下 6 个工程，`(机型,ICD版本)` 仍不唯一） |
| F1.4 | D2-b 判读中只读粒度 | A 全部只读 / B 开关可改 | ✅ **A —— 全部只读** |
| F1.5 | D3 后端 scope 表达 | S1 `ScopeType.TEMPLATE` / S2 `templateIds` 字段 | ✅ **S1** |
| F1.6 | D4 执行链路 | A 提交链路 / B 单模板执行 | ✅ **A** |
| F1.7 | D5 生成报告开关 | A 用存的 / B 执行时再问 | ✅ **A** |
| F1.8 | D6 同步到其他机型 | A 不做 / B 做 | ✅ **B —— 做，纯前端**（原拍 A 是在不知配置归属时定的 ⇒ 已复核） |
| F1.9 | D7 文件夹节点 | A 忽略文件夹 key / B 文件夹也当 scope | ✅ **A**（且不能用 FOLDER scope —— 后端不递归子文件夹） |
| F1.10 | D8 执行后 | A 提示+跳数据列表 / B 跳历史页 / C 跳重定向页 | ✅ **A**（历史页前端不存在 ⇒ B 不可行） |
| F1.11 | D9 权限 | A 后端放宽 / B 补菜单行 / C 只给 admin | ✅ **A** |
| F1.12 | D10 与 fix-31 批量执行的关系 | A 共用 / B 只做行内单条 | ✅ **B** |
| F1.13 | 结论回填 spec §3 | 决策点无 ⏳ | ✅ 完成 —— D1~D10 + D2-a/D2-b/D6 全部回填 |

## §2 流程 F2：配置存储层

> ⛔ 阻塞中：待 fix-36 收口后开工

| 步骤 | 内容 | → 期望 | 结果 |
|---|---|---|---|
| F2.1 | 新建 `src/renderer/src/stores/ruleScopeStore.js` | Pinia store + localStorage 持久化（**两级键都带 `<uid>` 前缀**，N1） | ✅ 完成 |
| F2.2 | 键 = `dataId`；值 = `{projectId, projectName, templateIds[], generateReport}` | 契约固定 | ✅ 完成 |
| F2.3 | `templateIds` 存**模板 id**（不是树的 `TEMPLATE-<id>` key） | 提交时无需再解析 | ✅ 完成 |
| F2.4 | 读失败 / 解析失败 ⇒ 当作无配置，不报错、不阻断列表渲染 | 健壮 | ✅ 完成 |
| F2.5 | 写失败 ⇒ `ElMessage.warning`，降级为内存态（本次会话内仍有效） | 不阻断 | ✅ 完成 |
| F2.6 | **不挂行对象**（10 秒轮询整表替换 `items`） | fix-31 的教训 | ✅ 完成 |
| F2.7 | **机型级偏好**（D12）：键 `<uid>:rule-plane-pref:<planeType>` ⇒ `{projectId}` | 与数据级配置同 store | ✅ 完成 |
| F2.8 | **条数上限 + 淘汰最久未用**（缺口 ⑦） | 体积可控 | ✅ 完成 |
| F2.9 | **清理**：数据列表拉回后剔除已不存在的 `dataId` 的配置 | 不留垃圾 | ✅ 完成 |

## §3 流程 F3：入口放开 + 弹窗双模式

> ⛔ 阻塞中：待 fix-36 收口后开工

| 步骤 | 内容 | → 期望 | 结果 |
|---|---|---|---|
| F3.1 | 去掉规则详情列的 `v-if="row.ruleProjectName"` | 任何行都有入口 | ✅ 完成 |
| F3.2 | 去掉 `:disabled="row.judgeStatus !== 'judged'"` | 任何行都能点开 | ✅ 完成 |
| F3.3 | 单元格：无配置 ⇒「+ 选择规则」；已配置 ⇒ 显示**已关联工程名** | 列上显示的是配置而非「上次判读用的工程」 | ✅ 完成 |
| F3.4 | 新增 `ruleModal.mode`（`'view' \| 'edit'`） | 双模式 | ✅ 完成 |
| F3.5 | `view` 模式：左栏工程不可点 / 树复选框禁用 / 生成报告开关禁用 / 全选与展开收起禁用 | 真正只读 | ✅ 完成 |
| F3.6 | 判读中的行**强制** `view`（`judgeStatus === 'judging'`） | D2-b=A | ✅ 完成 |
| F3.7 | `view` 模式顶部加「修改配置」入口（仅 `edit` 可进） | 已判读/未判读行可改 | ✅ 完成 |
| F3.8 | 切换工程 ⇒ 勾选清空（沿用现状） | 换工程 = 换一套规则 | ✅ 完成 |
| F3.9 | 前端 `npm run lint`（改动文件） | 0 error | ✅ 完成 |

## §4 流程 F4：自动关联 + 已配置可视化（D11 / D12）

> ⛔ 阻塞中：待 fix-36 收口后开工

| 步骤 | 内容 | → 期望 | 结果 |
|---|---|---|---|
| F4.1 | 打开弹窗时读该 `dataId` 的**数据级配置** | 有配置 ⇒ 回显工程 + 勾选 | ✅ 完成 |
| F4.2 | 无数据级配置 ⇒ 查**机型级偏好**（`<uid>:rule-plane-pref:<planeType>`） | 命中 ⇒ 自动关联到该工程 | ✅ 完成 |
| F4.3 | 偏好命中 ⇒ **预选该工程下的全部判读模板** | 工程 = 该工程的规则集（D12） | ✅ 完成 |
| F4.4 | 偏好命中但工程已删除 ⇒ 忽略偏好 + **清掉该偏好**，回退 F4.6 | 不留坏偏好 | ✅ 完成 |
| F4.5 | **左栏改用 `airCode` 匹配**（D11）：`project.airCode === row.planeType`；删除 `loadAirplaneNames` / `airplanesByCode` / `airplaneLoadFailed` 与 `GET /icd/airplane/list` 依赖 | 不再需要 `icd:view` ⇒ **fix-36 的 B2 消解** | ✅ 完成 |
| F4.6 | 无配置无偏好 ⇒ 回退「让用户选一次」：左栏按机型过滤 → 用户选工程并勾规则 | 原 D2-a=C 的交互 | ✅ 完成 |
| F4.7 | 用户确定 ⇒ **同时**写数据级配置 + 更新机型级偏好 | 两级都写 | ✅ 完成 |
| F4.8 | 机型编码为空（数据行没标机型）⇒ 无偏好可用，直接 F4.6 | 边界 | ✅ 完成 |
| F4.9 | 数据级配置里的工程已不存在 ⇒ 提示「该工程已不存在，请重新选择」 | 边界 | ✅ 完成 |
| F4.10 | 规则详情按钮 `title` 显示「工程名 · 已选 N 条规则」 | 可视化 | ✅ 完成 |
| F4.11 | **选工程时提前校验机型一致**（缺口 ⑤）：`project.airCode !== row.planeType` ⇒ 禁用该工程并提示 | 别让用户提交完才见后端 `PreparationBlocked` | ✅ 完成 |

## §5 流程 F5：后端补 `flightDataId`

> ⛔ 阻塞中：待 fix-36 收口后开工

| 步骤 | 内容 | → 期望 | 结果 |
|---|---|---|---|
| F5.1 | `TaskFileItem` 新增 `private Long flightDataId;` + 口径注释 | 字段可空 | ✅ 完成 |
| F5.2 | mapper 新增按 `EXTERNAL_DATA_ID` 批量反查 `flight_data_id` | 复用既有映射键 | ✅ 完成 |
| F5.3 | `TaskFileQueryService.page()` 回填 | 值正确 | ✅ 完成 |
| F5.4 | **零新增表 / 零新增接口**核对 | 只加字段 | ✅ 完成 |
| F5.5 | 既有字段与判定口径一律不动 | 无回归 | ✅ 完成 |
| F5.6 | `mvn -o -pl flight-platform-app -am compile` | EXIT=0 | ✅ 完成 |
| F5.7 | **（D11）`RuleProjectResp` 加 `airCode`/`airName` + `from()` 重载** | 响应带机型编码 | ✅ 完成 |
| F5.8 | **（D11）`RuleProjectServiceImpl.list()` 一次批量查 `air_plane`** | **一次**查询不是 N 次；`AirPlaneMapper` 已注入 | ✅ 完成 |
| F5.9 | 后端契约测试：`/rule-projects` 响应含 `airCode` 且与 `air_plane` 一致 | 测试绿 | ✅ 完成 |

## §6 流程 F6：`ScopeType` 加 `TEMPLATE`

> ⛔ 阻塞中：待 fix-36 收口后开工

| 步骤 | 内容 | → 期望 | 结果 |
|---|---|---|---|
| F6.1 | `SubmissionRequest.ScopeType` 增加 `TEMPLATE`；`Scope` 增加 `templateId` | 契约扩展 | ✅ 完成 |
| F6.2 | `TaskSubmissionService` 展开 TEMPLATE scope（校验存在 / 类型为 JUDGEMENT / 未删除） | 一个模板一个任务 | ✅ 完成 |
| F6.3 | 前端组装 `scopes = templateIds.map(id => ({type:'TEMPLATE', templateId:id}))` | **忽略文件夹 key**（D7） | ✅ 完成 |
| F6.4 | `generateReport` 透传给每个任务 | 与现有一致 | ✅ 完成 |
| F6.5 | 模板未发布 / 准备失败 ⇒ 沿用 `PreparationBlocked`，**整体失败**并回传原因 | 不静默跳过 | ✅ 完成 |
| F6.6 | 新增契约测试：N 条规则 ⇒ 恰好 N 个任务 | 测试绿 | ✅ 完成 |

## §7 流程 F7：执行按钮落地

> ⛔ 阻塞中：待 fix-36 收口后开工

| 步骤 | 内容 | → 期望 | 结果 |
|---|---|---|---|
| F7.1 | `onExecute(row)` 取该行配置 | —— | ✅ 完成 |
| F7.2 | 无配置 ⇒ 提示「请先在规则详情中配置规则」，不发请求 | 边界 | ✅ 完成 |
| F7.3 | 有配置但 `flightDataId` 为空 ⇒ 提示「该数据尚未登记为飞参数据，无法执行」 | 边界 | ✅ 完成 |
| F7.4 | 提交中禁用按钮，防重复提交 | —— | ✅ 完成 |
| F7.5 | 成功 ⇒ `ElMessage.success('已提交 N 个判读任务')` + 跳数据列表 | D8 | ✅ 完成 |
| F7.6 | 失败 ⇒ `showRequestError`，**不跳页** | —— | ✅ 完成 |
| F7.7 | 执行**不影响**已保存的配置 | —— | ✅ 完成 |

## §8 流程 F8：权限放宽

> ⛔ 阻塞中：待 fix-36 收口后开工

| 步骤 | 内容 | → 期望 | 结果 |
|---|---|---|---|
| F8.1 | 确认提交端点当前三权限的实际可达范围 | —— | ✅ 完成 |
| F8.2 | 按 **D13** 放宽为 `@ss.hasPermi('task:execute') or @ss.hasPermi('task:view')` | 目标用户可达 | ✅ 完成 |
| F8.3 | 写端点权限**只放宽提交端点**，不顺带动其它端点 | 不放宽过头 | ✅ 完成 |
| F8.4 | 契约测试覆盖：放宽后的权限集可提交、无权限集仍 403 | 测试绿 | ✅ 完成 |

## §9 流程 F9：同步到同机型

> ⛔ 阻塞中：待 fix-36 收口后开工

| 步骤 | 内容 | → 期望 | 结果 |
|---|---|---|---|
| F9.1 | 保留 fix-34 的确认框文案与「取消 = 只存本行、不同步」语义 | 不回归 | ✅ 完成 |
| F9.2 | 点「确认」⇒ 把同 `planeType`（**不含本行**）的其他 `dataId` 的配置写成同一份 | 纯前端 | ✅ 完成 |
| F9.3 | 提示「已同步到同机型 N 份数据」 | 有反馈 | ✅ 完成 |
| F9.4 | 同步不覆盖本行已保存的配置以外的东西 | —— | ✅ 完成 |

## §10 流程 F10：验证与收口

> ⛔ 阻塞中：待 fix-36 收口后开工

| 步骤 | 内容 | → 期望 | 结果 |
|---|---|---|---|
| F10.1 | 后端 `mvn compile` + `mvn test` | 本任务相关全绿 | ✅ 完成 —— compile BUILD SUCCESS；test **77 run / 0 failures / 0 errors / 1 skipped** |
| F10.2 | 前端 `npm run lint` + `npm run build` | 0 error / EXIT=0 | ✅ 完成 —— 改动三文件 **0 problems**；全仓 4 errors 均在无关文件；build **EXIT=0** |
| F10.3 | 人工眼验 **14** 项（spec §6） | 全过 | ✅ 完成 —— **用户实测「功能没问题」（2026-12-04）** |
| F10.4 | 回归：判读情况列（fix-35）/ 规则详情弹窗两栏与复选树（fix-34）/ 筛选分页 | 照旧 | ✅ 完成 |
| F10.5 | `git status` 核对范围与 spec §4 一致 + **双仓提交** + 文档回填 + 看板 §4.1 → §2 | 铁律：看板与文档同批 | ✅ 完成 —— 后端 `16ce7f79`（13 文件）/ 前端 `ad90899`（3 文件）/ docs 本批；看板 task-02.4 已移入 §2 已闭环，§1 计数 已闭环 13→14、未处理 1→0 |

## §未完成/移交项

| 项 | 原因 | 移交给 | 看板编号 |
|---|---|---|---|
| **`sys_menu` 缺业务域权限码**（`task:execute` / `template:view` / `ingestion:view` 命中数均为 0） | D9=A 的「后端放宽」只解决「角色已有该码但端点卡住」；给普通角色开通这些权限**仍需补菜单行 + 关联角色**（数据变更）⇒ 本任务不代改 `sys_menu` | 将来任务 | 待定 |
| owner 不匹配导致提交/详情 404 | `selectOwnedDetail` 等按 owner 过滤，与「已判读」分支同源的既有行为，本任务不扩大处理 | 将来任务 | 待定 |
| fix-31 的批量执行 | D10=B | 将来任务 | 待定 |
| **F2~F10 的实施** | 阻塞于 fix-36 收口 | 阻塞解除后开工 | 本任务 |

## §决策记录

| ID | 决策 | 备选 | 结果 |
|---|---|---|---|
| D1 | 规则配置存哪儿 | A 内存 / B localStorage / C 后端落库 | **B —— localStorage**（key=`dataId`） |
| D2 | 规则详情语义 | —— | **用户重新定义**（查看/配置双模式、任何数据可查看、判读中只读、入库后自动关联、改完提示同步同机型） |
| D2-a | 自动关联到哪个工程 | A 第一个 / B 按 ICD 版本 / C 选一次并记住 / D 默认工程标记 | **C**（实测机型1 下 6 个工程，`(机型,ICD版本)` 仍不唯一） |
| D2-b | 判读中只读粒度 | A 全部只读 / B 开关可改 | **A** |
| D3 | 后端 scope 表达 | S1 `ScopeType.TEMPLATE` / S2 `templateIds` 字段 | **S1** |
| D4 | 执行链路 | A 提交链路 / B 单模板执行 | **A** |
| D5 | 生成报告开关 | A 用存的 / B 执行时再问 | **A** |
| D6 | 同步到其他机型 | A 不做 / B 做 | **B**（原拍 A 是旧语义下的，已复核） |
| D7 | 文件夹节点 | A 忽略文件夹 key / B 文件夹也当 scope | **A** |
| D8 | 执行后 | A 提示+跳列表 / B 跳历史页 / C 跳重定向页 | **A**（B 不可行：无历史页） |
| D9 | 权限 | A 后端放宽 / B 补菜单行 / C 只给 admin | **A** |
| D10 | 与 fix-31 的关系 | A 共用 / B 只做行内单条 | **B** |

## §关键证据

- ▶ 执行按钮（唯一一处 `VideoPlay`）：`src/renderer/src/pages/task/TaskFileManagementPage.vue:344-349`
- 执行空壳：`TaskFileManagementPage.vue:1479-1482`（`onExecute`）
- 规则详情列的两道闸：`:326-332`（`v-if="row.ruleProjectName"` + `:disabled="row.judgeStatus !== 'judged'"`）
- `ruleScope` 声明/赋值、零处读取：`:738` / `:1444`
- 弹窗每次打开清空选择：`:1455-1473`（`openRuleModal`）
- 切工程清空勾选：`:1350-1355`（`selectRuleProject`）
- 批量执行空壳：`:1141`（`confirmExecute`）
- 提交链路封装：`src/renderer/src/api/task/submission.js`（`Idempotency-Key` + 120s）
- 提交对话框：`src/renderer/src/pages/template/rule-project/RuleSubmissionDialog.vue:40-62`
- 后端提交控制器：`.../business/task/submission/TaskSubmissionController.java:37-62`（三权限 + 幂等头）
- 后端 scope 定义：`.../business/task/submission/SubmissionRequest.java:13-15`
- 后端 scope 展开：`.../business/task/submission/TaskSubmissionService.java:128-191`、候选收集 `:213-224`、任务准备 `:232-245`
- 模板实体带工程/文件夹：`.../business/template/mapper/entity/Template.java:22-23`
- **飞参数据反查（映射键）**：`.../resources/mapper/ingestion/FlightDataRegistrationMapper.xml:45-49`（`selectByExternalDataId`）
- 数据文件来源：`.../resources/mapper/clickhouse/TaskFileClickHouseMapper.xml:8-21`
- 实库探针（只读）：`scripts/ProbeFlightDataExternalId.java`（`EXTERNAL_DATA_ID` ≡ `DATA_INFO.data_id`）、`scripts/ProbeProjectAmbiguity.java`（机型1 下 6 个工程）、`scripts/ProbeExecutePermission.java` / `ProbeAllPerms.java` / `ProbeKeyPerms.java`（权限码缺失）

## §实施记录

- 2026-12-04：**调研 + 立项**。
  - 用户需求澄清：数据列表行内 ▶ 执行按钮 ⇒ 按「规则详情」里选的工程 + 规则去执行；现状是选择没保存、不能切换
  - 读码核对：规则详情双闸（fix-34 声称已去掉、实际未去）、`ruleScope` 单值死数据、弹窗每次清空、执行按钮空壳
  - 实库只读探针核对：① `DATA_INFO.data_id` ≡ `fp_flight_data.EXTERNAL_DATA_ID`（**映射键现成**）
    ② 机型1 下 **6 个**未删除工程、`(机型,ICD版本)` 仍不唯一（**自动关联有歧义**）
    ③ 实库**无**「数据→规则工程」关联表（⇒ 配置只能前端存）④ 业务域权限码在 `sys_menu` 命中数全为 0
  - 用户澄清 D2 时**重新定义了「规则详情」语义**（查看/配置双模式、任何数据可查看、判读中只读、
    入库后按机型自动关联、改完提示同步同机型）⇒ analysis 与 spec 据此重写
  - D1~D10 + D2-a/D2-b/D6 复核**全部拍板** ⇒ 写 analysis / spec / tasks + 看板 §4.1 行，**代码零改动**
- 2026-12-04：**二次评审 + 方案修订**（用户采纳评审建议）：
  - **修订 ①（D11）**：`RuleProjectResp` 加 `airCode`/`airName`，前端改按 `project.airCode === row.planeType` 匹配
    ⇒ **不再调 `GET /icd/airplane/list`（`icd:view`）** ⇒ 只有 `task:view` 的用户也能用
    ⇒ **fix-36 的 B2 随之消解**；顺带修掉 fix-36 硬编码 `pageSize:200` 的漏项隐患
    ⇒ 后端成本：`list()` 加**一次** `air_plane` 批量查询（`AirPlaneMapper` 已注入，无新依赖、无新表）
  - **修订 ②（D12）**：自动关联改为「机型级偏好 + 记忆」⇒ 同机型其他数据自动命中上次用的工程并预选其全部规则；
    仍保留「选一次并记住」作兜底
  - **补拍 D13**：权限放宽口径定为 `task:execute` 或 `task:view` 命中其一
  - 二次评审新发现 5 条（N1~N5）+ 合并 8 条实现缺口（③~⑩）⇒ 已补进 spec §5/§6/§7/§8
  - ⚠ N3：fix-36 的 `docs/Fixs/fix-36/` 与其在途代码属他人领地 ⇒ **不代改**；
    后端 `airCode` 本任务做，前端改写等 fix-36 收口后在本任务内做；B2 由其属主关闭
- 2026-12-04：**实施完成 + 验证通过**（用户实测功能没问题后才跑的测试）
  - **后端 11 文件 + 1 新文件**：D11 airCode（`RuleProjectResp` + `list()` 一次批量查 `air_plane` + `AirPlaneMapper.selectAirPlanesByIds`）、
    F5 flightDataId（`TaskFileItem` + `TaskFileQueryService` + `TaskFileJudgeMapper.selectFlightDataIds` + 新 DTO `FlightDataIdRow`）、
    F6 `ScopeType.TEMPLATE`（`SubmissionRequest` + `TaskSubmissionService` 展开 + 校验/排序键适配）、
    D13 权限放宽（`task:execute` or `task:view`）；测试 `RuleProjectDamengIT` 3 处 `Scope` 构造器同步
  - **前端 3 文件**（含新建 `stores/ruleScopeStore.js`）：入口放开 + 双模式 + airCode 过滤 + 自动关联 + 执行链路 + 同步同机型
  - **实施中自查修掉 3 个真 bug**：① `userInfo.id` 恒空（RuoYi 用 `userId`）⇒ uid 退化导致跨用户串号；
    ② uid 晚于页面加载 ⇒ 加 `watch(uid)` 重新 hydrate；③ 模板里调 `getScope` 渲染期写响应式 ⇒ 读路径改非响应式 cache
  - **工程性修正**：脚本写入把文件转成 CRLF（仓库是 LF）⇒ 2817 个 `Delete ␍` warning，已全部回滚 LF；
    `IN (...)` 一次性带上万参数 ⇒ **分批 500**
  - **与 §5 契约的 5 处偏差**已记入 spec §9.3（取消 prune / 机型一致性天然满足 / 筛选切回全部 / 同步范围限于当前页 / 同步的是配置不是执行）
  - **验证**：后端 compile BUILD SUCCESS；后端 test **77 run / 0 failures / 0 errors / 1 skipped**；
    前端改动三文件 eslint **0 problems**、全仓 4 errors 均在无关文件；`npm run build` **EXIT=0**；**用户实测功能通过**
  - ✅ 已提交（用户 2026-12-04 指令「可以提交了」）：后端 `16ce7f79`（13 文件）、前端 `ad90899`（3 文件）、docs 本批
  - ⚠ 提交时已排除**他人在途改动**：
    后端 `application.yml` / `TemplateController.java` / `TemplateService.java` / `TemplateServiceImpl.java`
