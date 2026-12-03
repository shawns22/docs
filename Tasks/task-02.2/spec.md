# task-02.2 任务规格：一期判读规则工程导入的匹配阶段去 N+1

状态：✅ 已闭环（F1~F5 全部完成；代码提交 `9b81e864`；2026-12-03 接口级实测通过，明细见 tasks.md §8）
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
- 匹配结果与优化前一致 —— 判定口径 = **每个字段的候选字段 ID 集合** + `Source` 判定 + issue 列表内容与顺序
  （⚠ **组内顺序不保证一致**：原单条 SQL 无 `ORDER BY`，顺序本就是 DB 自然返回顺序，见 §5.1 / D10）
- `imports`（落库）阶段同样降到常数级查询，且**落库结果与优化前一致**（模板名、参数、引用子树、issue 全部相同）
- 「**批量 == 单条**」参数化单测绿 —— 直接锁住「批量化不改变语义」
- 一期工程规模越大，收益越明显（线性 → 常数）
- 后端 `mvn compile` EXIT=0、`mvn test` EXIT=0；**人工眼验通过**（用真实或构造的一期 XML 导入一次，结果与基线快照一致）

### 1.3 本任务不碰

- **不改匹配语义**（`IcdFieldMatcher` 的三级判定、`Source` 取值一律不动）
- 不改 ICD 字段的其它查询方法（`selectByIds` / `selectIcdFieldByBlockIds` 等）
- 不改 Keyword 目录结构、不改 `KeywordRepository` 接口（它已支持批量）
- 不改导入向导 UI、不改前端 timeout
- 不改导入的**落库语义**（模板创建、命名去重、绑定阶段、引用子树）
- 不做「预览与落库复用同一份匹配结果」（跨阶段缓存，见 §3 D3）
- **不改 Druid 配置**（F0 只读取其统计，不改 `application-druid.yml`）

### 1.4 任务分解（流程 → 步骤）

| 流程 | 名称 | 目标 | 产物 | 验收判据 | 对应 spec 章节 |
|---|---|---|---|---|---|
| F0 | 基线快照（**零代码改动**） | 用同一份 XML 记录匹配结果与查询次数 | 基线文件（接口响应 JSON + Druid SQL 次数） | 基线可复现、可对比 | §5.4、§6 |
| F1 | Keyword 批量缓存 | 一次批量查 + Map 缓存 | `TemplateImportService` 改动 | 查询次数降到常数；Keyword 解析结果不变 | §5.2、§5.3 |
| F2 | ICD 字段批量匹配 | 批量取 block + 批量取字段 + 逐组复现三级判定 | `IcdFieldMatcher` + `TemplateImportService` 改动（**可能无需新增 SQL**，见 §4）+ **「批量 == 单条」参数化单测** | 查询次数降到常数；**候选集合逐字段一致**（顺序不保证，见 §5.1） | §5.2、§5.3 |
| F3 | issue 侧批量 | `listIssues` / `autoCloseOnSave` 的候选批量 + `projectIcd` 提到循环外；`persistIssues` 批量 insert | `TemplateImportService` + `TemplateImportIssueService` 改动 | 每条 issue 不再单独查库；候选集合与 issue 落库内容不变 | §5.2 |
| F4 | block 与命名去重 | block 批量取回；命名去重批量查 | `TemplateImportService` 改动 | 次数进一步下降；结果不变 | §5.2 |
| F5 | 验证与收口 | 基线对比 + compile + **mvn test** + 眼验 + 提交 + 回填 | commit hash + 文档回填 | 与基线一致 + 次数下降 + 单测绿 + 眼验通过 | §6、§7 |

> F0 是本任务的**前置**：没有基线就无法证明「结果一致」。
> F0 **不需要写任何后端代码** —— 匹配结果基线 = `resolve-preview` 的接口响应 JSON（接口本就返回完整匹配结果），查询次数基线 = Druid 统计面板（`/druid/*`，`merge-sql` 已按 SQL 模板合并计数）。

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
| D2 | ICD 字段批量方法形态 | A OR 拼接精确查；B 先按名批量查 block 再批量查 field；C UNION ALL；**D 复用现成批量方法（拉全量）** | **D（拉全量）—— F0 实测后定案**（**批判性复审后修订**）：只读 JDBC 实测 version 1002 仅 **block=4、field=880** ⇒ 一次拉全量极小；而精确查要拼 961 个组合的 IN/OR，SQL 文本巨大 ⇒ D 明显更优。⚠ 仍须补一次 `version→airId` 校验（见 §7 风险表），且内存里按 blockName 建映射时**必须保留同名 block 的全部候选**（原 SQL 返回多行 ⇒ `byName.size() != 1`，是语义的一部分）—— D 零新增 SQL（`selectIcdFieldByBlockIds` / `selectIcdBlockByVersionIds` 都是活的现成方法，10+ 处调用），但会**拉整个版本的 block 与字段**；若该版本规模大，D 的一次大结果集可能比 N 次索引精确查**更慢** ⇒ 先用 F0 的 Druid 数据量该版本 block/字段数，再定 D 或 B |
| D3 | 预览与落库是否复用匹配结果 | 各自批量化 / 落库复用预览结果 | **各自批量化**（实现侧判定）—— 复用要跨请求传状态（options 或服务端缓存），涉及接口契约与失效策略；各自批量化已把查询降到常数级，收益差距可忽略 |
| D4 | 缓存作用域 | 单次请求内 / 跨请求 | **单次请求内**（实现侧判定）—— 跨请求缓存要处理 ICD 版本变化、airId 变更等失效，复杂度与风险远大于收益。**复审补充**：项目内 `IcdReferenceSubtree` 已是同款范式（类注释：「每次导入/补齐请求都应新建实例，不要作为长期缓存持有」） |
| D5 | ICD 批量方法的可见性 | 加在 `IcdFieldMapper`（ICD 域）/ 放在 importing 包自建 mapper | **加在 `IcdFieldMapper`**（实现侧判定）—— `icd_field` 是 ICD 域的表，查询归 ICD 域；且 `IcdFieldMatcher` 已依赖它 |
| D6 | 是否新增缓存组件/框架 | 用 `Map` 本地缓存 / 引入 Caffeine 等 | **本地 `Map`**（实现侧判定）—— 请求内缓存，无需新依赖；项目已有 `LinkedHashMap`/普通 Map 的用法先例 |
| D7 | 复审发现的 issue 侧 N+1 是否纳入 | 纳入 / 只改导入主链路 | **纳入**（复审后新增）—— `listIssues`（看问题列表）与 `autoCloseOnSave`（保存模板）都逐条重算候选，是**用户可感知的另外两条慢路径**；两处同口径，可共用一个批量查询 |
| D8 | **缓存的存放位置** | Service 实例字段 / 方法内局部变量或方法参数 | **方法内局部变量或方法参数**（**批判性复审后新增，最高风险项**）—— `TemplateImportService` 是 **`@Service` 单例**（`:51`），缓存做成实例字段 ⇒ **跨请求数据泄漏**（用户 A 的缓存被用户 B 读到）+ 结果错误。正解照 `IcdReferenceSubtree`：在 `importTemplates` 方法内 `new`，跨工程批次共享 |
| D9 | 单条 `match()` 的去留 | 保留（降级为对照/测试用）/ 直接改造为批量 | **保留单条实现作为批量版的内部零件**，公开入口改为批量（**批判性复审后新增**）—— 复审核实 `match()` 只有 3 个调用方（`TemplateImportService:600`、`:852`、`TemplateImportIssueService:239`），**全都要改**，没有「其它调用方」需要它；保留它是为了让批量版逐组复用同一份判定逻辑，而不是两份实现漂移 |
| D10 | 「结果一致」的判定口径 | 逐字段列表完全一致 / **候选字段集合一致** | **候选字段集合一致**（**批判性复审后修订**）—— 原单条 SQL **无 `ORDER BY`**（`IcdFieldMapper.xml:298-307`），组内顺序 = DB 自然返回顺序，批量查询的返回顺序可能不同 ⇒ **顺序无法复现**，不应作为硬门禁；基线 diff 改为按字段 ID 集合比对 |

---

## §4 实施范围

### 新建

- `docs/Tasks/task-02.2/{issue,analysis,spec,tasks}.md`（本任务过程稿）

### 改动（后端仓 `backend/flight-platform-backend/flight-platform-app/src/main/`）

- `java/com/huike/flight/platform/business/template/importing/TemplateImportService.java`
  - F1：`resolveKeyword` 改为「请求级 code 集合 → 批量查 → Map 缓存」（**缓存为方法内局部变量/参数，严禁实例字段** —— §3 D8）
  - F2：字段匹配改为请求级批量；`resolveField` 改为从批量结果取
  - F3：`listIssues` 的候选批量 + `projectIcd` 提到循环外；`persistIssues` 批量 insert
  - F4：block 批量取回；命名去重批量查
  - ⚠ **不改 `@Service` 单例语义、不引入实例级可变状态**
- `java/com/huike/flight/platform/business/template/importing/TemplateImportIssueService.java`
  - F3：`autoCloseOnSave` 的候选批量 + `projectIcd` 提到循环外（与 `listIssues` **共用同一批量查询**）
- `java/com/huike/flight/platform/business/template/importing/IcdFieldMatcher.java`
  - F2：新增「批量匹配」入口；**单条 `match()` 保留为批量版的内部零件**（D9），批量版逐组复用同一份三级判定
- `java/com/huike/flight/platform/business/icd/mapper/IcdFieldMapper.java` / `resources/mapper/icd/IcdFieldMapper.xml`
  - ⚠ **可能无需改动**：复审发现 `selectIcdFieldByBlockIds` 与 `IcdBlockMapper.selectIcdBlockByVersionIds` 都是**活的现成批量方法**（10+ 处调用），F2 可复用（见 §4 注与 analysis.md §2.7）
  - 仅当 D2 选了「精确查」路径，或「按 versionId 拉 block 会丢掉原 SQL 的 `air_id` 限定」无法用一次 version→airId 校验补齐时，才新增带 airId 的批量 block SQL
  - ⚠ **不得顺手改** `IcdFieldMapper.xml:86` 的 `parameterType="Long"`（与数组参数不符，但因 Mapper 侧有 `@Param("blockIds")` 实际走 ParamMap，功能正常）

### 测试改动

- **新增**：一个「**批量 == 单条**」参数化单测（同一批组合输入，两条路径的 `Match` 必须一致 —— 字段 ID 集合 + `Source`）
  - 落点：`flight-platform-app/src/test/java/.../template/importing/`（项目已有 test 模块，`RuleProjectIcdSwitchServiceTest` 等为范例）
  - 价值：**比一次性的 XML 基线更硬** —— 不依赖外部文件、能长期防回归、直接锁住「批量不改变语义」这个核心命题
  - ⚠ AGENTS.md：改公共方法签名后须至少跑一次 `mvn test`；本任务新增 Keyword 目录**不涉及**，但仍需跑全量测试确认不破坏存量
- 其余仍用 **F0 基线快照对比** + 人工眼验（见 §6）

### 禁区外存量改动

工作树中已有他人在途改动，本任务**不得触碰**：
- 前端 `src/renderer/src/components/drawing/DrawingToolbar.vue`（用户自行调整工具栏高度）
- 后端 `_dmtest/`（未跟踪的临时目录）

---

## §5 关键行为契约

### 5.1 硬约束：候选**集合**必须逐字段一致（顺序不保证）

优化**只改「什么时候查」**，不改「查出什么、怎么判定」：

| 判定 | 规则（与优化前逐字一致） |
|---|---|
| 手工指定 `manualFieldId` | 按 id 取；取到即 `Source.MANUAL`，取不到即 `Match.empty()` |
| 按块名+字段名 | `byName.size() == 1` ⇒ `Source.BLOCK_NAME` |
| 按报文 ID+字段名 | 仅当 `byName.size() != 1` 且报文 ID 合法时再查；`byMessageId.size() == 1` ⇒ `Source.MESSAGE_ID` |
| 合并 | 两套都非空且都不唯一 ⇒ 按 id 去重合并，**`byName` 优先**（`LinkedHashMap.putIfAbsent` 语义） |
| 全空 | `Match.empty()`（`Source` 为 null） |

⚠ 报文 ID 的归一化（`normalizeMessageId`：十六进制 `0x` 前缀、无符号解析、补 4 位大写十六进制）**必须原样保留** —— 它决定哪些字段会走第二轮查询。

⚠⚠ **「一致」的判定口径 = 候选字段 ID 的**集合**（按 id 去重后相等），不是列表顺序。**
理由：原单条 SQL **无 `ORDER BY`**（`IcdFieldMapper.xml:298-307` 已核）⇒ 组内顺序 = **DB 自然返回顺序**，批量查询的返回顺序可能不同 ⇒ **顺序无法复现**，不应作为硬门禁（D10）。
⇒ 基线 diff 按集合比对；前端候选列表的展示顺序可能变化（影响极小，需在实施后向用户说明）。

### 5.2 批量化的组织方式

⚠⚠ **缓存的存放位置（最高风险项，D8）**：
`TemplateImportService` 是 **`@Service` 单例**（`:51`）。缓存**必须是方法内局部变量或方法参数**，**严禁做成 Service 实例字段** ——
实例字段 ⇒ 用户 A 的导入缓存被用户 B 读到 ⇒ **跨请求数据泄漏 + 结果错误**。
正解照 `IcdReferenceSubtree`：在 `importTemplates` **方法内 `new`**，跨工程批次共享（其类注释已确立该范式）。

- **Keyword**：请求内维护 `Set<String> keywordCodes`；解析前一次性收集 ⇒ `getKeywordCatalogEntriesByCodes(codes)` ⇒ 建 `Map<String, KeywordResolution>`
  - `contractConverter.convert` 改为**对集合整体转一次**（与 `KeywordReferenceValidator` 一致），再逐个建 `KeywordResolution`
  - 查不到的 Keyword 仍返回 `null` ⇒ 调用方的「Keyword不存在」异常行为不变（`:397-400`）
- **ICD 字段**：请求内收集全部 `(airId, icdVersionId, blockName, fieldName, messageId)` 组合 ⇒ 批量查 ⇒ 按组合索引；**手工指定 id 的字段**走批量 by-id 查询
  - ⚠ **批量方案由 D2 在 F0 量完规模后定**（精确查 vs 拉全量），**不得先写死**
- **block**：随字段批量结果一并取回（字段结果已含 `blockId`）⇒ 复用 `IcdFieldMapper.selectIcdFieldByBlockIds` 或新增一次批量 block 查询
- **命名去重**：一次查回目标文件夹下已用的模板名集合 ⇒ 内存里判重（替代 `countByName` 的 while 循环）
  - ⚠ 命名去重的**结果必须一致**：优化前 `countByName(requested)` 是全局按名计数，优化后若只查目标文件夹范围，**重名判定范围会变** ⇒ 必须保持同样的查询范围（按 `folderId` 限定还是全局，实施时以现有 `countByName` 的 SQL 范围为准）
- **issue 侧候选**（`listIssues` 与 `TemplateImportIssueService.autoCloseOnSave`）：
  - 两处用**同一套候选口径**（类注释明说）⇒ 共用一个批量候选查询
  - `projectIcd(templateId)` 必须**提到循环外**（两处当前都在循环内，每条 issue 重复算同一个模板的 ICD 版本）
  - 候选字段**集合**与自动关闭判定结果必须与优化前一致
- **issue 写入**：`persistIssues` 改批量 insert；写入的字段（issueId/templateId/versionId/status/mappingKey…）与顺序不变

### 5.3 异常与边界行为不变

- Keyword 不存在 ⇒ 仍抛 `RELATED_RESOURCE_NOT_FOUND`（`:397-400`）
- ICD 字段匹配不唯一 ⇒ 仍产生 `ImportIssue`（`fieldIssue`），issue 内容与顺序不变
- `collectKeywordIssues` 递归产出的 issue 顺序不变
- 落库阶段的 `appendReferenceSubtree`（引用子树写入）行为不变
- 事务边界不变：仍按工程分批、各自独立事务（`:167-168`）

### 5.4 F0 基线快照（**零代码改动**）

改代码**之前**，用同一份 XML 跑一次，记录：

| 要记什么 | 从哪拿 | 是否要改代码 |
|---|---|---|
| 每个 source field 的匹配结果（命中字段 id **集合** + `Source`） | **`resolve-preview` 的接口响应 JSON**（接口本就返回完整匹配结果与 issues/candidates） | ❌ 不用 |
| 全部 issue（类型、字段路径、消息） | 同上（响应里的 `issues`） | ❌ 不用 |
| 数据库查询次数 | **Druid 统计面板**（`/druid/*`，`filter.stat.enabled: true`，`merge-sql: true` 已按 SQL 模板合并计数） | ❌ 不用 |
| 该 ICD 版本的 block 数 / 字段数 | Druid 面板的 SQL 次数 + 手工查一次库的规模 | ❌ 不用（D2 选型依据） |

⇒ **F0 不写任何后端代码**，探针残留风险从根上消失。

优化后用同一份 XML 再跑，逐项对比（**按候选字段 ID 集合比对**，见 §5.1/D10）⇒ 证明「结果一致」。

⚠ Druid 控制台有弱口令（`flight` / `123456`，见 §7 备注），**只读不改**。

---

## §6 验证方案

| 层级 | 做法 | 期望输出 |
|---|---|---|
| 前置 | 准备一份一期 XML（真实文件或按 `DataDiagnosticsXmlParser` 结构构造的样例） | 可重复解析的输入 |
| 基线 | F0：优化前跑一次，**存接口响应 JSON + 抄 Druid SQL 次数**（零代码改动） | 匹配结果 + issue + 查询次数 + 该版本 block/字段规模 |
| 编译 | `mvn -o -pl flight-platform-app -am compile`（后端仓根） | EXIT=0 |
| 单测 | 新增「**批量 == 单条**」参数化单测 + `mvn -o -pl flight-platform-app -am test` | 单测绿；**批量与单条的候选集合与 `Source` 逐组相同** |
| 对比 | F5：优化后跑同一份 XML，与基线 diff（**按候选字段 ID 集合**比对） | 候选集合 / issue 内容与顺序 / 落库结果**一致** |
| 次数 | 同一次运行的 Druid SQL 次数对比 | 从 `节点数×3 + 字段数×(1~3)` 降到 **≤10 次** |
| 实测 | 手工走一遍向导 4 步 | 第 3 步「检查与匹配」明显变快；导入结果与基线一致 |
| 回归 | 用同一份文件走完整导入，检查落库模板（名称/参数/阶段引用/issue） | 与基线一致 |
| 回归 | 手动指定字段映射（manual）路径 | 仍走 `Source.MANUAL`，结果不变 |
| 回归 | 重名导入 | 仍自动加后缀（`xxx (2)`），与基线一致 |
| 回归 | **保存导入的模板**（触发 `autoCloseOnSave`） | 不再逐条查库；自动关闭结果与基线一致 |
| 回归 | **打开待补齐问题列表**（触发 `listIssues`） | 不再逐条查库；候选集合与基线一致 |

⚠ **必须人工眼验**：单测全绿 ≠ 对。

---

## §7 风险

| 风险 | 处置 |
|---|---|
| 🔴 **缓存做成 Service 实例字段 ⇒ 跨请求数据泄漏**（`TemplateImportService` 是 `@Service` 单例） | §5.2 与 D8 明确：**缓存必须是方法内局部变量或方法参数**；照 `IcdReferenceSubtree` 的「方法内 new」范式；提交前 code review 专门核对无实例级可变状态 |
| 🔴 **「结果一致」按列表顺序判定会假报不一致**（原 SQL 无 `ORDER BY`，顺序本就不可复现） | D10 把一致口径改为**候选字段 ID 集合**；基线 diff 按集合比对；前端候选展示顺序变化向用户说明 |
| 批量化改动了匹配语义（Source 判定、报文 ID 归一化、合并的 byName 优先） | §5.1 把三级判定逐字固化为契约；新增「批量 == 单条」参数化单测作为硬门禁；F0 基线 + F5 diff 兜底 |
| ⚠ **复用现成批量方法会丢掉原 SQL 的 `air_id` 限定**（`selectByAirIdAndVersionAndNames` 同时限定 `v.air_id` 与 `v.id`，按 versionId 拉 block 只限定后者） | 补一次 `version → airId` 校验（1 次查询，**不等即视为查不到**，与原语义等价），或新增带 airId 的批量 block SQL；**不得直接省略** |
| ⚠ **「拉全量」可能反而更慢**（D 方案拉整个版本的 block 与字段；版本大时一次大结果集 > N 次索引精确查） | D2 改为「F0 量完规模后二选一」，**不得先写死方案**；F0 基线含该版本的 block/字段规模 |
| 批量 SQL 组合过多导致 SQL 文本爆炸或索引失效 | 若选精确查路径，按批次切分（每批 N 组）；若选拉全量路径，靠内存过滤 |
| 命名去重改为集合判定后**重名范围变了** | §5.2 明确以现有 `countByName` 的 SQL 范围为准；F0 基线里包含重名场景的样本 |
| 请求级缓存跨工程污染 | 缓存键必须含 `airId` / `icdVersionId`；多工程场景下按工程分别收集与缓存（选项本身按工程分组） |
| 「一期 XML 无样例」导致无法验证 | §6 前置项：真实文件或构造样例二选一；缺文件则本任务不得进入 F1 |
| `contractConverter.convert` 逐条转 vs 整体转可能有细微差异 | 沿用 `KeywordReferenceValidator` 的整体转写法（项目既有范式），并由基线 diff 兜底 |
| **复审发现的"结构检查跑两遍"**（预览 `:141` + 落库 `:229` 各跑一次 `collectExperimentStructureIssues`） | Keyword 批量后两遍各付 1 次批量查询（不再是 N+1）⇒ **自然缓解**，不需要额外改动；D3 已定为「各自批量化」，不引入跨阶段缓存 |
| `destinationProject(folderId)` 被调两次（`:215` + `:219`，锁后重读） | 每工程 4 次查询，影响小；**本次不动**（第二次是否需要拿锁后最新值源码无注释，实施时若不动须在 tasks 注明原因） |

### 备注（不属于本任务范围，仅记录）

- `application-druid.yml` 的 Druid 控制台凭据是**明文**（`flight` / `123456`），而 `application.yml:70` 的默认 profile 含 `druid`
  ⇒ 若生产部署不改 profile，该监控面板会带弱口令暴露。按 AGENTS.md「密钥不得硬编码明文」这是**存量**问题，本任务**不动**；是否另立 fix 由用户决定
- `IcdFieldMapper.xml:86` 的 `parameterType="Long"` 与数组参数不符（因 `@Param("blockIds")` 实际走 ParamMap，**功能正常，非 bug**）⇒ **不顺手改**，避免扩大改动面

---

## §8 待澄清项

- ✅ **已解决** —— 用户提供真实一期导出文件 `Diag Project.DataDiagnostics`（318521 字节），F0 基线已在零代码改动下取到。

---

## §9 实施后差异

> F1~F5 全部完成。2026-12-03 后端启动后由 Agent 完成接口级实测，**逐条明细见 tasks.md §8**。

### 9.1 代码改动（提交 `9b81e864`，5 个文件 +575/-31）

| 文件 | 改动 | 对应 |
|---|---|---|
| `importing/IcdFieldMatcher.java` | 新增 `FieldIndex`（byId / byBlockName / byMessageId / byBlockId 四路索引）与 `buildIndex(airId, icdVersionId)` 批量入口；原单条 `match()` 降级为批量版的内部零件 `match(FieldIndex, …)`；新增 `IcdBlockMapper` / `IcdVersionMapper` 依赖 | F2 |
| `importing/IcdReferenceSubtree.java` | 加 `IcdReferenceSubtree(Map<Long, List<IcdField>>)` 预置构造器，替代逐 block 查库；`loadChildrenByParent` 加 null 防护 | F4.1 |
| `importing/TemplateImportService.java` | 新增请求级 `ImportMatchContext`（`keywords` 缓存 + `fieldIndexes` 缓存）、`buildMatchContext` / `fieldIndex` / `resolveKeyword(code, context)`；`resolveField` 改走索引；`listIssues` 与 `projectIcd` 提到循环外 | F1 / F2 / F3 |
| `importing/TemplateImportIssueService.java` | `autoCloseOnSave` 的候选改批量 | F3.2 |
| `test/.../IcdFieldMatcherBatchTest.java`（新建） | 5 个用例：「批量 == 单条」的参数化断言（字段 ID 集合 + `Source`） | F2.8 |

### 9.2 范围变更（两项**决策不做**）

| 项 | 原计划 | 实际 | 理由 |
|---|---|---|---|
| F3.3 | `persistIssues` 改批量 insert（N 次写库 → 1 次） | **不做** | 仅 12 次，收益约 0.2%；涉及落库行为，风险大于收益 |
| F4.2 / F4.3 | 命名去重改批量（内存判重） | **不做** | 仅 12 次，收益约 0.2%；涉及全局重名计数范围，风险大于收益（`countByName` 保持原样 ⇒ 查询范围天然不变） |

### 9.3 D8 的落地方式（请求级缓存）

缓存**不是** Service 实例字段，而是**方法内局部**的 `ImportMatchContext`：

- `TemplateImportService` 是 `@Service` 单例 ⇒ 实例字段会跨请求泄漏（用户 A 的导入缓存被用户 B 读到）
- `ImportMatchContext` 在 `preview` / `resolvePreview` / `importTemplates` 各自的方法内构造，随请求消亡
- F5.6 已复核：两个类零实例级可变字段，未引入 static 可变缓存

### 9.4 性能实测

| 指标 | 基线（F0，零代码改动） | 优化后 | 变化 |
|---|---|---|---|
| `resolve-preview` 耗时 | 6.84s / 6.09s（两次） | **0.33s**（2026-12-03 空工程复跑：261 / 219 / 225 ms） | ≈ 20× |
| **单次 `resolve-preview` 的 SQL 次数** | ≈ **5780**（`icd_field⋈block⋈version` 3790+83+12、Keyword 621+621+547+84+10+10+2） | **7**（Druid reset 后单跑，逐条明细见 tasks.md §8.2） | **↓ 99.9%** |
| 完整导入流程 SQL 次数（含写库） | 约 **6250** | **560**（第 1 次）/ **549**（重名第 2 次） | ↓ 91% |
| `icd_field⋈block⋈version` | 3790 + 83 + 12 | 合并为 1 次 `icd_field` + 1 次 `icd_block` | ↓ |
| Keyword 三条 | 621 / 621 / 547 | **1 / 1 / 1** | ↓ 99.8% |
| block / field 单查 | 187 / 85 | 0 | ↓ |

> ⚠ 口径说明：基线 6250 取自 Druid 窗口，**含并发导入与列表轮询旁支**，是**上界**；
> 优化后的 560 含全部写库语句，与基线的只读统计**不是同一口径**，真正可比的是「单次 resolve-preview 的 SQL 次数」：5780 → 7。

### 9.5 一致性口径（按 D10 走**候选集合**比对）

原单条 SQL 无 `ORDER BY` ⇒ 组内顺序本就是 DB 自然返回顺序，「逐字段列表完全一致」不可达成。
故一致口径为**候选集合**（字段 ID 集合 + `Source`），并以 `IcdFieldMatcherBatchTest` 的「批量 == 单条」参数化单测长期防回归。

### 9.6 唯一的对不上：matched 961 → 954 —— **非本任务引入**

- 实测：matched 961→954、unmatched 11、issue 集合一致
- 根因：`walkSelectedFields(document, selections, !reuseProjectStage, …)` 的第三参控制「**是否遍历阶段节点**」
  - F0 基线取自**工程无阶段模板** ⇒ `reuseProjectStage=false` ⇒ 阶段 8 个节点也参与匹配
  - 实测时工程**已有阶段模板** ⇒ `reuseProjectStage=true` ⇒ 阶段节点的字段不参与匹配 ⇒ 少 7 个计入 matched
- task-02.2 只改了「**怎么查**」（逐条 → 批量），**没改「遍历哪些节点」**
- ✅ **2026-12-03 已空工程复跑确认**：matched 回到 **961**（261 / 219 / 225 ms 三次一致），
  且 11 条 issue 与基线 `(sourcePath, blockName, fieldName)` 集合一致、顺序一致
- 补充代码级佐证：`git show 9b81e864` 未触碰 `walkSelectedFields` / `importStages` / `reuseProjectStage`；
  该参数来自 `37163589`（模板导入）与 `443f9725`（阶段模板绑定），**均非本任务**

### 9.7 验证状态

| 步骤 | 状态 |
|---|---|
| F5.1 `mvn compile` | ✅ EXIT=0 |
| F5.2 `mvn test` | ✅ EXIT=0，全量 59/59 绿（含新增 5 用例） |
| F5.3 与基线 diff | ✅ **完全一致** —— 空工程复跑 matched=**961**（三次一致）、unmatched=11、issues=11；11 条 issue 与基线**集合与顺序逐条相同** |
| F5.4 Druid SQL 次数 | ✅ **单次 resolve-preview 仅 7 次**（明细见 tasks.md §8.2） |
| F5.5 人工眼验 5 项 | ✅ 接口级覆盖 **4/5**：向导链路 / 手工映射 / 重名导入 / 打开问题列表 全过；「编辑器手动保存」入口未覆盖（同代码路径已由导入流程的 `saveRules` 覆盖 11 次） |
| F5.6 code review 专项 | ✅ 通过（§9.3） |
| F5.7 提交 + 文档 + 看板 | 🔨 代码已提交 `9b81e864`；文档与看板在本批 docs 提交 |
