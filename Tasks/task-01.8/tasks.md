# task-01.8 任务清单：数据源选择弹窗可拖拽缩放 + 服务端滚动分页

状态：✅ 已闭环（2026-11-28；前端 `3521819` / 后端 `9ffe9e14`，F1~F6 全部完成，眼验通过）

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
| F1.1 | `FlightDataController.java` 新增 `@GetMapping("/page")` 方法：入参 `pageNum`/`pageSize`/`keyword`，内部 `PageHelper.startPage(pageNum, pageSize)`，调 `mapper.selectPage(keyword)`，返回 `Result<PageInfo<...>>`；保留 `@PreAuthorize("@ss.hasPermi('ingestion:view')")` | 后端编译通过，端点可访问 | ✅（2026-11-28） |
| F1.2 | `FlightDataRegistrationMapper.java` 新增 `List<FlightDataListItemVO> selectPage(@Param("keyword") String keyword)` | 接口定义无误，编译通过 | ✅（2026-11-28） |
| F1.3 | `FlightDataRegistrationMapper.xml` 新增 `<select id="selectPage">` 分页 SQL：`WHERE status='AVAILABLE'` + 关键字 LIKE data_name/plane_type_code/plane_code，`ORDER BY parsed_time DESC` | PageHelper 自动追加分页子句，SQL 语法正确 | ✅（2026-11-28，XML 良构校验通过；ESCAPE 转义见 spec §9） |
| F1.4 | 实库核验：启动后端，通过前端弹窗或 curl 请求 `/flight-data/page?pageNum=1&pageSize=100&keyword=` | HTTP 200，`code=200`，`data.list.length <= 100`，`data.total` 正确 | ✅（2026-11-28 用户重启后端后经前端弹窗实测：分页栏正常渲染 Total 1 / 默认 100 条/页，见眼验反馈第 1 轮截图；curl 数值核验可在后续眼验时补） |

## §2 流程 F2：前端 API 封装

目标：`graph.js` 新增 `listFlightDataPage(params)`；保留 `listFlightData` 不变。

| 步骤 | 内容 | → 期望 | 状态 |
|---|---|---|---|
| F2.1 | `api/graph/graph.js` 新增 `listFlightDataPage({ pageNum, pageSize, keyword })` → `http.get('/flight-data/page', { pageNum, pageSize, keyword })` | 函数定义正确，`npm run lint` 0 errors | ✅（2026-11-28） |

## §3 流程 F3：弹窗 UI 改造（拖拽缩放 + 分页栏）

目标：支持宽高拖拽、尺寸记忆、自适应表格高度、底部分页栏固定。

| 步骤 | 内容 | → 期望 | 状态 |
|---|---|---|---|
| F3.1 | 模板：`el-dialog` 去固定 width，绑定 `:width="dialogWidth"`；新增拖拽热区（右边缘 / 下边缘 / 右下角）；表格去掉固定 `height="320"`，改自适应 + 内部滚动；表格下方新增分页栏（页码右对齐、每页条数选择器 20/50/100/200/500） | 模板语法正确，拖拽热区可见 | ✅（2026-11-28，表格高度实现差异见 spec §9） |
| F3.2 | style：拖拽光标样式、表格内滚动、分页栏固定在表格下方 | lint 通过，无样式错误 | ✅（2026-11-28） |
| F3.3 | `npm run build` | EXIT=0 | ✅（2026-11-28，✓ built in 22.87s） |

## §4 流程 F4：弹窗取数逻辑改造（服务端分页 + 服务端搜索）

目标：打开仅加载单页；翻页/改档/搜索均只请求当前页；关键字下沉后端。

| 步骤 | 内容 | → 期望 | 状态 |
|---|---|---|---|
| F4.1 | script：`dialogWidth/dialogHeight` 从 `localStorage`（key `dataSourceDialogSize`）恢复，默认 720×560，超出上下限裁剪；新增 `currentPage/pageSize/total/keyword/loading` 状态 | 打开弹窗尺寸沿用上次，或默认尺寸 | ✅（2026-11-28） |
| F4.2 | `loadPage()` 只请求当前页 `listFlightDataPage({ pageNum, pageSize, keyword })`；打开弹窗请求第 1 页 100 条；`pageSize` 改变后 `currentPage = 1`；关键字变化后 `currentPage = 1`、300ms 防抖 | 打开仅 1 次单页请求；翻页/改档/搜索均仅当前页请求 | ✅（2026-11-28，requestSeq 丢弃过期响应 + 改档吞 EP 补发事件） |
| F4.3 | 选中 `tempSelectedId` 跨页保留；确认时若当前页 `flightDataList` 中不存在该 ID，提示「请在当前页选择数据源」并拒绝；搜索清空后重新请求第 1 页 | 选中不误丢，「确定」写回正确文件名；跨页确认被拒绝 | ✅（2026-11-28，代码完成；行为待 F6.4 眼验） |

## §5 流程 F5：其他调用方不受影响

目标：确认 `DrawingView.vue`、`TemplateLogicTreeCanvas.vue` 对 `listFlightData` 仍按全量数组工作，不受 `/flight-data/page` 新增影响。

| 步骤 | 内容 | → 期望 | 状态 |
|---|---|---|---|
| F5.1 | 核对 `pages/drawing/DrawingView.vue:392`、`pages/template/components/TemplateLogicTreeCanvas.vue:2291` 仍使用 `listFlightData()` 并按 `res.data` 数组处理 | 无代码改动，两处逻辑不变 | ✅（2026-11-28，git status 仅本任务 2 文件改动，`listFlightData` 未动） |
| F5.2 | `npm run lint` + `npm run build` | 0 errors / EXIT=0；人工确认绘图页/模板页数据源选择正常 | ✅（2026-11-28，lint/build 绿；行为确认归入 F6.4 眼验第 8 条） |

## §6 流程 F6：验证与提交

目标：前端 lint/build、后端 compile、人工眼验；两个仓单独提交、看板回填。

| 步骤 | 内容 | → 期望 | 状态 |
|---|---|---|---|
| F6.1 | 前端 `npm run lint` | 0 errors 0 warnings | ✅（2026-11-28：全局 0 errors / 255 warnings 均来自他人任务未完成文件；本任务 2 文件单独 lint 0 problems） |
| F6.2 | 前端 `npm run build` | EXIT=0 | ✅（2026-11-28） |
| F6.3 | 后端 `mvn -o -pl flight-platform-app -am compile` | EXIT=0 | ✅（2026-11-28，BUILD SUCCESS） |
| F6.4 | 人工眼验 spec §6 清单 8 条 | 全部通过 | ✅（2026-11-28 用户眼验：第 1 轮截图反馈布局问题已修正（复合选择器），修正后用户确认「验证过了，没问题」） |
| F6.5 | 前端仓库单独提交（`git add <具体文件>`，约定式提交中文描述）+ 后端仓库单独提交 | 两个 commit hash | ✅（2026-11-28：前端 `3521819`（2 文件）+ 后端 `9ffe9e14`（3 文件，未夹带他人 17 个未提交改动）） |
| F6.6 | 看板回填：§3 执行中行更新状态/提交 hash/日期，§1 计数当场补齐；tasks.md 勾选完成 | 看板与文档一致 | ✅（2026-11-28：task-01.8 移入 §2 已闭环（计数 6→7），§3 移除该行（执行中 2→1）） |

## §未完成/移交项

| 项 | 原因 | 移交给 | 看板编号 |
|---|---|---|---|
| `fp_flight_data` 缺 `(status, parsed_time)` 索引，全量数据量大时分页 count + 排序较慢 | 非本任务范围，实库当前仅 1 行无压力 | 另立 fix 任务 | **fix-08**（2026-11-28 撞号二次订正：原稿误写 fix-05 改 fix-06 后又与空白遮挡问题撞号，最终定 fix-08；已登记看板 §4.2） |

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

- 后端编译（F6.3，2026-11-28 12:06）：`mvn -o -pl flight-platform-app -am compile` → **BUILD SUCCESS**（7 模块全 SUCCESS，含工作区内他人未提交改动一并编过），EXIT=0
- Mapper XML 良构校验（2026-11-28）：python `xml.dom.minidom` 解析 `FlightDataRegistrationMapper.xml` 通过（`mvn compile` 不验 XML，补验）
- 前端 lint（F6.1，2026-11-28）：全局 `npm run lint` → **0 errors / 255 warnings**（warnings 全部位于他人任务未提交文件，不在本任务 spec §4 范围）；本任务文件单独 `npx eslint src/renderer/src/components/layout/DataSourceDialog.vue src/renderer/src/api/graph/graph.js --fix` → **0 problems**
- 前端 build（F6.2，2026-11-28）：`npm run build` → **✓ built in 22.87s**，EXIT=0
- 环境探针（2026-11-28 12:08，运行中的旧实例）：`POST /login`（admin）→ `code=200` + token ⇒ DM8/Redis/后端链路真实可达（本会话 Bash 沙箱拦外连，直连 5237/6379 探测显示 False 不可作数，以后端探针为准）；`GET /flight-data/list`（带 token）→ 实库 1 行：`数据判读测试专用数据-260323-V1.dat`（flightDataId=`384184474503483392`，机型1 / B737 / ICD 1002）
- 待补：`/flight-data/page` curl 数值核验（弹窗路径已实测通过：分页栏渲染 Total 1 / 默认 100 条/页，后端已由用户重启到新代码）
- 眼验结论（F6.4，2026-11-28）：用户截图实测 `/flight-data/page` 返回正常（Total 1 / 默认 100 条/页 / 页码渲染）；第 1 轮反馈「分页置最右下角 + 确定置最下方」根因为高度传导链根选择器误用后代选择器，修正为复合选择器 `.data-source-dialog.el-dialog` 后重跑 lint（CLEAN）+ build（EXIT=0）；用户复核确认「验证过了，没问题」
- 提交（F6.5，2026-11-28）：前端 `3521819` feat(graph)（2 文件，+328/−61）；后端 `9ffe9e14` feat(ingestion)（3 文件，+95），两仓提交均只含本任务 spec §4 文件，后端工作区他人 17 个未提交改动未夹带

## §实施记录

- 拖拽热区复用 fix-05 模式（`RedundancyPeerMultiAddDialog.vue` 的 `startResize`/`onResizeMove`/`onResizeEnd` + document 监听 + 热区相对 `.el-dialog` 根定位、body 的 overflow 不裁剪），按本任务 D5 上下限 480–1200 / 320–900 / 视口 90% 实现并补 localStorage 记忆（fix-05 无记忆，本任务新增）
- el-pagination 改档时 EP 可能因页数收缩自动补发一次 `current-change`：用 once 标志 + `nextTick` 复位吞掉，配合 `loadPage` 的 `requestSeq` 丢弃过期响应，保证每次交互恰 1 个请求、状态不漂移
- 打开弹窗时程序化清空关键字会误触搜索防抖导致双请求：`suppressKeywordWatch` 标志抑制
- 表格高度实现从 spec §5 的「max-height = dialogHeight − 180」改为 flex 高度传导链（`.ds-table-wrap { flex:1; min-height:0 }` + `el-table height="100%"`，`.el-dialog` 根 flex column + body flex:1），分页栏钉在弹窗底部；行为契约不变，差异已记 spec §9
- LIKE 转义按 spec §9 约定落地：Controller `normalizeKeyword`（trim / 空串→null / `\` `%` `_` 转义）+ XML 三处 LIKE 追加 `ESCAPE '\'`；pageSize 白名单 `Set.of(20,50,100,200,500)` 在 Controller 校验，越界回退 100
- 未动 8080 旧实例（PID 14360，归属不明，可能为用户 IDEA 启动）：遵守「不得干涉其他任务」，重启方式待用户指令
- 前端改动范围核对（F5.1）：`git status --short` 仅 `api/graph/graph.js`（纯新增函数）与 `DataSourceDialog.vue`（重写）两个文件，与 spec §4 一致；后端 3 文件（Controller / Mapper 接口 / XML）与 spec §4 一致
- **眼验反馈第 1 轮（2026-11-28，用户截图）**：分页栏与「取消/确定」悬在表格下方中部、弹窗下方留大段空白。根因：高度传导链根选择器写成后代选择器 `.data-source-dialog .el-dialog`，而 `class` 实际直接落在 `.el-dialog` 根元素上（fix-05 用复合选择器 `.xxx-dialog { display:flex }` 可证），根未成 flex column ⇒ body 不撑满、footer 不贴底。修正为复合选择器 `.data-source-dialog.el-dialog`；重跑 lint（CLEAN）+ build（EXIT=0）。修正后布局：表格区撑满 ⇒ 分页栏贴 body 底部（右对齐 = 最右下角）、footer 按钮贴弹窗最底。
