# task-02.2 问题登记：一期判读规则工程导入的后端匹配阶段循环查库，耗时秒级

状态：🔨 实施完成，待 2 项验证确认（F5.3 空工程复跑 / F5.5 人工眼验）；代码提交 `9b81e864`
编号说明：`task-02.1` 是「模板管理界面优化」，本任务同属模板/导入域，沿用 02 系列。

---

## 1. 用户反馈原文

> 这个功能的后端好像是在循环去读数据库匹配，有些慢，查询一下

指向的功能：**规则列表 → 工程 → 文件夹 →「导入模板」按钮**（一期 DataDiagnostics 规则工程导入向导）。

## 2. 复现路径

1. 准备一期（DataDiagnostics）导出的规则工程 XML 文件
2. 规则列表 → 进入某工程的某文件夹 → 点「导入模板」
3. 向导第 1 步上传文件（解析）→ 第 2 步选工程与机型 → **第 3 步「检查与匹配」**
4. **现象**：第 3 步耗时明显（秒级甚至更久），期间界面无反馈；前端该接口的 timeout 被放宽到 60s

## 3. 影响

| 项 | 说明 |
|---|---|
| 体验 | 匹配阶段长时间无响应；一期工程规模越大越慢（耗时随节点/字段数线性增长） |
| 请求量 | 匹配阶段的数据库查询次数 ≈ `节点数×3 + 字段数×(1~3)`，一次导入可能上千次单条查询 |
| 已知妥协 | 前端 timeout 被设为 preview 30s / resolve-preview 60s / import 120s —— 说明慢的问题早被感知，但没根治 |

## 4. 初步定位（详见 [analysis.md](./analysis.md)）

后端 `TemplateImportService` 在**循环体内逐条查库**，共三处 N+1：

| # | 位置 | 现象 |
|---|---|---|
| ① | `TemplateImportService.resolveKeyword()`（`:551-561`） | `getKeywordCatalogEntriesByCodes(List.of(单个code))` —— 每次只传一个 code，而该方法内部本身是 **3 次查询** |
| ② | `TemplateImportService.resolveField()`（`:597`）→ `IcdFieldMatcher.match()` | 每次调用查 1~3 次 ICD 字段 |
| ③ | `TemplateImportService:991` | `blockMapper.selectIcdBlockById(...)` 在循环里逐个查 block（字段已批量查过，block 却是逐个查） |

**关键对照**：项目里已有正确范式 —— `KeywordReferenceValidator`（模板校验器）用的是**同一个 repository、同一个方法**，但它**一次传全部 codes 并建 Map 缓存**。⇒ 不是能力缺失，是导入服务没沿用现成写法。

## 5. 关联文档

- [analysis.md](./analysis.md) —— 完整证据、放大倍数、批量方案对比
- [spec.md](./spec.md) —— 任务规格与决策点
- [tasks.md](./tasks.md) —— 流程与步骤清单
