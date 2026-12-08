# task-02.6 任务规格：判读消息代次隔离与任务领取超时治理

**状态**　已闭环（2026-12-08），后端 `2121aba1`，前端 `c89cd77`

本文记录实施前的约定。实施偏差和验证结果回填 §9。

## 0a 上游依据

- [立项 issue](./issue.md) 与 [任务看板 §4.1](../../TASK-BOARD.md)。事故任务 `388150727446368256` 在规则判读阶段三次命中旧 Inbox 的 offset，最后于 10:18:33 收敛到异常。
- [01 协作标准](../../Refs/01-飞参判读平台后端AI协作工作流程与标准-20261125.md) §2、§3、§4.2、§6、§9、§10。 [02 后端结构](../../Refs/02-flight-platform-backend-项目结构分析报告-20261125.md) §6.3–6.5、§8、§11。 [03 前端结构](../../Refs/03-flight-platform-frontend-项目结构分析报告-20261125.md) §6、§8、§9、§11。
- 核对 `InboxAdmissionService`、`InboxIdentityReconciler`、`TaskDispatchListener`、`TaskExecutionContext`、`TaskStateService`、`TaskWorker`、任务 Mapper XML 和前端状态映射。当前 offset 唯一键缺代次，`CREATED` 和 `RUNNING` 均使用派发时写入的执行时间边界。

## 0b 接手的前置问题

看板 §4.2 无与本任务直接对应的待认领条目。`fix-42` 的属性面板复用与本任务的派发链路无关。`task-02.5` 的展示工作可能和本任务相交，进入前端实施前核对共用文件与排期。

## 1. 任务目标

新 Kafka 代次复用旧 offset 时，新的判读派发应正常执行。任务应明确区分排队、已领取执行和失败原因。相同事件重投、旧事件迟到或重复回调时，同一尝试只能领取一次，旧尝试不得覆盖新尝试的状态或结果。

范围限于异步 `STEP_DISPATCHED` 链路及相关状态反馈。已有任务历史、判读结果、报告、同步判读和其他消息链路继续沿用现有行为。数据列表的操作按钮和判读详情跳转沿用现有入口。百分比进度和批次展示属于其他议题。

### 1.3 任务分解

| 流程 | 名称 | 目标 | 产物 | 验收判据 | 对应 spec 章节 |
|---|---|---|---|---|---|
| F1 | 消息代次和 Inbox 对账 | 隔离新旧 Kafka 位置 | 判读派发契约、Outbox/Inbox、达梦 DDL | 不同代次的相同 offset 均可处理。同代次冲突可识别。同一事件重复投递只处理一次。 | §4.1、§5.1 |
| F2 | 任务领取和执行计时 | 分开等待领取与执行 | 状态机、恢复扫描、派发失败回写 | 排队期间无执行租约。领取时原子启动计时。晚到消息、心跳或回调不能更新已失效的尝试。 | §4.2、§5.2 |
| F3 | 状态展示 | 显示已验证的后端状态与异常原因 | 前端状态映射和详情提示 | 一次只显示当前状态或阶段，阶段入口仍能打开本轮任务，原按钮可用（人工眼验）。 | §4.3、§5.3 |
| F4 | 切换与恢复 | 支持一次性启用新链路及后续换代 | 增量 DDL 和切换、恢复、回退操作说明 | 能明确核对在途任务、旧事件、新代次和恢复状态。旧链路退出消费。 | §4.4、§5.4 |
| F5 | 集中验收 | 验证真实链路和边界 | 自动化结果、达梦与 Kafka 四段证据、眼验记录 | 事故复现、边界测试、契约检查及切换演练均取得可复查证据。 | §6 |

## 2. 规格来源与出入

| 来源 | 仓库现状 | 本任务采用 |
|---|---|---|
| 02 §6.3、§8 的三重身份对账 | `event_id`、`event_key` 独立去重。消息位置按消费者、topic、分区、offset 唯一 | 判读派发的消息位置增加 `stream_epoch`。两种事件身份继续跨代次对账。 |
| 02 §6.4–6.5 的尝试与租约状态机 | 派发时建立租约和执行截止时间，领取必须在时间边界内 | `CREATED` 使用领取截止时间，`RUNNING` 使用执行租约和执行截止时间。 |
| 03 §6 与前序界面验收 | `PENDING` 显示排队中，`RUNNING` 按阶段显示，详情已有失败提示 | 复用公开任务状态和详情载体，补齐原因及尝试时间，不新增任务状态枚举。 |
| 立项 issue 的一次性切换 | Inbox 表由多个消费者共享 | 判读派发启用新契约。旧行通过固定默认代次保留现有查询口径，不转换或重放历史判读消息。 |

## 3. 决策点

| 决策 | 结论 | 备选与影响 |
|---|---|---|
| D1 消息判重边界（Z6） | **用户于 2026-12-07 确认**。仅为判读派发的 offset 位置加入 `stream_epoch`，保留 `event_id`、`event_key` 跨代次去重。 | 仅按旧位置比对会复现事故。去掉 offset 校验会失去同代次身份冲突保护。 |
| D2 领取时限 | **用户于 2026-12-07 确认**。默认可配置的 2 分钟，从本次尝试及 Outbox 事务落库起算。领取后启动执行租约和执行计时。 | 5 分钟会延长故障收敛。排队时限独立配置，可按实测调整。 |
| D3 切换方式 | **沿用用户已确定的范围**。判读派发一次性切换到新 topic 和新契约。 | 双读或双写旧消息会扩大切换范围及在途状态组合。 |
| D4 状态与错误文案 | 沿用现有任务状态，区分派发失败、等待领取超时、执行超时、执行权失效。 | 增加公开状态会扩大列表筛选、详情和其他调用方的兼容范围。 |

## 4. 实施范围

### 4.1 消息契约与持久层

- Kafka 契约与路由：`KafkaTopic.java`、`KafkaTopicConfiguration.java`、`KafkaConsumerConfiguration.java`、`TaskDispatchListener.java`、`TaskOutboxCommandFactory.java`、`OutboxPublishCommand.java`。新增判读派发代次配置及 Kafka 身份校验组件，配置放在 `application.yml` 的 `flight.*` 下。
- Outbox：`OutboxEventPublisher.java`、`OutboxEvent.java`、`ClaimedOutboxEvent.java`、`EventOutboxRepositoryImpl.java`、`KafkaOutboxRelay.java`、`EventOutboxMapper.xml`。按发送记录持久化代次与目标 topic，补齐生产端永久失败回写接点。
- Inbox：`InboxAdmissionService.java`、`InboxIdentityReconciler.java`、`InboxEventFactory.java`、`InboxEvent.java`、`EventInboxRepository.java`、`EventInboxRepositoryImpl.java`、`EventInboxMapper.java`、`EventInboxMapper.xml`。**Z6 已由 D1 确认**。只扩展判读派发的 offset 位置作用域。共享表中的其他消费者用固定默认代次。

### 4.2 领取、执行和错误原因

- `JudgementRuntimeProperties.java`、`TaskExecutionAttempt.java`、`TaskExecutionContext.java`、`TaskStateService.java`、`TaskWorker.java`、`TaskRecoverySchedule.java`、`TaskAttemptMapper.xml`、`JudgementTaskMapper.xml` 及其任务仓储映射，落实两套期限和状态转移。
- `TaskDispatchHandler.java` 与任务派发失败处理组件，关联当前尝试并安全回写失败。`TaskErrorCode.java`、`TaskFailurePolicy.java`、`TaskAttemptResp.java` 公开可诊断的失败信息。**Z5** 新增错误码时同步 `error-codes.md` 和目录测试。

### 4.3 前端

- `src/renderer/src/pages/task/TaskFileDetailPage.vue` 和 `src/renderer/src/pages/task/components/taskResultModel.js`。优先复用现有状态提示及错误区。落地前核对各正常入口和共用文件占用。

### 4.4 DDL、运维和测试

- 更新 `sql/flight-dm.sql`，新增任务专用的增量 DDL `sql/judgement-dispatch-stream-epoch-dm.sql`。涉及 Outbox 代次、Inbox 代次及位置索引、任务尝试领取截止时间。切换说明在任务目录内维护。
- 更新 `EventInboxMapperTest.java`、`InboxJudgementConcurrencyTest.java`、`TaskStateServiceTest.java`、`TaskStatusMapperTest.java`。新增 `TaskDispatchEpochContractTest.java` 和针对失败回写的回归用例。是否新建单独文件、以及实际变更文件清单在 §9 回填。

## 5. 关键行为契约

### 5.1 发送、消费与代次

1. 部署登记唯一且不复用的代次，以及 Kafka 集群 ID、topic 名和 topic ID。新代次使用新的判读派发 topic。启动、重连时验证目标身份，运行期间复核；发现漂移时停止该链路的接单、派发和消费，记录可排查的告警。普通重启沿用代次。恢复 Kafka 快照时由切换流程显式换代，即使 topic ID 相同。
2. 当前尝试和 `STEP_DISPATCHED` Outbox 同事务入库。Outbox 在发送时携带已保存的 `stream_epoch`，常规重试沿用原 topic、代次、`event_id`、`event_key`。
3. 新监听端校验订阅身份和消息代次。新判读消息缺少、错用或重复携带代次时进入拒绝路径。其他消费者继续使用固定默认代次。Inbox 保留两条业务唯一键，位置唯一键按 `(consumer_code, stream_epoch, topic_name, partition_no, offset_no)` 生效。
4. 已持久化的同一事件重复投递时复用原 Inbox 决策。同一代次同一位置对应不同事件时拒绝。旧代次残留消息不得启动新代次下的尝试。

### 5.2 领取、心跳、失败和重派

| 条件 | 事务内的处理 |
|---|---|
| 派发 | 尝试为 `CREATED`，写 `claim_deadline_time = 派发时间 + claim-timeout`，执行租约和执行截止时间留空。 |
| 有效领取 | 锁定任务和当前尝试，核对任务、步骤、执行 ID、令牌、`CREATED` 和领取期限，原子写 `RUNNING`、`started_time`、执行租约和总截止时间。到达截止时刻即失效。 |
| 运行中 | 心跳只为当前有效尝试续租，租约不得超过执行截止时间。结果提交仍校验运行状态、执行身份和时间边界。 |
| 已确认的派发失败 | Outbox 永久失败或 Inbox 确认拒绝时，用可信 Outbox 记录核对事件、步骤和执行 ID，只结束匹配的当前 `CREATED` 尝试。持久化后才确认已处理拒绝。短暂达梦异常按既有重试流程处理。无法安全关联时进入隔离或死信，由领取超时收敛。 |
| 领取超时 | 当前 `CREATED` 尝试按「等待领取超时」结束，依重试预算恢复。迟到消息不能领取此尝试。 |
| 运行超时、失效与取消 | 当前 `RUNNING` 尝试按执行截止或租约分别收敛。已有取消请求优先处理。晚到心跳、结果和失败回报不能覆盖取消、成功或新尝试。 |

同一次尝试的传输重投沿用事件身份。任务层重派先封闭旧尝试，再生成新执行 ID 和新事件。可恢复失败沿用既有重试预算和退避。确定性的身份冲突进入派发失败，避免继续等待相同故障。日志关联 `taskId`、`executionId`、`eventId`、`stream_epoch`，有 Kafka 位置时记录 topic、分区和 offset。

### 5.3 界面

`PENDING` 显示「排队中」。`RUNNING` 显示当前阶段。失败时沿用异常状态，详情按后端原因显示「派发失败」「等待领取超时」「执行超时」或「任务执行权已失效」。只有本轮结果到账后才更新结论和报告入口。既有跳转、图标、操作按钮和当前阶段显示规则继续适用。

### 5.4 切换与回退

1. 停止旧链路新接单，记录任务、尝试、Outbox 和 Inbox 的在途清单。等待已执行或已接收的记录完成，无法排空的逐条核对。终态直接保留。要重新派发的任务先封闭旧尝试，再以内置恢复流程派发新尝试。
2. 备份相关库表和配置，应用增量 DDL，登记新代次、创建独立 topic，切换生产者和消费者。先跑隔离环境和一个实际批次，再打开入口。无证据证明完成的记录须留在在途清单并落实处理结果。
3. 后续换代同样先冻结和盘点。只在能确认事件未被 Inbox 接受时，由受控补投沿用原事件身份并显式指定新代次；普通 Outbox 重试不改目标。已被 Inbox 接受的事件核对本地处理状态，不能静默跳过或当作新事件补投。
4. 打开入口前失败时维持暂停，按演练过的 DDL/应用回退方案处理。打开后先冻结并核对新代次已提交的任务，再决定回退或修复，避免两条执行链路同时处理。保留历史数据和事件证据。

## 6. 验证方案

后端仓库根目录执行，期望 `BUILD SUCCESS`、目标用例实际执行且零失败。必须逐类检查 Surefire 报告，缺少契约测试不能计为通过。

```powershell
mvn -o -pl flight-platform-app -am compile
mvn -o -pl flight-platform-app -am test '-Dtest=TaskStateServiceTest,TaskStatusMapperTest,EventInboxMapperTest,InboxJudgementConcurrencyTest,TaskDispatchEpochContractTest' '-Dsurefire.failIfNoSpecifiedTests=false' '-Dspring.data.redis.port=6379'
mvn -o -pl flight-platform-app -am test '-Dtest=ErrorCodeCatalogTest,KafkaContractTest,BusinessPermissionContractTest' '-Dsurefire.failIfNoSpecifiedTests=false' '-Dspring.data.redis.port=6379'
```

当前检出未搜到最后一条命令列出的三个标准测试类。实施前核对分支与历史，落实对应契约测试入口并验证实际执行。

前端仓库根目录执行。期望改动文件零 lint 错误、构建退出码为 `0`。全仓存量错误以基线区分。

```powershell
npm run lint
npm run build
```

集成验收使用真实达梦、隔离 Kafka 和非 admin 判读账号。实现后在任务运行说明提供可执行的建测试代次、派发、故障注入和达梦取证命令。实测至少记录以下结果。

| 场景 | 期望证据 |
|---|---|
| 跨代次复用 offset `29`、`30`、`31` | 逐条关联 Outbox、Kafka、Inbox 和任务尝试，三条新事件各处理一次。 |
| 同代次冲突、重复投递、身份缺失 | 冲突和无效代次不会触发业务执行。有效重复事件只执行一次，当前任务显示派发失败或由领取超时收敛。 |
| 领取期限、运行时限、续租、迟到事件 | 真实库中 `CREATED` 无执行租约。领取后才写运行期限。三个失败场景分类正确，晚到事件不改任务状态。 |
| 进程重启、Kafka 换代和回退演练 | 普通重启沿用代次。换代后能处理新事件。旧消息和旧尝试不会被误领。带报告批次核对判读结果和报告入口。 |
| 同文件重跑、同批一项失败 | 实际界面使用本轮任务，当前阶段与异常原因正确，原按钮可用（人工眼验）。 |

## 7. 风险

| 风险 | 处置 |
|---|---|
| 共享唯一索引切换期间丢失冲突保护 | 暂停共享 Inbox 的写入窗口，先建立并校验新索引，再撤下旧索引。恢复前覆盖其他消费者的默认代次。 |
| 错误回报、恢复扫描和领取并发 | 复用任务行锁，回写核对任务、步骤、当前尝试和状态，测试两种事件先后顺序。 |
| 集群或 topic 身份发生变化、同身份快照恢复 | 平台校验已登记环境身份。恢复规程强制换代并复核在途清单。 |
| 前端在途改动或契约测试缺口 | 开工前核对工作区占用及测试入口。冲突文件由对应任务先收口或协调排期，缺失的测试报告在 §9 记录。 |

## 8. 待澄清项

D1、D2 已确认。本地环境已完成切换与验收。生产环境切换和回退演练按各环境的部署窗口执行。

## 9. 实施后差异

- 判读派发信封单独采用版本 `2`，消息头携带 `stream_epoch`。发送和消费前校验已登记的 Kafka 身份，验证结果短暂缓存。Outbox 入库只要求代次已经配置，避免在任务事务中等待 broker。
- 增量 DDL 在真实达梦临时表验证了默认值、新旧索引切换和冲突行为。真实 Kafka 临时 topic 验证了分区 offset 29、30、31 跨代次复用。两类存储冒烟与应用四段联调分别留证。
- 经隔离检出恢复历史标准测试入口，改动前后均为 13 项、4 失败、1 错误，失败用例相同。权限基线、迁移脚本、报告示例资源与旧测试不一致，错误码总表也有存量漂移。改动前后生成的错误码表只增加本次两项代码，已同步登记。
- 定向后端回归 29 项通过。全量测试为应用模块 140 项、框架模块 11 项通过。前端定向 lint、构建和错误提示断言通过。
- 2026-12-07，本地 `localhost:5237 / FLIGHT` 已完成备份、增量 DDL 和 Kafka 新代次切换，`selectProcessCandidates` 查询正常。
- 2026-12-08，用户实测确认通过。达梦只读对账显示当前代次 `local-20261207-01` 的 30 条派发对应 `Outbox=PUBLISHED`、`Inbox=COMPLETED`、`尝试=SUCCEEDED`、`任务=COMPLETED`。生产环境回退演练、用户实测所用账号类型和逐项报告验收没有复核记录。
- 增量脚本、环境变量和操作顺序见 [切换与核验说明](./cutover.md)。
