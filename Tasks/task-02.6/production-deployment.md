# task-02.6 生产环境部署手册

适用于判读消息代次隔离与领取超时治理版本的首次生产部署，以及已有环境的升级切换。执行前准备后端发布包、同版本达梦脚本、目标 Kafka 客户端、生产服务配置权限及非 admin 判读验收账号。

## 现场操作示例

本例使用生产后端配置的 `bootstrap-servers: localhost:29092`，派发代次使用 `local-20261207-01`。如果生产后端在容器中，`localhost` 指容器自身。从运维机查询时应使用该机器可达的同一生产 Kafka 地址。此前的分区分配日志若来自同一生产实例，可以直接查询日志中已有的 Topic。

### A. 打开生产运维 PowerShell

在能访问生产 Kafka 的 Windows 主机登录后，进入 Kafka 客户端目录。以下安装路径按现场实际修改。

~~~powershell
Set-Location 'D:\kafka\bin\windows'
Test-Path .\kafka-topics.bat
Test-Path .\kafka-cluster.bat
Test-NetConnection -ComputerName localhost -Port 29092
~~~

前两条检查应返回 `True`，端口探测应显示 `TcpTestSucceeded : True`。端口探测通过后，用下面的 Kafka 命令验证协议和认证。如果端口不通，先核对当前机器、Kafka 监听端口和容器端口映射。

### B. 查询现有 Topic 和身份

在同一个 PowerShell 窗口逐条执行。变量赋值成功会直接回到提示符，查询命令才会输出结果。

~~~powershell
$broker = 'localhost:29092'
$epoch = 'local-20261207-01'
$topic = "fp.task.dispatch.$epoch"
$dlt = "$topic.dlt"

.\kafka-cluster.bat cluster-id --bootstrap-server $broker
.\kafka-topics.bat --bootstrap-server $broker --describe --topic $topic
.\kafka-topics.bat --bootstrap-server $broker --describe --topic $dlt
~~~

- 第一条查询返回 `Cluster ID: ...`，复制冒号后面的 ID。
- 第二条查询首行应显示 `Topic: fp.task.dispatch.local-20261207-01`、`TopicId: ...` 和 `PartitionCount: ...`。复制派发 Topic 的 `TopicId`。
- 第三条应显示 `fp.task.dispatch.local-20261207-01.dlt`，且分区数与派发 Topic 一致。
- 如果明确返回 Topic 不存在，按下文第 2 节创建缺失的 Topic，再执行查询。认证失败或查询超时时，先核对生产客户端认证配置、broker 访问地址和 Kafka 返回的 broker 地址是否可达。

### C. 修改生产后端配置

打开生产 Java 服务实际加载的 YAML，核对启动参数和启用的 Spring profile。在现有的 `flight:`、`judgement:` 节点下合并以下内容。把两个中文占位值替换为 B 步现场查询结果。采用环境变量的部署由第 3 节配置服务进程。

~~~yaml
flight:
  judgement:
    dispatch-stream:
      epoch: 'local-20261207-01'
      cluster-id: '填写生产 Kafka 返回的 Cluster ID'
      topic-id: '填写派发 Topic 返回的 TopicId'
~~~

旧库升级先完成第 1 节的停流、备份和 DDL 核验。所有生产后端实例配置一致后，通过现场原有的服务管理方式重启。若同时使用 YAML 和环境变量，核对实际生效值，避免两处配置指向不同代次。

### D. 查看本次启动日志并提交新任务

在生产服务器执行下列命令，把示例日志路径换成 Java 服务实际输出位置。

~~~powershell
Select-String -Path 'D:\logs\backend.log' -Pattern 'flight-judgement-task|判读派发 Kafka|判读 Kafka 集群' |
  Select-Object -Last 40
~~~

预期本次启动的 `partitions assigned` 包含 `fp.task.dispatch.local-20261207-01-0` 等分区。随后用非 admin 账号新提交一条判读，记下任务 ID，按第 4 节验收。分区分配确认消费者已连接并获得分区，实际投递和领取以新任务的四段结果为准。

| 现场现象 | 下一步 |
|---|---|
| 出现 `unconfigured` 或“代次尚未配置” | 查报错实例实际加载的 YAML 层级和 profile，或启动服务的环境变量，确认三项完整有效 |
| 出现“无法校验判读派发 Kafka 身份”或“集群或 topic 身份已变化” | 用生产后端实际连接的地址重查两个 ID，核对应用账号的认证和描述权限 |
| 任务一直排队 | 用第 4 节 SQL 查新任务。有 Outbox 但未发布时查发布日志。已发布但无 Inbox 时查消费和写库。Inbox 已有记录但尝试仍为 `CREATED` 时查领取及 `claim_deadline_time` |

## 1. 确定部署路径

- **全新达梦库**。在应用实际连接的 schema 中按首次部署流程初始化，业务表使用发布版本的 `sql/flight-dm.sql`。其中已包含本任务的表结构。另按项目部署流程初始化基础数据和业务目录。
- **迁入旧库或升级现有库**。停止新判读提交，让能完成的任务收敛。记录未完成任务、最新执行尝试及对应 Outbox、Inbox，逐项决定保留、取消或从业务入口重派。暂停所有共享 Inbox 的实例和写入者，备份受影响的表和索引，记录旧应用版本与配置。用达梦管理工具在实际 schema 执行一次 `sql/judgement-dispatch-stream-epoch-dm.sql`。
- **迁入库已包含新结构**。先核对结构及数据。DDL 已落地时可直接进入 Kafka 代次登记。

确认 Outbox、Inbox 有 `stream_epoch`，执行尝试表有 `claim_deadline_time`，Inbox 唯一位置索引包含 `stream_epoch`。升级旧结构后，既有 Inbox 行应标为 `legacy`。达梦 DDL 回退需使用已演练的备份恢复方案。

## 2. 选定代次并预建 Kafka Topic

每次切换选一个新代次，长度为 1–64，字符可用 ASCII 字母、数字、短横线和下划线。可以采用 `prod-年月日-序号`。Kafka 为集群和 Topic 分配 ID，部署时从目标集群读取并登记。

在装有 Kafka 客户端的 PowerShell 中执行。先替换目标地址、代次、分区数和副本数。需要认证时，在客户端参数中追加 `--command-config <生产客户端配置文件>`，并按所用 Kafka 客户端的帮助核对参数。按生产规模填写分区和副本数。

~~~powershell
$broker = '<生产 Kafka bootstrap 地址>'
$epoch = 'prod-YYYYMMDD-01'
$partitions = '<生产分区数>'
$replicas = '<生产副本数>'
$topic = "fp.task.dispatch.$epoch"
$dlt = "$topic.dlt"

kafka-topics.bat --bootstrap-server $broker --create --topic $topic --partitions $partitions --replication-factor $replicas
kafka-topics.bat --bootstrap-server $broker --create --topic $dlt --partitions $partitions --replication-factor $replicas
kafka-cluster.bat cluster-id --bootstrap-server $broker
kafka-topics.bat --bootstrap-server $broker --describe --topic $topic
kafka-topics.bat --bootstrap-server $broker --describe --topic $dlt
~~~

预期两个 Topic 均可描述，且分区数一致。记录 Cluster ID 和 **派发 Topic 的 TopicId**，同时登记 bootstrap 地址、代次、Topic 名和上线时间。若 Topic 已存在，先核实是否属于同一次部署并核对身份及分区，再决定是否继续。给后端生产者、消费者和 AdminClient 配置发送、消费及描述权限。

## 3. 注入配置并启动后端

将三个环境变量写入后端服务的持久部署配置，供所有使用同一套生产判读链路的实例读取。

| 环境变量 | 填写值 |
|---|---|
| `FLIGHT_JUDGEMENT_DISPATCH_EPOCH` | 第 2 步选定的代次 |
| `FLIGHT_JUDGEMENT_DISPATCH_CLUSTER_ID` | `kafka-cluster` 返回的 Cluster ID |
| `FLIGHT_JUDGEMENT_DISPATCH_TOPIC_ID` | 派发 Topic 的 TopicId |

核对后端 Kafka bootstrap 地址、达梦连接及 schema，确认各实例读取的是生产服务配置。部署并启动新版本，检查后端可访问、判读消费者订阅新 Topic 且获得分区。后端用 AdminClient 核对集群与 Topic 身份。服务启动成功后，继续完成端到端验收。

## 4. 小批验收并开放入口

保持普通判读入口停流，用非 admin 验收账号从正常业务入口提交一小批规则判读。权限刚调整时，重新登录后再测。记录任务 ID、执行尝试 ID、事件 ID、分区和 offset。用下列只读查询对同一事件取证。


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

验收时添加 Kafka 客户端认证参数 `--consumer.config <生产客户端配置文件>`（需要认证时）。按以下预期核对并保存证据。

| 环节 | 通过条件 |
|---|---|
| Outbox 落库 | `event_key` 对应本次执行尝试，`stream_epoch`、`topic_name` 与部署一致，最终为 `PUBLISHED` |
| Kafka 投递 | 用 Inbox 记录的分区及 offset 读取一条消息，确认事件身份与 Outbox 一致，消息版本为 `2`，且有当前代次的 `stream_epoch` 头 |
| Inbox 落库 | 同一事件由 `JUDGEMENT_TASK_WORKER` 接收，代次及位置与 Kafka 一致，最终为 `COMPLETED` |
| Handler 执行 | 测试任务只有一次有效领取，尝试为 `SUCCEEDED`，任务为 `COMPLETED` |

在客户端打开判读任务详情核对结果。验收通过后开放入口，保留上线配置登记、查询结果和任务记录。领取超时、Kafka 恢复与代次隔离的故障演练在隔离环境完成。

## 5. 处理故障和回退

- **身份不匹配或查询失败**。保持停流，重新从后端实际使用的 bootstrap 地址查询集群与 Topic ID。检查是否误用了 `.dlt` 的 ID、Topic 被重建，或 AdminClient 缺少认证和描述权限。
- **开放入口前发现异常**。保留日志、Kafka 身份和表状态，按备份方案回退应用和配置。恢复旧索引前检查新旧记录在旧唯一键下是否冲突。
- **开放入口后发现异常**。停止新旧链路的提交和处理，对账已经接受的任务、最新尝试、消息及结果，再决定向前修复或恢复旧版本。补投前先查旧 Inbox，已接收的按实际状态处理。需要重新执行时，从业务入口发起新的执行尝试。
- **日常重启**沿用现有配置。**Kafka 重建、切换或快照恢复**时重新停流并登记新代次。快照恢复可能保留原 ID，因此仍需换代。历史结果和报告按既有记录保留。

相关资料见 [切换与核验](./cutover.md) 和 [任务规格](./spec.md)。
