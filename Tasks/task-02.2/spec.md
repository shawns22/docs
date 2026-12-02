# task-02.2 任务规格：一期判读规则工程导入的匹配阶段去 N+1

状态：📋 待实施（spec/tasks 已写，等待用户下达「开始实施」指令）
关联：[issue.md](./issue.md) | [analysis.md](./analysis.md) | 代码基线：后端 `ec9f9db0`

---

## §0a 上游依据

- 看板：`docs/TASK-BOARD.md` §4.1 task-02.2 行（本次立项）
- 用户 2026-12-02 会话反馈：「这个功能的后端好像是在循环去读数据库匹配，有些慢，查询一下」
  —— 经读码核实**属实**：三处 N+1（见 §2）
- 相关代码文件（后端仓 `backend/flight-platform-backend/flight-platform-app/src/main/`）：
  - `java/.../business/template/importing/TemplateImportService.java`（主战场，1045 行）
  - `java/.../business/template/importing/IcdFieldMatcher.java`（字段匹配，117 行）
  - `java/.../business/icd/mapper/IcdFieldMapper.java` + `resources/mapper/icd/IcdFieldMapper.xml`（需新增批量方法）
  - `java/.../business/keywords/repository/KeywordRepository.java` + `impl/KeywordRepositoryImpl.java`（**只读，接口已支持批量**）
  - 参考（只读）：`java/.../business/template/service/validation/KeywordReferenceValidator.java`（项目内批量范式）
- 前端**不改**（`TemplateImportDialog.vue` 与 `api/template/template.js` 的 timeout 不动）

## §0b 接手的前置问题

- 无前置问题。看板 §4.2 现有待修项 fix-02 / fix-03 / fix-22 与本任务无文件重叠。
- 与 fix-27（数据列表工程名）无重叠：fix-27 落在 `business/task/**` 与前端列表页；本任务全部落在 `business/template/importing/**` 与 `business/icd/mapper/**`。
- **禁区核对（Z1~Z7）**：不碰 MyBatis 自动配置（Z1）、ClickHouse factory（Z2）、Keyword 启动即失败语义（Z3）、已发布 JSON Schema（Z4）、错误码台账（Z5）、事件幂等（Z6）、TimeWindow（Z7）⇒ **不涉及禁区**。
  - ⚠ 特别说明 Z3：本次**只读** Keyword 目录、不改其启动校验语义，不触碰 Z3 描述的「启动即失败」行为。

---

## §1 任务目标

### 1.1 做什么

把一期规则工程导入**匹配阶段**的循环查库改成批量查 + 内存缓存，**匹配结果必须与优化前逐字段完全一致**。

三处目标（**复审后扩为六处**，见下表）：

| # | 现状 | 目标 |
|---|---|---|
| ① | `resolveKeyword()` 每次只查 1 个 code（内部 3 次查询） | 收集全部 code 去重 → **一次**批量查 → Map 缓存 ⇒ 每节点 3 次 → **全程 3 次** |
| ② | `resolveField()` 每个字段查 1~3 次 ICD 字段 | 收集全部字段组合 → **批量**查 → 按组合取用 ⇒ 每字段 1~3 次 → **全程 2~4 次** |
| ③ | block 在循环里逐个查 | 随批量结果一并取回或批量查 ⇒ N 次 → 1 次 |
| ④ | `listIssues()` 每个 issue 重算候选（且 `projectIcd` 在循环内） | 批量算候选 + `projectIcd` 提到循环外 ⇒ 每 issue 2~4 次 → **全程 2~4 次** |
| ⑤ | `TemplateImportIssueService.autoCloseOnSave()` 每条 issue 重算候选（同 ④） | 与 ④ **共用同一批量查询**（两处本就用同一候选口径） | 每 issue 2~4 次 → **全程 2~4 次** |
| ⑥ | `persistIssues()` 逐条 `issueMapper.insert` | 批量 insert ⇒ N 次写库 → **1 次** |

### 1.2 什么算成

- `resolve-preview` 的数据库查询次数从 `节点数×3 + 字段数×(1~3)` 降到 **常数级（≤10 次）**
- 匹配结果（每个字段的 `Match` 内容、`Source` 判定、issue 列表、issue 顺序）**与优化前逐项一致**
- `imports`（落库）阶段同样降到常数级查询，且**落库结果与优化前一致**（模板名、参数、引用子树、issue 全部相同）
- 一期工程规模越大，收益越明显（线性 → 常数）
- 后端 `mvn compile` EXIT=0；**人工眼验通过**（用真实或构造的一期 XML 导入一次，结果与基线快照一致）

### 1.3 本任务不碰

- **不改匹配语义**（`IcdFieldMatcher` 的三级判定、合并顺序、`Source` 取值一律不动）
- 不改 ICD 字段的其它查询方法（`selectByIds` / `selectIcdFieldByBlockIds` 等）
- 不改 Keyword 目录结构、不改 `KeywordRepository` 接口（它已支持批量）
- 不改导入向导 UI、不改前端 timeout
- 不改导入的**落库语义**（模板创建、命名去重、绑定阶段、引用子树）
- 不做「预览与落库复用同一份匹配结果」（跨阶段缓存，见 §3 D3）

### 1.4 任务分解（流程 → 步骤）

| 流程 | 名称 | 目标 | 产物 | 验收判据 | 对应 spec 章节 |
|---|---|---|---|---|---|
| F0 | 基线快照 | 在改代码前，用同一份 XML 记录匹配结果与查询次数 | 基线文件（匹配结果 JSON + 计数） | 基线可复现、可对比 | §5.4、§6 |
| F1 | Keyword 批量缓存 | 一次批量查 + Map 缓存 | `TemplateImportService` 改动 | 查询次数降到常数；Keyword 解析结果不变 | §5.2、§5.3 |
| F2 | ICD 字段批量匹配 | 批量取 block + 批量取字段 + 逐组复现三级判定 | `IcdFieldMatcher` + `TemplateImportService` 改动（**可能无需新增 SQL**，见 §4） | 查询次数降到常数；**匹配结果逐字段一致** | §5.2、§5.3 |
| F3 | issue 侧批量 | `listIssues` / `autoCloseOnSave` 的候选批量 + `projectIcd` 提到循环外；`persistIssues` 批量 insert | `TemplateImportService` + `TemplateImportIssueService` 改动 | 每条 issue 不再单独查库；候选结果与 issue 落库内容不变 | §5.2 |
| F4 | block 与命名去重 | block 批量取回；命名去重批量查 | `TemplateImportService` 改动 | 次数进一步下降；结果不变 | §5.2 |
| F5 | 验证与收口 | 基线对比 + compile + 眼验 + 提交 + 回填 | commit hash + 文档回填 | 与基线一致 + 次数下降 + 眼验通过 | §6、§7 |

> F0 是本任务的**前置**：没有基线就无法证明「结果一致」。

---

## §2 规格来源与出入

| 来源 | 原文 / 现状 | 仓库事实 | 本任务采用 |
|---|---|---|---|
| 用户反馈 | 「后端好像是在循环去读数据库匹配，有些慢」 | 属实，三处 N+1，详见 analysis.md §2 | 全部三处都改 |
| 代码事实 | — | `resolveKeyword`（`:551-561`）传 `List.of(单个code)`；`getKeywordCatalogEntriesByCodes` 内部 3 次查询 | 收集去重后一次传入；`contractConverter.convert` 改为对集合整体转一次 |
| 代码事实 | — | `IcdFieldMatcher.match`（`:42-73`）每次 1~3 次查询 | 新增批量 mapper 方法，逐组复现三级判定 |
| 代码事实 | — | `KeywordReferenceValidator:48-60` 已用「一次批量 + Map」范式 | **直接沿用**该范式，不新造机制 |
| 代码事实 | — | `IcdFieldMapper` 现有批量方法（`selectByIds`/`selectIcdFieldByBlockIds`）均不适用 | 新增方法；倾向「先批量查 block，再按 blockIds+fieldNames 查 field」（analysis.md §5.2 方案 B） |
| 前端事实 | — | timeout 被放宽到 30/60/120s | **不改前端**；优化后这些 timeout 只是冗余保险 |

**出入**：无。反馈与代码事实一致。

---

## §3 决策点

| ID | 决策 | 备选 | 结果 |
|---|---|---|---|
| D1 | 改哪几处 | 只改 Keyword / 三处全改 / 含前端 | **三处全改**（用户反馈指向"匹配慢"的整体，①占查询量的大头、②次之，③顺手） |
| D2 | ICD 字段批量方法形态 | A OR 拼接；B 先批量查 block 再批量查 field；C UNION ALL；**D 复用现成批量方法** | **B/D 优先**（实现侧判定，**复审后修订**）—— 复审发现 `IcdFieldMapper.selectIcdFieldByBlockIds` 与 `IcdBlockMapper.selectIcdBlockByVersionIds` 都是**活的现成批量方法**（10+ 处调用），可零新增 SQL 完成 F2；⚠ 但按 versionId 拉 block 会丢掉原 SQL 的 `air_id` 限定 ⇒ 需补一次 version→airId 校验，否则改为新增带 airId 的批量 SQL |
| D3 | 预览与落库是否复用匹配结果 | 各自批量化 / 落库复用预览结果 | **各自批量化**（实现侧判定）—— 复用要跨请求传状态（options 或服务端缓存），涉及接口契约与失效策略；各自批量化已把查询降到常数级，收益差距可忽略 |
| D4 | 缓存作用域 | 单次请求内 / 跨请求 | **单次请求内**（实现侧判定）—— 跨请求缓存要处理 ICD 版本变化、airId 变更等失效，复杂度与风险远大于收益 |
| D5 | ICD 批量方法的可见性 | 加在 `IcdFieldMapper`（ICD 域）/ 放在 importing 包自建 mapper | **加在 `IcdFieldMapper`**（实现侧判定）—— `icd_field` 是 ICD 域的表，查询归 ICD 域；且 `IcdFieldMatcher` 已依赖它 |
| D6 | 是否新增缓存组件/框架 | 用 `Map` 本地缓存 / 引入 Caffeine 等 | **本地 `Map`**（实现侧判定）—— 请求内缓存，无需新依赖；项目已有 `LinkedHashMap`/普通 Map 的用法先例 |

---

## §4 实施范围

### 新建

- `docs/Tasks/task-02.2/{issue,analysis,spec,tasks}.md`（本任务过程稿）

### 改动（后端仓 `backend/flight-platform-backend/flight-platform-app/src/main/`）

- `java/com/huike/flight/platform/business/template/importing/TemplateImportService.java`
  - F0：加基线快照采集（临时探针，见 §5.4；**收口时移除**）
  - F1：`resolveKeyword` 改为「请求级 code 集合 → 批量查 → Map 缓存」
  - F2：字段匹配改为请求级批量；`resolveField` 改为从批量结果取
  - F3：`listIssues` 的候选批量 + `projectIcd` 提到循环外；`persistIssues` 批量 insert
  - F4：block 批量取回；命名去重批量查
- `java/com/huike/flight/platform/business/template/importing/TemplateImportIssueService.java`
  - F3：`autoCloseOnSave` 的候选批量 + `projectIcd` 提到循环外（与 `listIssues` **共用同一批量查询**）
- `java/com/huike/flight/platform/business/template/importing/IcdFieldMatcher.java`
  - F2：新增「批量匹配」入口；**单条 `match()` 语义不变**，批量版逐组复现三级判定
- `java/com/huike/flight/platform/business/icd/mapper/IcdFieldMapper.java` / `resources/mapper/icd/IcdFieldMapper.xml`
  - ⚠ **可能无需改动**：复审发现 `selectIcdFieldByBlockIds` 与 `IcdBlockMapper.selectIcdBlockByVersionIds` 都是**活的现成批量方法**（10+ 处调用），F2 可复用（见 §4 注与 analysis.md §2.7）
  - 仅当「按 versionId 拉 block 会丢掉原 SQL 的 `air_id` 限定」无法用一次 version→airId 校验补齐时，才新增带 airId 的批量 block SQL

### 测试改动

- 无自动化测试框架覆盖该模块 ⇒ 用 **F0 基线快照对比** + 人工眼验（见 §6）

### 禁区外存量改动

工作树中已有他人在途改动，本任务**不得触碰**：
- 前端 `src/renderer/src/components/drawing/DrawingToolbar.vue`（用户自行调整工具栏高度）
- 后端 `_dmtest/`（未跟踪的临时目录）

---

## §5 关键行为契约

### 5.1 硬约束：匹配结果必须逐字段一致

优化**只改「什么时候查」**，不改「查出什么、怎么判定」：

| 判定 | 规则（与优化前逐字一致） |
|---|---|
| 手工指定 `manualFieldId` | 按 id 取；取到即 `Source.MANUAL`，取不到即 `Match.empty()` |
| 按块名+字段名 | `byName.size() == 1` ⇒ `Source.BLOCK_NAME` |
| 按报文 ID+字段名 | 仅当 `byName.size() != 1` 且报文 ID 合法时再查；`byMessageId.size() == 1` ⇒ `Source.MESSAGE_ID` |
| 合并 | 两套都非空且都不唯一 ⇒ 按 id 去重合并，**`byName` 优先**（`LinkedHashMap.putIfAbsent` 语义） |
| 全空 | `Match.empty()`（`Source` 为 null） |

⚠ 报文 ID 的归一化（`normalizeMessageId`：十六进制 `0x` 前缀、无符号解析、补 4 位大写十六进制）**必须原样保留** —— 它决定哪些字段会走第二轮查询。

### 5.2 批量化的组织方式

- **Keyword**：请求内维护 `Set<String> keywordCodes`；解析前一次性收集 ⇒ `getKeywordCatalogEntriesByCodes(codes)` ⇒ 建 `Map<String, KeywordResolution>`
  - `contractConverter.convert` 改为**对集合整体转一次**（与 `KeywordReferenceValidator` 一致），再逐个建 `KeywordResolution`
  - 查不到的 Keyword 仍返回 `null` ⇒ 调用方的「Keyword不存在」异常行为不变（`:397-400`）
- **ICD 字段**：请求内收集全部 `(airId, icdVersionId, blockName, fieldName, messageId)` 组合 ⇒ 批量查 ⇒ 按组合索引；**手工指定 id 的字段**走批量 by-id 查询
- **block**：随字段批量结果一并取回（字段结果已含 `blockId`）⇒ 用 `IcdFieldMapper.selectIcdFieldByBlockIds` 之类的既有批量方法或新增一次批量 block 查询
- **命名去重**：一次查回目标文件夹下已用的模板名集合 ⇒ 内存里判重（替代 `countByName` 的 while 循环）
  - ⚠ 命名去重的**结果必须一致**：优化前 `countByName(requested)` 是全局按名计数，优化后若只查目标文件夹范围，**重名判定范围会变** ⇒ 必须保持同样的查询范围（按 `folderId` 限定还是全局，见 D5 外的实现细节，实施时以现有 `countByName` 的 SQL 范围为准）
- **issue 侧候选**（`listIssues` 与 `TemplateImportIssueService.autoCloseOnSave`）：
  - 两处用**同一套候选口径**（类注释明说）⇒ 共用一个批量候选查询
  - `projectIcd(templateId)` 必须**提到循环外**（两处当前都在循环内，每条 issue 重复算同一个模板的 ICD 版本）
  - 候选字段列表（`candidateFieldIds` / `candidates`）与自动关闭判定结果必须与优化前一致
- **issue 写入**：`persistIssues` 改批量 insert；写入的字段（issueId/templateId/versionId/status/mappingKey…）与顺序不变

### 5.3 异常与边界行为不变

- Keyword 不存在 ⇒ 仍抛 `RELATED_RESOURCE_NOT_FOUND`（`:397-400`）
- ICD 字段匹配不唯一 ⇒ 仍产生 `ImportIssue`（`fieldIssue`），issue 内容与顺序不变
- `collectKeywordIssues` 递归产出的 issue 顺序不变
- 落库阶段的 `appendReferenceSubtree`（引用子树写入）行为不变
- 事务边界不变：仍按工程分批、各自独立事务（`:167-168`）

### 5.4 F0 基线快照

改代码**之前**，用同一份 XML 跑一次，记录：
1. 每个 source field 的匹配结果（命中字段 id 列表 + `Source`）
2. 全部 issue（类型、字段路径、消息）
3. 数据库查询次数（用探针统计，或用 SQL 日志计数）

优化后用同一份 XML 再跑，逐项对比 ⇒ 证明「结果一致」。

⚠ 探针代码属**临时改动**，F4 收口时必须移除（不得留在仓库里）。

---

## §6 验证方案

| 层级 | 做法 | 期望输出 |
|---|---|---|
| 前置 | 准备一份一期 XML（真实文件或按 `DataDiagnosticsXmlParser` 结构构造的样例） | 可重复解析的输入 |
| 基线 | F0：优化前跑一次，落基线快照 | 匹配结果 + issue + 查询次数 |
| 编译 | `mvn -o -pl flight-platform-app -am compile`（后端仓根） | EXIT=0 |
| 对比 | F4：优化后跑同一份 XML，与基线逐项 diff | **完全一致**（匹配结果 / issue 内容与顺序 / 落库结果） |
| 次数 | 同一次运行的查询次数对比 | 从 `节点数×3 + 字段数×(1~3)` 降到 **≤10 次** |
| 实测 | 手工走一遍向导 4 步 | 第 3 步「检查与匹配」明显变快；导入结果与基线一致 |
| 回归 | 用同一份文件走完整导入，检查落库模板（名称/参数/阶段引用/issue） | 与基线一致 |
| 回归 | 手动指定字段映射（manual）路径 | 仍走 `Source.MANUAL`，结果不变 |
| 回归 | 重名导入 | 仍自动加后缀（`xxx (2)`），与基线一致 |

⚠ **必须人工眼验**：单测全绿 ≠ 对（该模块无自动化测试覆盖）。

---

## §7 风险

| 风险 | 处置 |
|---|---|
| 批量化改动了匹配语义（合并顺序、Source 判定、报文 ID 归一化） | §5.1 把三级判定逐字固化为契约；F0 基线 + F4 逐项 diff 作为硬门禁 |
| 批量 SQL 组合过多导致 SQL 文本爆炸或索引失效 | D2 走「先批量查 block、再批量查 field」两段等值条件；或 D 复用现成批量方法；必要时按批次切分 |
| ⚠ **复用现成批量方法会丢掉原 SQL 的 `air_id` 限定**（`selectByAirIdAndVersionAndNames` 同时限定 `v.air_id` 与 `v.id`，按 versionId 拉 block 只限定后者） | 补一次 `version → airId` 校验（1 次查询），或新增带 airId 的批量 block SQL；**不得直接省略**（§5.1 的「结果一致」硬约束） |
| 命名去重改为集合判定后**重名范围变了** | §5.2 明确以现有 `countByName` 的 SQL 范围为准；F0 基线里包含重名场景的样本 |
| 请求级缓存跨工程污染 | 缓存键必须含 `airId` / `icdVersionId`；多工程场景下按工程分别收集与缓存（选项本身按工程分组） |
| 探针代码留在仓库 | §5.4 + F5 明确要求移除；提交前 `git status` 核对 |
| 「一期 XML 无样例」导致无法验证 | §6 前置项：真实文件或构造样例二选一；缺文件则本任务不得进入 F1 |
| `contractConverter.convert` 逐条转 vs 整体转可能有细微差异 | 沿用 `KeywordReferenceValidator` 的整体转写法（项目既有范式），并由基线 diff 兜底 |
| **复审发现的"结构检查跑两遍"**（预览 `:141` + 落库 `:229` 各跑一次 `collectExperimentStructureIssues`） | Keyword 批量后两遍各付 1 次批量查询（不再是 N+1）⇒ **自然缓解**，不需要额外改动；D3 已定为「各自批量化」，不引入跨阶段缓存 |
| `destinationProject(folderId)` 被调两次（`:215` + `:219`，锁后重读） | 每工程 4 次查询，影响小；**本次不动**（第二次是否需要拿锁后最新值源码无注释，实施时若不动须在 tasks 注明原因） |

---

## §8 待澄清项

- **需要一份一期导出的 XML 文件用于验证**（仓库里没有样例）。二选一：
  - 用户提供一份真实的一期导出文件（推荐，能覆盖真实规模与边界）
  - 授权按 `DataDiagnosticsXmlParser` 的结构**构造**一份样例（可控但规模偏小，性能收益的验证说服力弱）
  - ⚠ 此项未落实前不进入 F1（无基线即无法证明结果一致）

---

## §9 实施后差异

> 待实施后回填。
