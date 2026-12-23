# 跨 ICD 映射与缺曲线现场排查手册

适用于 fix-63 和 task-03.1。以绘图窗口选择飞管 ICD 字段、从飞参数据读取采样为例。

## 1. 先缩小范围

记下飞参数据 ID、飞管 ICD 版本、报文号、字段名和字段 ID、绘图模式、起止时间、完整提示及个人「Group 域读取优化」状态。切换到普通绘图，先试一个已知可绘字段，再试一个失败子字段，最后试父域。比较图和余度图有任一所需序列缺失时可能取消整次绘图。普通跨 ICD 绘图可保留已返回的成员。

| 观察到的现象 | 第一处检查 |
|---|---|
| 点击后没有 `/graph/query` 请求 | 前端字段详情是否齐全，父域是否展开成了子字段 |
| 有请求，响应 `fieldErrors` 有对应 ID | 后端映射。先看具体错误和目标字节、位号 |
| 有读取坐标，`sampleCount` 为 0 | 飞参数据 ID、物理表、完整包名、时间范围 |
| 有采样，目标字段缺少序列或曲线断开 | 看数组下标、值、数据质量和序列构造 |
| 响应有序列，界面无图 | 前端 ID 匹配、模式要求、缓存、图例和可视窗口 |
| 关闭优化后恢复 | 对照打包计划、批次、响应和前端解包 |

Electron 开发环境用 DevTools 的 Network 查看请求与原始响应，Sources 打断点。Java 用 IDEA 在实际处理该请求的后端实例打断点。优先在复现环境使用单行断点。现场运行实例可优先用请求时间、traceId 和脱敏后的字段 ID 对照日志。

## 2. 前端确认实际请求的字段

文件 `frontend/flight-platform-frontend/src/renderer/src/pages/drawing/DrawingView.vue`。普通绘图从 `handlePlotClick` 进入，判读详情或预配置绘图可直接在 `loadChartData` 或 `/graph/query` 入口检查。

1. 在 `crossIcdPlotFields` 和 `toPlotVariables` 前后看 `fields`、`expandGroups`、`snapshot`。普通跨 ICD 绘图应把组合域展开为已定义的子字段。先核对丢失的字段是否进入最终列表。
2. 在 `chartSession.loadChartData(fieldIds)` 前检查 `fieldIds` 和 `activeGraphSource()`。Network 核对 `flightDataId`、`fieldIds`、`source`、起止时间和 `acceptPackedV1`。字段 ID 用字符串比对，避免雪花 ID 经 Number 转换丢精度。
3. 在获取 `res.data` 处查看 `fieldErrors`、`summary`、`series` 和 `packedV1`。紧凑响应里的 `series` 可以为空，成员在 `packedV1.members`。在 `available`、`drawable` 处检查 ID 是否相同，以及是否因绘图模式要求齐全而取消。

## 3. 后端确认映射

后端路径以 `backend/flight-platform-backend/flight-platform-app/src/main/java/com/huike/flight/platform/business/` 为起点。按类名搜索即可定位。

| 断点 | 要看的变量 |
|---|---|
| `graph/service/query/GraphQueryService.query` 中 `resolver.resolve` 前后 | `request.source`、`fieldIds`、`snapshot.parameters`、`source.errors()`。先确认走的是直读、跨 ICD 还是已有任务的快照 |
| `graph/service/GraphFlightDataResolver.resolve` | 数据 ID、ICD 版本 ID、来源类型、冻结快照及用户优化策略 |
| `ingestion/service/DefaultFlightDataAccessService` 中 `GroupFieldPosition.resolve` 调用行 | `field` 的 `id`、`blockId`、`parentFieldId`、`icdSourceType`、`dataType`、`byteOffset`、`bitOffsetStart`、`bitSize`，以及 `positions` 中的父链 |
| 同文件中 `matches` 赋值及筛选处 | `messageId`、`byteShift`、`targetByte`、`matchKey`、候选数量和位长。继续看 `errors` 或 `coordinates` |
| `ingestion/service/GroupFieldPosition.resolve` | `relative`、`offset`、父域起始字节和位长、返回的 `error()` |

跨 ICD 匹配键是**报文号、目标起始字节、起始位号**。按以下顺序核算。

- XML 子字段的字节偏移相对父域，沿父链累加。其他来源保持定义里的报文内字节坐标。父链仍须可解析并位于同一块。
- 字节偏移量为配置的目标心跳字起始字节减固定源起点 28。例如目标配置为 76 时偏移是 +48，源字段位于报文内字节 292 时，目标为字节 340。位号沿用源定义，例如 bit32 的第 31 位继续用 31。
- 父域 `group8/16/32/64` 可含 BOOL 和 ENUM。作为容器的 `bit*` 接受 BOOL 成员。BOOL 位长应为 1。显式标记无子字段的 `bit*` 按整字处理，核对目标位长。容器按已定义成员处理，例如 bit16 仅定义 8 个 BOOL 时，核对这 8 个 ID 和读取坐标。
- 组合域成员和整字要求匹配位长。起点相同而有多个候选时，查看 `bitLength`、`sheetName`、`valueIndex` 和参数名。目标找不到父行时，仍可按子字段坐标匹配目标叶子。
- 最终 `FlightParameterCoordinate` 应包含飞管字段 ID、完整 `sheetName` 和从 1 开始的 `valueIndex`。报文号用于匹配，实际查时序数据用完整包名。核对目标规则使用的 `icdRuleName`，避免在错误版本中找同名字段。

## 4. 映射成功后检查读取和绘图

1. 在 `DefaultFlightDataAccessService.readFields` 和 `ClickHouseFlightDataQueryAdapter.readFields` 检查 `physicalTableName`、`externalDataId`、`timeRange` 和各字段的包名与数组下标。通过只读查询核对少量行及 `length(pack_value)`。时间范围按系统的左闭右开 epoch 毫秒核对，数组下标须在 1 到实际长度内。
2. 在 `GraphQueryService.query` 查看 `summary.sampleCount`、`graphData.series()` 和最终响应。无匹配坐标、没有采样行、只有缺测值是三个不同阶段。浏览器有数据时，再看 `createChartSession.js` 的 `commitSeries`、`getCachedData` 和 `ChartPanel.vue` 的聚合入口。
3. 点击绘图使用本次变量快照。若时间轴上看不见某成员，先检查图例是否隐藏、拍数或时间窗口、值是否为 0 或缺测，再核对布尔子位分层和枚举阶梯绘制。

## 5. 只在开启优化时复现

- 查看 `snapshot.isPackingEnabled()`、`snapshot.getPackingMembers()` 和 `GroupProjection.plan`。打包依赖已经匹配的叶子坐标。核对成员 ID、源位号、位宽和类型。未满足条件的字段按原值读取。
- 在 `ClickHouseFlightDataQueryAdapter.readPacked` 查看批次行数、打包列和异常值旁路。随后检查 `PackedGraphData.from` 是否生成紧凑响应。打包读了数据库，响应仍可能返回普通 `series`，例如有异常值或不满足紧凑响应条件。紧凑响应到前端后在 `packedGraph.mjs` 的 `unpackGraph` 看 `members`、时间轴、拍数、字列和具体成员的 `values`。
- 现场回退在「首选项 → 解析设置 → Group域读取优化」关闭并保存，再重新绘图。判读或报告失败时关闭后新建一轮，已有轮次沿用创建时冻结的策略。优化查询失败会提示，由现场人员回退重试。

## 6. 给开发人员的复现记录

记录客户端与后端版本、复现时间、traceId、起止时间、数据及字段 ID、映射版本、源和目标字节位号、期望位宽、实际候选、完整读取包名和下标、返回行数、响应形态，以及优化开关两次对照的结果。贴一条失败成员和一条成功成员的坐标通常比整批响应更容易定位。
