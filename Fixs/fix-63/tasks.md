# fix-63 验收清单

2026-12-16 已实施，待现场验收。范围见[问题与规则](issue.md)。

- [x] 统一跨版本成员定位、类型与位宽校验。测试覆盖 XML 相对坐标、EMF 绝对坐标、低地址父域、单选子位、位宽缺失和错误、同起点整字、混合域及字段错误隔离。
- [x] 前端展开实际叶子并去重。混合域 bool 按位分组，enum 保留多位值、组名及值定义，遇缺测断开。
- [x] 达梦真实 MyBatis selectByIds 查询 needYingShe / 0x80 / 故障字1 的父字段及 16 个子字段。编译后的 GroupFieldPosition 计算源字节 292。以实库配置 76 减 28 后，逐位对照 ClickHouse FlightGuan76ICD 的 0x80#01#01，目标字节 340 的位 0～15 命中下标 69～84。全程只读。
- [x] Edge 加载同步后的静态渲染脚本，人工查看阶梯和缺测断点。前后端脚本 SHA-256 一致。
- [ ] 桌面端重新加载新版本，选 FlightGuan76Data 与 needYingShe 的故障字1，确认一个组合图显示 16 位。单选成员只显示该位。正式判读检查只读取规则引用成员。
- [ ] 本机达梦没有混合域样本。待现场用包含 bool 和多位 enum 的 XML 核对父域坐标、阶梯读数和实际判读结果。非 XML 来源沿用原绝对坐标。

## 后端仓库回归命令

```powershell
mvn -o -pl flight-platform-app -am test "-Dtest=CrossIcdJudgementTest,GraphFlightDataResolverTest,LocalIcdXmlImportTest,*IcdField*Test,*JudgementData*Test" "-Dsurefire.failIfNoSpecifiedTests=false" "-Dspring.data.redis.port=6379"
```

预期 BUILD SUCCESS。本次 44 项，43 通过，1 跳过，0 失败。

## 前端仓库回归命令

```powershell
node --test scripts/tests/group*.test.mjs
npm run check:chart-portable
npm run build:chart
$env:FLIGHT_BACKEND_ORIGIN='http://localhost:8080'
npm run build
```

预期 9 项通过，图表自包含检查和两项构建成功。构建地址仅用于本机验证。
