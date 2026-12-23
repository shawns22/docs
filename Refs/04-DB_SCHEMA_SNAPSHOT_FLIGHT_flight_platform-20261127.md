# 达梦 DM8 `FLIGHT` schema 与 ClickHouse `flight_platform` 数据库 表结构快照

> **只读快照**：以下内容均通过 **只读查询** 获取，**未做任何写入、DDL 或数据变更**。
> - 达梦：仅连本机 `localhost:5237`，schema=`FLIGHT`，查询 `user_tab_columns` / `user_col_comments` / `user_tab_comments`
> - ClickHouse：仅连本机 `localhost:8123`，database=`flight_platform`，查询 `system.tables` / `system.columns`
> - 涉及远端 `192.168.2.201` 的操作：**未触碰**（决策 D17，连只读探测都不做）
> - 已过滤 `AI_` 开头的表。

---

## 1. 达梦 DM8 · `FLIGHT` schema

> 连接：`jdbc:dm://localhost:5237`，`conn.setSchema("FLIGHT")`，用户 `SYSDBA`

### 表 1：##HISTOGRAMS_TABLE（表注释：(无)）

共 8 个字段

| COLUMN_NAME | DATA_TYPE | DATA_LENGTH | DATA_PRECISION | DATA_SCALE | NULLABLE | DATA_DEFAULT | COLUMN_COMMENT |
|-------------|-----------|-------------|----------------|------------|----------|--------------|----------------|
| OWNER | VARCHAR | 128 | null | 0 | Y | null | null |
| TABLE_NAME | VARCHAR | 128 | null | 0 | Y | null | null |
| COLUMN_NAME | VARCHAR | 128 | null | 0 | Y | null | null |
| HISTOGRAM | VARCHAR | 15 | null | 0 | Y | null | null |
| ENDPOINT_VALUE | VARCHAR | 128 | null | 0 | Y | null | null |
| ENDPOINT_HEIGHT | BIGINT | 8 | null | 0 | Y | null | null |
| ENDPOINT_KEYHEIGHT | BIGINT | 8 | null | 0 | Y | null | null |
| ENDPOINT_DISTINCT | BIGINT | 8 | null | 0 | Y | null | null |

---

### 表 2：AIR_PLANE（表注释：(无)）

共 7 个字段

| COLUMN_NAME | DATA_TYPE | DATA_LENGTH | DATA_PRECISION | DATA_SCALE | NULLABLE | DATA_DEFAULT | COLUMN_COMMENT |
|-------------|-----------|-------------|----------------|------------|----------|--------------|----------------|
| ID | BIGINT | 8 | null | 0 | N | null | null |
| AIR_CODE | VARCHAR | 64 | null | 0 | N | null | null |
| AIR_NAME | VARCHAR | 128 | null | 0 | N | null | null |
| CURRENT_VERSION_ID | BIGINT | 8 | null | 0 | Y | null | null |
| DESCRIPTION | VARCHAR | 500 | null | 0 | Y | null | null |
| CREATED_AT | TIMESTAMP | 8 | null | 6 | N | CURRENT_TIMESTAMP | null |
| UPDATED_AT | TIMESTAMP | 8 | null | 6 | N | CURRENT_TIMESTAMP | null |

---

### 表 3：FP_CONDITION_ARGUMENT（表注释：条件节点实参表）

共 6 个字段

| COLUMN_NAME | DATA_TYPE | DATA_LENGTH | DATA_PRECISION | DATA_SCALE | NULLABLE | DATA_DEFAULT | COLUMN_COMMENT |
|-------------|-----------|-------------|----------------|------------|----------|--------------|----------------|
| ARGUMENT_ID | BIGINT | 8 | null | 0 | N | null | 实参ID |
| CONDITION_NODE_ID | BIGINT | 8 | null | 0 | N | null | 所属条件节点ID |
| ARGUMENT_CODE | VARCHAR | 64 | null | 0 | N | null | 参数编码 |
| ARGUMENT_ORDER | INT | 4 | null | 0 | N | null | 参数顺序 |
| VALUE_TYPE | VARCHAR | 16 | null | 0 | N | null | 值类型 |
| ARGUMENT_VALUE | VARCHAR | 2000 | null | 0 | N | null | 参数值 |

---

### 表 4：FP_CONDITION_VARIABLE_REF（表注释：条件节点变量引用表）

共 10 个字段

| COLUMN_NAME | DATA_TYPE | DATA_LENGTH | DATA_PRECISION | DATA_SCALE | NULLABLE | DATA_DEFAULT | COLUMN_COMMENT |
|-------------|-----------|-------------|----------------|------------|----------|--------------|----------------|
| REF_ID | BIGINT | 8 | null | 0 | N | null | 变量引用ID |
| PARENT_REF_ID | BIGINT | 8 | null | 0 | Y | null | 同一条件中的父引用实例ID，空值表示独立根 |
| CONDITION_NODE_ID | BIGINT | 8 | null | 0 | N | null | 所属条件节点ID |
| VARIABLE_ALIAS | VARCHAR | 64 | null | 0 | N | null | 变量别名 |
| FIELD_ID | BIGINT | 8 | null | 0 | N | null | null |
| REFERENCE_TYPE | VARCHAR | 24 | null | 0 | N | null | 引用类型 |
| SORT_NO | INT | 4 | null | 0 | N | null | 排序号 |
| PARAM_NAME | VARCHAR | 200 | null | 0 | Y | null | null |
| EXPECTED_VALUE | DOUBLE | 8 | null | 0 | N | 0. | 变量独立期望值 |
| REDUNDANCY_GROUP_ID | BIGINT | 8 | null | 0 | Y | null | 冗余组ID |

---

### 表 5：FP_ENGINE_RESULT（表注释：任务步骤结果表，记录各任务阶段产生的正式结果）

共 22 个字段

| COLUMN_NAME | DATA_TYPE | DATA_LENGTH | DATA_PRECISION | DATA_SCALE | NULLABLE | DATA_DEFAULT | COLUMN_COMMENT |
|-------------|-----------|-------------|----------------|------------|----------|--------------|----------------|
| RESULT_ID | BIGINT | 8 | null | 0 | N | null | null |
| TASK_ID | BIGINT | 8 | null | 0 | N | null | 所属判读任务ID，供任务详情直接查询 |
| ATTEMPT_ID | BIGINT | 8 | null | 0 | N | null | 产生该正式结果的阶段执行Attempt；每个阶段Attempt只保存自身结果类型 |
| RESULT_TYPE | VARCHAR | 32 | null | 0 | N | null | 产生结果的任务步骤类型： |
| JUDGEMENT_TEMPLATE_VERSION_ID | BIGINT | 8 | null | 0 | N | null | 本次任务绑定的判读模板版本ID |
| JUDGEMENT_TEMPLATE_CONTENT_HASH | VARCHAR | 64 | null | 0 | N | null | 判读模板内容Hash |
| STAGE_TEMPLATE_VERSION_ID | BIGINT | 8 | null | 0 | N | null | 本次实际使用的阶段模板版本ID |
| STAGE_TEMPLATE_CONTENT_HASH | VARCHAR | 64 | null | 0 | N | null | 阶段模板内容Hash |
| SOURCE_STAGE_RESULT_ID | BIGINT | 8 | null | 0 | Y | null | RULE_JUDGMENT精确依赖的同任务STAGE_ANALYSIS正式结果 |
| SOURCE_JUDGEMENT_RESULT_ID | BIGINT | 8 | null | 0 | Y | null | RESULT_AGGREGATION依赖规则判读结果 |
| OVERALL_CONCLUSION | VARCHAR | 16 | null | 0 | Y | null | NORMAL：判读正常 |
| RECOGNIZED_STAGE_COUNT | INT | 4 | null | 0 | N | 0 | null |
| STAGE_INTERVAL_COUNT | INT | 4 | null | 0 | N | 0 | null |
| RULE_COUNT | INT | 4 | null | 0 | N | 0 | null |
| PASS_RULE_COUNT | INT | 4 | null | 0 | N | 0 | null |
| FAIL_RULE_COUNT | INT | 4 | null | 0 | N | 0 | null |
| UNKNOWN_RULE_COUNT | INT | 4 | null | 0 | N | 0 | null |
| FAULT_COUNT | INT | 4 | null | 0 | N | 0 | null |
| PAYLOAD_SCHEMA_VERSION | VARCHAR | 64 | null | 0 | N | null | 结果JSON结构版本，例如stage-analysis/1.0或rule-judgment/1.0 |
| RESULT_PAYLOAD | TEXT | 2147483647 | null | 0 | N | null | 完整阶段树、规则执行树或者汇总结果JSON |
| CONTENT_CHECKSUM | VARCHAR | 64 | null | 0 | N | null | 对规范化result_payload计算SHA-256 |
| CREATED_TIME | TIMESTAMP | 8 | null | 6 | N | null | null |

---

### 表 6：FP_EVENT_INBOX（表注释：事件本地收件箱/消费幂等表 (Inbox Pattern)）

共 29 个字段

| COLUMN_NAME | DATA_TYPE | DATA_LENGTH | DATA_PRECISION | DATA_SCALE | NULLABLE | DATA_DEFAULT | COLUMN_COMMENT |
|-------------|-----------|-------------|----------------|------------|----------|--------------|----------------|
| CONSUMER_CODE | VARCHAR | 100 | null | 0 | N | null | 消费者编码（同一个事件可以被不同消费者分别处理） |
| EVENT_ID | VARCHAR | 64 | null | 0 | N | null | 消息中的event_id |
| EVENT_KEY | VARCHAR | 200 | null | 0 | N | null | 消息中的业务事件唯一键 |
| EVENT_TYPE | VARCHAR | 64 | null | 0 | N | null | 事件类型编码 |
| EVENT_VERSION | VARCHAR | 16 | null | 0 | Y | null | 事件协议版本 |
| PRODUCER | VARCHAR | 100 | null | 0 | Y | null | 事件生产者标识 |
| TOPIC_NAME | VARCHAR | 200 | null | 0 | Y | null | 来源Kafka Topic名称 |
| PARTITION_NO | INT | 4 | null | 0 | Y | null | 来源Kafka分区号 |
| OFFSET_NO | BIGINT | 8 | null | 0 | Y | null | 来源Kafka消息位点 |
| MESSAGE_KEY | VARCHAR | 512 | null | 0 | Y | null | Kafka消息键，用于保证同一业务对象串行处理；为空时按分区顺序处理 |
| TRACE_ID | VARCHAR | 64 | null | 0 | Y | null | 调用链标识，取自消息信封或Kafka头，用于串联 HTTP → Outbox → Kafka → Inbox → Worker |
| HEADERS_JSON | CLOB | 2147483647 | null | 0 | Y | null | 原始Kafka消息头JSON，消息头值使用Base64编码 |
| EVENT_JSON | CLOB | 2147483647 | null | 0 | Y | null | 原始完整事件信封JSON |
| STATUS | VARCHAR | 32 | null | 0 | N | 'PENDING' | 处理状态：PENDING、PROCESSING、COMPLETED、RETRY_WAIT、DLT_PENDING、DLT_PUBLISHING、FAILED |
| PROCESS_ATTEMPTS | INT | 4 | null | 0 | N | 0 | 业务处理领取次数，包含租约过期后的重新领取 |
| NEXT_PROCESS_TIME | TIMESTAMP | 8 | null | 6 | Y | null | 下次允许业务处理或DLT发布的时间 |
| CLAIMED_BY | VARCHAR | 200 | null | 0 | Y | null | 当前租约持有实例标识 |
| CLAIM_TOKEN | VARCHAR | 64 | null | 0 | Y | null | 当前领取令牌，用于防止旧Worker回写状态 |
| CLAIM_EXPIRE_TIME | TIMESTAMP | 8 | null | 6 | Y | null | 当前处理或DLT发布租约到期时间 |
| LAST_HEARTBEAT_TIME | TIMESTAMP | 8 | null | 6 | Y | null | 当前租约最近一次续租时间 |
| AGGREGATE_TYPE | VARCHAR | 64 | null | 0 | Y | null | 业务处理结果对应的聚合类型 |
| AGGREGATE_ID | VARCHAR | 128 | null | 0 | Y | null | 业务处理结果对应的聚合标识 |
| LAST_ERROR_CODE | VARCHAR | 64 | null | 0 | Y | null | 最近一次业务处理或DLT发布失败代码 |
| LAST_ERROR_MESSAGE | VARCHAR | 2000 | null | 0 | Y | null | 最近一次业务处理或DLT发布失败摘要 |
| DLT_ATTEMPTS | INT | 4 | null | 0 | N | 0 | 死信消息发布领取次数 |
| RECEIVED_AT | TIMESTAMP | 8 | null | 6 | N | CURRENT_TIMESTAMP | 事件可靠写入Inbox的时间 |
| UPDATED_AT | TIMESTAMP | 8 | null | 6 | N | CURRENT_TIMESTAMP | Inbox记录最近更新时间 |
| PROCESSED_AT | TIMESTAMP | 8 | null | 6 | Y | null | 消费业务事务提交时间 |
| DEAD_LETTERED_AT | TIMESTAMP | 8 | null | 6 | Y | null | 原消息成功发布到DLT并进入FAILED终态的时间 |

---

### 表 7：FP_EVENT_OUTBOX（表注释：事件本地发件箱表 (Outbox Pattern)）

共 21 个字段

| COLUMN_NAME | DATA_TYPE | DATA_LENGTH | DATA_PRECISION | DATA_SCALE | NULLABLE | DATA_DEFAULT | COLUMN_COMMENT |
|-------------|-----------|-------------|----------------|------------|----------|--------------|----------------|
| EVENT_ID | VARCHAR | 64 | null | 0 | N | null | 全局事件ID，建议使用UUID或ULID字符串 |
| EVENT_KEY | VARCHAR | 200 | null | 0 | N | null | 业务事件唯一键，防止同一业务事件生成多个event_id |
| EVENT_TYPE | VARCHAR | 64 | null | 0 | N | null | 事件类型 |
| AGGREGATE_TYPE | VARCHAR | 64 | null | 0 | N | null | 事件所属业务对象 |
| AGGREGATE_ID | VARCHAR | 128 | null | 0 | N | null | null |
| TOPIC_NAME | VARCHAR | 200 | null | 0 | N | null | Kafka目标Topic |
| PARTITION_KEY | VARCHAR | 128 | null | 0 | N | null | Kafka分区键 |
| PAYLOAD_JSON | TEXT | 2147483647 | null | 0 | N | null | 事件业务载荷 |
| TRACE_ID | VARCHAR | 64 | null | 0 | Y | null | 调用链标识 |
| OCCURRED_TIME | TIMESTAMP | 8 | null | 6 | N | null | 业务事件实际发生时间 |
| STATUS | VARCHAR | 20 | null | 0 | N | null | PENDING：等待发布 |
| PUBLISH_ATTEMPTS | INT | 4 | null | 0 | N | 0 | 已经尝试发送的次数 |
| NEXT_PUBLISH_TIME | TIMESTAMP | 8 | null | 6 | Y | null | 下一次允许发送的时间 |
| CLAIMED_BY | VARCHAR | 128 | null | 0 | Y | null | 当前领取该事件的应用实例 |
| CLAIM_TOKEN | VARCHAR | 64 | null | 0 | Y | null | 本次领取令牌 |
| CLAIM_EXPIRE_TIME | TIMESTAMP | 8 | null | 6 | Y | null | 领取租约到期时间 |
| LAST_ERROR_CODE | VARCHAR | 64 | null | 0 | Y | null | null |
| LAST_ERROR_MESSAGE | VARCHAR | 2000 | null | 0 | Y | null | null |
| CREATED_AT | TIMESTAMP | 8 | null | 6 | N | null | null |
| UPDATED_AT | TIMESTAMP | 8 | null | 6 | N | null | null |
| PUBLISHED_AT | TIMESTAMP | 8 | null | 6 | Y | null | null |

---

### 表 8：FP_FAULT_RECORD（表注释：故障记录表）

共 26 个字段

| COLUMN_NAME | DATA_TYPE | DATA_LENGTH | DATA_PRECISION | DATA_SCALE | NULLABLE | DATA_DEFAULT | COLUMN_COMMENT |
|-------------|-----------|-------------|----------------|------------|----------|--------------|----------------|
| FAULT_ID | BIGINT | 8 | null | 0 | N | null | null |
| RESULT_ID | BIGINT | 8 | null | 0 | N | null | null |
| FAULT_NO | INT | 4 | null | 0 | N | null | 在同一个结果内从1开始 |
| SOURCE_RESULT_NODE_ID | VARCHAR | 64 | null | 0 | N | null | 对应result_payload中的resultNodeId |
| TEMPLATE_RULE_ID | BIGINT | 8 | null | 0 | N | null | 故障所属模板规则ID |
| TEMPLATE_NODE_ID | BIGINT | 8 | null | 0 | Y | null | 直接产生故障的Condition节点ID（规则级故障允许为空） |
| TEMPLATE_STAGE_ID | BIGINT | 8 | null | 0 | N | null | 故障对应的阶段ID |
| LOGICAL_RULE_KEY | VARCHAR | 64 | null | 0 | Y | null | 跨模板版本追踪使用 |
| LOGICAL_NODE_KEY | VARCHAR | 64 | null | 0 | Y | null | 跨模板版本追踪使用 |
| LOGICAL_STAGE_KEY | VARCHAR | 64 | null | 0 | Y | null | 跨模板版本追踪使用 |
| RULE_CODE_SNAPSHOT | VARCHAR | 64 | null | 0 | N | null | 规则编码快照 |
| RULE_NAME_SNAPSHOT | VARCHAR | 200 | null | 0 | N | null | 规则名称快照 |
| STAGE_CODE_SNAPSHOT | VARCHAR | 64 | null | 0 | N | null | 阶段编码快照 |
| STAGE_NAME_SNAPSHOT | VARCHAR | 200 | null | 0 | N | null | 阶段名称快照 |
| FAULT_CODE | VARCHAR | 64 | null | 0 | N | null | null |
| FAULT_NAME | VARCHAR | 200 | null | 0 | N | null | null |
| SEVERITY | VARCHAR | 16 | null | 0 | N | null | INFO / WARNING / MINOR / MAJOR / CRITICAL |
| CONCLUSION | VARCHAR | 16 | null | 0 | N | null | 故障记录只允许 FAIL 或 UNKNOWN |
| FAULT_DESCRIPTION | VARCHAR | 2000 | null | 0 | Y | null | null |
| VARIABLE_REFS_JSON | TEXT | 2147483647 | null | 0 | Y | null | Condition所使用的变量快照 |
| FIRST_START_MILLIS | BIGINT | 8 | null | 0 | Y | null | null |
| LAST_END_MILLIS | BIGINT | 8 | null | 0 | Y | null | null |
| INTERVAL_COUNT | INT | 4 | null | 0 | N | 0 | null |
| INTERVALS_JSON | TEXT | 2147483647 | null | 0 | N | null | 完整故障时间区间JSON |
| METRICS_JSON | TEXT | 2147483647 | null | 0 | Y | null | max/min/avg/jump/time等关键字指标JSON |
| CREATED_TIME | TIMESTAMP | 8 | null | 6 | N | null | null |

---

### 表 9：FP_FLIGHT_DATA（表注释：外部飞参数据本地登记表）

共 21 个字段

| COLUMN_NAME | DATA_TYPE | DATA_LENGTH | DATA_PRECISION | DATA_SCALE | NULLABLE | DATA_DEFAULT | COLUMN_COMMENT |
|-------------|-----------|-------------|----------------|------------|----------|--------------|----------------|
| FLIGHT_DATA_ID | BIGINT | 8 | null | 0 | N | null | 本地飞参数据登记主键ID |
| EXTERNAL_DATA_ID | VARCHAR | 64 | null | 0 | N | null | DATA_INFO.data_id，外部稳定标识 |
| DATA_NAME | VARCHAR | 500 | null | 0 | N | null | 外部飞参数据文件名称 |
| PLANE_TYPE_CODE | VARCHAR | 64 | null | 0 | Y | null | 机型编码 |
| PLANE_CODE | VARCHAR | 64 | null | 0 | Y | null | 机号 |
| ICD_VERSION | VARCHAR | 200 | null | 0 | N | null | 外部ICD版本，对应DATA_INFO.icd_version和FP_ICD_RULE.rule_name |
| FP_ICD_VERSION_ID | BIGINT | 8 | null | 0 | Y | null | 按机型和外部规则名称唯一匹配的本地ICD版本ID |
| ICD_RULE_NAME | VARCHAR | 500 | null | 0 | Y | null | 外部ICD规则名称 |
| RECORD_ID | VARCHAR | 64 | null | 0 | Y | null | 外部试飞记录ID |
| RECORD_NAME | VARCHAR | 500 | null | 0 | Y | null | 外部试飞记录名称 |
| EXTERNAL_DATA_TYPE | SMALLINT | 2 | null | 0 | Y | null | 外部数据类型 |
| RECORD_START_TIME | VARCHAR | 100 | null | 0 | Y | null | 试飞记录开始时间 |
| RECORD_END_TIME | VARCHAR | 100 | null | 0 | Y | null | 试飞记录结束时间 |
| RECORD_TYPE | VARCHAR | 100 | null | 0 | Y | null | 试飞记录类型 |
| PHYSICAL_TABLE_NAME | VARCHAR | 256 | null | 0 | Y | null | 经过白名单校验的受控ClickHouse表引用 |
| PARSED_TIME | TIMESTAMP | 8 | null | 6 | N | null | 解析时间，来源于外部DATA_INFO.update_time |
| STATUS | VARCHAR | 32 | null | 0 | N | null | AVAILABLE/INVALID/INACCESSIBLE |
| STATUS_REASON_CODE | VARCHAR | 64 | null | 0 | Y | null | 当前状态原因编码 |
| STATUS_MESSAGE | VARCHAR | 1000 | null | 0 | Y | null | 当前状态或校验异常的说明 |
| CREATED_AT | TIMESTAMP | 8 | null | 6 | N | null | 本系统首次发现并登记该外部数据的时间 |
| UPDATED_AT | TIMESTAMP | 8 | null | 6 | N | null | 本地登记记录最近更新时间 |

---

### 表 10：FP_FORMULA_CONFIG（表注释：常用公式配置表）

共 7 个字段

| COLUMN_NAME | DATA_TYPE | DATA_LENGTH | DATA_PRECISION | DATA_SCALE | NULLABLE | DATA_DEFAULT | COLUMN_COMMENT |
|-------------|-----------|-------------|----------------|------------|----------|--------------|----------------|
| CONFIG_ID | BIGINT | 8 | null | 0 | N | null | 配置ID |
| USER_ID | BIGINT | 8 | null | 0 | N | null | 归属登录用户ID（sys_user.user_id，登录隔离） |
| CATEGORY_NAME | VARCHAR | 64 | null | 0 | N | '' | 分类名称（当前登录账号下的分组，同名自动归并） |
| CONFIG_NAME | VARCHAR | 100 | null | 0 | N | null | 公式名称 |
| FORMULA | CLOB | 2147483647 | null | 0 | N | null | 公式内容 |
| CREATE_TIME | TIMESTAMP | 8 | null | 6 | Y | CURRENT_TIMESTAMP | 创建时间 |
| UPDATE_TIME | TIMESTAMP | 8 | null | 6 | Y | CURRENT_TIMESTAMP | 更新时间 |

---

### 表 11：FP_FORMULA_USER（表注释：常用公式用户表）

共 4 个字段

| COLUMN_NAME | DATA_TYPE | DATA_LENGTH | DATA_PRECISION | DATA_SCALE | NULLABLE | DATA_DEFAULT | COLUMN_COMMENT |
|-------------|-----------|-------------|----------------|------------|----------|--------------|----------------|
| USER_ID | BIGINT | 8 | null | 0 | N | null | 用户ID |
| USER_NAME | VARCHAR | 50 | null | 0 | N | null | 操作人名称 |
| CREATE_TIME | TIMESTAMP | 8 | null | 6 | Y | CURRENT_TIMESTAMP | 创建时间 |
| UPDATE_TIME | TIMESTAMP | 8 | null | 6 | Y | CURRENT_TIMESTAMP | 更新时间 |

---

### 表 12：FP_GRAPH（表注释：分析图表记录表）

共 10 个字段

| COLUMN_NAME | DATA_TYPE | DATA_LENGTH | DATA_PRECISION | DATA_SCALE | NULLABLE | DATA_DEFAULT | COLUMN_COMMENT |
|-------------|-----------|-------------|----------------|------------|----------|--------------|----------------|
| GRAPH_ID | BIGINT | 8 | null | 0 | N | null | null |
| TEMPLATE_NODE_ID | BIGINT | 8 | null | 0 | N | null | 关联模板逻辑节点ID |
| SOURCE_RESULT_ID | BIGINT | 8 | null | 0 | N | null | 关联引擎分析/判读结果ID |
| SOURCE_RESULT_NODE_ID | VARCHAR | 64 | null | 0 | N | null | 来源结果节点ID |
| GRAPH_NO | INT | 4 | null | 0 | N | 1 | 图表序号 |
| FILE_ID | VARCHAR | 1024 | null | 0 | Y | null | 对象存储完整对象键 |
| STATUS | VARCHAR | 16 | null | 0 | N | 'READY' | 图形状态（READY / FAILED） |
| ERROR_CODE | VARCHAR | 64 | null | 0 | Y | null | null |
| ERROR_MESSAGE | TEXT | 2147483647 | null | 0 | Y | null | null |
| CREATED_TIME | TIMESTAMP | 8 | null | 6 | N | null | null |

---

### 表 13：FP_ICD_REDUNDANCY_GROUP（表注释：ICD余度组配置表（报文余度组 BLOCK + 变量余度组 FIELD 统一存放））

共 9 个字段

| COLUMN_NAME | DATA_TYPE | DATA_LENGTH | DATA_PRECISION | DATA_SCALE | NULLABLE | DATA_DEFAULT | COLUMN_COMMENT |
|-------------|-----------|-------------|----------------|------------|----------|--------------|----------------|
| GROUP_ID | BIGINT | 8 | null | 0 | N | null | 主键ID |
| ICD_VERSION_ID | BIGINT | 8 | null | 0 | N | null | 版本号 |
| GROUP_NAME | VARCHAR | 256 | null | 0 | N | null | 余度组名称，同一版本同一类型内唯一 |
| GROUP_TYPE | VARCHAR | 16 | null | 0 | N | 'FIELD' | 余度组类型：BLOCK=报文余度组，FIELD=变量余度组 |
| BLOCK_GROUP_ID | BIGINT | 8 | null | 0 | Y | null | FIELD组所属的报文余度组ID（BLOCK组自身为空） |
| CREATE_BY | BIGINT | 8 | null | 0 | N | null | 创建人 |
| CREATE_TIME | TIMESTAMP | 8 | null | 6 | N | null | 创建时间 |
| UPDATE_BY | BIGINT | 8 | null | 0 | Y | null | 更新人 |
| UPDATE_TIME | TIMESTAMP | 8 | null | 6 | Y | null | 更新时间 |

---

### 表 14：FP_ICD_REDUNDANCY_MEMBER（表注释：ICD冗余组成员表）

共 8 个字段

| COLUMN_NAME | DATA_TYPE | DATA_LENGTH | DATA_PRECISION | DATA_SCALE | NULLABLE | DATA_DEFAULT | COLUMN_COMMENT |
|-------------|-----------|-------------|----------------|------------|----------|--------------|----------------|
| MEMBER_ID | BIGINT | 8 | null | 0 | N | null | 成员ID |
| GROUP_ID | BIGINT | 8 | null | 0 | N | null | 所属冗余组ID |
| FIELD_ID | BIGINT | 8 | null | 0 | N | null | null |
| MEMBER_ORDER | INT | 4 | null | 0 | N | null | null |
| CREATE_BY | BIGINT | 8 | null | 0 | N | null | 创建人 |
| CREATE_TIME | TIMESTAMP | 8 | null | 6 | N | null | 创建时间 |
| UPDATE_BY | BIGINT | 8 | null | 0 | Y | null | 更新人 |
| UPDATE_TIME | TIMESTAMP | 8 | null | 6 | Y | null | 更新时间 |

---

### 表 15：FP_INGESTION_CHECKPOINT（表注释：飞参发现增量游标和多实例扫描租约）

共 10 个字段

| COLUMN_NAME | DATA_TYPE | DATA_LENGTH | DATA_PRECISION | DATA_SCALE | NULLABLE | DATA_DEFAULT | COLUMN_COMMENT |
|-------------|-----------|-------------|----------------|------------|----------|--------------|----------------|
| CHECKPOINT_ID | SMALLINT | 2 | null | 0 | N | null | 固定检查点主键，单ClickHouse数据源场景固定为1 |
| CURSOR_UPDATE_TIME | TIMESTAMP | 8 | null | 6 | N | null | 最近成功处理的DATA_INFO.update_time游标 |
| CURSOR_DATA_ID | VARCHAR | 64 | null | 0 | N | null | 相同update_time下最近成功处理的data_id，与时间组成复合游标 |
| LEASE_OWNER | VARCHAR | 128 | null | 0 | Y | null | 当前持有扫描租约的应用实例标识 |
| LEASE_TOKEN | VARCHAR | 64 | null | 0 | Y | null | 本次扫描租约的唯一令牌，续租和释放时必须匹配 |
| LEASE_EXPIRE_TIME | TIMESTAMP | 8 | null | 6 | Y | null | 扫描租约到期时间，到期后其他实例可接管 |
| LAST_SUCCESS_TIME | TIMESTAMP | 8 | null | 6 | Y | null | 最近一次数据发现任务成功完成时间 |
| LAST_ERROR_MESSAGE | VARCHAR | 2000 | null | 0 | Y | null | 最近一次数据发现任务失败信息，成功后清空 |
| CREATED_AT | TIMESTAMP | 8 | null | 6 | N | null | 检查点记录创建时间 |
| UPDATED_AT | TIMESTAMP | 8 | null | 6 | N | null | 检查点、租约或执行结果最近更新时间 |

---

### 表 16：FP_JUDGEMENT_TASK（表注释：判读任务主表）

共 36 个字段

| COLUMN_NAME | DATA_TYPE | DATA_LENGTH | DATA_PRECISION | DATA_SCALE | NULLABLE | DATA_DEFAULT | COLUMN_COMMENT |
|-------------|-----------|-------------|----------------|------------|----------|--------------|----------------|
| TASK_ID | BIGINT | 8 | null | 0 | N | null | 主键任务ID |
| TASK_NAME | VARCHAR | 200 | null | 0 | Y | null | 人工任务名称 |
| FLIGHT_DATA_ID | BIGINT | 8 | null | 0 | Y | null | 本地飞参数据登记ID |
| DATA_ID | VARCHAR | 64 | null | 0 | N | null | 外部数据ID (DATA_INFO.data_id) |
| PLANE_TYPE_CODE | VARCHAR | 64 | null | 0 | N | null | 适用机型编码 |
| JUDGEMENT_TEMPLATE_VERSION_ID | BIGINT | 8 | null | 0 | N | null | 判读模板版本ID |
| STAGE_TEMPLATE_VERSION_ID | BIGINT | 8 | null | 0 | Y | null | 任务实际使用的阶段模板版本ID |
| RECORD_ID | VARCHAR | 64 | null | 0 | Y | null | 任务创建时的试飞记录ID快照 |
| RECORD_NAME | VARCHAR | 500 | null | 0 | Y | null | 任务创建时的试飞记录名称快照 |
| EXECUTE_START_MILLIS | BIGINT | 8 | null | 0 | Y | null | 已接纳判读结果的数据开始时间毫秒值 |
| EXECUTE_END_MILLIS | BIGINT | 8 | null | 0 | Y | null | 已接纳判读结果的数据结束时间毫秒值（不包含） |
| EXECUTION_POLICY_JSON | TEXT | 2147483647 | null | 0 | Y | null | 兼容保留字段；新任务不依赖该字段 |
| SNAPSHOT_JSON | TEXT | 2147483647 | null | 0 | Y | null | 任务创建时冻结的输入快照；历史兼容记录允许为空 |
| SNAPSHOT_HASH | VARCHAR | 64 | null | 0 | Y | null | 冻结输入快照哈希；历史兼容记录允许为空 |
| MANIFEST_HASH | VARCHAR | 64 | null | 0 | Y | null | 阶段分析输出的采样清单哈希 |
| SNAPSHOT_FROZEN_TIME | TIMESTAMP | 8 | null | 6 | Y | null | 快照冻结时间 |
| CREATION_TYPE | VARCHAR | 16 | null | 0 | N | null | 创建类型（AUTO / MANUAL） |
| AUTO_DEDUP_KEY | VARCHAR | 128 | null | 0 | Y | null | 自动任务防重Key |
| GENERATE_REPORT_FLAG | SMALLINT | 2 | null | 0 | N | 1 | null |
| STATUS | VARCHAR | 32 | null | 0 | N | null | 执行状态 |
| CURRENT_PHASE | VARCHAR | 32 | null | 0 | Y | null | 当前执行阶段 |
| PRIORITY | INT | 4 | null | 0 | N | 5 | 优先级（数值越小越高）；当前仅保留字段 |
| PROGRESS | DECIMAL | 22 | 5 | 2 | N | 0 | 执行进度（0.00~100.00） |
| STATUS_REASON_CODE | VARCHAR | 64 | null | 0 | Y | null | 状态原因代码 |
| STATUS_MESSAGE | VARCHAR | 2000 | null | 0 | Y | null | 状态描述消息 |
| RESOURCE_VERSION | BIGINT | 8 | null | 0 | N | 0 | 乐观锁版本；当前仅保留字段 |
| CANCEL_REQUESTED_BY | BIGINT | 8 | null | 0 | Y | null | 取消申请人ID |
| CANCEL_REQUESTED_TIME | TIMESTAMP | 8 | null | 6 | Y | null | 取消申请时间 |
| PAUSE_REQUESTED_BY | BIGINT | 8 | null | 0 | Y | null | 暂停申请人ID |
| PAUSE_REQUESTED_TIME | TIMESTAMP | 8 | null | 6 | Y | null | 暂停申请时间 |
| PAUSED_TIME | TIMESTAMP | 8 | null | 6 | Y | null | 完成暂停时间 |
| CREATED_BY | BIGINT | 8 | null | 0 | N | null | 创建人ID |
| CREATED_TIME | TIMESTAMP | 8 | null | 6 | N | null | 创建时间 |
| UPDATED_TIME | TIMESTAMP | 8 | null | 6 | N | null | 更新时间 |
| STARTED_TIME | TIMESTAMP | 8 | null | 6 | Y | null | 启动时间 |
| FINISHED_TIME | TIMESTAMP | 8 | null | 6 | Y | null | 完成时间 |

---

### 表 17：FP_KEYWORD（表注释：Keyword定义表）

共 14 个字段

| COLUMN_NAME | DATA_TYPE | DATA_LENGTH | DATA_PRECISION | DATA_SCALE | NULLABLE | DATA_DEFAULT | COLUMN_COMMENT |
|-------------|-----------|-------------|----------------|------------|----------|--------------|----------------|
| KEYWORD_ID | BIGINT | 8 | null | 0 | N | null | Keyword ID |
| KEYWORD_CODE | VARCHAR | 64 | null | 0 | N | null | Keyword唯一编码 |
| KEYWORD_NAME | VARCHAR | 128 | null | 0 | N | null | Keyword展示名称 |
| DESCRIPTION | TEXT | 2147483647 | null | 0 | Y | null | Keyword功能描述 |
| KEYWORD_TYPE | VARCHAR | 32 | null | 0 | N | null | Keyword分类：0=数据判读，1=数据统计 |
| RETURN_TYPE | VARCHAR | 32 | null | 0 | N | '' | Keyword返回值类型（当前内置目录均为空） |
| SOURCE_TYPE | VARCHAR | 32 | null | 0 | N | null | 来源类型：BUILTIN或DYNAMIC_LIBRARY |
| LIBRARY_ID | BIGINT | 8 | null | 0 | Y | null | 来源动态库ID，内置Keyword为空 |
| IMPLEMENTATION_REF | VARCHAR | 500 | null | 0 | Y | null | 实现类名或动态库导出符号 |
| CREATE_BY | BIGINT | 8 | null | 0 | N | null | 创建人 |
| CREATE_AT | TIMESTAMP | 8 | null | 6 | N | null | 创建时间 |
| UPDATE_BY | BIGINT | 8 | null | 0 | Y | null | 更新人 |
| UPDATE_AT | TIMESTAMP | 8 | null | 6 | Y | null | 更新时间 |
| IS_DELETED | SMALLINT | 2 | null | 0 | N | 0 | 逻辑删除标识：0-未删除，1-已删除 |

---

### 表 18：FP_KEYWORD_ARGUMENT（表注释：Keyword参数定义表）

共 11 个字段

| COLUMN_NAME | DATA_TYPE | DATA_LENGTH | DATA_PRECISION | DATA_SCALE | NULLABLE | DATA_DEFAULT | COLUMN_COMMENT |
|-------------|-----------|-------------|----------------|------------|----------|--------------|----------------|
| ARGUMENT_ID | BIGINT | 8 | null | 0 | N | null | 参数定义ID |
| KEYWORD_ID | BIGINT | 8 | null | 0 | N | null | 所属Keyword ID |
| ARGUMENT_CODE | VARCHAR | 64 | null | 0 | N | null | 参数编码 |
| ARGUMENT_NAME | VARCHAR | 128 | null | 0 | N | null | 参数展示名称 |
| DESCRIPTION | VARCHAR | 500 | null | 0 | Y | null | 参数说明 |
| ARGUMENT_ORDER | INT | 4 | null | 0 | N | null | 参数顺序 |
| REQUIRED | SMALLINT | 2 | null | 0 | N | 1 | 是否必填：0否，1是 |
| VALUE_TYPE | VARCHAR | 16 | null | 0 | N | null | 参数值类型（DOUBLE/LONG/STRING/ENUM） |
| DEFAULT_VALUE | VARCHAR | 2000 | null | 0 | Y | null | 默认值 |
| MIN_VALUE | DECIMAL | 22 | 30 | 10 | Y | null | 允许的最小值 |
| MAX_VALUE | DECIMAL | 22 | 30 | 10 | Y | null | 允许的最大值 |

---

### 表 19：FP_KEYWORD_ARGUMENT_OPTION（表注释：Keyword枚举参数选项表）

共 5 个字段

| COLUMN_NAME | DATA_TYPE | DATA_LENGTH | DATA_PRECISION | DATA_SCALE | NULLABLE | DATA_DEFAULT | COLUMN_COMMENT |
|-------------|-----------|-------------|----------------|------------|----------|--------------|----------------|
| OPTION_ID | BIGINT | 8 | null | 0 | N | null | 参数选项ID |
| ARGUMENT_ID | BIGINT | 8 | null | 0 | N | null | 所属参数定义ID |
| OPTION_VALUE | VARCHAR | 128 | null | 0 | N | null | 稳定协议值，内置Keyword应与Java枚举名称一致 |
| OPTION_LABEL | VARCHAR | 128 | null | 0 | N | null | 前端展示文本 |
| OPTION_ORDER | INT | 4 | null | 0 | N | null | 选项展示顺序 |

---

### 表 20：FP_PLOT_VARIABLE_CONFIG（表注释：绘图变量配置表）

共 6 个字段

| COLUMN_NAME | DATA_TYPE | DATA_LENGTH | DATA_PRECISION | DATA_SCALE | NULLABLE | DATA_DEFAULT | COLUMN_COMMENT |
|-------------|-----------|-------------|----------------|------------|----------|--------------|----------------|
| CONFIG_ID | BIGINT | 8 | null | 0 | N | null | 配置ID |
| USER_ID | BIGINT | 8 | null | 0 | N | null | 归属登录用户ID（sys_user.user_id，登录隔离） |
| CATEGORY_NAME | VARCHAR | 64 | null | 0 | N | '' | 分类名称（当前登录账号下的分组，同名自动归并） |
| CONFIG_NAME | VARCHAR | 100 | null | 0 | N | null | 配置名称 |
| CREATE_TIME | TIMESTAMP | 8 | null | 6 | Y | CURRENT_TIMESTAMP | 创建时间 |
| UPDATE_TIME | TIMESTAMP | 8 | null | 6 | Y | CURRENT_TIMESTAMP | 更新时间 |

---

### 表 21：FP_PLOT_VARIABLE_FIELD（表注释：绘图变量字段表）

共 6 个字段

| COLUMN_NAME | DATA_TYPE | DATA_LENGTH | DATA_PRECISION | DATA_SCALE | NULLABLE | DATA_DEFAULT | COLUMN_COMMENT |
|-------------|-----------|-------------|----------------|------------|----------|--------------|----------------|
| FIELD_ID | BIGINT | 8 | null | 0 | N | null | 字段ID |
| CONFIG_ID | BIGINT | 8 | null | 0 | N | null | 关联配置ID |
| PLOT_MODE | VARCHAR | 30 | null | 0 | N | null | 绘图模式(normal/compare/redundSeparate/redundCompare) |
| FIELD_DATA | CLOB | 2147483647 | null | 0 | N | null | 变量完整信息JSON |
| SORT_ORDER | INT | 4 | null | 0 | Y | 0 | 排序序号 |
| CREATE_TIME | TIMESTAMP | 8 | null | 6 | Y | CURRENT_TIMESTAMP | 创建时间 |

---

### 表 22：FP_PLOT_VARIABLE_USER（表注释：绘图变量保存用户表）

共 4 个字段

| COLUMN_NAME | DATA_TYPE | DATA_LENGTH | DATA_PRECISION | DATA_SCALE | NULLABLE | DATA_DEFAULT | COLUMN_COMMENT |
|-------------|-----------|-------------|----------------|------------|----------|--------------|----------------|
| USER_ID | BIGINT | 8 | null | 0 | N | null | 用户ID |
| USER_NAME | VARCHAR | 50 | null | 0 | N | null | 操作人名称 |
| CREATE_TIME | TIMESTAMP | 8 | null | 6 | Y | CURRENT_TIMESTAMP | 创建时间 |
| UPDATE_TIME | TIMESTAMP | 8 | null | 6 | Y | CURRENT_TIMESTAMP | 更新时间 |

---

### 表 23：FP_PROJECT（表注释：规则模板工程，作为目录组织和资源授权的顶层单元）

共 18 个字段

| COLUMN_NAME | DATA_TYPE | DATA_LENGTH | DATA_PRECISION | DATA_SCALE | NULLABLE | DATA_DEFAULT | COLUMN_COMMENT |
|-------------|-----------|-------------|----------------|------------|----------|--------------|----------------|
| PROJECT_ID | BIGINT | 8 | null | 0 | N | null | 工程主键 |
| PROJECT_ID | BIGINT | 8 | null | 0 | N | null | 工程主键 |
| NAME | VARCHAR | 200 | null | 0 | N | null | 工程名称 |
| NAME | VARCHAR | 200 | null | 0 | N | null | 工程名称 |
| DEPT_ID | BIGINT | 8 | null | 0 | N | null | 主管部门ID，逻辑关联sys_dept.dept_id |
| DEPT_ID | BIGINT | 8 | null | 0 | N | null | 主管部门ID，逻辑关联sys_dept.dept_id |
| AIR_ID | BIGINT | 8 | null | 0 | N | null | 机型ID，逻辑关联air_plane.id |
| AIR_ID | BIGINT | 8 | null | 0 | N | null | 机型ID，逻辑关联air_plane.id |
| ICD_VERSION_ID | BIGINT | 8 | null | 0 | N | null | 工程绑定的ICD版本ID，逻辑关联icd_version.id，须属于所选机型 |
| ICD_VERSION_ID | BIGINT | 8 | null | 0 | N | null | 工程绑定的ICD版本ID，逻辑关联icd_version.id，须属于所选机型 |
| OWNER_ID | BIGINT | 8 | null | 0 | N | null | 工程所有者用户ID，逻辑关联sys_user.user_id |
| OWNER_ID | BIGINT | 8 | null | 0 | N | null | 工程所有者用户ID，逻辑关联sys_user.user_id |
| CREATED_AT | TIMESTAMP | 8 | null | 6 | N | CURRENT_TIMESTAMP | 创建时间 |
| CREATED_AT | TIMESTAMP | 8 | null | 6 | N | CURRENT_TIMESTAMP | 创建时间 |
| UPDATED_AT | TIMESTAMP | 8 | null | 6 | N | CURRENT_TIMESTAMP | 最后修改时间，由服务在更新时写入 |
| UPDATED_AT | TIMESTAMP | 8 | null | 6 | N | CURRENT_TIMESTAMP | 最后修改时间，由服务在更新时写入 |
| IS_DELETED | SMALLINT | 2 | null | 0 | N | 0 | 逻辑删除标记：0-有效，1-已删除 |
| IS_DELETED | SMALLINT | 2 | null | 0 | N | 0 | 逻辑删除标记：0-有效，1-已删除 |

---

### 表 24：FP_PROJECT_FOLDER（表注释：工程内的多级规则模板文件夹）

共 8 个字段

| COLUMN_NAME | DATA_TYPE | DATA_LENGTH | DATA_PRECISION | DATA_SCALE | NULLABLE | DATA_DEFAULT | COLUMN_COMMENT |
|-------------|-----------|-------------|----------------|------------|----------|--------------|----------------|
| FOLDER_ID | BIGINT | 8 | null | 0 | N | null | 文件夹主键 |
| FOLDER_ID | BIGINT | 8 | null | 0 | N | null | 文件夹主键 |
| PROJECT_ID | BIGINT | 8 | null | 0 | N | null | 所属工程ID，逻辑关联fp_project.project_id |
| PROJECT_ID | BIGINT | 8 | null | 0 | N | null | 所属工程ID，逻辑关联fp_project.project_id |
| PARENT_ID | BIGINT | 8 | null | 0 | Y | null | 父文件夹ID，逻辑关联本表folder_id，空值表示工程直属目录 |
| PARENT_ID | BIGINT | 8 | null | 0 | Y | null | 父文件夹ID，逻辑关联本表folder_id，空值表示工程直属目录 |
| NAME | VARCHAR | 200 | null | 0 | N | null | 文件夹名称，同一工程的同级目录名称唯一 |
| NAME | VARCHAR | 200 | null | 0 | N | null | 文件夹名称，同一工程的同级目录名称唯一 |

---

### 表 25：FP_REPORT（表注释：基于判读结果生成的报告主表）

共 20 个字段

| COLUMN_NAME | DATA_TYPE | DATA_LENGTH | DATA_PRECISION | DATA_SCALE | NULLABLE | DATA_DEFAULT | COLUMN_COMMENT |
|-------------|-----------|-------------|----------------|------------|----------|--------------|----------------|
| REPORT_ID | BIGINT | 8 | null | 0 | N | null | 报告ID |
| TASK_ID | BIGINT | 8 | null | 0 | N | null | 关联的判读任务ID |
| RESULT_ID | BIGINT | 8 | null | 0 | N | null | 关联的判读结果ID |
| RESULT_VERSION | BIGINT | 8 | null | 0 | N | null | 判读结果版本号 |
| REPORT_NAME | VARCHAR | 200 | null | 0 | N | null | 报告名称 |
| REPORT_VERSION | BIGINT | 8 | null | 0 | N | 1 | 报告版本号 |
| TEMPLATE_CODE | VARCHAR | 64 | null | 0 | N | null | 生成报告使用的模板编码 |
| TEMPLATE_VERSION | VARCHAR | 32 | null | 0 | N | null | 生成报告使用的模板版本 |
| SOURCE_SCHEMA_VERSION | VARCHAR | 32 | null | 0 | N | null | 源事件载荷的Schema版本 |
| SOURCE_PAYLOAD | TEXT | 2147483647 | null | 0 | N | null | RESULT_READY v1携带的不可变报告结果JSON原文 |
| SOURCE_HASH | CHAR | 64 | null | 0 | N | null | source_payload规范化后的SHA-256哈希值 |
| STATUS | VARCHAR | 16 | null | 0 | N | null | 报告生成状态（GENERATING：生成中，READY：可预览下载，FAILED：生成失败） |
| FAILURE_CODE | VARCHAR | 64 | null | 0 | Y | null | 报告生成失败代码 |
| FAILURE_MESSAGE | VARCHAR | 1000 | null | 0 | Y | null | 报告生成失败信息 |
| CREATED_BY | BIGINT | 8 | null | 0 | Y | null | 创建人ID |
| CREATED_AT | TIMESTAMP | 8 | null | 6 | N | null | 创建时间 |
| UPDATED_BY | BIGINT | 8 | null | 0 | Y | null | 最后更新人ID |
| UPDATED_AT | TIMESTAMP | 8 | null | 6 | N | null | 最后更新时间 |
| GENERATED_AT | TIMESTAMP | 8 | null | 6 | Y | null | 报告生成成功时间 |
| FAILED_AT | TIMESTAMP | 8 | null | 6 | Y | null | 报告生成失败时间 |

---

### 表 26：FP_REPORT_ARTIFACT（表注释：报告文件制品记录表）

共 15 个字段

| COLUMN_NAME | DATA_TYPE | DATA_LENGTH | DATA_PRECISION | DATA_SCALE | NULLABLE | DATA_DEFAULT | COLUMN_COMMENT |
|-------------|-----------|-------------|----------------|------------|----------|--------------|----------------|
| ARTIFACT_ID | BIGINT | 8 | null | 0 | N | null | 报告文件制品ID |
| REPORT_ID | BIGINT | 8 | null | 0 | N | null | 所属报告ID |
| REPORT_VERSION | BIGINT | 8 | null | 0 | N | null | 所属报告版本号 |
| FORMAT | VARCHAR | 16 | null | 0 | N | null | 文件格式（如HTML、PDF） |
| ARTIFACT_ROLE | VARCHAR | 16 | null | 0 | N | null | 文件用途角色 |
| STORAGE_PROVIDER | VARCHAR | 16 | null | 0 | N | null | 文件存储服务提供方 |
| BUCKET_NAME | VARCHAR | 128 | null | 0 | N | null | 对象存储桶名称 |
| OBJECT_KEY | VARCHAR | 1000 | null | 0 | N | null | 对象存储中的对象键 |
| FILE_NAME | VARCHAR | 255 | null | 0 | N | null | 文件名称 |
| MIME_TYPE | VARCHAR | 128 | null | 0 | N | null | 文件MIME类型 |
| SIZE_BYTES | BIGINT | 8 | null | 0 | N | null | 文件大小，单位为字节 |
| SHA256 | CHAR | 64 | null | 0 | N | null | 文件内容的SHA-256哈希值 |
| ETAG | VARCHAR | 128 | null | 0 | Y | null | 对象存储返回的ETag |
| CREATED_BY | BIGINT | 8 | null | 0 | Y | null | 创建人ID |
| CREATED_AT | TIMESTAMP | 8 | null | 6 | N | null | 创建时间 |

---

### 表 27：FP_RESOURCE_GRANT（表注释：资源授权记录表）

共 14 个字段

| COLUMN_NAME | DATA_TYPE | DATA_LENGTH | DATA_PRECISION | DATA_SCALE | NULLABLE | DATA_DEFAULT | COLUMN_COMMENT |
|-------------|-----------|-------------|----------------|------------|----------|--------------|----------------|
| ID | BIGINT | 8 | null | 0 | N | null | 主键 |
| RESOURCE_TYPE | VARCHAR | 32 | null | 0 | N | null | 资源类型 |
| RESOURCE_ID | BIGINT | 8 | null | 0 | N | null | 资源ID |
| SUBJECT_TYPE | VARCHAR | 32 | null | 0 | N | null | 主体类型（USER、ROLE、DEPT） |
| SUBJECT_ID | BIGINT | 8 | null | 0 | N | null | 用户、角色或部门ID |
| PERMISSION_CODE | VARCHAR | 64 | null | 0 | N | null | 具体操作权限 |
| VALID_FROM | TIMESTAMP | 8 | null | 6 | Y | null | 生效时间 |
| VALID_UNTIL | TIMESTAMP | 8 | null | 6 | Y | null | 失效时间 |
| GRANT_STATUS | VARCHAR | 20 | null | 0 | Y | 'ACTIVE' | 授权状态（ACTIVE、REVOKED） |
| GRANTED_BY | VARCHAR | 64 | null | 0 | Y | null | 授权人 |
| GRANTED_AT | TIMESTAMP | 8 | null | 6 | Y | null | 授权时间 |
| REVOKED_BY | VARCHAR | 64 | null | 0 | Y | null | 撤销人 |
| REVOKED_AT | TIMESTAMP | 8 | null | 6 | Y | null | 撤销时间 |
| REMARK | VARCHAR | 500 | null | 0 | Y | null | 备注 |

---

### 表 28：FP_SYS_JOB（表注释：(无)）

共 13 个字段

| COLUMN_NAME | DATA_TYPE | DATA_LENGTH | DATA_PRECISION | DATA_SCALE | NULLABLE | DATA_DEFAULT | COLUMN_COMMENT |
|-------------|-----------|-------------|----------------|------------|----------|--------------|----------------|
| JOB_ID | BIGINT | 8 | null | 0 | N | null | null |
| JOB_NAME | VARCHAR | 64 | null | 0 | N | '' | null |
| JOB_GROUP | VARCHAR | 64 | null | 0 | N | 'DEFAULT' | null |
| INVOKE_TARGET | VARCHAR | 500 | null | 0 | N | null | null |
| CRON_EXPRESSION | VARCHAR | 255 | null | 0 | Y | '' | null |
| MISFIRE_POLICY | VARCHAR | 20 | null | 0 | Y | '3' | null |
| CONCURRENT | CHAR | 1 | null | 0 | Y | '1' | null |
| STATUS | CHAR | 1 | null | 0 | Y | '0' | null |
| CREATE_BY | VARCHAR | 64 | null | 0 | Y | '' | null |
| CREATE_TIME | DATETIME | 8 | null | 6 | Y | null | null |
| UPDATE_BY | VARCHAR | 64 | null | 0 | Y | '' | null |
| UPDATE_TIME | DATETIME | 8 | null | 6 | Y | null | null |
| REMARK | VARCHAR | 500 | null | 0 | Y | '' | null |

---

### 表 29：FP_SYS_JOB_LOG（表注释：(无)）

共 10 个字段

| COLUMN_NAME | DATA_TYPE | DATA_LENGTH | DATA_PRECISION | DATA_SCALE | NULLABLE | DATA_DEFAULT | COLUMN_COMMENT |
|-------------|-----------|-------------|----------------|------------|----------|--------------|----------------|
| JOB_LOG_ID | BIGINT | 8 | null | 0 | N | null | null |
| JOB_NAME | VARCHAR | 64 | null | 0 | N | null | null |
| JOB_GROUP | VARCHAR | 64 | null | 0 | N | null | null |
| INVOKE_TARGET | VARCHAR | 500 | null | 0 | N | null | null |
| JOB_MESSAGE | VARCHAR | 500 | null | 0 | Y | null | null |
| STATUS | CHAR | 1 | null | 0 | Y | '0' | null |
| EXCEPTION_INFO | VARCHAR | 2000 | null | 0 | Y | '' | null |
| START_TIME | DATETIME | 8 | null | 6 | Y | null | null |
| END_TIME | DATETIME | 8 | null | 6 | Y | null | null |
| CREATE_TIME | DATETIME | 8 | null | 6 | Y | null | null |

---

### 表 30：FP_TASK_EXECUTION_ATTEMPT（表注释：任务执行尝试表）

共 18 个字段

| COLUMN_NAME | DATA_TYPE | DATA_LENGTH | DATA_PRECISION | DATA_SCALE | NULLABLE | DATA_DEFAULT | COLUMN_COMMENT |
|-------------|-----------|-------------|----------------|------------|----------|--------------|----------------|
| ATTEMPT_ID | BIGINT | 8 | null | 0 | N | null | 同时作为MQ派发和执行回调中的executionId |
| STEP_ID | BIGINT | 8 | null | 0 | N | null | 所属任务步骤 |
| TASK_ID | BIGINT | 8 | null | 0 | N | null | 所属任务ID，与步骤组成组合外键以校验归属 |
| ATTEMPT_NO | INT | 4 | null | 0 | N | null | 同一步骤内的执行序号，从1开始 |
| STATUS | VARCHAR | 20 | null | 0 | N | null | CREATED：已创建，尚未发送执行消息 |
| WORKER_INSTANCE_ID | VARCHAR | 128 | null | 0 | Y | null | 领取本次执行尝试的应用实例 |
| LEASE_TOKEN | VARCHAR | 64 | null | 0 | Y | null | 领取时生成的唯一租约令牌 |
| LAST_HEARTBEAT_TIME | TIMESTAMP | 8 | null | 6 | Y | null | 最近一次有效心跳时间 |
| LEASE_EXPIRE_TIME | TIMESTAMP | 8 | null | 6 | Y | null | 当前租约到期时间 |
| EXECUTION_DEADLINE_TIME | TIMESTAMP | 8 | null | 6 | Y | null | 本次执行允许持续到的最晚时间 |
| FAILURE_CATEGORY | VARCHAR | 32 | null | 0 | Y | null | TEMPORARY：临时异常，可以根据策略重试 |
| ERROR_CODE | VARCHAR | 64 | null | 0 | Y | null | null |
| ERROR_MESSAGE | VARCHAR | 2000 | null | 0 | Y | null | null |
| CREATED_TIME | TIMESTAMP | 8 | null | 6 | N | null | 执行尝试记录创建时间 |
| DISPATCHED_TIME | TIMESTAMP | 8 | null | 6 | Y | null | MQ执行消息成功写入发件箱或完成派发的时间 |
| STARTED_TIME | TIMESTAMP | 8 | null | 6 | Y | null | 执行节点成功领取并开始执行的时间 |
| FINISHED_TIME | TIMESTAMP | 8 | null | 6 | Y | null | 成功、失败、取消或失效的时间 |
| UPDATED_TIME | TIMESTAMP | 8 | null | 6 | N | null | null |

---

### 表 31：FP_TASK_STEP（表注释：判读任务步骤表）

共 17 个字段

| COLUMN_NAME | DATA_TYPE | DATA_LENGTH | DATA_PRECISION | DATA_SCALE | NULLABLE | DATA_DEFAULT | COLUMN_COMMENT |
|-------------|-----------|-------------|----------------|------------|----------|--------------|----------------|
| STEP_ID | BIGINT | 8 | null | 0 | N | null | 步骤ID |
| TASK_ID | BIGINT | 8 | null | 0 | N | null | 所属任务ID |
| STEP_TYPE | VARCHAR | 32 | null | 0 | N | null | 步骤类型（STAGE_ANALYSIS, RULE_JUDGMENT, RESULT_AGGREGATION, GRAPH_GENERATION, REPORT_GENERATION） |
| SORT_NO | INT | 4 | null | 0 | N | null | 展示顺序号 |
| REQUIRED_FLAG | SMALLINT | 2 | null | 0 | N | 1 | 必要步骤标识（1必要 0可选） |
| PROGRESS_WEIGHT | DECIMAL | 22 | 6 | 2 | N | 1 | 计算总进度的步骤权重 |
| STATUS | VARCHAR | 20 | null | 0 | N | null | 执行状态（PENDING, READY, RUNNING, RETRY_WAIT, SUCCEEDED, FAILED, SKIPPED, CANCELLED） |
| PROGRESS | DECIMAL | 22 | 5 | 2 | N | 0 | 步骤进度（0.00~100.00） |
| NEXT_RUN_TIME | TIMESTAMP | 8 | null | 6 | Y | null | 最早派发/下一次重试时间 |
| RESOURCE_VERSION | BIGINT | 8 | null | 0 | N | 0 | 乐观锁版本 |
| CREATED_TIME | TIMESTAMP | 8 | null | 6 | N | null | 创建时间 |
| UPDATED_TIME | TIMESTAMP | 8 | null | 6 | N | null | 更新时间 |
| STARTED_TIME | TIMESTAMP | 8 | null | 6 | Y | null | 首次开始执行时间 |
| FINISHED_TIME | TIMESTAMP | 8 | null | 6 | Y | null | 最终结束时间 |
| OUTPUT_JSON | TEXT | 2147483647 | null | 0 | Y | null | 图和报告步骤成功输出；阶段分析与规则判读的完整结果仅写入fp_engine_result |
| OUTPUT_HASH | VARCHAR | 64 | null | 0 | Y | null | 步骤输出校验哈希 |
| OUTPUT_ATTEMPT_ID | BIGINT | 8 | null | 0 | Y | null | 该步骤正式接受的输出来源Attempt ID，包括引擎正式结果、图和报告输出，必须属于该步骤 |

---

### 表 32：FP_TEMPLATE（表注释：模板配置表）

共 15 个字段

| COLUMN_NAME | DATA_TYPE | DATA_LENGTH | DATA_PRECISION | DATA_SCALE | NULLABLE | DATA_DEFAULT | COLUMN_COMMENT |
|-------------|-----------|-------------|----------------|------------|----------|--------------|----------------|
| TEMPLATE_ID | BIGINT | 8 | null | 0 | N | null | 模板ID |
| TEMPLATE_NAME | VARCHAR | 200 | null | 0 | N | null | null |
| TEMPLATE_CODE | VARCHAR | 64 | null | 0 | N | null | 模板编码 |
| TEMPLATE_TYPE | VARCHAR | 16 | null | 0 | N | null | 模板类型（STAGE / JUDGEMENT） |
| AIR_ID | VARCHAR | 64 | null | 0 | Y | null | 适用机型ID |
| STAGE_TEMPLATE_ID | BIGINT | 8 | null | 0 | Y | null | 规则模板绑定的阶段模板主记录ID |
| OWNER_ID | BIGINT | 8 | null | 0 | N | null | 所有者ID |
| VISIBILITY | VARCHAR | 16 | null | 0 | N | 'PRIVATE' | 模板可见性：PRIVATE-私有，PUBLIC-公有 |
| CREATE_BY | BIGINT | 8 | null | 0 | N | null | 创建人 |
| CREATE_AT | TIMESTAMP | 8 | null | 6 | N | null | 创建时间 |
| UPDATE_BY | BIGINT | 8 | null | 0 | Y | null | null |
| UPDATE_AT | TIMESTAMP | 8 | null | 6 | Y | null | null |
| IS_DELETED | SMALLINT | 2 | null | 0 | N | 0 | 逻辑删除标识：0-未删除，1-已删除 |
| FOLDER_ID | BIGINT | 8 | null | 0 | Y | null | 所属文件夹ID，逻辑关联fp_project_folder.folder_id，空值表示未归档 |
| RUN_ENABLED | SMALLINT | 2 | null | 0 | N | 1 | 判读模板是否参加工程或文件夹批量运行：0-停用，1-启用；阶段模板按依赖加载 |

---

### 表 33：FP_TEMPLATE_IMPORT_ISSUE（表注释：模板导入问题表）

共 13 个字段

| COLUMN_NAME | DATA_TYPE | DATA_LENGTH | DATA_PRECISION | DATA_SCALE | NULLABLE | DATA_DEFAULT | COLUMN_COMMENT |
|-------------|-----------|-------------|----------------|------------|----------|--------------|----------------|
| ISSUE_ID | BIGINT | 8 | null | 0 | N | null | 问题ID |
| TEMPLATE_ID | BIGINT | 8 | null | 0 | N | null | 所属模板ID |
| VERSION_ID | BIGINT | 8 | null | 0 | N | null | 所属模板版本ID |
| NODE_ID | BIGINT | 8 | null | 0 | N | null | 关联的逻辑节点ID |
| SEVERITY | VARCHAR | 16 | null | 0 | N | null | 严重级别 |
| ISSUE_CODE | VARCHAR | 64 | null | 0 | N | null | 问题编码 |
| MESSAGE | VARCHAR | 500 | null | 0 | N | null | 问题描述 |
| SOURCE_PATH | VARCHAR | 1000 | null | 0 | N | null | 导入源中的路径 |
| BLOCK_NAME | VARCHAR | 200 | null | 0 | Y | null | 导入源中的报文名称 |
| FIELD_NAME | VARCHAR | 200 | null | 0 | Y | null | 导入源中的字段名称 |
| STATUS | VARCHAR | 16 | null | 0 | N | 'OPEN' | 处理状态：OPEN=待处理，RESOLVED=已解决，IGNORED=已忽略 |
| RESOLVED_FIELD_ID | BIGINT | 8 | null | 0 | Y | null | 解决后绑定的字段ID |
| MESSAGE_ID | VARCHAR | 64 | null | 0 | Y | null | 导入源中的报文ID，报文名匹配不到时用于兜底匹配 |

---

### 表 34：FP_TEMPLATE_LOGIC_NODE（表注释：模板逻辑节点表）

共 12 个字段

| COLUMN_NAME | DATA_TYPE | DATA_LENGTH | DATA_PRECISION | DATA_SCALE | NULLABLE | DATA_DEFAULT | COLUMN_COMMENT |
|-------------|-----------|-------------|----------------|------------|----------|--------------|----------------|
| NODE_ID | BIGINT | 8 | null | 0 | N | null | 节点ID |
| VERSION_ID | BIGINT | 8 | null | 0 | N | null | 所属模板版本ID |
| PARENT_NODE_ID | BIGINT | 8 | null | 0 | Y | null | 父节点ID |
| NODE_TYPE | VARCHAR | 16 | null | 0 | N | null | 节点类型（GROUP / CONDITION） |
| NODE_NAME | VARCHAR | 200 | null | 0 | Y | null | 节点名称 |
| DESCRIPTION | VARCHAR | 1000 | null | 0 | Y | null | 描述 |
| SORT_NO | INT | 4 | null | 0 | N | null | 排序号 |
| LOGIC_TYPE | VARCHAR | 8 | null | 0 | Y | null | 逻辑运算符（AND / OR） |
| KEYWORD_CODE | VARCHAR | 100 | null | 0 | Y | null | 关键字编码 |
| OUTPUT_CONFIG | TEXT | 2147483647 | null | 0 | Y | null | 输出配置 |
| KEYWORD_ID | BIGINT | 8 | null | 0 | Y | null | 引用的Keyword ID（keyword_code 为冗余展示字段） |
| SIGNAL_TOTAL_NAME | VARCHAR | 200 | null | 0 | Y | null | 条件节点下全部变量共享的信号总名称 |

---

### 表 35：FP_TEMPLATE_MERGE_CONFLICT（表注释：模板合并冲突明细表）

共 15 个字段

| COLUMN_NAME | DATA_TYPE | DATA_LENGTH | DATA_PRECISION | DATA_SCALE | NULLABLE | DATA_DEFAULT | COLUMN_COMMENT |
|-------------|-----------|-------------|----------------|------------|----------|--------------|----------------|
| CONFLICT_ID | BIGINT | 8 | null | 0 | N | null | 冲突记录ID |
| MERGE_REQUEST_ID | BIGINT | 8 | null | 0 | N | null | 所属合并请求ID |
| CONFLICT_TYPE | VARCHAR | 24 | null | 0 | N | null | 冲突类型 |
| ELEMENT_TYPE | VARCHAR | 32 | null | 0 | N | null | 元素类型 |
| ELEMENT_KEY | VARCHAR | 64 | null | 0 | N | null | 元素Key |
| FIELD_PATH | VARCHAR | 200 | null | 0 | N | null | 属性路径 |
| BASE_VALUE | TEXT | 2147483647 | null | 0 | Y | null | 基线值 |
| SOURCE_VALUE | TEXT | 2147483647 | null | 0 | Y | null | 源分支值 |
| TARGET_VALUE | TEXT | 2147483647 | null | 0 | Y | null | 目标分支值 |
| RESOLUTION | VARCHAR | 16 | null | 0 | Y | null | 解决策略 |
| RESOLVED_VALUE | TEXT | 2147483647 | null | 0 | Y | null | 解决后的值 |
| STATUS | VARCHAR | 16 | null | 0 | N | null | 冲突处理状态 |
| RESOLVE_BY | BIGINT | 8 | null | 0 | Y | null | 解决人ID |
| RESOLVE_TIME | TIMESTAMP | 8 | null | 6 | Y | null | 解决时间 |
| RESOLVE_COMMENT | VARCHAR | 1000 | null | 0 | Y | null | 解决备注 |

---

### 表 36：FP_TEMPLATE_MERGE_REQUEST（表注释：模板合并请求表）

共 24 个字段

| COLUMN_NAME | DATA_TYPE | DATA_LENGTH | DATA_PRECISION | DATA_SCALE | NULLABLE | DATA_DEFAULT | COLUMN_COMMENT |
|-------------|-----------|-------------|----------------|------------|----------|--------------|----------------|
| MERGE_REQUEST_ID | BIGINT | 8 | null | 0 | N | null | 合并请求ID |
| MERGE_REQUEST_CODE | VARCHAR | 64 | null | 0 | N | null | 合并请求编码 |
| TEMPLATE_ID | BIGINT | 8 | null | 0 | N | null | 所属模板ID |
| WORKSPACE_ID | BIGINT | 8 | null | 0 | N | null | 工作空间ID |
| BASE_VERSION_ID | BIGINT | 8 | null | 0 | N | null | 基线版本ID |
| SOURCE_VERSION_ID | BIGINT | 8 | null | 0 | N | null | 源版本ID |
| TARGET_VERSION_ID | BIGINT | 8 | null | 0 | N | null | 目标版本ID |
| BASE_CONTENT_HASH | VARCHAR | 64 | null | 0 | N | null | 基线内容哈希 |
| SOURCE_CONTENT_HASH | VARCHAR | 64 | null | 0 | N | null | 源内容哈希 |
| TARGET_CONTENT_HASH_AT_SUBMIT | VARCHAR | 64 | null | 0 | N | null | 提交时目标内容哈希 |
| TARGET_RESOURCE_VERSION_AT_SUBMIT | BIGINT | 8 | null | 0 | N | null | 提交时目标资源版本号 |
| TITLE | VARCHAR | 200 | null | 0 | N | null | 标题 |
| DESCRIPTION | VARCHAR | 2000 | null | 0 | Y | null | 描述 |
| STATUS | VARCHAR | 24 | null | 0 | N | null | 合并状态 |
| CONFLICT_COUNT | INT | 4 | null | 0 | N | null | 冲突数量 |
| RESOURCE_VERSION | BIGINT | 8 | null | 0 | N | null | 资源版本号 |
| IDEMPOTENCY_KEY | VARCHAR | 100 | null | 0 | N | null | 幂等键 |
| SUBMIT_BY | BIGINT | 8 | null | 0 | N | null | 提交人ID |
| SUBMIT_TIME | TIMESTAMP | 8 | null | 6 | N | null | 提交时间 |
| PROCESS_BY | BIGINT | 8 | null | 0 | Y | null | 处理人ID |
| PROCESS_TIME | TIMESTAMP | 8 | null | 6 | Y | null | 处理时间 |
| PROCESS_OPINION | VARCHAR | 2000 | null | 0 | Y | null | 处理意见 |
| MERGED_CONTENT_HASH | VARCHAR | 64 | null | 0 | Y | null | 合并后内容哈希 |
| MERGE_TIME | TIMESTAMP | 8 | null | 6 | Y | null | 合并时间 |

---

### 表 37：FP_TEMPLATE_REVIEW_RECORD（表注释：模板审核记录表）

共 9 个字段

| COLUMN_NAME | DATA_TYPE | DATA_LENGTH | DATA_PRECISION | DATA_SCALE | NULLABLE | DATA_DEFAULT | COLUMN_COMMENT |
|-------------|-----------|-------------|----------------|------------|----------|--------------|----------------|
| REVIEW_ID | BIGINT | 8 | null | 0 | N | null | 审核记录ID |
| VERSION_ID | BIGINT | 8 | null | 0 | N | null | 所属模板版本ID |
| OPERATION | VARCHAR | 32 | null | 0 | N | null | 操作动作 |
| FROM_STATUS | VARCHAR | 16 | null | 0 | Y | null | 变更前状态 |
| TO_STATUS | VARCHAR | 16 | null | 0 | N | null | 变更后状态 |
| OPINION | VARCHAR | 2000 | null | 0 | Y | null | 审核意见 |
| OPERATOR_ID | BIGINT | 8 | null | 0 | N | null | 操作人ID |
| OPERATE_TIME | TIMESTAMP | 8 | null | 6 | N | null | 操作时间 |
| IDEMPOTENCY_KEY | VARCHAR | 100 | null | 0 | Y | null | 幂等键 |

---

### 表 38：FP_TEMPLATE_RULE（表注释：模板规则配置表）

共 8 个字段

| COLUMN_NAME | DATA_TYPE | DATA_LENGTH | DATA_PRECISION | DATA_SCALE | NULLABLE | DATA_DEFAULT | COLUMN_COMMENT |
|-------------|-----------|-------------|----------------|------------|----------|--------------|----------------|
| RULE_ID | BIGINT | 8 | null | 0 | N | null | 规则ID |
| JUDGEMENT_VERSION_ID | BIGINT | 8 | null | 0 | N | null | 所属模板版本ID |
| RULE_CODE | VARCHAR | 64 | null | 0 | N | null | 规则编码 |
| RULE_NAME | VARCHAR | 200 | null | 0 | N | null | 规则名称 |
| DESCRIPTION | VARCHAR | 1000 | null | 0 | Y | null | 描述 |
| SORT_NO | INT | 4 | null | 0 | N | null | 排序号 |
| ROOT_NODE_ID | BIGINT | 8 | null | 0 | Y | null | 根节点ID |
| OUTPUT_CONFIG | TEXT | 2147483647 | null | 0 | Y | null | 输出配置 |

---

### 表 39：FP_TEMPLATE_RULE_STAGE（表注释：模板规则适用阶段关联表）

共 2 个字段

| COLUMN_NAME | DATA_TYPE | DATA_LENGTH | DATA_PRECISION | DATA_SCALE | NULLABLE | DATA_DEFAULT | COLUMN_COMMENT |
|-------------|-----------|-------------|----------------|------------|----------|--------------|----------------|
| RULE_ID | BIGINT | 8 | null | 0 | N | null | 规则ID |
| STAGE_ID | BIGINT | 8 | null | 0 | N | null | 适用阶段ID |

---

### 表 40：FP_TEMPLATE_STAGE（表注释：模板阶段表）

共 7 个字段

| COLUMN_NAME | DATA_TYPE | DATA_LENGTH | DATA_PRECISION | DATA_SCALE | NULLABLE | DATA_DEFAULT | COLUMN_COMMENT |
|-------------|-----------|-------------|----------------|------------|----------|--------------|----------------|
| STAGE_ID | BIGINT | 8 | null | 0 | N | null | null |
| STAGE_VERSION_ID | BIGINT | 8 | null | 0 | N | null | 所属阶段模板版本ID |
| STAGE_CODE | VARCHAR | 64 | null | 0 | N | null | 阶段编码 |
| STAGE_NAME | VARCHAR | 200 | null | 0 | N | null | 阶段名称 |
| DESCRIPTION | VARCHAR | 1000 | null | 0 | Y | null | 描述 |
| ROOT_NODE_ID | BIGINT | 8 | null | 0 | Y | null | 根节点ID |
| SORT_NO | INT | 4 | null | 0 | N | null | 排序号 |

---

### 表 41：FP_TEMPLATE_VERSION（表注释：模板版本表）

共 24 个字段

| COLUMN_NAME | DATA_TYPE | DATA_LENGTH | DATA_PRECISION | DATA_SCALE | NULLABLE | DATA_DEFAULT | COLUMN_COMMENT |
|-------------|-----------|-------------|----------------|------------|----------|--------------|----------------|
| VERSION_ID | BIGINT | 8 | null | 0 | N | null | 版本ID |
| TEMPLATE_ID | BIGINT | 8 | null | 0 | N | null | 所属模板ID |
| VERSION_NO | VARCHAR | 32 | null | 0 | N | null | 版本号 |
| PARENT_VERSION_ID | BIGINT | 8 | null | 0 | Y | null | 父版本ID |
| DESCRIPTION | VARCHAR | 1000 | null | 0 | Y | null | 描述 |
| ICD_ID | BIGINT | 8 | null | 0 | Y | null | 版本绑定的ICD版本ID |
| STAGE_TEMPLATE_VERSION_ID | BIGINT | 8 | null | 0 | Y | null | 版本绑定的阶段模板版本ID |
| DATA_START_TIME | TIMESTAMP | 8 | null | 6 | Y | null | 数据开始时间 |
| DATA_END_TIME | TIMESTAMP | 8 | null | 6 | Y | null | 数据结束时间 |
| STATUS | VARCHAR | 16 | null | 0 | N | null | 版本状态 |
| CREATE_BY | BIGINT | 8 | null | 0 | N | null | 创建人 |
| CREATE_AT | TIMESTAMP | 8 | null | 6 | N | null | 创建时间 |
| UPDATE_BY | BIGINT | 8 | null | 0 | Y | null | 更新人 |
| UPDATE_AT | TIMESTAMP | 8 | null | 6 | Y | null | 更新时间 |
| SUBMIT_BY | BIGINT | 8 | null | 0 | Y | null | 提交人 |
| SUBMIT_AT | TIMESTAMP | 8 | null | 6 | Y | null | 提交时间 |
| PUBLISH_BY | BIGINT | 8 | null | 0 | Y | null | 发布人 |
| PUBLISH_AT | TIMESTAMP | 8 | null | 6 | Y | null | 发布时间 |
| VERSION_KIND | VARCHAR | 16 | null | 0 | N | 'MAIN' | MAIN/WORKSPACE |
| CONTENT_LOCK | SMALLINT | 2 | null | 0 | N | 0 | null |
| REPORT_ENABLED | SMALLINT | 2 | null | 0 | N | 0 | 规则模板报告开关：0-关闭，1-启用 |
| RUNTIME_SCHEMA_VERSION | VARCHAR | 16 | null | 0 | Y | null | null |
| RUNTIME_CONTENT_JSON | TEXT | 2147483647 | null | 0 | Y | null | null |
| IS_DELETED | SMALLINT | 2 | null | 0 | N | 0 | null |

---

### 表 42：FP_TEMPLATE_WORKSPACE（表注释：模板工作空间表）

共 20 个字段

| COLUMN_NAME | DATA_TYPE | DATA_LENGTH | DATA_PRECISION | DATA_SCALE | NULLABLE | DATA_DEFAULT | COLUMN_COMMENT |
|-------------|-----------|-------------|----------------|------------|----------|--------------|----------------|
| WORKSPACE_ID | BIGINT | 8 | null | 0 | N | null | 工作空间ID |
| WORKSPACE_CODE | VARCHAR | 64 | null | 0 | N | null | 工作空间编码 |
| TEMPLATE_ID | BIGINT | 8 | null | 0 | N | null | 所属模板ID |
| OWNER_ID | BIGINT | 8 | null | 0 | N | null | 所有者ID |
| BASE_VERSION_ID | BIGINT | 8 | null | 0 | N | null | 基线版本ID |
| BASE_RESOURCE_VERSION | BIGINT | 8 | null | 0 | N | null | 基线资源版本号 |
| BASE_CONTENT_HASH | VARCHAR | 64 | null | 0 | N | null | 基线内容哈希 |
| BASE_SNAPSHOT | TEXT | 2147483647 | null | 0 | N | null | 基线快照 |
| WORKING_VERSION_ID | BIGINT | 8 | null | 0 | N | null | 工作版本ID |
| TARGET_VERSION_ID | BIGINT | 8 | null | 0 | N | null | 目标版本ID |
| STATUS | VARCHAR | 24 | null | 0 | N | null | 工作空间状态 |
| RESOURCE_VERSION | BIGINT | 8 | null | 0 | N | null | 资源版本号 |
| TITLE | VARCHAR | 200 | null | 0 | Y | null | 工作空间标题 |
| DESCRIPTION | VARCHAR | 2000 | null | 0 | Y | null | 描述 |
| CREATE_BY | BIGINT | 8 | null | 0 | N | null | 创建人 |
| CREATE_TIME | TIMESTAMP | 8 | null | 6 | N | null | 创建时间 |
| UPDATE_BY | BIGINT | 8 | null | 0 | Y | null | 更新人 |
| UPDATE_TIME | TIMESTAMP | 8 | null | 6 | Y | null | 更新时间 |
| LAST_SUBMIT_TIME | TIMESTAMP | 8 | null | 6 | Y | null | 最后提交时间 |
| CLOSE_TIME | TIMESTAMP | 8 | null | 6 | Y | null | 关闭时间 |

---

### 表 43：ICD_BLOCK（表注释：ICD报文及嵌套表）

共 23 个字段

| COLUMN_NAME | DATA_TYPE | DATA_LENGTH | DATA_PRECISION | DATA_SCALE | NULLABLE | DATA_DEFAULT | COLUMN_COMMENT |
|-------------|-----------|-------------|----------------|------------|----------|--------------|----------------|
| ID | BIGINT | 8 | null | 0 | N | null | 主键 |
| VERSION_ID | BIGINT | 8 | null | 0 | N | null | ICD版本ID |
| PARENT_BLOCK_ID | BIGINT | 8 | null | 0 | Y | null | 父报文ID，仅嵌套表使用 |
| BLOCK_TYPE | VARCHAR | 32 | null | 0 | N | null | NORMAL/STOF/NESTED_ASYN/NESTED_TABLE |
| BLOCK_CODE | VARCHAR | 128 | null | 0 | Y | null | 报文业务编码 |
| BLOCK_NAME | VARCHAR | 256 | null | 0 | N | null | 报文或嵌套表名称 |
| MESSAGE_ID | VARCHAR | 64 | null | 0 | Y | null | 报文ID，存储十进制字符串（如 32896），前端按十六进制展示 |
| BLOCK_SIZE | INT | 4 | null | 0 | N | 0 | 报文总字节数 |
| REDUNDANCY | VARCHAR | 32 | null | 0 | Y | null | 冗余通道，如CHA、CHB |
| BUS | VARCHAR | 32 | null | 0 | Y | null | 总线，如BUS1、BUS2 |
| RFM_ADDRESS | BIGINT | 8 | null | 0 | Y | null | RFM地址，按十进制存储 |
| APPLIED | TINYINT | 1 | null | 0 | N | 0 | 是否参与运行时解析 |
| CTRL_NAME | VARCHAR | 128 | null | 0 | Y | null | 控制字名称 |
| CTRL_FIELD_CODE | VARCHAR | 128 | null | 0 | Y | null | 控制字段编码 |
| CTRL_BYTE_OFFSET | INT | 4 | null | 0 | Y | null | 控制字字节偏移 |
| CTRL_BIT_OFFSET | INT | 4 | null | 0 | Y | null | 控制字位偏移 |
| CTRL_BIT_SIZE | INT | 4 | null | 0 | Y | null | 控制字位长度 |
| CTRL_VALUE | BIGINT | 8 | null | 0 | Y | null | 嵌套表对应的控制值 |
| SORT_ORDER | INT | 4 | null | 0 | N | 0 | 显示和解析顺序 |
| DESCRIPTION | VARCHAR | 1000 | null | 0 | Y | null | 说明 |
| REDUNDANCY_GROUP_ID | BIGINT | 8 | null | 0 | Y | null | 所属BLOCK余度组ID（统一表 group_type=BLOCK），空表示不属于任何报文余度组 |
| CREATED_AT | TIMESTAMP | 8 | null | 6 | N | CURRENT_TIMESTAMP | 创建时间 |
| UPDATED_AT | TIMESTAMP | 8 | null | 6 | N | CURRENT_TIMESTAMP | 更新时间 |

---

### 表 44：ICD_FIELD（表注释：ICD字段）

共 23 个字段

| COLUMN_NAME | DATA_TYPE | DATA_LENGTH | DATA_PRECISION | DATA_SCALE | NULLABLE | DATA_DEFAULT | COLUMN_COMMENT |
|-------------|-----------|-------------|----------------|------------|----------|--------------|----------------|
| ID | BIGINT | 8 | null | 0 | N | null | 主键 |
| BLOCK_ID | BIGINT | 8 | null | 0 | N | null | 所属报文或嵌套表ID |
| PARENT_FIELD_ID | BIGINT | 8 | null | 0 | Y | null | 父字段ID，组合字段使用 |
| FIELD_CODE | VARCHAR | 128 | null | 0 | N | null | 字段ID或编码 |
| FIELD_NAME | VARCHAR | 256 | null | 0 | N | null | 字段名称 |
| DATA_TYPE | VARCHAR | 64 | null | 0 | N | null | 数据类型 |
| BYTE_OFFSET | INT | 4 | null | 0 | N | 0 | 相对报文起始的字节偏移 |
| BIT_OFFSET_START | TINYINT | 1 | null | 0 | N | 0 | null |
| BIT_OFFSET_END | TINYINT | 1 | null | 0 | N | 0 | null |
| BIT_SIZE | INT | 4 | null | 0 | N | null | 字段位长度 |
| DEFAULT_VALUE | VARCHAR | 256 | null | 0 | Y | null | 默认值 |
| UNIT | VARCHAR | 64 | null | 0 | Y | null | 单位 |
| MIN_VALUE | DECIMAL | 22 | 30 | 10 | Y | null | 最小值 |
| MAX_VALUE | DECIMAL | 22 | 30 | 10 | Y | null | 最大值 |
| FORMULA | VARCHAR | 1000 | null | 0 | Y | null | 工程值转换公式 |
| POLARITY | VARCHAR | 32 | null | 0 | Y | null | 极性或符号处理方式 |
| TYPE_KEY | VARCHAR | 64 | null | 0 | Y | null | 扩展字段类型标识 |
| VALUE_DESCRIPTORS | CLOB | 2147483647 | null | 0 | Y | null | 枚举值及描述 |
| DESCRIPTION | VARCHAR | 1000 | null | 0 | Y | null | 字段说明 |
| SORT_ORDER | INT | 4 | null | 0 | N | 0 | 字段顺序 |
| CD_REDUNDANCY_GROUP_ID | BIGINT | 8 | null | 0 | N | 0 | null |
| CREATED_AT | TIMESTAMP | 8 | null | 6 | N | CURRENT_TIMESTAMP | 创建时间 |
| UPDATED_AT | TIMESTAMP | 8 | null | 6 | N | CURRENT_TIMESTAMP | 更新时间 |

---

### 表 45：ICD_VERSION（表注释：ICD版本）

共 10 个字段

| COLUMN_NAME | DATA_TYPE | DATA_LENGTH | DATA_PRECISION | DATA_SCALE | NULLABLE | DATA_DEFAULT | COLUMN_COMMENT |
|-------------|-----------|-------------|----------------|------------|----------|--------------|----------------|
| ID | BIGINT | 8 | null | 0 | N | null | 主键 |
| AIR_ID | BIGINT | 8 | null | 0 | N | null | 飞机型号ID |
| VERSION_CODE | VARCHAR | 64 | null | 0 | N | null | 版本编码 |
| VERSION_NAME | VARCHAR | 128 | null | 0 | N | null | 版本名称 |
| STATUS | VARCHAR | 20 | null | 0 | N | 'DRAFT' | DRAFT/VALIDATED/PUBLISHED/ARCHIVED |
| SOURCE_TYPE | VARCHAR | 20 | null | 0 | Y | null | MANUAL/XML/EXCEL/CSV/EMF/EXTERNAL/OTHER，仅用于来源追溯 |
| SOURCE_FILE | VARCHAR | 500 | null | 0 | Y | null | 导入文件名称或路径 |
| DESCRIPTION | VARCHAR | 1000 | null | 0 | Y | null | 版本说明 |
| CREATED_AT | TIMESTAMP | 8 | null | 6 | N | CURRENT_TIMESTAMP | 创建时间 |
| UPDATED_AT | TIMESTAMP | 8 | null | 6 | N | CURRENT_TIMESTAMP | 更新时间 |

---

### 表 46：SYS_CONFIG（表注释：参数配置表）

共 10 个字段

| COLUMN_NAME | DATA_TYPE | DATA_LENGTH | DATA_PRECISION | DATA_SCALE | NULLABLE | DATA_DEFAULT | COLUMN_COMMENT |
|-------------|-----------|-------------|----------------|------------|----------|--------------|----------------|
| CONFIG_ID | BIGINT | 8 | null | 0 | N | null | 参数主键 |
| CONFIG_NAME | VARCHAR | 100 | null | 0 | Y | '' | 参数名称 |
| CONFIG_KEY | VARCHAR | 100 | null | 0 | Y | '' | 参数键名 |
| CONFIG_VALUE | VARCHAR | 500 | null | 0 | Y | '' | 参数键值 |
| CONFIG_TYPE | CHAR | 1 | null | 0 | Y | 'N' | 系统内置（Y是 N否） |
| CREATE_BY | VARCHAR | 64 | null | 0 | Y | '' | 创建者 |
| CREATE_TIME | TIMESTAMP | 8 | null | 6 | Y | null | 创建时间 |
| UPDATE_BY | VARCHAR | 64 | null | 0 | Y | '' | 更新者 |
| UPDATE_TIME | TIMESTAMP | 8 | null | 6 | Y | null | 更新时间 |
| REMARK | VARCHAR | 500 | null | 0 | Y | null | 备注 |

---

### 表 47：SYS_DEPT（表注释：部门表）

共 14 个字段

| COLUMN_NAME | DATA_TYPE | DATA_LENGTH | DATA_PRECISION | DATA_SCALE | NULLABLE | DATA_DEFAULT | COLUMN_COMMENT |
|-------------|-----------|-------------|----------------|------------|----------|--------------|----------------|
| DEPT_ID | BIGINT | 8 | null | 0 | N | null | 部门id |
| PARENT_ID | BIGINT | 8 | null | 0 | Y | 0 | 父部门id |
| ANCESTORS | VARCHAR | 50 | null | 0 | Y | '' | 祖级列表 |
| DEPT_NAME | VARCHAR | 30 | null | 0 | Y | '' | 部门名称 |
| ORDER_NUM | INT | 4 | null | 0 | Y | 0 | 显示顺序 |
| LEADER | VARCHAR | 20 | null | 0 | Y | null | 负责人 |
| PHONE | VARCHAR | 11 | null | 0 | Y | null | 联系电话 |
| EMAIL | VARCHAR | 50 | null | 0 | Y | null | 邮箱 |
| STATUS | CHAR | 1 | null | 0 | Y | '0' | 部门状态（0正常 1停用） |
| DEL_FLAG | CHAR | 1 | null | 0 | Y | '0' | 删除标志（0代表存在 2代表删除） |
| CREATE_BY | VARCHAR | 64 | null | 0 | Y | '' | 创建者 |
| CREATE_TIME | TIMESTAMP | 8 | null | 6 | Y | null | 创建时间 |
| UPDATE_BY | VARCHAR | 64 | null | 0 | Y | '' | 更新者 |
| UPDATE_TIME | TIMESTAMP | 8 | null | 6 | Y | null | 更新时间 |

---

### 表 48：SYS_DICT_DATA（表注释：字典数据表）

共 14 个字段

| COLUMN_NAME | DATA_TYPE | DATA_LENGTH | DATA_PRECISION | DATA_SCALE | NULLABLE | DATA_DEFAULT | COLUMN_COMMENT |
|-------------|-----------|-------------|----------------|------------|----------|--------------|----------------|
| DICT_CODE | BIGINT | 8 | null | 0 | N | null | 字典编码 |
| DICT_SORT | INT | 4 | null | 0 | Y | 0 | 字典排序 |
| DICT_LABEL | VARCHAR | 100 | null | 0 | Y | '' | 字典标签 |
| DICT_VALUE | VARCHAR | 100 | null | 0 | Y | '' | 字典键值 |
| DICT_TYPE | VARCHAR | 100 | null | 0 | Y | '' | 字典类型 |
| CSS_CLASS | VARCHAR | 100 | null | 0 | Y | null | 样式属性（其他样式扩展） |
| LIST_CLASS | VARCHAR | 100 | null | 0 | Y | null | 表格回显样式 |
| IS_DEFAULT | CHAR | 1 | null | 0 | Y | 'N' | 是否默认（Y是 N否） |
| STATUS | CHAR | 1 | null | 0 | Y | '0' | 状态（0正常 1停用） |
| CREATE_BY | VARCHAR | 64 | null | 0 | Y | '' | 创建者 |
| CREATE_TIME | TIMESTAMP | 8 | null | 6 | Y | null | 创建时间 |
| UPDATE_BY | VARCHAR | 64 | null | 0 | Y | '' | 更新者 |
| UPDATE_TIME | TIMESTAMP | 8 | null | 6 | Y | null | 更新时间 |
| REMARK | VARCHAR | 500 | null | 0 | Y | null | 备注 |

---

### 表 49：SYS_DICT_TYPE（表注释：字典类型表）

共 9 个字段

| COLUMN_NAME | DATA_TYPE | DATA_LENGTH | DATA_PRECISION | DATA_SCALE | NULLABLE | DATA_DEFAULT | COLUMN_COMMENT |
|-------------|-----------|-------------|----------------|------------|----------|--------------|----------------|
| DICT_ID | BIGINT | 8 | null | 0 | N | null | 字典主键 |
| DICT_NAME | VARCHAR | 100 | null | 0 | Y | '' | 字典名称 |
| DICT_TYPE | VARCHAR | 100 | null | 0 | Y | '' | 字典类型 |
| STATUS | CHAR | 1 | null | 0 | Y | '0' | 状态（0正常 1停用） |
| CREATE_BY | VARCHAR | 64 | null | 0 | Y | '' | 创建者 |
| CREATE_TIME | TIMESTAMP | 8 | null | 6 | Y | null | 创建时间 |
| UPDATE_BY | VARCHAR | 64 | null | 0 | Y | '' | 更新者 |
| UPDATE_TIME | TIMESTAMP | 8 | null | 6 | Y | null | 更新时间 |
| REMARK | VARCHAR | 500 | null | 0 | Y | null | 备注 |

---

### 表 50：SYS_JOB（表注释：定时任务调度表）

共 13 个字段

| COLUMN_NAME | DATA_TYPE | DATA_LENGTH | DATA_PRECISION | DATA_SCALE | NULLABLE | DATA_DEFAULT | COLUMN_COMMENT |
|-------------|-----------|-------------|----------------|------------|----------|--------------|----------------|
| JOB_ID | BIGINT | 8 | null | 0 | N | null | 任务ID |
| JOB_NAME | VARCHAR | 64 | null | 0 | N | '' | 任务名称 |
| JOB_GROUP | VARCHAR | 64 | null | 0 | N | 'DEFAULT' | 任务组名 |
| INVOKE_TARGET | VARCHAR | 500 | null | 0 | N | null | 调用目标字符串 |
| CRON_EXPRESSION | VARCHAR | 255 | null | 0 | Y | '' | cron执行表达式 |
| MISFIRE_POLICY | VARCHAR | 20 | null | 0 | Y | '3' | 计划执行错误策略（1立即执行 2执行一次 3放弃执行） |
| CONCURRENT | CHAR | 1 | null | 0 | Y | '1' | 是否并发执行（0允许 1禁止） |
| STATUS | CHAR | 1 | null | 0 | Y | '0' | 状态（0正常 1暂停） |
| CREATE_BY | VARCHAR | 64 | null | 0 | Y | '' | 创建者 |
| CREATE_TIME | TIMESTAMP | 8 | null | 6 | Y | null | 创建时间 |
| UPDATE_BY | VARCHAR | 64 | null | 0 | Y | '' | 更新者 |
| UPDATE_TIME | TIMESTAMP | 8 | null | 6 | Y | null | 更新时间 |
| REMARK | VARCHAR | 500 | null | 0 | Y | '' | 备注信息 |

---

### 表 51：SYS_JOB_LOG（表注释：定时任务调度日志表）

共 20 个字段

| COLUMN_NAME | DATA_TYPE | DATA_LENGTH | DATA_PRECISION | DATA_SCALE | NULLABLE | DATA_DEFAULT | COLUMN_COMMENT |
|-------------|-----------|-------------|----------------|------------|----------|--------------|----------------|
| JOB_LOG_ID | BIGINT | 8 | null | 0 | N | null | 任务日志ID |
| JOB_LOG_ID | BIGINT | 8 | null | 0 | N | null | 任务日志ID |
| JOB_NAME | VARCHAR | 64 | null | 0 | N | null | 任务名称 |
| JOB_NAME | VARCHAR | 64 | null | 0 | N | null | 任务名称 |
| JOB_GROUP | VARCHAR | 64 | null | 0 | N | null | 任务组名 |
| JOB_GROUP | VARCHAR | 64 | null | 0 | N | null | 任务组名 |
| INVOKE_TARGET | VARCHAR | 500 | null | 0 | N | null | 调用目标字符串 |
| INVOKE_TARGET | VARCHAR | 500 | null | 0 | N | null | 调用目标字符串 |
| JOB_MESSAGE | VARCHAR | 500 | null | 0 | Y | null | 日志信息 |
| JOB_MESSAGE | VARCHAR | 500 | null | 0 | Y | null | 日志信息 |
| STATUS | CHAR | 1 | null | 0 | Y | '0' | 执行状态（0正常 1失败） |
| STATUS | CHAR | 1 | null | 0 | Y | '0' | 执行状态（0正常 1失败） |
| EXCEPTION_INFO | VARCHAR | 2000 | null | 0 | Y | '' | 异常信息 |
| EXCEPTION_INFO | VARCHAR | 2000 | null | 0 | Y | '' | 异常信息 |
| START_TIME | TIMESTAMP | 8 | null | 6 | Y | null | 执行开始时间 |
| START_TIME | TIMESTAMP | 8 | null | 6 | Y | null | 执行开始时间 |
| END_TIME | TIMESTAMP | 8 | null | 6 | Y | null | 执行结束时间 |
| END_TIME | TIMESTAMP | 8 | null | 6 | Y | null | 执行结束时间 |
| CREATE_TIME | TIMESTAMP | 8 | null | 6 | Y | null | 创建时间 |
| CREATE_TIME | TIMESTAMP | 8 | null | 6 | Y | null | 创建时间 |

---

### 表 52：SYS_LOGININFOR（表注释：系统访问记录）

共 9 个字段

| COLUMN_NAME | DATA_TYPE | DATA_LENGTH | DATA_PRECISION | DATA_SCALE | NULLABLE | DATA_DEFAULT | COLUMN_COMMENT |
|-------------|-----------|-------------|----------------|------------|----------|--------------|----------------|
| INFO_ID | BIGINT | 8 | null | 0 | N | null | 访问ID |
| USER_NAME | VARCHAR | 50 | null | 0 | Y | '' | 用户账号 |
| IPADDR | VARCHAR | 128 | null | 0 | Y | '' | 登录IP地址 |
| LOGIN_LOCATION | VARCHAR | 255 | null | 0 | Y | '' | 登录地点 |
| BROWSER | VARCHAR | 50 | null | 0 | Y | '' | 浏览器类型 |
| OS | VARCHAR | 50 | null | 0 | Y | '' | 操作系统 |
| STATUS | CHAR | 1 | null | 0 | Y | '0' | 登录状态（0成功 1失败） |
| MSG | VARCHAR | 255 | null | 0 | Y | '' | 提示消息 |
| LOGIN_TIME | TIMESTAMP | 8 | null | 6 | Y | null | 访问时间 |

---

### 表 53：SYS_MENU（表注释：菜单权限表）

共 20 个字段

| COLUMN_NAME | DATA_TYPE | DATA_LENGTH | DATA_PRECISION | DATA_SCALE | NULLABLE | DATA_DEFAULT | COLUMN_COMMENT |
|-------------|-----------|-------------|----------------|------------|----------|--------------|----------------|
| MENU_ID | BIGINT | 8 | null | 0 | N | null | 菜单ID |
| MENU_NAME | VARCHAR | 50 | null | 0 | N | null | 菜单名称 |
| PARENT_ID | BIGINT | 8 | null | 0 | Y | 0 | 父菜单ID |
| ORDER_NUM | INT | 4 | null | 0 | Y | 0 | 显示顺序 |
| PATH | VARCHAR | 200 | null | 0 | Y | '' | 路由地址 |
| COMPONENT | VARCHAR | 255 | null | 0 | Y | null | 组件路径 |
| QUERY | VARCHAR | 255 | null | 0 | Y | null | 路由参数 |
| ROUTE_NAME | VARCHAR | 50 | null | 0 | Y | '' | 路由名称 |
| IS_FRAME | INT | 4 | null | 0 | Y | 1 | 是否为外链（0是 1否） |
| IS_CACHE | INT | 4 | null | 0 | Y | 0 | 是否缓存（0缓存 1不缓存） |
| MENU_TYPE | CHAR | 1 | null | 0 | Y | '' | 菜单类型（M目录 C菜单 F按钮） |
| VISIBLE | CHAR | 1 | null | 0 | Y | '0' | 菜单状态（0显示 1隐藏） |
| STATUS | CHAR | 1 | null | 0 | Y | '0' | 菜单状态（0正常 1停用） |
| PERMS | VARCHAR | 100 | null | 0 | Y | null | 权限标识 |
| ICON | VARCHAR | 100 | null | 0 | Y | '#' | 菜单图标 |
| CREATE_BY | VARCHAR | 64 | null | 0 | Y | '' | 创建者 |
| CREATE_TIME | TIMESTAMP | 8 | null | 6 | Y | null | 创建时间 |
| UPDATE_BY | VARCHAR | 64 | null | 0 | Y | '' | 更新者 |
| UPDATE_TIME | TIMESTAMP | 8 | null | 6 | Y | null | 更新时间 |
| REMARK | VARCHAR | 500 | null | 0 | Y | '' | 备注 |

---

### 表 54：SYS_NOTICE（表注释：(无)）

共 10 个字段

| COLUMN_NAME | DATA_TYPE | DATA_LENGTH | DATA_PRECISION | DATA_SCALE | NULLABLE | DATA_DEFAULT | COLUMN_COMMENT |
|-------------|-----------|-------------|----------------|------------|----------|--------------|----------------|
| NOTICE_ID | BIGINT | 8 | null | 0 | N | null | null |
| NOTICE_TITLE | VARCHAR | 50 | null | 0 | N | null | null |
| NOTICE_TYPE | CHAR | 1 | null | 0 | N | null | null |
| NOTICE_CONTENT | CLOB | 2147483647 | null | 0 | Y | null | null |
| STATUS | CHAR | 1 | null | 0 | Y | '0' | null |
| CREATE_BY | VARCHAR | 64 | null | 0 | Y | '' | null |
| CREATE_TIME | TIMESTAMP | 8 | null | 6 | Y | null | null |
| UPDATE_BY | VARCHAR | 64 | null | 0 | Y | '' | null |
| UPDATE_TIME | TIMESTAMP | 8 | null | 6 | Y | null | null |
| REMARK | VARCHAR | 255 | null | 0 | Y | null | null |

---

### 表 55：SYS_NOTICE_READ（表注释：(无)）

共 4 个字段

| COLUMN_NAME | DATA_TYPE | DATA_LENGTH | DATA_PRECISION | DATA_SCALE | NULLABLE | DATA_DEFAULT | COLUMN_COMMENT |
|-------------|-----------|-------------|----------------|------------|----------|--------------|----------------|
| READ_ID | BIGINT | 8 | null | 0 | N | null | null |
| NOTICE_ID | INT | 4 | null | 0 | N | null | null |
| USER_ID | BIGINT | 8 | null | 0 | N | null | null |
| READ_TIME | TIMESTAMP | 8 | null | 6 | N | null | null |

---

### 表 56：SYS_OPER_LOG（表注释：操作日志记录）

共 17 个字段

| COLUMN_NAME | DATA_TYPE | DATA_LENGTH | DATA_PRECISION | DATA_SCALE | NULLABLE | DATA_DEFAULT | COLUMN_COMMENT |
|-------------|-----------|-------------|----------------|------------|----------|--------------|----------------|
| OPER_ID | BIGINT | 8 | null | 0 | N | null | 日志主键 |
| TITLE | VARCHAR | 50 | null | 0 | Y | '' | 模块标题 |
| BUSINESS_TYPE | INT | 4 | null | 0 | Y | 0 | 业务类型（0其它 1新增 2修改 3删除） |
| METHOD | VARCHAR | 200 | null | 0 | Y | '' | 方法名称 |
| REQUEST_METHOD | VARCHAR | 10 | null | 0 | Y | '' | 请求方式 |
| OPERATOR_TYPE | INT | 4 | null | 0 | Y | 0 | 操作类别（0其它 1后台用户 2手机端用户） |
| OPER_NAME | VARCHAR | 50 | null | 0 | Y | '' | 操作人员 |
| DEPT_NAME | VARCHAR | 50 | null | 0 | Y | '' | 部门名称 |
| OPER_URL | VARCHAR | 255 | null | 0 | Y | '' | 请求URL |
| OPER_IP | VARCHAR | 128 | null | 0 | Y | '' | 主机地址 |
| OPER_LOCATION | VARCHAR | 255 | null | 0 | Y | '' | 操作地点 |
| OPER_PARAM | VARCHAR | 2000 | null | 0 | Y | '' | 请求参数 |
| JSON_RESULT | VARCHAR | 2000 | null | 0 | Y | '' | 返回参数 |
| STATUS | INT | 4 | null | 0 | Y | 0 | 操作状态（0正常 1异常） |
| ERROR_MSG | VARCHAR | 2000 | null | 0 | Y | '' | 错误消息 |
| OPER_TIME | TIMESTAMP | 8 | null | 6 | Y | null | 操作时间 |
| COST_TIME | BIGINT | 8 | null | 0 | Y | 0 | 消耗时间 |

---

### 表 57：SYS_POST（表注释：(无)）

共 10 个字段

| COLUMN_NAME | DATA_TYPE | DATA_LENGTH | DATA_PRECISION | DATA_SCALE | NULLABLE | DATA_DEFAULT | COLUMN_COMMENT |
|-------------|-----------|-------------|----------------|------------|----------|--------------|----------------|
| POST_ID | BIGINT | 8 | null | 0 | N | null | null |
| POST_CODE | VARCHAR | 64 | null | 0 | N | null | null |
| POST_NAME | VARCHAR | 50 | null | 0 | N | null | null |
| POST_SORT | INT | 4 | null | 0 | N | null | null |
| STATUS | CHAR | 1 | null | 0 | N | null | null |
| CREATE_BY | VARCHAR | 64 | null | 0 | Y | '' | null |
| CREATE_TIME | TIMESTAMP | 8 | null | 6 | Y | null | null |
| UPDATE_BY | VARCHAR | 64 | null | 0 | Y | '' | null |
| UPDATE_TIME | TIMESTAMP | 8 | null | 6 | Y | null | null |
| REMARK | VARCHAR | 500 | null | 0 | Y | null | null |

---

### 表 58：SYS_ROLE（表注释：角色信息表）

共 14 个字段

| COLUMN_NAME | DATA_TYPE | DATA_LENGTH | DATA_PRECISION | DATA_SCALE | NULLABLE | DATA_DEFAULT | COLUMN_COMMENT |
|-------------|-----------|-------------|----------------|------------|----------|--------------|----------------|
| ROLE_ID | BIGINT | 8 | null | 0 | N | null | 角色ID |
| ROLE_NAME | VARCHAR | 30 | null | 0 | N | null | 角色名称 |
| ROLE_KEY | VARCHAR | 100 | null | 0 | N | null | 角色权限字符串 |
| ROLE_SORT | INT | 4 | null | 0 | N | null | 显示顺序 |
| DATA_SCOPE | CHAR | 1 | null | 0 | Y | '1' | 数据范围（1：全部数据权限 2：自定数据权限 3：本部门数据权限 4：本部门及以下数据权限） |
| MENU_CHECK_STRICTLY | SMALLINT | 2 | null | 0 | Y | 1 | 菜单树选择项是否关联显示 |
| DEPT_CHECK_STRICTLY | SMALLINT | 2 | null | 0 | Y | 1 | 部门树选择项是否关联显示 |
| STATUS | CHAR | 1 | null | 0 | N | null | 角色状态（0正常 1停用） |
| DEL_FLAG | CHAR | 1 | null | 0 | Y | '0' | 删除标志（0代表存在 2代表删除） |
| CREATE_BY | VARCHAR | 64 | null | 0 | Y | '' | 创建者 |
| CREATE_TIME | TIMESTAMP | 8 | null | 6 | Y | null | 创建时间 |
| UPDATE_BY | VARCHAR | 64 | null | 0 | Y | '' | 更新者 |
| UPDATE_TIME | TIMESTAMP | 8 | null | 6 | Y | null | 更新时间 |
| REMARK | VARCHAR | 500 | null | 0 | Y | null | 备注 |

---

### 表 59：SYS_ROLE_DEPT（表注释：角色和部门关联表）

共 2 个字段

| COLUMN_NAME | DATA_TYPE | DATA_LENGTH | DATA_PRECISION | DATA_SCALE | NULLABLE | DATA_DEFAULT | COLUMN_COMMENT |
|-------------|-----------|-------------|----------------|------------|----------|--------------|----------------|
| ROLE_ID | BIGINT | 8 | null | 0 | N | null | 角色ID |
| DEPT_ID | BIGINT | 8 | null | 0 | N | null | 部门ID |

---

### 表 60：SYS_ROLE_MENU（表注释：角色和菜单关联表）

共 2 个字段

| COLUMN_NAME | DATA_TYPE | DATA_LENGTH | DATA_PRECISION | DATA_SCALE | NULLABLE | DATA_DEFAULT | COLUMN_COMMENT |
|-------------|-----------|-------------|----------------|------------|----------|--------------|----------------|
| ROLE_ID | BIGINT | 8 | null | 0 | N | null | 角色ID |
| MENU_ID | BIGINT | 8 | null | 0 | N | null | 菜单ID |

---

### 表 61：SYS_USER（表注释：用户信息表）

共 20 个字段

| COLUMN_NAME | DATA_TYPE | DATA_LENGTH | DATA_PRECISION | DATA_SCALE | NULLABLE | DATA_DEFAULT | COLUMN_COMMENT |
|-------------|-----------|-------------|----------------|------------|----------|--------------|----------------|
| USER_ID | BIGINT | 8 | null | 0 | N | null | 用户ID |
| DEPT_ID | BIGINT | 8 | null | 0 | Y | null | 部门ID |
| NICK_NAME | VARCHAR | 30 | null | 0 | N | null | 用户昵称 |
| USER_NAME | VARCHAR | 30 | null | 0 | N | null | 用户账号 |
| USER_TYPE | VARCHAR | 2 | null | 0 | Y | '00' | 用户类型（00系统用户 01注册用户） |
| EMAIL | VARCHAR | 50 | null | 0 | Y | '' | 用户邮箱 |
| PHONENUMBER | VARCHAR | 11 | null | 0 | Y | '' | 手机号码 |
| SEX | CHAR | 1 | null | 0 | Y | '0' | 用户性别（0男 1女 2未知） |
| AVATAR | VARCHAR | 100 | null | 0 | Y | '' | 头像路径 |
| PASSWORD | VARCHAR | 100 | null | 0 | Y | '' | 密码 |
| STATUS | CHAR | 1 | null | 0 | Y | '0' | 账号状态（0正常 1停用） |
| DEL_FLAG | CHAR | 1 | null | 0 | Y | '0' | 删除标志（0代表存在 2代表删除） |
| LOGIN_IP | VARCHAR | 128 | null | 0 | Y | '' | 最后登录IP |
| LOGIN_DATE | TIMESTAMP | 8 | null | 6 | Y | null | 最后登录时间 |
| PWD_UPDATE_DATE | TIMESTAMP | 8 | null | 6 | Y | null | 密码最后更新时间 |
| CREATE_BY | VARCHAR | 64 | null | 0 | Y | '' | 创建者 |
| CREATE_TIME | TIMESTAMP | 8 | null | 6 | Y | null | 创建时间 |
| UPDATE_BY | VARCHAR | 64 | null | 0 | Y | '' | 更新者 |
| UPDATE_TIME | TIMESTAMP | 8 | null | 6 | Y | null | 更新时间 |
| REMARK | VARCHAR | 500 | null | 0 | Y | null | 备注 |

---

### 表 62：SYS_USER_POST（表注释：(无)）

共 2 个字段

| COLUMN_NAME | DATA_TYPE | DATA_LENGTH | DATA_PRECISION | DATA_SCALE | NULLABLE | DATA_DEFAULT | COLUMN_COMMENT |
|-------------|-----------|-------------|----------------|------------|----------|--------------|----------------|
| USER_ID | BIGINT | 8 | null | 0 | N | null | null |
| POST_ID | BIGINT | 8 | null | 0 | N | null | null |

---

### 表 63：SYS_USER_ROLE（表注释：用户和角色关联表）

共 2 个字段

| COLUMN_NAME | DATA_TYPE | DATA_LENGTH | DATA_PRECISION | DATA_SCALE | NULLABLE | DATA_DEFAULT | COLUMN_COMMENT |
|-------------|-----------|-------------|----------------|------------|----------|--------------|----------------|
| USER_ID | BIGINT | 8 | null | 0 | N | null | 用户ID |
| ROLE_ID | BIGINT | 8 | null | 0 | N | null | 角色ID |

---


> DM8 表总数：63 张（已过滤 AI_ 表）

---

## 2. ClickHouse · `flight_platform` 数据库

> 连接：`http://localhost:8123`，用户 `flight`，HTTP 接口只读查询
> - ClickHouse 原生不支持表/列注释，故表注释和字段注释列均为空。

### 表 64：AA_AA_FP_bak_20261126（表注释：(无)）

共 6 个字段

| 列名 | 数据类型 | 字段注释 |
|------|----------|----------|
| data_id | UUID |  |
| data_name | String |  |
| milli_sec | Int64 |  |
| pack_index | Int64 |  |
| pack_name | String |  |
| pack_value | Array(Float64) |  |

---

### 表 65：AA_BB_FP（表注释：(无)）

共 6 个字段

| 列名 | 数据类型 | 字段注释 |
|------|----------|----------|
| data_id | UUID |  |
| data_name | String |  |
| milli_sec | Int64 |  |
| pack_index | Int64 |  |
| pack_name | String |  |
| pack_value | Array(Float64) |  |

---

### 表 66：AA_CC_FP（表注释：(无)）

共 6 个字段

| 列名 | 数据类型 | 字段注释 |
|------|----------|----------|
| data_id | UUID |  |
| data_name | String |  |
| milli_sec | Int64 |  |
| pack_index | Int64 |  |
| pack_name | String |  |
| pack_value | Array(Float64) |  |

---

### 表 67：AUDIO_DATA（表注释：(无)）

共 5 个字段

| 列名 | 数据类型 | 字段注释 |
|------|----------|----------|
| data_id | UUID |  |
| data_name | String |  |
| milli_sec | Int64 |  |
| pack_index | Int64 |  |
| pack_value | String |  |

---

### 表 68：DATA_INFO（表注释：(无)）

共 20 个字段

| 列名 | 数据类型 | 字段注释 |
|------|----------|----------|
| aircraft_number | String |  |
| aircraft_type_alias | String |  |
| associated_state | UInt8 |  |
| create_time | DateTime |  |
| data_id | String |  |
| data_name | String |  |
| data_path | String |  |
| data_size | Int32 |  |
| data_type | String |  |
| error_message | String |  |
| factory_number | String |  |
| health_degree | String |  |
| icd_version | String |  |
| packages | String |  |
| parse_priority | UInt8 |  |
| parse_status | UInt8 |  |
| plane_code | String |  |
| plane_type | String |  |
| record_type | String |  |
| update_time | DateTime |  |

---

### 表 69：FM_ICD_RULE（表注释：(无)）

共 25 个字段

| 列名 | 数据类型 | 字段注释 |
|------|----------|----------|
| bit_length | Int32 |  |
| create_time | DateTime |  |
| data_type | String |  |
| format | String |  |
| init_value | String |  |
| notes | String |  |
| packName | String |  |
| param_id | String |  |
| param_name | String |  |
| phy_extent | String |  |
| ploar_definition | String |  |
| rule_md5 | String |  |
| rule_name | String |  |
| sheet_index | Int32 |  |
| signal | String |  |
| signal_class | String |  |
| signal_des | String |  |
| signal_source | String |  |
| signals | String |  |
| start_bit | Int32 |  |
| start_byte | Int32 |  |
| system | String |  |
| type | Int32 |  |
| unit | String |  |
| value_definition | String |  |

---

### 表 70：FP_ICD_RULE（表注释：(无)）

共 29 个字段

| 列名 | 数据类型 | 字段注释 |
|------|----------|----------|
| accuracy | Int32 |  |
| bit_length | Int32 |  |
| create_time | DateTime |  |
| cycle | Int32 |  |
| lower | Float64 |  |
| math_excu | Float64 |  |
| math_lsb | Float64 |  |
| math_mode | Int32 |  |
| note | String |  |
| pack_name | String |  |
| param_name | String |  |
| parse_mode | Int32 |  |
| permission | Int32 |  |
| physical_excu | Float64 |  |
| physical_lsb | Float64 |  |
| physical_mode | Int32 |  |
| physical_show | Int32 |  |
| rule_md5 | String |  |
| rule_name | String |  |
| sheet_index | Int32 |  |
| sheet_name | String |  |
| short_name | String |  |
| start_bit | Int32 |  |
| start_byte | Int32 |  |
| system | String |  |
| type | Int32 |  |
| unit | String |  |
| upper | Float64 |  |
| value_type | Int32 |  |

---

### 表 71：FP_ICD_RULE_bak_20261126（表注释：(无)）

共 29 个字段

| 列名 | 数据类型 | 字段注释 |
|------|----------|----------|
| accuracy | Int32 |  |
| bit_length | Int32 |  |
| create_time | DateTime |  |
| cycle | Int32 |  |
| lower | Float64 |  |
| math_excu | Float64 |  |
| math_lsb | Float64 |  |
| math_mode | Int32 |  |
| note | String |  |
| pack_name | String |  |
| param_name | String |  |
| parse_mode | Int32 |  |
| permission | Int32 |  |
| physical_excu | Float64 |  |
| physical_lsb | Float64 |  |
| physical_mode | Int32 |  |
| physical_show | Int32 |  |
| rule_md5 | String |  |
| rule_name | String |  |
| sheet_index | Int32 |  |
| sheet_name | String |  |
| short_name | String |  |
| start_bit | Int32 |  |
| start_byte | Int32 |  |
| system | String |  |
| type | Int32 |  |
| unit | String |  |
| upper | Float64 |  |
| value_type | Int32 |  |

---

### 表 72：FP_ICD_RULE_old_20261126（表注释：(无)）

共 29 个字段

| 列名 | 数据类型 | 字段注释 |
|------|----------|----------|
| accuracy | Int32 |  |
| bit_length | Int32 |  |
| create_time | DateTime |  |
| cycle | Int32 |  |
| lower | Float64 |  |
| math_excu | Float64 |  |
| math_lsb | Float64 |  |
| math_mode | Int32 |  |
| note | String |  |
| pack_name | String |  |
| param_name | String |  |
| parse_mode | Int32 |  |
| permission | Int32 |  |
| physical_excu | Float64 |  |
| physical_lsb | Float64 |  |
| physical_mode | Int32 |  |
| physical_show | Int32 |  |
| rule_md5 | String |  |
| rule_name | String |  |
| sheet_index | Int32 |  |
| sheet_name | String |  |
| short_name | String |  |
| start_bit | Int32 |  |
| start_byte | Int32 |  |
| system | String |  |
| type | Int32 |  |
| unit | String |  |
| upper | Float64 |  |
| value_type | Int32 |  |

---

### 表 73：FT_RECORDS_DATA（表注释：(无)）

共 30 个字段

| 列名 | 数据类型 | 字段注释 |
|------|----------|----------|
| aircraft_number | String |  |
| aircraft_type_alias | String |  |
| data_ver | UInt8 |  |
| end_time | String |  |
| exported_time | String |  |
| exprote_used_millisec | Int64 |  |
| factory_number | String |  |
| flight_time | String |  |
| landing_time | Array(UInt64) |  |
| left_engine_code | String |  |
| max_tc | String |  |
| mdc_card | String |  |
| note | String |  |
| origin_tc | String |  |
| packages | String |  |
| plane_code | String |  |
| plane_type | String |  |
| process_used_millisec | Int64 |  |
| product_serial | String |  |
| product_type | String |  |
| record_id | String |  |
| record_name | String |  |
| record_type | String |  |
| right_engine_code | String |  |
| sorties_number | UInt8 |  |
| source_issue | String |  |
| src_bytes | Int64 |  |
| start_time | String |  |
| take_off_time | Array(UInt64) |  |
| version | String |  |

---

### 表 74：FlightData20261126_FP（表注释：(无)）

共 6 个字段

| 列名 | 数据类型 | 字段注释 |
|------|----------|----------|
| data_id | UUID |  |
| data_name | String |  |
| milli_sec | Int64 |  |
| pack_index | Int64 |  |
| pack_name | String |  |
| pack_value | Array(Float64) |  |

---

### 表 75：GDAS_ICD_RULE（表注释：(无)）

共 8 个字段

| 列名 | 数据类型 | 字段注释 |
|------|----------|----------|
| create_time | DateTime |  |
| data_type | String |  |
| icd_version | String |  |
| index | Int32 |  |
| param_id | String |  |
| param_name | String |  |
| rule_md5 | String |  |
| systemName | String |  |

---

### 表 76：ICD_VERSION_INFO（表注释：(无)）

共 7 个字段

| 列名 | 数据类型 | 字段注释 |
|------|----------|----------|
| aircraft_type | String |  |
| create_time | DateTime |  |
| icd_type | UInt8 |  |
| icd_version | String |  |
| md5 | String |  |
| suffix | String |  |
| update_time | DateTime |  |

---

### 表 77：MULTIMEDIA_INFO（表注释：(无)）

共 11 个字段

| 列名 | 数据类型 | 字段注释 |
|------|----------|----------|
| bit_rate | UInt32 |  |
| channel | UInt8 |  |
| create_time | DateTime |  |
| data_id | String |  |
| encoding_format | String |  |
| frame_rate | String |  |
| initial_frame_rate | UInt32 |  |
| initial_sampling_rate | UInt32 |  |
| resolution | String |  |
| sampling_rate | UInt32 |  |
| update_time | DateTime |  |

---

### 表 78：RE_RECORDS_DATA（表注释：(无)）

共 11 个字段

| 列名 | 数据类型 | 字段注释 |
|------|----------|----------|
| Rule | String |  |
| create_time | DateTime |  |
| data_id | String |  |
| data_name | String |  |
| data_type | UInt8 |  |
| id | String |  |
| packages | String |  |
| record_id | String |  |
| record_name | String |  |
| rule_md5 | String |  |
| update_time | DateTime |  |

---

### 表 79：TEST_ICD_RULE（表注释：(无)）

共 8 个字段

| 列名 | 数据类型 | 字段注释 |
|------|----------|----------|
| create_time | DateTime |  |
| data_type | String |  |
| icd_version | String |  |
| index | Int32 |  |
| param_id | String |  |
| param_name | String |  |
| rule_md5 | String |  |
| start_name | String |  |

---

### 表 80：VIDEO_DATA（表注释：(无)）

共 5 个字段

| 列名 | 数据类型 | 字段注释 |
|------|----------|----------|
| data_id | UUID |  |
| data_name | String |  |
| milli_sec | Int64 |  |
| pack_index | Int64 |  |
| pack_value | String |  |

---


> ClickHouse 表总数：17 张（已过滤 AI_ 表）

---

> 结束。以上均为本地只读探测结果，未修改任一数据库。
