# fix-54 · 本地 ICD XML 的 Block 与 Field 导入分析

2026-12-13 ｜ 源码分析 ｜ [问题单](issue.md)

## 1. 结论

普通报文的消息 ID 经过进制转换，数值仍可还原。套表的消息 ID 需要沿子表的父关系查找。变量的业务编码经过回退和去重，未必等于 XML 原始 ID。三种情况要分别处理。

分析范围为 ICD 管理中的“导入本地 ICD”。不包含外部数据源同步或手工新建。下文的表格样例用于解释算法，未读取客户数据。匹配部分依据工作区中尚未验证的 fix-53 代码。

## 2. 从上传到写入

1. [LocalIcdImportDialog.vue](../../../frontend/flight-platform-frontend/src/renderer/src/components/icd/LocalIcdImportDialog.vue) 调用 [importLocalIcdXml](../../../frontend/flight-platform-frontend/src/renderer/src/api/icd/icdApi.js#L79)，将文件、机型 ID、版本名称和版本编码以表单提交至 `POST /icd/version/import`。
2. [LocalIcdXmlImportService](../../../backend/flight-platform-backend/flight-platform-app/src/main/java/com/huike/flight/platform/business/icd/importing/LocalIcdXmlImportService.java#L39) 生成版本雪花 ID，记录来源 XML 和文件名。先解析文件，再进入写入事务。
3. [LocalIcdXmlParser](../../../backend/flight-platform-backend/flight-platform-app/src/main/java/com/huike/flight/platform/business/icd/importing/LocalIcdXmlParser.java#L45) 遍历 `device/plug/channel`，先收集总线 UUID，再处理信号类型为 `Mil1394B` 的通道。其余通道计入跳过数量。
4. 事务内锁定机型，插入新版本，再按每批 500 条依次写入 `icd_block` 和 `icd_field`。同一机型下版本名称或编码冲突时返回错误。导入不会按消息 ID 覆盖已有版本。

## 3. Block 的转换

| 来源 | 落库字段 | 处理 |
|---|---|---|
| 应用生成 | id、version_id | 新报文主键及本次版本主键 |
| id、uuid、name | block_code | 依次取首个非空值，最长 128 |
| name、description | block_name、description | 保存报文名称和描述 |
| asyn-block、nest-level | block_type | 空或 0 为 ASYNC，1 为 TEMPLATE。其他层级拒绝 |
| stof | block_type、message_id | STOF 固定为 2629536，即 0x281FA0 |
| message-id | message_id | 普通和套表父包按十进制读取，范围 0 至 4294967295，转为带 0x 前缀的大写十六进制，不补零 |
| size、size-unit | block_size | 空单位或 byte 按字节保存，bit 向上取整为字节 |
| 通道、总线 | bus、redundancy | 优先内联总线，否则按 bus-href 查 UUID。总线名优先用短横线、其次用下划线拆出余度前缀，未拆分时余度取通道名称 |
| 出现顺序 | sort_order | 顶层从 1 递增，子表在各自父包内另行编号 |

例如 XML 的 128、16512、32896、49280 分别存为 `0x80`、`0x4080`、`0x8080`、`0xC080`。本地 XML 读取使用十进制 Long.parseLong，不能据此推断输入也接受 0x 前缀。下游匹配须比较数值，不能直接比较字符串。

### 套表包和子表

父包记录控制字的名称、编码、字节偏移、位偏移和位长。必须至少有一个 nest-table。每张子表必须恰有一个带 control-word-value 的直属字段，同一父包内控制值必须唯一。子表没有名称时使用“表”加控制值。

| 示意主键 | 名称 | 类型 | 父报文 | 消息 ID | 控制值 |
|---|---|---|---|---|---|
| 100 | Block1 | TEMPLATE | 空 | 0x80 | 空 |
| 101 | 表0 | NESTED_TABLE | 100 | 空 | 0 |
| 102 | 表1 | NESTED_TABLE | 100 | 空 | 1 |

子表继承父包大小、总线和余度。解析器只在父包设置消息 ID，子表通过 parent_block_id 指向父包。表0 的 F001 所属 block_id 是 101，需访问 100 才能取得消息 ID 128。表1 若也含 F001，同一组合会得到两个候选。不能丢掉子表或默认选第一张表。

## 4. Field 的转换

解析器递归读取每层直属 field。普通报文与 STOF 从报文本身开始，套表从各 nest-table 开始。子变量沿用所属报文，parent_field_id 指向父变量的新主键。

| 来源 | 落库字段 | 处理 |
|---|---|---|
| 应用生成 | id、block_id、parent_field_id | 内部雪花主键和关联键，不能当作一期变量 ID |
| id、uuid、name | field_code | 按顺序回退，全部为空则拒绝。同级去重，最长 128 |
| name | field_name | 缺失时使用回退前确定的编码。中英文逗号和中文分号转英文分号，中文冒号转英文冒号 |
| type | data_type | 转小写，byte 和 char 转 int8，不支持的类型拒绝 |
| byte-offset、bit-offset、size | byte_offset、bit_offset_start、bit_size、bit_offset_end | 位结束值为起始位加位长减 1 |
| default-value、unit、min-value、max-value | default_value、unit、min_value、max_value | 默认值、单位、上下限 |
| formula | formula | 现状将空、斜杠、Y=X、tbd 置空，只处理中文括号及 0.01X 的乘号。fix-54 要求改为规范化后入库，保留 Y=X |
| polarity、description | polarity、description | 保存极性和描述 |
| 同级出现顺序 | sort_order | 每层从 1 递增 |

### 重复编码为什么不能直接去后缀

解析器先预留同级 XML 已有编码，随后为重复项选择从 __2 开始的未占用后缀，必要时截短主体。示例中第三项原本就叫 F001__2。

| XML 顺序 | 原始 ID | 实际 field_code |
|---|---|---|
| 1 | F001 | F001 |
| 2 | F001 | F001__3 |
| 3 | F001__2 | F001__2 |

只匹配 F001 会漏掉第二项，甚至把第一项误认为唯一匹配。直接删除所有末尾序号又会把第三项错误合并。不同父字段下的同名编码可以同时保留，因为去重集合按同级建立。

## 5. 对外部模板导入的影响

[DataDiagnosticsXmlParser](../../../backend/flight-platform-backend/flight-platform-app/src/main/java/com/huike/flight/platform/business/template/importing/DataDiagnosticsXmlParser.java#L209) 读取 fieldId 和 messageId，子字段缺消息 ID 时可继承上层值。[IcdFieldMatcher](../../../backend/flight-platform-backend/flight-platform-app/src/main/java/com/huike/flight/platform/business/template/importing/IcdFieldMatcher.java) 当前按目标机型和版本建索引，组合直属报文消息 ID 与 field_code。应区分以下情形。

| 情形 | 风险与建议 |
|---|---|
| 普通报文、STOF | 双方把消息 ID 规范为十进制，变量 ID 保持字符串和前导零 |
| 子表无消息 ID | 通过同版本父包读取，父包缺失时给出明确提示。可先在读取端兼容历史数据 |
| 同一消息下多个子表、位域或余度 | 保留所有候选。仅在源数据确有可靠控制值或层级标识时进一步缩小范围 |
| 重复变量 ID 已改写 | 评估独立保存原始 ID 与来源类型，继续保留唯一编码。旧数据需结合原文件判断 |
| 变量 ID 缺失 | 标明使用 UUID 或名称回退的情况，避免把展示名称当作已确认的源 ID |
| 批量手工关联 | 没有可靠证据区分子表时，避免把一次选择扩散到其他控制值下的同 ID 变量 |

fix-53 在解析时读取外部模板的源变量 ID，问题表不新增字段，无法据此还原 ICD 导入时已被改写的原始 ID。

## 6. 实施前待核实

- 取一组对应的本地 ICD XML 和 DataDiagnostics 文件，对照 fieldId、id、uuid、控制值及父级路径，确认不同来源是否遵守同一标识约定。
- 在达梦测试版本核对直属报文、父包、变量编码及候选数量，重点区分零候选、唯一候选和多候选。检查未匹配与误匹配两种风险。
- 评审读取端兼容、原始 ID 保存、历史版本处理的边界。没有可靠原文件时，不能自动反推原始编码。

以上为待验证方案，未实施数据库迁移或历史数据修复。
