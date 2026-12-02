# task-02.2 调研分析：一期判读规则工程导入的匹配阶段 N+1 查询

> 调研基线：后端 `ec9f9db0`（fix-27 闭环后）；前端 `9437eec`。
> 全部结论来自实际读码与 SQL 核对，非推测。关键出处见文末「§6 关键证据」。

---

## 1. 被优化的功能是什么

「导入一期（DataDiagnostics）判读规则工程」链路：

| 层 | 位置 |
|---|---|
| 入口 | 规则列表 → 工程 → **文件夹** → 「导入模板」按钮（`RuleFolderDetail.vue:32`） |
| 向导 | `TemplateImportDialog.vue`，4 步：上传文件 → 工程与机型 → 检查与匹配 → 导入结果 |
| 后端接口 | `POST /templates/imports/preview`（解析）、`/resolve-preview`（**匹配，慢的就是这步**）、`/templates/imports`（落地） |
| 解析器 | `DataDiagnosticsXmlParser`（读一期 XML：`experiment → stages + ruleSuites → rules`） |
| 落库 | `TemplateImportService`（1045 行） |

一期 XML 的层级 ⇒ 本系统映射：
```
<experiment name="工程N">     一期「工程」—— 只作为选择源（第 2 步选哪个工程 + 哪个机型）
  ├─ <stages>                 一期「阶段」   → 本系统阶段模板
  └─ <ruleSuites>             一期「规则集」 → 本系统规则模板
       └─ <rule>（用 @experiments.N/@stages.M 引用阶段）
```

---

## 2. 三处 N+1 的确切位置

### 2.1 ① Keyword 解析（最严重）

`TemplateImportService.java:551-561`：

```java
private KeywordResolution resolveKeyword(String keywordCode) {
    keywordCode = normalizeKeywordCode(keywordCode);
    if (keywordCode == null) return null;
    String normalizedCode = keywordCode;
    return keywordRepository.getKeywordCatalogEntriesByCodes(List.of(normalizedCode))  // ← 只传一个
            .stream()...findFirst().orElse(null);
}
```

**一次 `getKeywordCatalogEntriesByCodes` 内部就是 3 次查询**（`KeywordRepositoryImpl.java:35-75`）：

| 序 | 调用 | 目的 |
|---|---|---|
| 1 | `keywordMapper.selectByCodes(codes)` | 取 Keyword 主记录 |
| 2 | `keywordMapper.selectArgumentsByKeywordIds(keywordIds)` | 取参数定义 |
| 3 | `keywordMapper.selectArgumentOptionsByArgumentIds(argumentIds)` | 取参数枚举选项 |

**调用点都在节点级循环/递归里**：
- `:396` —— 落库阶段 `convertNodes()` 的每个 CONDITION 节点
- `:669` —— `collectKeywordIssues()` **递归遍历整棵逻辑树**（阶段节点 + 规则节点，见 `:645-686`）

⇒ **每个逻辑节点 = 3 次查询**；且**同一 Keyword 被多节点引用时重复查**（无缓存）。

### 2.2 ② ICD 字段匹配

`TemplateImportService.resolveField()`（`:597-607`）→ `IcdFieldMatcher.match()`：

```java
// IcdFieldMatcher.java:42-73
if (manualFieldId != null) {
    fieldMapper.selectByAirIdAndVersionAndId(...);            // 1 次
}
List<IcdField> byName = fieldMapper.selectByAirIdAndVersionAndNames(...);   // 1 次
if (byName.size() != 1) {
    byMessageId = fieldMapper.selectByAirIdAndVersionAndMessageAndFileName(...); // 再 1 次
}
```

⇒ **每次 1~3 次查询**。

**调用点**：
- `:144` —— `resolvePreview()` 里 `walkSelectedFields()`（`:615-628`）遍历**所有选中工程的所有字段**（阶段树 + 规则树全部节点）
- `:406` —— 落库时 `convertNodes()` 递归，每个 CONDITION 节点的每个字段

### 2.3 ③ ICD block 逐个查

`TemplateImportService.java:974-991`：

```java
fieldMapper.selectByIds(fieldIds).stream()...   // ← 字段已经是批量查的
...
blockMapper.selectIcdBlockById(field.getBlockId())   // ← 但 block 在循环里逐个查
```

⇒ 字段批量、block 逐个。

### 2.4 ④ 名称冲突检查（影响小）

`:1026-1028`：`templateMapper.countByName(requested)` 在 `while` 循环里 ⇒ 同名冲突时反复查。正常只查 1 次，可接受。

### 2.5 复审补充：另外三处 N+1（首轮分析遗漏）

首轮分析只覆盖了导入主链路。**完整通读 `TemplateImportService`（1045 行）、`TemplateImportIssueService`（278 行）、`IcdReferenceSubtree`（76 行）后**，发现三处遗漏：

| # | 位置 | 触发时机 | 每条 issue 的查询数 |
|---|---|---|---|
| ⑤ | `TemplateImportService.listIssues()`（`:843-858`） | 编辑器打开「待补齐问题」列表 | `projectIcd(templateId)` **在循环体内**（1 次）+ `icdFieldMatcher.match()`（1~3 次）= **2~4 次** |
| ⑥ | `TemplateImportIssueService.autoCloseOnSave()`（`:140-166`） | **保存模板内容**时自动关闭已处理问题 | 同上：`matchedCandidateFieldId` → `match()` + 循环内 `projectIcd()` = **2~4 次** |
| ⑦ | `TemplateImportService.persistIssues()`（`:830-841`） | 落库写问题记录 | 每条 issue 一次 `issueMapper.insert`（**N 次写库**，无批量 insert） |

⚠ ⑤ 与 ⑥ 用的是**同一套候选口径**（`TemplateImportIssueService` 的类注释明确写「与 `TemplateImportService#listIssues` 使用同一候选口径」）⇒ 两处可共用同一个批量查询。

⚠ ⑥ 在**用户保存模板**时触发 —— 导入后模板 issue 多时，保存同样会卡。

### 2.6 复审补充：另外两个结构性发现

**（a）结构检查跑两遍 ⇒ Keyword 的 N+1 成本翻倍**

| 阶段 | 调用 |
|---|---|
| 预览 `resolvePreview` | `:141` `collectStructureIssues(document, ...)` → `:633` → `collectExperimentStructureIssues` → `collectKeywordIssues` → `resolveKeyword` |
| 落库 `importExperiment` | `:229` `collectExperimentStructureIssues(experiment, selection, ...)`（**同一个方法**）→ `collectKeywordIssues` → `resolveKeyword` |

⇒ 同一份结构检查（主要是 Keyword 解析）在**预览与落库各跑一次**，而 `resolveKeyword` 是 N+1 ⇒ **Keyword 查询次数 ×2**。

**（b）`destinationProject(folderId)` 重复调用**

`:215` 与 `:219` 各调一次（每次内部 2 次查询：`findFolder` + `findProject`）⇒ 每工程 4 次查询。第二次在 `lockProject` 之后重新读，**是否为了拿锁后的最新值需在实施时确认**（源码无注释说明）。

---

## 2.7 复审收获：项目内已有的两个范式与现成能力

### 范式 A：请求级缓存（`IcdReferenceSubtree`，本任务 D4 的直接先例）

```java
// IcdReferenceSubtree.java:24-26 类注释
// 「实例只缓存『报文 → 字段定义』这一层，用于避免同一次导入中反复查询同一份字段表；
//   每次导入 / 补齐请求都应新建实例，不要作为长期缓存持有。」
private final Map<Long, Map<Long, List<IcdField>>> childrenByBlock = new HashMap<>();
```

⇒ **请求级缓存 + 每次请求新建实例 + 不做长期缓存**，与本任务 D4 的决策完全一致 ⇒ 有先例支撑。

### 范式 B：Keyword 批量（`KeywordReferenceValidator`，D2 的直接先例）

见 §4。

### 现成能力：F2 很可能**不需要新增 SQL**

| 现有方法 | 状态 | 用途 |
|---|---|---|
| `IcdFieldMapper.selectIcdFieldByBlockIds(Long[])` | **活的**（10+ 处调用：IcdRedundancyMemberServiceImpl、IcdBlockRedundancyGroupServiceImpl、RuleProjectIcdSwitchService、VariableReferenceTreeAssembler…） | 按 block 批量拉字段，带 `order by sort_order, byte_offset, bit_offset_start` |
| `IcdBlockMapper.selectIcdBlockByVersionIds(Long[])` | 活的（同样 `@Param` 写法） | 按 ICD 版本批量拉 block |

⇒ **F2 候选路径**：① 按 versionId 批量拉 block（1 次）→ 内存建 `blockName→block` / `messageId→block` 映射 → ② 用现成 `selectIcdFieldByBlockIds` 批量拉字段（1 次）→ ③ 内存按 (blockName, fieldName) / (messageId, fieldName) 过滤，逐组复现三级判定。

⚠ **但有一处语义差异必须处理**：原单条 SQL 是 `inner join icd_version v on v.id = b.version_id where v.air_id = ? and v.id = ?` ⇒ **同时**限定 airId 与 versionId；而按 versionId 拉 block **丢掉了 airId 条件**。versionId 正常情况下唯一确定 airId，但**数据异常时行为会不同** ⇒ 按本任务「结果必须一致」的硬约束，需补一次 `version → airId` 校验（1 次查询），或新增一个带 airId 限定的批量 block SQL。

⚠ 另注：`IcdFieldMapper.xml:86` 的 `parameterType="Long"` 与实际数组参数不符（因 Mapper 侧有 `@Param("blockIds")`，实际走 ParamMap，功能正常）—— **不是 bug**，只是声明不准确，不要顺手改（会扩大改动面）。

---

## 3. 放大倍数

按一期工程「20 个阶段节点 + 50 条规则 × 3 条件节点」估算：

| 项 | 数量 |
|---|---|
| 逻辑节点 | ~170 |
| source field | ~150 |

| 阶段 | 查询次数 |
|---|---|
| `resolve-preview`（用户感觉慢的那步） | Keyword 170×3 = **510** ＋ ICD 字段 150×(1~3) = **150~450** ⇒ **660~960 次单条查询** |
| `imports`（落库） | 同量级的遍历，再加每模板的 `saveStages`/`saveRules` |

每次都是 DM8 网络往返 + SQL 解析（1~10ms）⇒ **秒级**；ICD 表大时 `selectByAirIdAndVersionAndNames` 走 `icd_field ⋈ icd_block ⋈ icd_version` 三表关联，单次可能更慢。

前端 timeout 佐证：`preview` 30s / `resolve-preview` 60s / `import` 120s。

---

## 4. 关键对照：项目里已有正确范式

`KeywordReferenceValidator.java:48-60`（模板校验器，与导入无关的另一处）：

```java
List<KeywordCatalogEntry> entries = keywordRepository.getKeywordCatalogEntriesByCodes(keywordCodes); // 一次传全部
List<KeywordExecutionContract> contracts = contractConverter.convert(entries);
Map<String, KeywordExecutionContract> contractByCode = new HashMap<>();
for (KeywordExecutionContract contract : contracts) {
    contractByCode.put(contract.getKeywordCode(), contract);
}
```

⇒ **同一个 repository、同一个方法**：校验器**批量用 + Map 缓存**，导入服务**单条用 + 无缓存**。
⇒ 这是**沿用现成写法**就能解决的事，不需要新造机制。

---

## 5. 批量方案的可行性

### 5.1 Keyword（现成方法即可）

`getKeywordCatalogEntriesByCodes(List<String>)` 本来就接受**多个 code** ⇒ 收集全部 code 去重后一次传入即可，**零接口改动**。

⚠ 唯一注意：`contractConverter.convert(entry)` 在 `resolveKeyword` 里是**逐条**转的，批量后应改为对集合整体转一次（`KeywordReferenceValidator` 就是这么做的）。

### 5.2 ICD 字段（需新增 mapper 方法）

现有 `IcdFieldMapper` 的批量方法**都不适用**：

| 现有方法 | 为何不适用 |
|---|---|
| `selectByIds(ids)` | 按主键批量 —— 我们还不知道 id |
| `selectIcdFieldByBlockIds(blockIds)` | 按 block 批量 —— 需要先知道 blockId |
| `selectRedundancyFieldsByVersionId(versionId)` | 拉整个版本的所有字段 —— 数据量过大 |

需要新增的批量查询，条件是 `(air_id, icd_version_id, block_name, field_name)` 与 `(air_id, icd_version_id, message_id, field_name)` 两套组合。现有单条 SQL：

```sql
-- IcdFieldMapper.xml:298-307（按块名+字段名）
select f.* from icd_field f
  inner join icd_block b on b.id = f.block_id
  inner join icd_version v on v.id = b.version_id
 where v.air_id = #{airId} and b.block_name = #{blockName}
   and f.field_name = #{fieldName} and v.id = #{icdVersionId}

-- IcdFieldMapper.xml:318-328（按报文 ID+字段名）
... where v.air_id = #{airId} and b.message_id = #{messageId}
   and f.field_name = #{fieldName} and v.id = #{icdVersionId}
```

**候选批量形态**：

| 方案 | 做法 | 评价 |
|---|---|---|
| A. OR 拼接 | `AND ((b.block_name=? AND f.field_name=?) OR (...))` | 直观；但组合多时 SQL 文本爆炸，且**命中索引不如等值组合** |
| B. 先批量查 block，再批量查 field | 第一步按 `block_name` 批量查 block（block 数远小于 field 数）→ 第二步按 `blockIds` + `fieldNames` 查 field | **推荐**：两段都是等值条件，索引友好，SQL 文本可控 |
| C. UNION ALL | 每个组合一个 SELECT 用 UNION ALL 拼 | 一次往返但服务端多次执行，组合多时不划算 |
| **D. 复用现成批量方法（复审新增）** | `selectIcdBlockByVersionIds` 拉 block + `selectIcdFieldByBlockIds` 拉字段 + 内存过滤 | **可能零新增 SQL**；但会丢掉原 SQL 的 `air_id` 限定 ⇒ 需补一次 version→airId 校验（见 §2.7）；⚠ **且可能反而更慢**（拉整个版本的 block 与字段）⇒ **必须先量规模再定**（见 §8.3） |

⚠ **DM8 的多列 `IN ((a,b),(c,d))` 语法**在 Oracle 兼容模式下不可靠 ⇒ 走方案 B/D 更稳。

### 5.3 匹配语义不能变（硬约束）

`IcdFieldMatcher.match()` 的匹配语义是**三级**：

1. 手工指定 `manualFieldId` → 直接按 id 取，命中即 `Source.MANUAL`
2. 否则按「块名 + 字段名」查 ⇒ 恰好 1 条即 `Source.BLOCK_NAME`
3. 若不唯一且有报文 ID ⇒ 再按「报文 ID + 字段名」查 ⇒ 恰好 1 条即 `Source.MESSAGE_ID`
4. 两者都空 → `Match.empty()`；否则合并去重（按 id，primary 优先）

⇒ 批量化后必须**逐组复现这套判定**，包括「byName 与 byMessageId 的合并顺序（primary 优先）」。**优化后匹配结果必须与优化前逐字段一致**。

### 5.4 两阶段重复计算

`resolve-preview` 与 `imports` **各自独立跑一遍同样的匹配**：
- 预览阶段算一遍（给用户看匹配结果）
- 落库阶段再算一遍（`convertNodes` 里重新 `resolveField`）

⇒ 两个阶段**各付一次 N+1**。彻底修法是落库复用预览的匹配结果（需要把匹配结果随 options 传到落库请求，或服务端缓存）；保守修法是两边各自批量化（各付 1~2 次查询）。

---

## 6. 关键证据

| 事实 | 出处 |
|---|---|
| 导入服务整体结构 | `.../template/importing/TemplateImportService.java`（1045 行） |
| Keyword 单条查询 | `TemplateImportService.java:551-561` |
| 一次 Keyword 解析 = 3 次查询 | `.../keywords/repository/impl/KeywordRepositoryImpl.java:35-75`（`selectByCodes` → `selectArgumentsByKeywordIds` → `selectArgumentOptionsByArgumentIds`） |
| Keyword 节点级调用点 | `TemplateImportService.java:396`（落库）、`:669`（`collectKeywordIssues` 递归，见 `:645-686`） |
| ICD 字段匹配 = 1~3 次查询 | `.../template/importing/IcdFieldMatcher.java:42-73` |
| ICD 字段调用点 | `TemplateImportService.java:144`（预览，`walkSelectedFields` 见 `:615-628`）、`:406`（落库 `convertNodes`） |
| block 逐个查 | `TemplateImportService.java:974-991` |
| 名称冲突 while 查 | `TemplateImportService.java:1026-1028` |
| **项目内批量范式（对照）** | `.../template/service/validation/KeywordReferenceValidator.java:48-60` |
| ICD 字段单条 SQL | `.../mapper/icd/IcdFieldMapper.xml:298-307`、`:318-328` |
| ICD 字段现有批量方法（均不适用） | `.../icd/mapper/IcdFieldMapper.java:19-172` |
| 接口与权限 | `.../template/controller/TemplateImportController.java:28`（`/templates/imports`），`@PreAuthorize("template:edit")` |
| 前端 timeout（慢已被感知） | `api/template/template.js:11-23`（30s / 60s / 120s） |
| 前端向导步骤 | `pages/template/components/TemplateImportDialog.vue:411-416` |

---

## 7. 验证的难点：没有一期 XML 样例

**仓库里没有一期的 XML 样例文件**（`find -iname "*.xml"` 除构建文件外无业务样例），也没有专门的导入操作文档。

⇒ 优化前后**行为一致性无法只靠代码走查保证**，需要一个可重复的输入。

可选：
- 用真实的一期导出文件（需用户提供）
- 按 `DataDiagnosticsXmlParser` 的结构构造一份样例（解析器只读固定标签，构造可控）
- 先跑**基线快照**（优化前记录匹配结果 + 查询次数），优化后逐项对比

---

## 8. 批判性复审：方案自身的三个漏洞

前两轮是「向外看」（找 N+1）。第三轮是「向内看」——**专门找本方案自己的漏洞**。发现三个实质问题，其中第一个是原方案的**安全漏洞**。

### 8.1 🔴 缓存做成 Service 实例字段 = 跨请求数据泄漏

`TemplateImportService` 是 **`@Service` 单例**（`:51`）。原方案只写了「请求级缓存」，**没写死缓存存在哪里**。

若实现者把 `Map` 做成实例字段：

```java
@Service
public class TemplateImportService {
    private final Map<String, KeywordResolution> keywordCache = new HashMap<>();  // 💥
```

⇒ 用户 A 的导入缓存被用户 B 的导入读到 ⇒ **跨请求数据泄漏 + 匹配结果可能用到别人的 airId / icdVersionId**。

**正解**（`IcdReferenceSubtree` 已确立范式）：缓存是**方法内局部变量**或**方法参数**——

```java
// importTemplates 方法内 new，跨工程批次共享（其类注释已明说「跨工程共享安全」）
IcdReferenceSubtree referenceSubtree = new IcdReferenceSubtree(fieldMapper);
```

⇒ 已在 spec §5.2 与 D8 写成硬约束。

### 8.2 🔴 「结果必须逐字段列表完全一致」这个契约**无法达成**

原单条 SQL **没有 `ORDER BY`**（`IcdFieldMapper.xml:298-307` 已核）：

```sql
select f.* from icd_field f inner join icd_block b on ... inner join icd_version v on ...
 where v.air_id = ? and b.block_name = ? and f.field_name = ? and v.id = ?
```

⇒ 组内顺序 = **DB 的自然返回顺序**。而 `merge()` 用 `LinkedHashMap.putIfAbsent` ⇒ 最终列表顺序由输入顺序决定。

批量后（无论 `IN` 精确查还是拉全量内存过滤）**返回顺序都可能不同** ⇒ `Match.fields()` 顺序变 ⇒ issue 的 `candidateFieldIds` / `candidates` 顺序变 ⇒ 前端候选列表展示顺序变。

⇒ **「一致」的判定口径必须是「候选字段 ID 的集合」，不是列表顺序**（D10）。原方案把顺序也写成硬门禁，是不成立的契约。

### 8.3 🟡 「拉全量」可能**反而更慢**

复审时曾倾向「复用现成批量方法（D）」，但那只看了 SQL 形状、没看数据量：

| 批量方法 | 实际拉多少 |
|---|---|
| `selectIcdBlockByVersionIds` | **整个 ICD 版本的所有 block** |
| `selectIcdFieldByBlockIds` | **这些 block 的所有字段** |

若一个版本有 500 个 block × 每 block 200 字段 ⇒ 一次拉 **10 万行** 进内存，而实际只匹配几十个字段。**网络传输 + 反序列化 + 内存**可能比 N 次走索引的精确查更慢。

⇒ **D2 改为「F0 量完该版本的 block/字段规模后，在精确查与拉全量之间二选一」**，不预设方案。

### 8.4 🟡 `match()` 没有「其它调用方」了

原 spec 写「保留单条 `match()` 供其它调用方使用」。实际只有 **3 个调用方，全都在改造范围内**：

| 调用方 | 位置 |
|---|---|
| `resolveField` | `TemplateImportService:600` |
| `listIssues` | `TemplateImportService:852` |
| `matchedCandidateFieldId` | `TemplateImportIssueService:239` |

⇒ 三处都要批量 ⇒ 单条 `match()` 会成为死代码。**D9** 定为「保留单条实现作为批量版的内部零件」，让批量版复用同一份判定逻辑，避免两份实现漂移。

### 8.5 🟢 两个改进

**（a）F0 可以零代码改动**

原方案要写临时探针统计查询次数。核实后**根本不用写**：

| 需要什么 | 已有 |
|---|---|
| SQL 执行次数 | **Druid 统计面板**：`application.yml:70` 默认 profile 含 `druid`；`application-druid.yml` 的 `statViewServlet.enabled: true` / `url-pattern: /druid/*` / `filter.stat.enabled: true` / `merge-sql: true`（按 SQL 模板合并计数，正是要的数） |
| 匹配结果基线 | **`resolve-preview` 的接口响应本就返回完整匹配结果与 issues/candidates** ⇒ 直接存 JSON |

⇒ F0 零代码 ⇒ **探针残留风险从根上消失**（原 spec 里那条风险项直接删除）。

**（b）加「批量 == 单条」参数化单测**

项目**有** test 模块。写一个参数化单测：同一批组合输入，**单条路径与批量路径的 `Match` 必须一致**（字段 ID 集合 + `Source`）。

⇒ 比一次性的 XML 基线**更硬**：不依赖外部文件、能长期防回归、直接锁住「批量化不改变语义」这个核心命题。

### 8.6 备注（不属于本任务范围）

`application-druid.yml:50-51` 的 Druid 控制台凭据是**明文**（`flight` / `123456`），而 `application.yml:70` 的默认 profile 含 `druid` ⇒ 若生产部署不改 profile，该监控面板会带弱口令暴露。按 AGENTS.md「密钥不得硬编码明文」这是**存量**问题，本任务不动；是否另立 fix 由用户决定。

---
