# task-01.8 任务规格：数据源选择弹窗可拖拽缩放 + 服务端滚动分页

状态：**✅ 已完成**（2026-11-28 闭环；前端 `3521819` / 后端 `9ffe9e14`，眼验通过）

> 本文档为执行前快照，内容未随实施改动；实际落地与本文的差异见文末「§9 实施后差异」。

## 0a 上游依据

- `docs/Refs/01-飞参判读平台后端AI协作工作流程与标准-20261125.md`：§3.1 任务分解模型、§3.4 spec 模板、§5/§6 验证标准（代码为准，本仓无单测源，见 §0b）
- `docs/Refs/02-flight-platform-backend-项目结构分析报告-20261125.md`：§7 核心业务模块（graph/ingestion 域）、§8.3 多数据源接线（达梦主数据源，ClickHouse 只读）
- `docs/Refs/03-flight-platform-frontend-项目结构分析报告-20261125.md`：§11 验证命令、§9 非明显坑（后端地址三处同步、雪花 ID 不能转数字、el-pagination 现有用法）
- 看板 `docs/TASK-BOARD.md`：§4.1 未处理任务（本任务立项前为空，立项后加行）
- 代码事实（均已核实，2026-11-27）：
  - `frontend/.../src/renderer/src/components/layout/DataSourceDialog.vue:3-13`：`el-dialog` 固定 `width="720px"`；`el-table height="320"` 写死；无拖拽、无分页栏
  - `frontend/.../src/renderer/src/components/layout/DataSourceDialog.vue:87-96`：`filteredList` 是**前端内存过滤**，打开时一次拉全量（`:103-115` `listFlightData()`）
  - `frontend/.../src/renderer/src/api/graph/graph.js:9-11`：`listFlightData()` 仅 `http.get('/flight-data/list')`，不传任何参数
  - 后端 `GET /flight-data/list`：**无任何查询参数**，返回裸数组 `Result<List<FlightDataListItemVO>>`，SQL 全量无 `LIMIT`（`FlightDataController.java:25-49`、`FlightDataRegistrationMapper.xml:68-88`）
  - 该接口另有 2 个调用方（`pages/drawing/DrawingView.vue:392`、`pages/template/components/TemplateLogicTreeCanvas.vue:2291`），按「拿全量数组取第一条兜底」在用，本任务**不改**该端点与这两处
  - 后端分页参考写法：`business/icd/controller/AirPlaneController.java:38-52`（`PageHelper.startPage(pageNum, pageSize)` → `Result<PageInfo<...>>`）
  - 达梦 PageHelper 已挂在 DM 的 SqlSessionFactory 上，本接口可直接启用；实库 `fp_flight_data` 当前 1 行，无性能压力，索引问题另立 fix（见 §7）

## 0b 接手的前置问题

| 看板项 | 判定 | 理由 |
|---|---|---|
| — | 无前置问题，看板为空看板 | 立项前 §4.1 无相关行；fix-02/03/04 均与本任务无关 |

## 1. 任务目标

### 做什么

1. **弹窗可拖拽调整宽度与高度**：右侧边缘、下侧边缘、右下角三个拖拽热区；尺寸记忆到 `localStorage`，下次打开沿用；宽高各自上下限并不超过视口 90%。
2. **服务端滚动分页**：新增后端 `GET /flight-data/page`（pageNum/pageSize/keyword），返回 `Result<PageInfo<FlightDataListItemVO>>`；弹窗每次只请求当前一页数据，表格下方固定分页栏，右下角显示页码。
3. **每页条数可修改**：默认 100 条，可选 20 / 50 / 100 / 200 / 500 档；切换档位回到第 1 页。
4. **搜索下沉后端**：关键字随分页请求下发，按 文件名 / 机型 / 机号 模糊匹配，翻页保留关键字，改关键字重置为第 1 页。
5. **不破坏现有端点**：`GET /flight-data/list` 原样保留，绘图页与模板逻辑树继续使用；不改动 `fp_flight_data` 表结构或索引脚本。

### 什么算成

- 弹窗可拖拽改宽/改高，尺寸关闭后重新打开仍沿用（人工眼验）
- 打开弹窗仅发 1 次单页请求（网络面板可证），不再拉全量
- 翻页 / 改页大小 / 搜索均仅触发当前页的单次请求
- 分页栏在表格底部固定，右对齐页码与条数选择器；默认显示第 1 页、100 条/页
- 选中项在翻页后不误丢，「确定」仍写回正确文件名；若选中 ID 不在当前页，提示重新选择
- `npm run lint` 0 errors、`npm run build` EXIT=0；后端 `mvn -o -pl flight-platform-app -am compile` EXIT=0
- 人工眼验通过（改 UI 行为，单测全绿 ≠ 对，必须逐条眼验）

### 本任务不碰什么

- `GET /flight-data/list` 响应结构与 `DrawingView.vue`、`TemplateLogicTreeCanvas.vue` 的取数逻辑
- 后端 `fp_flight_data` 建表脚本与索引（索引缺失曾登记 fix-08，2026-11-28 用户拍板撤销不立项）
- 其他弹窗/对话框的样式与交互

## 1.3 任务分解（流程 → 步骤）

| 流程 | 名称 | 目标 | 产物 | 验收判据 | 对应 spec 章节 |
|---|---|---|---|---|---|
| F1 | 契约层（后端分页端点） | 新增 `GET /flight-data/page` 支持 pageNum/pageSize/keyword，返回 PageInfo | `FlightDataController.page`、`FlightDataRegistrationMapper.selectPage`、XML 分页 SQL | `mvn -o -pl flight-platform-app -am compile` EXIT=0；实库核验分页返回正确 total / list | §2、§5、§6 |
| F2 | 前端 API 封装 | `graph.js` 新增 `listFlightDataPage(params)`；保留 `listFlightData` 不变 | `api/graph/graph.js` 新增函数 | `npm run lint` 0 errors | §5 |
| F3 | 弹窗 UI 改造（拖拽缩放 + 分页栏） | 支持宽高拖拽、尺寸记忆、自适应表格高度、底部分页栏固定 | `DataSourceDialog.vue` 模板 + script + style | `npm run lint` 0 errors、`npm run build` EXIT=0；人工眼验 | §5、§6 |
| F4 | 弹窗取数逻辑改造（服务端分页 + 服务端搜索） | 打开仅加载单页；翻页/改档/搜索均只请求当前页；关键字下沉后端 | `DataSourceDialog.vue` script 逻辑 | 网络面板单页请求；人工眼验跨页搜索与选中不丢 | §5、§6 |
| F5 | 其他调用方不受影响 | 确认 `DrawingView.vue`、`TemplateLogicTreeCanvas.vue` 对 `listFlightData` 仍按全量数组工作 | 无代码改动，仅核对 | `npm run lint` + `npm run build` 全绿；人工确认绘图/模板页数据源选择正常 | §1、§6 |
| F6 | 验证与提交 | 前端 lint/build、后端 compile、人工眼验；两个仓单独提交、看板回填 | commit hash（前端 + 后端） | 看板 §1 计数与 §3 状态当场更新 | §6、§8 |

## 2. 规格来源与出入

| 来源 | 原文 | 仓库事实 | 本任务采用 |
|---|---|---|---|
| 用户 2026-11-27 需求 | 拖拽调整高度、宽度；滚动分页，右下角页码，每页默认最多 100 条可修改；每次只加载单页 | 后端 `/flight-data/list` 完全无分页；弹窗固定尺寸、前端内存过滤 | 按 D1~D4 决策落地 |
| AGENTS.md §5 验证标准 | 涉及错误码/事件/权限串必须跑 ErrorCodeCatalogTest / KafkaContractTest / BusinessPermissionContractTest | 当前后端检出**无任何单测源**（0 个 `@Test`，1198 个 java 文件），三类契约测试不存在 | 验证以 `mvn compile` + 接口实测为主，非本类测试，不在 §6 强制 |
| AGENTS.md §6 前端验证 | `npm run lint` 即静态检查；改了接口/UI 行为必须人工眼验 | 纯 JS 项目，无 `npm test` / `npm run typecheck` | lint + build + 人工眼验 |

## 3. 决策点（已确认）

| ID | 决策 | 备选 | 结果 |
|---|---|---|---|
| D1 | **新增** `GET /flight-data/page` 提供分页；`/flight-data/list` 原样保留 | 改造现有端点（双响应形态）/ 纯前端分页 | ✅ 用户确认（2026-11-27） |
| D2 | 搜索**下沉后端**，关键字随分页请求下发 | 只过滤当前页 | ✅ 用户确认（2026-11-27）；2026-11-28 复核确认语义为**全库检索**：对整表全部 AVAILABLE 记录 LIKE，跨页可搜到，匹配字段维持 文件名/机型/机号 三列 |
| D3 | 每页条数可选 **20 / 50 / 100 / 200 / 500**，默认 **100** | 50/100/200 / 固定 100 | ✅ 用户确认（2026-11-27） |
| D4 | 弹窗尺寸**记忆到 localStorage**，下次打开沿用 | 每次恢复默认尺寸 | ✅ 用户确认（2026-11-27） |
| D5 | 拖拽热区：右侧边缘 / 下侧边缘 / 右下角；宽上下限 480–1200px、高 320–900px，均不超过视口 90% | 四边+四角八方向 / 无尺寸上下限 | ✅ 2026-11-28 用户复核确认**维持三热区**；备选「八方向窗口式」因需把 align-center 居中弹窗锚定为实际定位（首次拖拽读 getBoundingClientRect 写死 left/top），改动面与边界情况更多而否决 |
| D6 | 选中 ID 若不在当前页，「确定」提示「请在当前页选择数据源」 | 自动翻回含该 ID 的页 | 实施细节决策 |

## 4. 实施范围

### 新建

- 后端：`flight-platform-app/src/main/java/com/huike/flight/platform/business/ingestion/controller/response/FlightDataPageVO.java`（可选，若直接用 PageInfo 则不新建）
- 前端：无新建文件（复用现有 `Pagination.vue`？ 视实现而定，本弹窗自行渲染分页栏更轻量）

### 修改

- **后端**（`backend/flight-platform-backend/`，单独提交）：
  1. `FlightDataController.java`：新增 `@GetMapping("/page")` 方法，入参 `@RequestParam pageNum/pageSize/keyword`，内部 `PageHelper.startPage(pageNum, pageSize)`，`mapper.selectPage(keyword)`，返回 `Result<PageInfo<FlightDataListItemVO>>`
  2. `FlightDataRegistrationMapper.java`：新增 `List<FlightDataListItemVO> selectPage(@Param("keyword") String keyword)`；SQL 加 `WHERE status='AVAILABLE' AND (data_name LIKE ... OR plane_type_code LIKE ... OR plane_code LIKE ...) ORDER BY parsed_time DESC`
  3. `FlightDataRegistrationMapper.xml`：新增 `<select id="selectPage">` 分页 SQL（达梦方言，PageHelper 自动追加 LIMIT/ROWNUM）

- **前端**（`frontend/flight-platform-frontend/`，单独提交）：
  1. `api/graph/graph.js`：新增 `listFlightDataPage({ pageNum, pageSize, keyword })` → `http.get('/flight-data/page', { pageNum, pageSize, keyword })`
  2. `components/layout/DataSourceDialog.vue`：
     - 模板：`el-dialog` 去固定 width，绑定 `:width="dialogWidth"`；新增拖拽热区（右/下/右下角）；表格改为自适应高度（去掉固定 `height="320"`，用 `max-height` + 内部滚动）；表格下方新增分页栏（页码右对齐、每页条数选择器 20/50/100/200/500）
     - script：`dialogWidth/dialogHeight` 从 `localStorage` 恢复（默认 720×560）；`currentPage/pageSize/total/keyword` 状态；`loadPage()` 只请求当前页；`listFlightData` 改为 `listFlightDataPage`；搜索防抖 300ms 并重置页码；选中 ID 不在当前页时确认提示
     - style：拖拽光标、`::-webkit-scrollbar` 表格内滚动样式、分页栏固定底部

### 测试改动

- 无（前端该组件无单测覆盖；后端当前无单测源；按 lint + build + compile + 人工眼验）

### 禁区外存量改动

- 无（不改 `fp_flight_data` 表结构/索引，不改 `/flight-data/list`，不改绘图页/模板页逻辑）

## 5. 关键行为契约

### 后端契约

- 端点：`GET /flight-data/page`，参数 `pageNum`（默认 1，≥1）、`pageSize`（默认 100，限定 20/50/100/200/500）、`keyword`（可选，模糊匹配 data_name / plane_type_code / plane_code）
- 返回：`Result<PageInfo<FlightDataListItemVO>>`，`PageInfo` 自带 `total / list / pages / pageNum / pageSize`；前端 `unwrapResponse` 会平铺 `body.data`，`res.total`、`res.list`、`res.pageNum`、`res.pageSize`、`res.pages` 均可直接取
- 权限：保留 `@PreAuthorize("@ss.hasPermi('ingestion:view')")`，与 `/flight-data/list` 一致
- SQL：达梦 DM8 `fp_flight_data`，`WHERE status='AVAILABLE'` + 关键字 LIKE，`ORDER BY parsed_time DESC`，PageHelper 自动追加分页子句

### 前端契约

- 常量：`PAGE_SIZES = [20, 50, 100, 200, 500]`，`DEFAULT_PAGE_SIZE = 100`，`DEFAULT_DIALOG = { width: 720, height: 560 }`
- 尺寸记忆 key：`dataSourceDialogSize` = `{ width, height }`，打开时恢复（超出上下限则裁剪到上下限）
- 拖拽约束：宽 ∈ [480, 1200]，高 ∈ [320, 900]，且不超过视口 90%；拖拽热区：右边缘 6px、下边缘 6px、右下角 14×14（优先级最高）
- 表格高度：`max-height = dialogHeight - 180px`（预留搜索框 + 标题 + 页码栏），超出则表格内部纵向滚动，分页栏始终固定在表格下方可见
- 取数：打开弹窗请求第 1 页 100 条；翻页/改档/搜索均只请求当前页，`pageSize` 改变后 `currentPage = 1`；关键字变化后 `currentPage = 1`，300ms 防抖
- 选中：`tempSelectedId` 持久化，跨页保留；确认时若当前页 `flightDataList` 中不存在该 ID，提示「请在当前页选择数据源」并拒绝确认
- 搜索框保留前端 `clearable`，清空后重新请求第 1 页
- 雪花 ID：`flightDataId` 为字符串比较（现有做法已正确，不做 `Number()` 转换，见 AGENTS.md 前端坑 #2）

## 6. 验证方案

| 层级 | 可执行命令 | 期望输出 |
|---|---|---|
| 后端静态检查 | `cd backend/flight-platform-backend && mvn -o -pl flight-platform-app -am compile` | EXIT=0，无「找不到符号」 |
| 后端接口实测 | 启动后端，`curl -v "http://localhost:8080/flight-data/page?pageNum=1&pageSize=100&keyword="`（需先登录获取 token，或直接通过前端弹窗触发） | HTTP 200，`code=200`，`data.total`、`data.list` 为单页数据，`list.length <= 100` |
| 前端静态检查 | `cd frontend/flight-platform-frontend && npm run lint` | 0 errors 0 warnings |
| 前端构建 | `npm run build` | EXIT=0 |
| 人工眼验（dev） | `npm run dev` 后逐条核对下表 | 全部通过 |

眼验清单（改 UI 行为，必须逐条眼验）：

1. 首次打开弹窗：宽 720px、高 560px，仅发 1 次 `/flight-data/page` 请求（返回第 1 页、100 条），表格底部分页栏显示「第 1 页、共 N 页、共 M 条」，条数选择器默认 100
2. 拖拽右边缘：宽度随鼠标变化，最小 480px、最大 1200px；拖拽下边缘：高度随鼠标变化，最小 320px、最大 900px；右下角同步改宽高；关闭后重新打开尺寸沿用
3. 翻页：点击第 2 页，仅发 1 次带 `pageNum=2` 的请求，表格刷新为第 2 页数据，当前页高亮
4. 改页大小：选择 50 条/页，自动回到第 1 页，仅发 1 次带 `pageSize=50` 的请求；选择 200/500 同理
5. 搜索：输入关键字后 300ms 防抖，发请求带 `keyword=`，且 `currentPage` 重置为 1；搜索结果跨页生效（能搜到非第 1 页的数据）；清空关键字恢复全量第 1 页
6. 选中不丢：选中第 2 页某条数据，翻回第 1 页再翻回第 2 页，该条仍显示选中；「确定」写回正确文件名
7. 跨页确认：选中第 1 页数据，翻到第 2 页后点「确定」，提示「请在当前页选择数据源」并拒绝确认
8. 绘图页/模板页数据源选择：打开绘图窗口或模板逻辑树，数据源选择仍正常（`/flight-data/list` 未被破坏）

## 7. 风险

| 风险 | 处置 |
|---|---|
| PageHelper `helperDialect: oracle` 对 DM8 生成 ROWNUM 风格分页 SQL，与现有 `AirPlaneController` 写法一致，风险低 | 按现有写法照抄；接口实测第 2 层级已覆盖 |
| 弹窗尺寸记忆值被用户拖到极端（如超视口），再次打开可见区异常 | 打开时裁剪到 [480,1200]×[320,900] 并不超过视口 90% |
| 选中 ID 跨页后当前页不存在，用户困惑 | D6 提示拒绝确认，引导在当前页重新选择 |
| 后端 `PageInfo` 被 `unwrapResponse` 平铺后 `res.data` 可能被覆盖 | `unwrapResponse` 会把 `body.data`（PageInfo）平铺到顶层，`res.total/list/pages` 可直取；`res.code` 由信封字段保留，无冲突 |
| 达梦 `(status, parsed_time)` 索引未建，全量数据量大时分页 count + 排序较慢 | 实库当前仅 1 行，本期无压力；索引缺失曾登记 **fix-08**，2026-11-28 用户拍板撤销不立项，不阻塞本任务 |

## 8. 待澄清项

- 无（D1~D6 均已用户确认，无阻塞项）

## 9. 实施后差异

（2026-11-28 实施 F1~F5 后回填；F1.4 实测 / F6.4 眼验 / F6.5 提交 / F6.6 看板回填尚未完成）

1. **表格自适应实现**：本节原写「max-height = dialogHeight − 180px」，实际落地为 flex 高度传导链（`.el-dialog` 根 `flex column` + header/footer `flex-shrink:0` + body `flex:1; min-height:0` + `.ds-table-wrap { flex:1 }` + `el-table height="100%"`），分页栏钉在弹窗底部。行为契约（表格自适应弹窗高度、行多时内部滚动、分页栏始终可见）不变；像素减法对 header/footer 实际高度敏感，flex 方案更稳。⚠ 眼验第 1 轮订正：根选择器必须用**复合选择器** `.data-source-dialog.el-dialog`（`class` 直接落在 `.el-dialog` 元素上，后代选择器不命中，曾导致分页栏/按钮悬在表格下方中部、底部留白）。
2. **拖拽热区 hover 提示**：按 fix-05 先例给三个热区加了 hover 暗色提示（spec D5 未提及，属可用性细节，沿用仓内既有观感）。
3. **LIKE 转义已实现**：Controller `normalizeKeyword`（trim、空串→null、`\`/`%`/`_` 依次转义）+ XML 三处 LIKE 追加 `ESCAPE '\'`，关键字通配符按字面匹配。
4. **pageSize 白名单**：Controller 用 `Set.of(20,50,100,200,500)` 校验，越界回退 100；`pageNum < 1` 按 1 处理。
5. **el-pagination**：layout 用 `total, sizes, prev, pager, next`（无 jumper，避免窄弹窗拥挤），`background` + `size="small"` 与仓内既有用法一致。
6. **防重复请求**：改档时 el-pagination 可能因页数收缩自动补发一次 `current-change`，用 once 标志 + nextTick 复位吞掉；`loadPage` 带 `requestSeq` 丢弃过期响应。
7. **移交项编号订正**：原稿 fix-05 → fix-06 → **fix-08**（两轮订正：fix-05 已被余度弹窗任务占用并闭环；fix-06 又与「任务管理页空白遮挡」问题撞号，最终定 fix-08），已登记看板 §4.2（低 / 待立项 / 后端）。
   **最终处置（2026-11-28）**：用户拍板撤销登记、不立项（实库仅 1 行无压力）；fix-08 编号作废，登记行已删除。
8. **F1.4 实测待办**：8080 旧实例（PID 14360）未重启（归属不明，不擅动）；重启到新代码后执行 `curl "http://localhost:8080/flight-data/page?pageNum=1&pageSize=100&keyword="`（带 token）核对 `total`/`list`，再走 spec §6 眼验 8 条。
