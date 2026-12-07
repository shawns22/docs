# task-02.6 判读派发切换与核验

## 停流和切换

1. 停止新判读提交，记录旧判读派发的在途任务、最新尝试、Outbox 和 Inbox。先让能够完成的任务收敛。无法收敛的逐项决定取消或从业务入口重派，保留任务历史。切换期间暂停所有使用共享 Inbox 的实例和写入者。
2. 备份受影响表及索引，使用达梦管理工具在应用实际 schema 执行 `sql/judgement-dispatch-stream-epoch-dm.sql`。上线前核对旧索引已被包含 `stream_epoch` 的新索引替换，Inbox 既有行的代次为 `legacy`。达梦 DDL 切换需要独立备份和回退演练。
3. 为每次切换选取新的代次，采用 1–64 位 ASCII 字母、数字、短横线或下划线。预建 `fp.task.dispatch.<代次>` 及同分区数的 `.dlt`。记录 Kafka 实际集群 ID 和派发 topic ID，并给生产者、消费者及 AdminClient 配置发送、消费和描述所需权限。
4. 配置后端环境变量 `FLIGHT_JUDGEMENT_DISPATCH_EPOCH`、`FLIGHT_JUDGEMENT_DISPATCH_CLUSTER_ID`、`FLIGHT_JUDGEMENT_DISPATCH_TOPIC_ID`，启动新版本。消息版本为 `2`，必带 `stream_epoch` 头。其他消息继续使用原契约。完成规则判读小批量试运行与四段验收后再开放入口。
5. Kafka 重建、切换或快照恢复时重新走上述停流和代次登记步骤。普通应用重启复用当前配置。补投前核对旧 Inbox 接受记录和任务最新尝试。已入 Inbox 的记录按实际处理状态对账。新执行尝试使用新的事件身份。

在匹配环境的 Kafka 客户端执行下列命令。生产分区数和副本数按部署参数填写。

```powershell
$broker = '<Kafka bootstrap 地址>'
$topic = 'fp.task.dispatch.<新代次>'
kafka-topics.bat --bootstrap-server $broker --create --topic $topic --partitions 6 --replication-factor 1
kafka-topics.bat --bootstrap-server $broker --create --topic "$topic.dlt" --partitions 6 --replication-factor 1
kafka-cluster.bat cluster-id --bootstrap-server $broker
kafka-topics.bat --bootstrap-server $broker --describe --topic $topic
```

期望取得与配置一致的 Cluster ID、TopicId 和分区数。新版本只有在 broker 身份匹配时才投递和接纳判读消息。TopicId 校验无法检测同身份的 Kafka 快照恢复，运维恢复流程负责强制换代。

## 四段取证

使用隔离的验收环境和非 admin 判读账号创建测试任务。以下为达梦只读查询，将 `<任务 ID>`、`<执行尝试 ID>` 和 `<事件 ID>` 替换为该测试任务对应值。

```sql
SELECT task_id, status, current_phase, status_reason_code, status_message
FROM fp_judgement_task WHERE task_id = <任务 ID>;

SELECT attempt_id, attempt_no, status, created_time, claim_deadline_time, started_time,
       lease_expire_time, execution_deadline_time, error_code
FROM fp_task_execution_attempt WHERE task_id = <任务 ID> ORDER BY attempt_id;

SELECT event_id, event_key, stream_epoch, topic_name, status, publish_attempts
FROM fp_event_outbox WHERE event_key = 'STEP_DISPATCHED:<执行尝试 ID>';

SELECT event_id, stream_epoch, topic_name, partition_no, offset_no, status, process_attempts
FROM fp_event_inbox WHERE consumer_code = 'JUDGEMENT_TASK_WORKER' AND event_id = '<事件 ID>';
```

使用 Kafka 客户端对上述 Inbox 行对应的分区和 offset 做只读采样。

```powershell
kafka-console-consumer.bat --bootstrap-server $broker --topic $topic --partition <分区> --offset <offset> --max-messages 1 --timeout-ms 10000 --property print.key=true --property print.headers=true
```

期望同一事件在 Outbox 为已发布，Kafka 内容及头与 Outbox 一致，Inbox 最终为 `COMPLETED`，任务尝试只有一次有效领取。暂停测试监听器验证 `CREATED` 记录仅有领取期限，恢复后验证运行时间从 `started_time` 开始。真实事故的分区和 offset 碰撞可用两组独立 topic/代次各写入 32 条测试消息复现，再用 Mapper 回归核对同 topic 名条件下的索引隔离。

## 回退

开放新入口前发现异常，保持停流，保留新日志和表状态，按备份回退应用和配置。回退共享索引前，核对新旧行在旧唯一键下无冲突，再恢复旧索引及应用版本。若新入口已经运行，先停止新旧两条链路、对账已接受任务和结果，再决定向前修复或恢复旧版本。历史结果和报告不随派发链路切换重新计算。
