# fix-55 · 实施与验收

## 2026-12-13 闭环记录

按用户确认归档。后端提交 `4aa14452`，已核对 6 个文件。

- [x] 创建时间沿 Repository、Mapper 传至 XML。非跳过步骤用 initialRunTime，跳过步骤写 NULL。审计时间、重试、租约及 Kafka 契约保持原样。
- [x] 在后端仓库根复测下列命令，11 项通过，失败、错误、跳过均为 0，BUILD SUCCESS。

```powershell
mvn -o -pl flight-platform-app -am test "-Dtest=TaskStateServiceTest" "-Dsurefire.failIfNoSpecifiedTests=false" "-Dspring.data.redis.port=6379"
```

新增用例验证四个阶段传给 Repository 的时间均等于任务创建时间。它未直接验证 XML 落库值。本机 Docker DM8 四次采样与 Java 相差约 0～15 毫秒，未形成 5 分钟偏差。只读 SQL 模拟确认到期前不命中、等于到期时间时命中。独立 DM8 当时不可达。

本次未独立验证全量回归、隔离库偏移写入及现场端到端链路。以下保留原验收方法供复查。

## 现场取证

- 在应用宿主机运行 Windows 的 `Get-Date -Format "yyyy-MM-dd HH:mm:ss.fff"` 或 Linux 的 `date '+%F %T.%3N %z'`，同时在 DM8 执行 `SELECT CURRENT_TIMESTAMP FROM DUAL;`。记录时区、实例和校时前后偏差。
- 新建异步任务，排队时立即在 FLIGHT 库执行下列只读 SQL，将示例 0 换为实际任务 ID。首步应能观察到 next_run_time 晚于应用当前时间。结合日志记录首次派发时刻。

```sql
SELECT t.task_id, t.status, t.current_phase, s.next_run_time,
       s.started_time, CURRENT_TIMESTAMP AS db_now
FROM fp_judgement_task t
JOIN fp_task_step s ON s.task_id = t.task_id AND s.step_type = t.current_phase
WHERE t.task_id = 0;
```

- 校时后用同一配置重新提交新任务。若到期后仍长时间未派发，核查扫描异常、执行尝试状态、分区积压和消费日志，保留其他原因待查。

## 开发与回归

- 按[方案](spec.md)透传创建时间。覆盖同步、异步、跳过、到期等值、未来退避和并发领取。修改前记录测试基线，修改后从后端仓库根运行以下 PowerShell 命令。

```powershell
mvn -pl flight-platform-app -am test "-Dtest=TaskStateServiceTest" "-Dsurefire.failIfNoSpecifiedTests=false" "-Dspring.data.redis.port=6379"
mvn -pl flight-platform-app -am test "-Dspring.data.redis.port=6379"
```

- 期望目标测试实际执行且 failures/errors 为 0，全量 BUILD SUCCESS。存量失败单列，未通过不提交代码。
- 在隔离 DM8 实库测试事务中分别传入相对数据库时间偏移 −551、0、+551 秒的创建时间，用同一模拟应用时间调用 due 和 Java 资格判断。不修改共享主机时钟。验证非跳过步骤按库精度保存传入值，首步到期即入选，SKIPPED 为空，未来重试未到期不入选。测试后回滚。
- 端到端按 task_id 串联创建和派发，分别记录事件 ID、事件键、topic、分区和 offset。对步骤派发核对 Outbox 落库 → Kafka 投递 → Inbox 落库 → handler 完成。人工观察任务页从排队进入执行，无重复执行。空载下以两轮正常扫描内完成首次派发为验收目标，记录实际扫描间隔及耗时。
