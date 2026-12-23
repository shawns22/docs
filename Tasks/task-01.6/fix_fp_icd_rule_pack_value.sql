-- ============================================================================
-- ClickHouse 表 flight_platform.FlightData20261126_FP 物理表 pack_value 扩容修改
-- 执行前提：已备份表 flight_platform.FlightData20261126_FP_bak_20261130
-- 修改内容：将 pack_value 从 44 个 Float64 元素扩展到 220 个元素
-- 原因：DM8 ICD 版本 1002 中 group 域（bit32/bit16）包含离散子变量，
--       pack_value 需要为每个子变量预留位置（填 0.0 占位符）
-- ============================================================================

-- 修改说明：
-- 按 DM8 ICD 字段 sort_order 顺序，在每个 group 域之后插入相应数量的 0.0：
--   1. Field0 (bit32)      -> 后插 32 个 0.0  (其32个bool子变量)
--   2. 心跳字 ~ 空中距离    -> 无子变量，34个普通字段
--   3. 故障字1 ~ 故障字8   -> 各后插 16 个 0.0 (每个16个bool子变量)
--   4. 起落架开关信号字    -> 后插 16 个 0.0 (16个bool子变量)
--
-- 新 pack_value 长度：44 + 32 + 8*16 + 16 = 220
-- 4个block结构完全一致，可统一修改。

ALTER TABLE flight_platform.FlightData20261126_FP
UPDATE pack_value = arrayConcat(
    arraySlice(pack_value, 1, 1),           -- 原索引1: Field0 (bit32, group域)
    arrayMap(x -> toFloat64(0), range(32)), -- Field0的32个子变量占位 (Bool Field-0~31)
    arraySlice(pack_value, 2, 34),          -- 原索引2-35: 心跳字到空中距离 (34个普通字段)
    arraySlice(pack_value, 36, 1),          -- 原索引36: 故障字1 (bit16, group域)
    arrayMap(x -> toFloat64(0), range(16)), -- 故障字1的16个子变量占位
    arraySlice(pack_value, 37, 1),          -- 原索引37: 故障字2 (bit16, group域)
    arrayMap(x -> toFloat64(0), range(16)), -- 故障字2的16个子变量占位
    arraySlice(pack_value, 38, 1),          -- 原索引38: 故障字3 (bit16, group域)
    arrayMap(x -> toFloat64(0), range(16)), -- 故障字3的16个子变量占位
    arraySlice(pack_value, 39, 1),          -- 原索引39: 故障字4 (bit16, group域)
    arrayMap(x -> toFloat64(0), range(16)), -- 故障字4的16个子变量占位
    arraySlice(pack_value, 40, 1),          -- 原索引40: 故障字5 (bit16, group域)
    arrayMap(x -> toFloat64(0), range(16)), -- 故障字5的16个子变量占位
    arraySlice(pack_value, 41, 1),          -- 原索引41: 故障字6 (bit16, group域)
    arrayMap(x -> toFloat64(0), range(16)), -- 故障字6的16个子变量占位
    arraySlice(pack_value, 42, 1),          -- 原索引42: 故障字7 (bit16, group域)
    arrayMap(x -> toFloat64(0), range(16)), -- 故障字7的16个子变量占位
    arraySlice(pack_value, 43, 1),          -- 原索引43: 故障字8 (bit16, group域)
    arrayMap(x -> toFloat64(0), range(16)), -- 故障字8的16个子变量占位
    arraySlice(pack_value, 44, 1),          -- 原索引44: 起落架开关信号字 (bit16, group域)
    arrayMap(x -> toFloat64(0), range(16))  -- 起落架开关信号字的16个子变量占位
)
WHERE 1;

-- ============================================================================
-- 验证查询（执行后运行，只读）：
-- 1. 确认所有行 pack_value 长度变为 220
-- SELECT pack_name, pack_index, length(pack_value) AS new_len
-- FROM flight_platform.FlightData20261126_FP
-- LIMIT 5;
--
-- 2. 确认没有异常长度（应全部为 220）
-- SELECT length(pack_value) AS len, count() AS cnt
-- FROM flight_platform.FlightData20261126_FP
-- GROUP BY len
-- ORDER BY len;
-- ============================================================================
