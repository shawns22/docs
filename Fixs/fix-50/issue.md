# fix-50 · ICD 信息视图总线选择与 Block 分组

2026-12-12 | 中 | 前端牵头 | 已闭环（2026-12-12）

总线框显示 BUS1，展开却提示“无数据”。AsyncDetail、StofDetail、TemplateDetail 共用的 src/renderer/src/data/icd/messageDetail.js 中 busOptions 为空数组。现有余度选择器 IcdRedundancySelect.vue 提供 CHA 至 CHD。

左树中，test_ICD 下的 Block 直接平铺，无法按总线和余度浏览。需求是在每个 ICD 下增加一层可折叠的组合节点，并保留原报文操作。
