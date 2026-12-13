# fix-55 · 统一任务步骤首次调度的时间来源

2026-12-13 已按本方案实施并闭环，后端提交 `4aa14452`。以下现场处置供运维复用，详见[校时手册](time-sync-runbook.md)。

## 现场处置

先按[清单](tasks.md)留存同一任务的证据。运维核对所有应用实例、DM8 和 Kafka 宿主机的授时源。在维护窗口暂停新提交，确认在途租约、重试及超时任务已妥善处理，再按现场规范同步到可信内网时间源。大幅向前校时可能使租约提前到期。校时后复测新任务，单独核对积压任务，不批量重写 next_run_time，以免绕过正常退避。

## 后端最小修复

当前 TaskStateService.createPersistedTask 已接收 Instant now 并交给 TaskRowFactory。TaskStepMapper.xml 的 insertStep 却用 DM8 的 CURRENT_TIMESTAMP 初始化非跳过步骤。TaskRecoverySchedule.recover 将 Instant.now() 传给 JudgementTaskMapper.due，SQL 要求 next_run_time <= now，TaskExecutionContext 还会再次检查。数据库领先时，两处都会拒绝尚未到期的步骤。

1. 将创建方法已有的 now 作为新增参数沿 TaskRepository.insertStep → TaskRepositoryImpl → TaskStepMapper.insertStep 透传，Mapper 显式绑定 @Param("initialRunTime")。同一任务所有阶段复用同一 Instant。
2. 仅将插入语句中 next_run_time 的表达式改为下式。保留 created_time、updated_time、finished_time 的数据库审计时间。跨时钟计算耗时须先校正偏差。

   ```sql
   CASE WHEN #{initialStatus} = 'SKIPPED' THEN NULL ELSE #{initialRunTime} END
   ```

3. 保持 SQL 与 Java 两层到期判断。失败退避已按 Instant.now().plusSeconds(delay) 写入，继续按应用时间判断。同步修改测试调用、桩与参数断言。无需 DDL、历史回填、Kafka 参数或事件契约变更。

此前考虑统一改用数据库时间。复核后发现这会要求同时迁移 Java 到期复核、重试、租约和截止时间判断。复用创建时间即可消除已定位的混用点，且不增加取时查询。此方案仍依赖各应用实例之间正常授时，不能消除多实例时钟漂移。

## 发布与回退

先校时，再部署。旧实例仍会写入旧时间，滚动期间按创建实例区分样本。若出现提前重试、重复领取或跳过阶段异常，回退后端版本并保持授时正常。已写入的时间不会随版本回退改变，逐任务核对。
