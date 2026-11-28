# task-01.8 任务清单：数据源选择弹窗可拖拽缩放 + 服务端滚动分页

状态：🟡 实施待开发（2026-11-27，spec 已落地）

## §0 开工前基线

- 前端 git 仓库：`main` 分支（独立仓库，单独提交），改动前先确认工作区干净
- 后端 git 仓库：`backend/flight-platform-backend/`，独立仓库，单独提交，跨仓改动需两次提交
- 核心代码事实：
  - `frontend/.../src/renderer/src/components/layout/DataSourceDialog.vue`：`el-dialog` 固定 `width="720px"`；`el-table height="320"` 写死；打开时一次拉全量、前端内存过滤
  - `frontend/.../src/renderer/src/api/graph/graph.js:9-11`：`listFlightData()` 仅 `http.get('/flight-data/list')`，不传参
  - 后端 `FlightDataController.java:25-49`、`FlightDataRegistrationMapper.xml:68-88`：`GET /flight-data/list` 无任何参数，返回裸数组，SQL 全量无 LIMIT
  - 该接口另有 2 个调用方（`pages/drawing/DrawingView.vue:392`、`pages/template/components/TemplateLogicTreeCanvas.vue:2291`），本任务不改
  - 达梦 PageHelper 已挂在 DM SqlSessionFactory；参考写法 `business/icd/controller/AirPlaneController.java:38-52`
  - 后端当前**无任何单测源**（0 个 `@Test`），按 AGENTS.md「代码为准」，验证以 `mvn compile` + 接口实测为主
- 用户决策（2026-11-27，已拍板，详见 spec §3）：
  - D1 新增 `GET /flight-data/page`，`/flight-data/list` 原样保留
  - D2 搜索下沉后端，关键字随分页请求下发
  - D3 每页条数 20/50/100/200/500，默认 100
  - D4 弹窗尺寸记忆到 localStorage
  - D5 拖拽热区：右/下/右下角；宽 480–1200px、高 320–900px，不超视口 90%
  - D6 选中 ID 不在当前页时，「确定」提示并拒绝

## §1 流程 F1：契约层（后端分页端点）

目标：新增 `GET /flight-data/page` 支持 pageNum/pageSize/keyword，返回 `Result<PageInfo<FlightDataListItemVO>>`。

| 步骤 | 内容 | → 期望 | 状态 |
|---|---|---|---|
| F1.1 | `FlightDataController.java` 新增 `@GetMapping("/page")` 方法：入参 `pageNum`/`pageSize`/`keyword`，内部 `PageHelper.startPage(pageNum, pageSize)`，调 `mapper.selectPage(keyword)`，返回 `Result<PageInfo<...>>`；保留 `@PreAuthorize("@ss.hasPermi('ingestion:view')")` | 后端编译通过，端点可访问 | ⏳ |
| F1.2 | `FlightDataRegistrationMapper.java` 新增 `List<FlightDataListItemVO> selectPage(@Param("keyword") String keyword)` | 接口定义无误，编译通过 | ⏳ |
| F1.3 | `FlightDataRegistrationMapper.xml` 新增 `<select id="selectPage">` 分页 SQL：`WHERE status='AVAILABLE'` + 关键字 LIKE data_name/plane_type_code/plane_code，`ORDER BY parsed_time DESC` | PageHelper 自动追加分页子句，SQL 语法正确 | ⏳ |
| F1.4 | 实库核验：启动后端，通过前端弹窗或 curl 请求 `/flight-data/page?pageNum=1&pageSize=100&keyword=` | HTTP 200，`code=200`，`data.list.length <= 100`，`data.total` 正确 | ⏳ |

## §2 流程 F2：前端 API 封装

目标：`graph.js` 新增 `listFlightDataPage(params)`；保留 `listFlightData` 不变。

| 步骤 | 内容 | → 期望 | 状态 |
|---|---|---|---|
| F2.1 | `api/graph/graph.js` 新增 `listFlightDataPage({ pageNum, pageSize, keyword })` → `http.get('/flight-data/page', { pageNum, pageSize, keyword })` | 函数定义正确，`npm run lint` 0 errors | ⏳ |

## §3 流程 F3：弹窗 UI 改造（拖拽缩放 + 分页栏）

目标：支持宽高拖拽、尺寸记忆、自适应表格高度、底部分页栏固定。

| 步骤 | 内容 | → 期望 | 状态 |
|---|---|---|---|
| F3.1 | 模板：`el-dialog` 去固定 width，绑定 `:width="dialogWidth"`；新增拖拽热区（右边缘 / 下边缘 / 右下角）；表格去掉固定 `height="320"`，改 `max-height` + 内部滚动；表格下方新增分页栏（页码右对齐、每页条数选择器 20/50/100/200/500） | 模板语法正确，拖拽热区可见 | ⏳ |
| F3.2 | style：拖拽光标样式、表格 `::-webkit-scrollbar` 内滚动、分页栏固定在表格下方 | lint 通过，无样式错误 | ⏳ |
| F3.3 | `npm run build` | EXIT=0 | ⏳ |

## §4 流程 F4：弹窗取数逻辑改造（服务端分页 + 服务端搜索）

目标：打开仅加载单页；翻页/改档/搜索均只请求当前页；关键字下沉后端。

| 步骤 | 内容 | → 期望 | 状态 |
|---|---|---|---|
| F4.1 | script：`dialogWidth/dialogHeight` 从 `localStorage`（key `dataSourceDialogSize`）恢复，默认 720×560，超出上下限裁剪；新增 `currentPage/pageSize/total/keyword/loading` 状态 | 打开弹窗尺寸沿用上次，或默认尺寸 | ⏳ |
| F4.2 | `loadPage()` 只请求当前页 `listFlightDataPage({ pageNum, pageSize, keyword })`；打开弹窗请求第 1 页 100 条；`pageSize` 改变后 `currentPage = 1`；关键字变化后 `currentPage = 1`、300ms 防抖 | 打开仅 1 次单页请求；翻页/改档/搜索均仅当前页请求 | ⏳ |
| F4.3 | 选中 `tempSelectedId` 跨页保留；确认时若当前页 `flightDataList` 中不存在该 ID，提示「请在当前页选择数据源」并拒绝；搜索清空后重新请求第 1 页 | 选中不误丢，「确定」写回正确文件名；跨页确认被拒绝 | ⏳ |

## §5 流程 F5：其他调用方不受影响

目标：确认 `DrawingView.vue`、`TemplateLogicTreeCanvas.vue` 对 `listFlightData` 仍按全量数组工作，不受 `/flight-data/page` 新增影响。

| 步骤 | 内容 | → 期望 | 状态 |
|---|---|---|---|
| F5.1 | 核对 `pages/drawing/DrawingView.vue:392`、`pages/template/components/TemplateLogicTreeCanvas.vue:2291` 仍使用 `listFlightData()` 并按 `res.data` 数组处理 | 无代码改动，两处逻辑不变 | ⏳ |
| F5.2 | `npm run lint` + `npm run build` | 0 errors / EXIT=0；人工确认绘图页/模板页数据源选择正常 | ⏳ |

## §6 流程 F6：验证与提交

目标：前端 lint/build、后端 compile、人工眼验；两个仓单独提交、看板回填。

| 步骤 | 内容 | → 期望 | 状态 |
|---|---|---|---|
| F6.1 | 前端 `npm run lint` | 0 errors 0 warnings | ⏳ |
| F6.2 | 前端 `npm run build` | EXIT=0 | ⏳ |
| F6.3 | 后端 `mvn -o -pl flight-platform-app -am compile` | EXIT=0 | ⏳ |
| F6.4 | 人工眼验 spec §6 清单 8 条 | 全部通过 | ⏳ |
| F6.5 | 前端仓库单独提交（`git add <具体文件>`，约定式提交中文描述）+ 后端仓库单独提交 | 两个 commit hash | ⏳ |
| F6.6 | 看板回填：§3 执行中行更新状态/提交 hash/日期，§1 计数当场补齐；tasks.md 勾选完成 | 看板与文档一致 | ⏳ |

## §未完成/移交项

| 项 | 原因 | 移交给 | 看板编号 |
|---|---|---|---|
| `fp_flight_data` 缺 `(status, parsed_time)` 索引，全量数据量大时分页 count + 排序较慢 | 非本任务范围，实库当前仅 1 行无压力 | 另立 fix 任务 | fix-06（2026-11-28 已登记到看板 §4.2；原稿误写 fix-05，该编号已被余度弹窗任务占用并闭环，不得复用） |

## §决策记录

| ID | 决策 | 备选 | 结果 |
|---|---|---|---|
| D1 | 新增 `GET /flight-data/page`，`/flight-data/list` 原样保留 | 改造现有端点 / 纯前端分页 | ✅ 用户确认（2026-11-27） |
| D2 | 搜索下沉后端，关键字随分页请求下发 | 只过滤当前页 | ✅ 用户确认（2026-11-27）；2026-11-28 复核确认为全库检索（整表 AVAILABLE + 三字段匹配） |
| D3 | 每页条数 20/50/100/200/500，默认 100 | 50/100/200 / 固定 100 | ✅ 用户确认（2026-11-27） |
| D4 | 弹窗尺寸记忆到 localStorage | 每次恢复默认尺寸 | ✅ 用户确认（2026-11-27） |
| D5 | 拖拽热区：右/下/右下角；宽 480–1200px、高 320–900px，不超视口 90% | 四边+四角八方向 / 无尺寸上下限 | ✅ 2026-11-28 用户复核确认维持三热区（八方向需锚定弹窗定位，改动面大，否决） |
| D6 | 选中 ID 不在当前页时，「确定」提示并拒绝 | 自动翻回含该 ID 的页 | 实施细节 |

## §关键证据

（执行后填写：接口实测输出、lint/build 输出、人工眼验记录）

## §实施记录

（执行后填写：踩坑、订正、探针类临时代码的去向）
