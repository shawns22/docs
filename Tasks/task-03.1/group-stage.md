# 单个 32 位 Group 分阶段对照 · 2026-12-17

FlightGuan76Data 本地只读样本，FlightGuan76ICD_FP，0x80 包下标 2～33，按同一父域的 32 个布尔成员构造映射和显示名。141439 行，4526048 个值全零。两条路径均使用当前代码，关闭优化走原分支，开启后命中单包紧凑响应。未经过登录、映射解析和开关接口。预热一对，之后五对交替先后，表内为中位数。见[逐轮数据](./group-stage.csv)，O 为关闭，P 为开启，0 为预热。各项合计先按轮相加再取中位数。

## 实测

|阶段或指标|关闭|开启|变化|
|---|---:|---:|---:|
|SQL 耗时 (sql)|71.000 ms|147.000 ms|+107.0%|
|扫描量 (scan)|283.159 MB|283.159 MB|+0.0%|
|查询结果体积 (result)|54.054 MB|4.775 MB|-91.2%|
|数据库查询内存 (memory)|193.293 MB|217.167 MB|+12.4%|
|Java 读数含 SQL (read)|452.070 ms|202.222 ms|-55.3%|
|绘图数据整理 (prepare)|1396.456 ms|1.342 ms|-99.9%|
|JSON 流式序列化 (json)|930.539 ms|9.741 ms|-99.0%|
|后端绘图合计 (plot)|2828.325 ms|212.589 ms|-92.5%|
|后端绘图线程累计分配 (plot_alloc)|2780.570 MB|159.265 MB|-94.3%|
|绘图 JVM 已用堆采样峰值 (plot_heap)|1743.204 MB|339.731 MB|-80.5%|
|未压缩 JSON (SIZE)|127.704 MB|3.632 MB|-97.2%|
|判读采样收集 (judge)|227.042 ms|251.605 ms|+10.8%|
|判读收集线程分配 (judge_alloc)|568.406 MB|568.406 MB|+0.0%|
|读数加判读收集 (decision)|700.350 ms|453.827 ms|-35.2%|
|读数加判读收集线程分配 (decision_alloc)|1651.029 MB|720.312 MB|-56.4%|
|JSON 解析 (parse)|362.095 ms|7.079 ms|-98.0%|
|图表会话缓存写入 (cache)|195.104 ms|1.917 ms|-99.0%|
|首次访问全部成员 (expand)|0.044 ms|261.036 ms|+598607.1%|
|前端数据准备 (load)|556.966 ms|269.794 ms|-51.6%|
|首次全窗聚合 (agg)|4970.527 ms|5221.235 ms|+5.0%|
|同窗口再聚合 (again)|0.171 ms|0.200 ms|+16.6%|
|前端到首次聚合完成 (web)|5509.771 ms|5488.298 ms|-0.4%|
|前端缓存保留量 (HELD)|144.899 MB|21.578 MB|-85.1%|

## 复核口径

- ClickHouse 的 system.query_log 取 QueryFinish。结果体积不代表压缩网络流量。Java 读数已含 SQL、连接、驱动解码和批次构建。使用本地 SimpleDriverDataSource，非线上连接池。
- Java 17.0.19，最大堆 1664 MiB，3 个活动处理器。原路径调用 convert、align、sample、response，紧凑路径直接构造 PackedGraphData，空白为跳过。使用 Jackson 默认 ObjectMapper 写 GraphQueryResponse 到空输出流，预热写文件供前端回放。未计 HTTP 信封、网络和压缩。判读从同一批次单独进入 JudgementSampleCollector.handleFields，未计规则执行、报告生图或导出。
- MB 按 10⁶ 字节。_alloc 为调用线程累计分配，_heap 为约每 5 ms 采样的整个 JVM 已用堆峰值，包括待回收对象，峰值不可相加。读前、读后及判读前显式 GC，停顿未计。旧路径接近堆上限，GC 影响耗时。初测 1330 MiB 堆下整块构造 JSON 字节数组曾内存不足，正式两组均改为流式输出。
- 前端用 Node 24.14.1 单独回放预热响应，调用项目 unpackGraph、createChartSession 和飞参取值器，拍数轴、解析值、parsedLeaf、1200 像素全窗。HELD 为两次聚合后保留会话、释放输入并 GC 后的 V8 已用堆与 ArrayBuffer 增量。首轮对比时间戳、拍数、解析值、原始值及聚合点 SHA-256 均为 f1b5ca6e79089b1c93af5aa12c1d076e071fe7d7ee014e9324a2e5daf5788ef8。
- 前后端分段测量，不能推算真实点击到出图时间。未覆盖 Electron Canvas、Win7、非零跳变、混合枚举和并发。开启后前端准备变快，首次聚合仍约 5 秒。优先分析首轮逐点扫描和分块缓存建立，再测非零样本。

在工作区根目录用 PowerShell 复算后端绘图中位数，预期依次约 2828.325 和 212.589 ms。

```powershell
$rows = Import-Csv docs/Tasks/task-03.1/group-stage.csv
foreach ($mode in 'O','P') {
  ($rows | Where-Object { $_.run -match "^$mode[1-5]$" } | ForEach-Object { [double]$_.plot } | Sort-Object)[2]
}
```
