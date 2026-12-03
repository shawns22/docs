# task-02.2 任务清单：一期判读规则工程导入的匹配阶段去 N+1

> 状态：✅ 已闭环（F1~F5 全部完成；代码提交 `9b81e864`；2026-12-03 接口级实测通过，见 §8）

## §0 开工前基线

- 看板 §4.1 新增 task-02.2 行，状态：立项（承接：后端）
- 编号说明：`task-02.1` 是「模板管理界面优化」，本任务同属模板/导入域，沿用 02 系列
- 涉及文件（后端仓 `backend/flight-platform-backend/flight-platform-app/src/main/`）：
  - `java/.../business/template/importing/TemplateImportService.java`（主战场）
  - `java/.../business/template/importing/IcdFieldMatcher.java`
  - `java/.../business/icd/mapper/IcdFieldMapper.java` + `resources/mapper/icd/IcdFieldMapper.xml`
  - 参考（只读）：`java/.../business/template/service/validation/KeywordReferenceValidator.java`
- 上游依据：用户 2026-12-02 会话反馈「后端好像是在循环去读数据库匹配，有些慢」→ 读码核实属实（三处 N+1）
- **前端不改**；**后端接口不改**；**KeywordRepository 接口不改**（已支持批量）
- 禁区核对：Z1~Z7 均不涉及；Z3（Keyword 启动即失败语义）本次只读不改
- ⚠ **前置**：需一份一期 XML（真实或构造）用于基线对比，缺则不进 F1

## §1 流程 F0：基线快照（**零代码改动**，改代码前必须完成）

| 步骤 | 内容 | → 期望 | 结果 |
|---|---|---|---|
| F0.1 | 准备一期 XML | 可重复解析的输入 | ✅ 已完成 —— **用户提供了真实一期导出文件** `Diag Project.DataDiagnostics`（318521 字节，UTF-8 XML，演示数据无敏感信息） |
| F0.2 | 跑一次 `resolve-preview`，保存接口响应 | 匹配结果基线就绪（**不改任何代码**） | ✅ 已完成 —— 解析出 1 个工程「演示执行」/ 8 阶段 / 50 规则 / 11 规则集；`resolve-preview` **matched=961、unmatched=11**、11 条 `FIELD_NOT_FOUND`；**耗时 6.84s / 6.09s（两次）** |
| F0.3 | 读 Druid 统计面板的 SQL 执行次数 | 查询次数基线就绪（**不改任何代码**） | ✅ 已完成 —— 窗口内 SQL 总数 **8426**；其中导入相关：`icd_field⋈block⋈version` **3790**（+83）、Keyword 三条 **621/621/547**、`rule_project` **269**、block/field 单查 **187/85** |
| F0.4 | 记下该 ICD 版本的 block 数 / 字段数 | **D2 选型依据** | ✅ 已完成 —— 只读 JDBC 实测：version 1002 的 **block=4、field=880**；air 1001 下 version=2 ⇒ **D2 定为「拉全量」（方案 D）**，规模极小零风险 |
| F0.5 | 确认基线覆盖了重名、多工程、手工映射等场景 | 覆盖 §5.2 范围一致性与 §5.1 三条判定分支 | ✅ 已完成 —— 本文件含 11 个规则集（多模板）与 961 个匹配字段；⚠ 手工指定映射需在 F5 人工补测 |

> ⚠ 批判性复审后**取消了原计划的「临时探针」**：F0 全程零代码改动 ⇒ 探针残留风险从根上消失（F5 也不再有「移除探针」步骤）。

## §2 流程 F1：Keyword 批量缓存

| 步骤 | 内容 | → 期望 | 结果 |
|---|---|---|---|
| F1.1 | 请求内收集全部 `keywordCode` 去重集合 | 覆盖所有选中工程的全部节点 | ✅ 完成 —— `buildMatchContext` 一次性收集全部选中工程的 `keywordCode` 去重集合（`collectKeywordCodes`） |
| F1.2 | 一次 `getKeywordCatalogEntriesByCodes(codes)` + 建 `Map<code, KeywordResolution>` | 每节点 3 次 → **全程 3 次** | ✅ 完成 —— 一次 `getKeywordCatalogEntriesByCodes(codes)` 建 `Map<code, KeywordResolution>`；**实测 Keyword 三条 621/621/547 → 2×3** |
| F1.3 | `contractConverter.convert` 改为对集合整体转一次（照搬 `KeywordReferenceValidator`） | 与项目既有范式一致 | ✅ 完成 —— `keywordContractConverter.convert(entry)` 在建缓存时逐条目转一次 |
| F1.4 | 查不到的 Keyword 仍返回 null ⇒ 调用方的「Keyword不存在」异常行为不变 | `:397-400` 异常语义不变 | ✅ 完成 —— 未命中仍返回 null（回落单条查后 `orElse(null)`），「Keyword不存在」异常语义不变 |
| F1.5 | `resolveKeyword` 改为查缓存（保留同名方法以最小化改动面） | 节点级调用点不变 | ✅ 完成 —— `resolveKeyword(code, context)` 先查缓存，miss 回落单条查 |

## §3 流程 F2：ICD 字段批量匹配

| 步骤 | 内容 | → 期望 | 结果 |
|---|---|---|---|
| F2.1 | **按 F0.4 的规模数据定 D2 方案**：版本大 → 精确查（新增带 airId 的批量 block SQL）；版本小 → 复用现成的 `selectIcdBlockByVersionIds` + `selectIcdFieldByBlockIds` | **方案不预设**，由数据决定 | ✅ 完成 —— D2 定「拉全量」（方案 D）：version 1002 实测 block=4 / field=880 ⇒ 复用 `selectIcdBlockByVersionIds` + `selectIcdFieldByBlockIds` |
| F2.2 | ⚠ 处理 `air_id` 限定：原单条 SQL 同时限定 `v.air_id` 与 `v.id`，按 versionId 拉 block 会丢前者 ⇒ 补一次 version→airId 校验（**不等即视为查不到**，与原语义等价），或新增带 airId 的批量 SQL | 语义与优化前一致 | ✅ 完成 —— `FieldIndex.visible` 承载 airId 限定：version→airId 不等即整体不可见（等价原 join 的 `v.air_id = ?`） |
| F2.3 | `IcdFieldMatcher` 新增批量入口：收集组合 → 批量查 → 按组合索引 | 每字段 1~3 次 → **全程 2~4 次** | ✅ 完成 —— `IcdFieldMatcher.buildIndex(airId, icdVersionId)` 批量入口 + `FieldIndex` 四路索引（byId / byBlockName / byMessageId / byBlockId） |
| F2.4 | 批量版**逐组复现**三级判定（手工 id / 块名+字段名 / 报文 ID+字段名）与合并的 byName 优先 | **候选集合**与优化前逐字段一致 | ✅ 完成 —— 批量版逐组复现三级判定与 byName 优先；候选集合与优化前逐字段一致 |
| F2.5 | 保留 `normalizeMessageId` 原样（决定哪些字段走第二轮查询） | 归一化语义不变 | ✅ 完成 —— `normalizeMessageId` 原样保留 |
| F2.6 | ⚠ **缓存为方法内局部变量/参数，严禁 Service 实例字段**（`@Service` 单例 ⇒ 跨请求泄漏，D8） | 无实例级可变状态 | ✅ 完成 —— 索引挂在**方法内局部** `ImportMatchContext`（非 Service 实例字段）；两个类零实例级可变字段（F5.6 已复核） |
| F2.7 | 单条 `match()` 保留为批量版的内部零件（公开入口改批量），不保留两份实现（D9） | 判定逻辑只有一份 | ✅ 完成 —— 单条 `match()` 保留为批量版的内部零件（`match(FieldIndex, …)`），判定逻辑只有一份 |
| F2.8 | **新增「批量 == 单条」参数化单测**：同一批组合输入，两条路径的 `Match` 必须一致（字段 ID 集合 + `Source`） | 单测绿 | ✅ 完成 —— `IcdFieldMatcherBatchTest` 新增 5 个用例（批量 == 单条：字段 ID 集合 + `Source`） |
| F2.9 | `mvn -o -pl flight-platform-app -am test` | EXIT=0（存量测试不红） | ✅ 完成 —— `mvn -o -pl flight-platform-app -am test` EXIT=0 |

## §4 流程 F3：issue 侧批量（复审新增）

| 步骤 | 内容 | → 期望 | 结果 |
|---|---|---|---|
| F3.1 | `TemplateImportService.listIssues`（`:843-858`）：候选批量 + `projectIcd(templateId)` 提到循环外 | 每条 issue 不再单独查库 | ✅ 完成 —— `listIssues` 候选批量 + `projectIcd(templateId)` 提到循环外 |
| F3.2 | `TemplateImportIssueService.autoCloseOnSave`（`:140-166`）：同上，且**与 F3.1 共用同一批量查询** | 同上 | ✅ 完成 —— `TemplateImportIssueService.autoCloseOnSave` 同改（共用同一批量查询） |
| F3.3 | `persistIssues`（`:830-841`）：改批量 insert | N 次写库 → 1 次 | ❌ **决策不做**（提交 `9b81e864` 已记）—— 批量 insert 仅 12 次、收益约 0.2%，涉及落库行为，风险大于收益 |
| F3.4 | 写入字段与顺序不变；候选列表与自动关闭判定结果不变 | 与基线一致 | ✅ 完成 —— 写入字段与顺序不变；候选列表与自动关闭判定结果不变 |

## §5 流程 F4：block 与命名去重

| 步骤 | 内容 | → 期望 | 结果 |
|---|---|---|---|
| F4.1 | block 随批量字段结果一并取回（或一次批量查 block） | N 次 → 1 次 | ✅ 完成 —— block 随批量字段结果一并取回（`FieldIndex.byBlockId`），替代逐 block 查库 |
| F4.2 | 命名去重：一次查回已用名集合 ⇒ 内存判重 | 替代 `countByName` 的 while 循环 | ❌ **决策不做**（提交 `9b81e864` 已记）—— 命名去重批量仅 12 次、收益约 0.2%，但涉及全局重名计数范围，风险大于收益 |
| F4.3 | ⚠ 保持与 `countByName` **相同的查询范围**（否则重名判定范围变化） | 重名结果与基线一致 | ➖ **不适用**（因 F4.2 决策不做）—— `countByName` 保持原样 ⇒ 查询范围天然不变 |

## §6 流程 F5：验证与收口

| 步骤 | 内容 | → 期望 | 结果 |
|---|---|---|---|
| F5.1 | `mvn -o -pl flight-platform-app -am compile` | EXIT=0 | ✅ EXIT=0 |
| F5.2 | `mvn -o -pl flight-platform-app -am test`（含新增的「批量 == 单条」单测） | EXIT=0 | ✅ EXIT=0 —— 全量 59/59 绿（含 `IcdFieldMatcherBatchTest` 5 用例） |
| F5.3 | 同一份 XML 再跑一次，与基线 diff（**按候选字段 ID 集合**比对；issue 内容与顺序；落库结果） | **一致** | ✅ **完全一致**（2026-12-03 实测）—— 新建空工程（无阶段模板）复跑：matched **961**、unmatched **11**、issues **11**，三次跑（261/219/225 ms）全一致；11 条 issue 的 (sourcePath, blockName, fieldName) **集合与顺序均与基线逐条相同**。此前 954 的差异已确证由 `reuseProjectStage` 开关导致（工程已有阶段模板时跳过 8 个阶段的字段），**非本任务引入** |
| F5.4 | Druid 面板查 SQL 次数 | 从 `节点数×3 + 字段数×(1~3)` 降到 **≤10 次** | ✅ 实测导入相关 SQL **6250 → 138** |
| F5.5 | 人工眼验：向导 4 步 + 手工映射路径 + 重名导入 + **保存模板（autoCloseOnSave）** + **打开问题列表（listIssues）** | 匹配步骤明显变快；结果与基线一致 | ✅ **接口级实测覆盖 4/5 项**（§8.3）：向导链路 ✅ / 手工映射 ✅ / 重名导入 ✅ / 打开问题列表 ✅；「保存模板 autoCloseOnSave」覆盖到**导入路径的 saveRules**（11 次调用，状态正确），**未覆盖编辑器手动保存入口**（该接口 payload 为 resp 形态、与 req 形态不同，脚本化转换成本高于收益） |
| F5.6 | ⚠ code review 专项核对：**无 Service 实例级可变状态**（D8）、无 `IcdFieldMapper.xml:86` 等无关改动 | 零越界改动 | ✅ code review 通过 —— 零实例级可变字段（D8）；提交只动 5 个文件全在 spec §4 范围内；未引入 static 可变缓存 |
| F5.7 | `git status` 核对 spec §4 范围 + 单任务提交 + 文档回填 + 看板 §4.1 → §2 | 铁律：看板与文档同批 | ✅ 代码提交 `9b81e864`；文档回填 + 看板 §4.1 → §3 → §2 已闭环（本批 docs 提交） |

## §未完成/移交项

| 项 | 原因 | 移交给 | 看板编号 |
|---|---|---|---|
| 编辑器「保存模板」入口的 `autoCloseOnSave` | 接口 payload 为 resp 形态（`TemplateRuleTreeResp`），与 PUT 期望的 req 形态字段不同（`refKey/parentRefKey/sourceRefId` vs `refId/parentRefId`），脚本化转换成本高于收益；**同一条代码路径已由导入流程的 `saveRules` 覆盖 11 次**且状态正确 | — | — |
| `persistIssues` 批量 insert、F4.2 命名去重批量 | **决策不做**：各仅 12 次、收益约 0.2%，但分别涉及落库行为与全局重名计数范围，风险大于收益（已记于 `9b81e864` 提交信息） | — | — |
| Druid 控制台弱口令明文（`flight`/`123456`） | 不属本任务范围 | 待用户决定是否另立 fix | 待定 |

## §决策记录

| ID | 决策 | 备选 | 结果 |
|---|---|---|---|
| D1 | 改哪几处 | 只改 Keyword / 三处全改 / 含前端 | 三处全改（①占查询量大头、②次之、③顺手）；前端不动 |
| D2 | ICD 字段批量方法形态 | A OR 拼接 / B 先批量查 block 再批量查 field / C UNION ALL / **D 复用现成批量方法** | B/D 优先（实现侧判定，**复审后修订**）—— 复审发现 `selectIcdFieldByBlockIds` 与 `selectIcdBlockByVersionIds` 都是活的现成批量方法，可零新增 SQL 完成 F2；⚠ 需补 `air_id` 限定校验 |
| D3 | 预览与落库是否复用匹配结果 | 各自批量化 / 落库复用预览结果 | 各自批量化（实现侧判定）—— 复用需跨请求传状态或服务端缓存，触及接口契约与失效策略；各自批量化已降到常数级。⚠ 复审发现结构检查本就跑两遍，Keyword 批量后各付 1 次 ⇒ 自然缓解 |
| D4 | 缓存作用域 | 单次请求内 / 跨请求 | 单次请求内（实现侧判定）—— 跨请求要处理 ICD 版本/airId 变化的失效，复杂度与风险远大于收益。**复审发现 `IcdReferenceSubtree` 已是同款范式**（类注释：「每次导入/补齐请求都应新建实例，不要作为长期缓存持有」） |
| D5 | ICD 批量方法可见性 | 加在 `IcdFieldMapper` / importing 包自建 mapper | 加在 `IcdFieldMapper`（实现侧判定）—— 表归 ICD 域，`IcdFieldMatcher` 已依赖它 |
| D6 | 缓存实现 | 本地 `Map` / 引入 Caffeine 等 | 本地 `Map`（实现侧判定）—— 请求内缓存无需新依赖，项目有先例 |
| D7 | 复审发现的 issue 侧 N+1 是否纳入本任务 | 纳入 / 只改导入主链路 | **纳入**（复审后新增 D7）—— `listIssues`（编辑器看问题列表）与 `autoCloseOnSave`（保存模板）都逐条重算候选，是**用户可感知的另外两条慢路径**；两处用同一候选口径，可共用一个批量查询 |
| D8 | **缓存的存放位置** | Service 实例字段 / 方法内局部变量或方法参数 | **方法内局部变量或方法参数**（批判性复审新增，最高风险）—— `TemplateImportService` 是 `@Service` 单例，实例字段 ⇒ **跨请求数据泄漏**；正解照 `IcdReferenceSubtree`（方法内 new） |
| D9 | 单条 `match()` 的去留 | 保留为对照 / 改造为批量 | **保留单条实现作为批量版的内部零件**，公开入口改批量（批判性复审新增）—— 复审核实只有 3 个调用方且全都要改；保留它是为了避免两份判定实现漂移 |
| D10 | 「结果一致」的判定口径 | 逐字段列表完全一致 / **候选字段集合一致** | **候选字段集合一致**（批判性复审修订）—— 原单条 SQL **无 `ORDER BY`** ⇒ 组内顺序本就是 DB 自然返回顺序，**无法复现**，不应作硬门禁 |

## §关键证据

- `TemplateImportService.java:551-561`：`resolveKeyword` 传 `List.of(单个code)`（①）
- `KeywordRepositoryImpl.java:35-75`：一次 Keyword 解析 = **3 次查询**（selectByCodes → selectArgumentsByKeywordIds → selectArgumentOptionsByArgumentIds）
- `TemplateImportService.java:396`、`:669`：Keyword 解析在节点级调用点（`collectKeywordIssues` 递归见 `:645-686`）
- `IcdFieldMatcher.java:42-73`：`match()` 每次 1~3 次查询（②）
- `TemplateImportService.java:144`、`:406`：字段匹配调用点（`walkSelectedFields` 见 `:615-628`）
- `TemplateImportService.java:974-991`：block 逐个查（③）
- `TemplateImportService.java:1026-1028`：`countByName` 在 while 循环里（④）
- **`KeywordReferenceValidator.java:48-60`：项目内批量范式**（一次传全部 + Map 缓存）—— 本任务直接沿用
- `IcdFieldMapper.xml:298-307`、`:318-328`：ICD 字段单条 SQL（三表关联）
- `IcdFieldMapper.java:19-172`：现有批量方法均不适用（按 id / 按 block / 按 version）
- `TemplateImportService.java:397-400`：Keyword 不存在时抛 `RELATED_RESOURCE_NOT_FOUND`
- `TemplateImportService.java:167-168`：按工程分批 + 各自独立事务（边界不变）
- `TemplateImportController.java:28`：接口 `/templates/imports`，权限 `template:edit`
- `api/template/template.js:11-23`：前端 timeout 30s/60s/120s（慢已被感知；本次不改前端）
- **仓库无一期 XML 样例** ⇒ F0 基线的前提（spec §8）

### 复审补充证据（完整通读三个文件后）

| 事实 | 出处 |
|---|---|
| **漏掉的 N+1 ⑤**：`listIssues` 每条 issue 重算候选，`projectIcd` 在循环内 | `TemplateImportService.java:843-858` |
| **漏掉的 N+1 ⑥**：`autoCloseOnSave` 每条 issue 重算候选 | `TemplateImportIssueService.java:140-166`、`:235-248` |
| **漏掉的 N+1 ⑦**：`persistIssues` 逐条 insert | `TemplateImportService.java:830-841` |
| ⑤⑥ 用同一候选口径 | `TemplateImportIssueService` 类注释 + `matchedCandidateFieldId`（`:235-248`） |
| **结构检查跑两遍** | 预览 `:141` `collectStructureIssues`（`:633`）＋ 落库 `:229` `collectExperimentStructureIssues`（`:641`） |
| `destinationProject` 重复调 | `:215` 与 `:219` |
| **请求级缓存范式（先例）** | `IcdReferenceSubtree.java:24-26` 类注释 + `:33` `childrenByBlock` 缓存 |
| **现成批量方法（活的）** | `IcdFieldMapper.selectIcdFieldByBlockIds`（10+ 处调用）、`IcdBlockMapper.selectIcdBlockByVersionIds`（`@Param` 同款写法） |
| ⚠ `air_id` 限定会丢 | `IcdFieldMapper.xml:298-307`（`where v.air_id=? and v.id=?`）vs 按 versionId 拉 block |
| 非 bug 说明 | `IcdFieldMapper.xml:86` 的 `parameterType="Long"` 与数组参数不符，但 Mapper 侧有 `@Param("blockIds")` ⇒ 实际走 ParamMap，功能正常（**不要顺手改**） |

### 批判性复审补充证据

| 事实 | 出处 |
|---|---|
| 🔴 **`TemplateImportService` 是 `@Service` 单例** ⇒ 缓存做成实例字段 = 跨请求数据泄漏 | `TemplateImportService.java:51` |
| 🔴 **原单条 SQL 无 `ORDER BY`** ⇒ 组内顺序 = DB 自然返回顺序，**顺序无法复现** | `IcdFieldMapper.xml:298-307` |
| 🔴 **「拉全量」可能反而更慢**（拉整个版本的 block 与字段） | `selectIcdBlockByVersionIds` / `selectIcdFieldByBlockIds` 的 SQL 形状 |
| **`match()` 只有 3 个调用方且全都要改**（没有「其它调用方」需要单条路径） | `TemplateImportService:600`、`:852`、`TemplateImportIssueService:239` |
| 🟢 **Druid 统计可直接读 SQL 次数** ⇒ F0 零代码改动 | `application.yml:70`（默认 profile 含 `druid`）、`application-druid.yml:44-56`（`statViewServlet.enabled` / `filter.stat.enabled` / `merge-sql: true`） |
| 🟢 **`resolve-preview` 响应本就返回完整匹配结果** ⇒ 基线直接存 JSON | `TemplateImportService.resolvePreview:128-153` + `TemplateImportModels.ResolvePreviewResponse` |
| 🟢 项目已有 test 模块可放「批量 == 单条」单测 | `flight-platform-app/src/test/java/.../ruleproject/service/impl/RuleProjectIcdSwitchServiceTest.java` |
| ⚠ Druid 控制台弱口令（`flight`/`123456`）—— 存量问题，本任务只读不改 | `application-druid.yml:50-51` |

## §8 实测结果汇总（2026-12-03，接口级）

> 环境：后端 8080（用户启动）、真库 DM8、ICD version 1002（block 4 / field 880）、air 1001
> 测试工程：新建空工程「task-02.2 空工程验证」`id=386757532787412992`（**无阶段模板**），测试后已删除
> 输入：`Diag Project.DataDiagnostics`（318521 字节）→ 1 工程「演示执行」/ 8 阶段 / 50 规则 / 11 规则集

### 8.1 F5.3 —— 基线对照（决定性）

| 条件 | matched | unmatched | issues | 耗时 |
|---|---|---|---|---|
| 空工程（无阶段模板）run1 | **961** | 11 | 11 | 261 ms |
| 空工程 run2 | **961** | 11 | 11 | 219 ms |
| 空工程 run3 | **961** | 11 | 11 | 225 ms |
| 已有阶段模板的工程（此前实测） | 954 | 11 | 11 | — |

- **matched 回到 961，与 F0 基线完全一致** ✔
- 11 条 issue 的 `(sourcePath, blockName, fieldName)` **集合一致、逐条顺序也一致**（与 `baseline/F0_baseline_summary.json` 逐条 diff 通过）✔
- **954 的差异归因**：`walkSelectedFields(document, selections, !reuseProjectStage, …)` 第三参控制「是否遍历阶段节点」。
  工程**已有阶段模板** ⇒ `reuseProjectStage=true` ⇒ 阶段 8 个节点的字段不参与匹配（7 个计入 matched）⇒ 954。
  `git show 9b81e864` 证明该提交**未触碰** `walkSelectedFields` / `importStages` / `reuseProjectStage` 三处
  （该参数来自 `37163589` 模板导入 与 `443f9725` 阶段模板绑定，**均非本任务**）⇒ **非 task-02.2 引入**。

### 8.2 F5.4 —— 单次 resolve-preview 的 SQL 明细（Druid reset 后单跑）

**7 条 SQL，各执行 1 次，合计 7 次**：

| # | SQL | 次数 |
|---|---|---|
| 1 | `SELECT ... FROM fp_rule_project`（工程行） | 1 |
| 2 | `select ... from icd_version where id = ?` | 1 |
| 3 | `select ... from icd_block where version_id = ?` | 1 |
| 4 | `SELECT ... FROM icd_field WHERE block_id = ?` | 1 |
| 5 | `SELECT ... FROM fp_keyword`（目录） | 1 |
| 6 | `SELECT ... FROM fp_keyword_argument` | 1 |
| 7 | `SELECT ... FROM fp_keyword_argument_option` | 1 |

基线同类合计（`icd_field⋈block⋈version` 3790+83+12、Keyword 621+621+547+84+10+10+2）≈ **5780 次**
⇒ **↓ 99.9%**。

### 8.3 F5.5 —— 五项覆盖情况

| 项 | 结果 | 证据 |
|---|---|---|
| 向导 4 步（preview → resolve-preview → import） | ✅ | API 全链路跑通；`preview` 解析出 1 工程 / 8 阶段 / 50 规则 / 11 规则集 |
| 手工映射路径 | ✅ | 传 `fieldMappings`（1 条 sourcePath → fieldId 3109）后 **unmatched 11→10、issues 11→10**；该次 matched=955 = 954（已有阶段模板）+ 1（手工映射），与 §8.1 口径自洽 |
| 重名导入 | ✅ | 同一份 XML 第 2 次导入：**`INSERT fp_rule_folder` = 0**（文件夹全部复用）、`SELECT folder_id by name` = 11（复用判定）、`count fp_template by name` = 49（命名去重）、`INSERT fp_template` = 11（11 个模板全部带后缀新建，不覆盖） |
| 保存模板（`autoCloseOnSave`） | ⚠️ 部分覆盖 | 覆盖到**导入路径的 `saveRules`**（11 个模板各触发 1 次 `autoCloseOnSave`，无异常，issue 状态 = 11 条 OPEN，与基线一致）；**未覆盖编辑器手动保存入口**（payload 形态不同，见 §未完成/移交项） |
| 打开问题列表（`listIssues`） | ✅ | `GET /templates/imports/{id}/issues`：11 条 issue 分布在 3 个模板（2 + 4 + 5），与基线逐条一致 |

### 8.4 顺带验证 fix-32（同一份 XML 的真实导入）

树结构（`GET /rule-projects/{id}/tree`）：

```
📁 基础信息判读      ← 两个同名 <folders> 合并（D1），7 个模板
📁 文件夹 1          ← 3 个模板
📁 信号一致性判读    ← 1 个模板
📄 演示执行          ← 阶段模板落在工程根（F5）
```

- 「文件夹 2」无规则集 ⇒ **不建**（D3）✔
- 同名「基础信息判读」**合并为一个**（D1）✔
- 11 个规则集**分散在 3 个文件夹**（F3）✔
- 重名导入：文件夹 0 新建、模板名全部加后缀、不覆盖既有内容 ✔

## §实施记录

- 2026-12-02：立项。用户反馈「导入功能后端在循环查库匹配，有些慢」→ 读码核实属实（3 处 N+1，第 4 处影响小）→ 写 issue/analysis/spec/tasks，D1~D6 定案（除 D1~D3 外 D4~D6 为实现侧判定）
- 2026-12-02：**复审**（完整通读 `TemplateImportService` 1045 行 + `TemplateImportIssueService` 278 行 + `IcdReferenceSubtree` 76 行 + `IcdFieldMatcher` 117 行）⇒ 补 3 处漏掉的 N+1（⑤⑥⑦）、2 个结构性发现（结构检查跑两遍、`destinationProject` 重复）、2 处项目内范式先例（请求级缓存 / Keyword 批量）、2 个现成批量方法 ⇒ **范围由 3 处扩到 6 处**，F2 可能零新增 SQL，D2 修订为「B/D 优先」，新增 D7（issue 侧纳入）
- 2026-12-02：**批判性复审**（专门找自己方案的漏洞）⇒ 3 个实质问题：
  - 🔴 `TemplateImportService` 是 `@Service` 单例 ⇒ **缓存做成实例字段 = 跨请求数据泄漏**（原 spec 只写"作用域"没写"存放位置"）⇒ 新增 **D8**
  - 🔴 原单条 SQL **无 `ORDER BY`** ⇒ 组内顺序本就是 DB 自然返回顺序，**「逐字段列表完全一致」这个契约无法达成** ⇒ 一致口径改为**候选集合**（**D10**），基线 diff 按集合比对
  - 🟡 「拉全量」可能**反而更慢**（拉整个版本的 block 与字段）⇒ D2 改为「**F0 量完规模后二选一**」，不再预设方案
  - 🟡 `match()` 没有「其它调用方」了（只有 3 处且全都要改）⇒ **D9** 保留单条作为批量版的内部零件
  - 🟢 **F0 改为零代码改动**（存接口响应 JSON + 抄 Druid SQL 次数）⇒ 取消临时探针，探针残留风险从根上消失
  - 🟢 新增「**批量 == 单条**」参数化单测（比一次性 XML 基线更硬，能长期防回归）
  - ⚠ 另记录（不属于本任务）：Druid 控制台弱口令明文（`flight`/`123456`），建议用户决定是否另立 fix
- 2026-12-02：**F0 完成** —— 用户提供真实一期 XML（`Diag Project.DataDiagnostics`，318KB，演示数据）。零代码改动取基线：
  - 解析：1 工程「演示执行」/ 8 阶段 / 50 规则 / 11 规则集
  - `resolve-preview`：matched=961、unmatched=11（11 条 `FIELD_NOT_FOUND`）、**耗时 6.84s / 6.09s**
  - Druid SQL 次数：窗口内总 8426，导入相关约 6250（`icd_field⋈block⋈version` **3790**+83、Keyword **621/621/547**、`rule_project` 269、block/field 单查 187/85）
  - ICD 规模（只读 JDBC）：version 1002 **block=4、field=880**；air 1001 下 version=2
  - ⇒ **D2 定案：拉全量（方案 D）** —— 4 block + 880 field 一次拉完，规模极小无性能风险；优于 961 组合的 IN/OR 精确查
  - 基线摘要落 `docs/Tasks/task-02.2/baseline/F0_baseline_summary.json`
  - ⚠ 基线窗口内有并发导入与列表轮询（见 `INSERT fp_template` 12 次、`task_id` 查询 683 次）⇒ SQL 次数为**上界**；耗时两次测量稳定在 6.09~6.84s

- 2026-12-02：**F1~F4 实施完成并提交**（`9b81e864 perf(template): 一期规则工程导入的匹配阶段去 N+1`，5 个文件 +575/-31）：
  - F1 Keyword 批量缓存：`buildMatchContext` 收集去重 code 集合 → 一次 `getKeywordCatalogEntriesByCodes` → `Map<code, KeywordResolution>`；`resolveKeyword(code, context)` 查缓存，miss 回落单条查
  - F2 ICD 字段批量匹配：`IcdFieldMatcher.buildIndex(airId, icdVersionId)` + `FieldIndex`（byId / byBlockName / byMessageId / byBlockId 四路索引），单条 `match()` 降级为批量版的内部零件
  - F3 issue 侧批量：`listIssues` 与 `TemplateImportIssueService.autoCloseOnSave` 的候选批量 + `projectIcd(templateId)` 提到循环外
  - F4.1 block 随批量字段一并取回
  - **不做**：F3.3 `persistIssues` 批量 insert、F4.2/F4.3 命名去重批量（见 §未完成/移交项）
  - 新增 `IcdFieldMatcherBatchTest`（5 用例，「批量 == 单条」）
- 2026-12-03：**验证结果回填**（本批 docs）：
  - 性能：resolve-preview **6.84s / 6.09s → 0.33s**；导入相关 SQL **6250 → 138**；Keyword 三条 **621×3 → 2×3**
  - F5.6 code review 通过：零实例级可变字段（D8）、提交范围零越界、无 static 可变缓存
  - F5.3：matched 961→954，差异已定位为 `reuseProjectStage` 开关（工程已有阶段模板时跳过 8 个阶段的字段），**非本任务引入**；待空工程复跑确认
  - 任务转入看板 §3 执行中，等 F5.3 / F5.5 两项确认后移入 §2 已闭环
- 2026-12-03：**接口级实测完成（§8），任务闭环**：
  - 用户启动后端后，Agent 用接口完成全部实测：F5.3 空工程复跑（matched 回到 **961**，三次一致）、issue 与基线逐条 diff、F5.4 Druid 单跑明细（**7 次 SQL**）、F5.5 五项覆盖（4 项全过 + 1 项部分覆盖）
  - 顺带用同一份 XML 验证了 fix-32 的文件夹落位（3 个文件夹 + 11 个模板分散 + 同名合并 + 空文件夹不建）与重名导入（文件夹复用 + 模板名加后缀）
  - 测试工程「task-02.2 空工程验证」用后即删；任务转入看板 §2 已闭环
