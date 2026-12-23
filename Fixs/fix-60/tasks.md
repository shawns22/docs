# fix-60 执行与验收清单

- [x] F1 确认用户可见源样本和派生名称。源 ICD `FlightData20261126-V1`，源数据 `数据判读测试专用数据-260323-V1.dat`（机型1、B737），派生名称 `FlightGuan76ICD`、`FlightGuan76Data`。按整份数据规划。
- [x] F2 只读将截图中的数据与 ICD 唯一匹配到内部 ID，然后记录源数据 ID、ICD 与规则关联、物理表、报文行数、时间范围、目录字段布局及采样摘要。逐报文核对心跳字的 `start_byte` 与 `sheet_index`，记录派生命名及物理资源隔离计划。
- [x] F3 为新 ICD 和规则复制布局。对纳入范围的报文按 `76 - 源心跳字 start_byte` 平移该布局中的字段位置，核对报文长度和父子坐标口径。保留字段、报文标识、位宽和解析数组对应关系。
- [x] F4 通过现有数据导入链路或由有权限的数据侧执行派生数据发布。平台对 ClickHouse 保持只读。只创建属于本 Fix 的数据 ID、规则、采样资源及必要登记，复制原时间戳、包序号和采样值。先校验新资源，再使新数据可选。
- [x] F5 只读验收。对新旧样本按报文、采样时间和包序号逐行对齐，预期行数一致、全部数组元素差异 0、目标心跳字起始字节为 76、源基线复查差异 0。使用源 ICD 选取源报文前中后多个字段，在派生数据上用默认 76 绘图，核对目标坐标和逐点数值。
- [ ] F6 桌面验收两份新记录可见。同版本和跨版本各完成绘图、正式判读，核对样本与结论，并确认原数据绘图仍能正常使用。
- [ ] F7 记录发布命令、新资源 ID、回退范围和验收输出。若发布失败，隔离及清理仅针对新资源，保留源数据和历史任务。

## 实施与验收记录

- ClickHouse 发布到本机测试实例。新外部数据 ID 为 `c60c0076-0000-4000-8000-000000000076`，试飞记录 ID 为 `fix60-flight-guan-76`，独立物理表为 `flight_platform.FlightGuan76ICD_FP`。达梦由既有发现及 ICD 同步链路生成 ICD ID `391153670672093184`、飞参登记 ID `391153662145073152`，状态为 `AVAILABLE`。
- 源 ICD 的 306 个字段位置与旧 ClickHouse 目录不同。按报文及字段身份一次性对齐派生目录到达梦源 ICD 的位置加 48，保留原 `sheet_index` 和原采样。仅校正本 Fix 的目标目录和达梦目标 ICD。
- Block1 的报文 ID 有 `0x0080` 与 `0x80` 两种写法。后端跨版本查询及匹配以 msgId 作为报文身份，对显式十六进制 ID 统一格式。报文名称缺失或不同时仍可匹配，物理包名沿用目标目录。起点重合时，仅在源位宽唯一命中候选时选中，否则保留歧义诊断。
- 实库验证。四个报文各 141,439 行，共 565,756 行。按报文和包序号逐行核对时间戳及 Float64 位表示，差异 0。新旧目录各 880 条，新 ICD 四个心跳字的 `start_byte` 都为 76，源 ICD 仍为 28。同版本和跨版本各 880 个坐标唯一命中，源采样摘要复查一致。
- 后端仓库根运行 `mvn -o -pl flight-platform-app -am '-Dtest=CrossIcdJudgementTest,GraphFlightDataResolverTest' '-Dsurefire.failIfNoSpecifiedTests=false' test`，实际为 8 项通过、0 失败、`BUILD SUCCESS`。
- ClickHouse 复查命令如下，预期输出为 `565756	4`。桌面绘图和正式判读仍列入 F6。

  ```powershell
  docker exec clickhouse clickhouse-client --query "SELECT count(), uniqExact(pack_name) FROM flight_platform.FlightGuan76ICD_FP WHERE data_id=toUUID('c60c0076-0000-4000-8000-000000000076')"
  ```


[Issue](./issue.md)
