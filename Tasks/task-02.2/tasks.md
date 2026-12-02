# task-02.2 任务清单：一期判读规则工程导入的匹配阶段去 N+1

> 状态：📋 待实施（spec/tasks 已写，等待用户下达「开始实施」指令）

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

## §1 流程 F0：基线快照（改代码前必须完成）

| 步骤 | 内容 | → 期望 | 结果 |
|---|---|---|---|
| F0.1 | 准备一期 XML（真实文件或按 `DataDiagnosticsXmlParser` 结构构造） | 可重复解析的输入 | ⬜ 待实施（**需用户提供或授权构造**，见 spec §8） |
| F0.2 | 加临时探针统计数据库查询次数 + 记录每个字段的匹配结果与全部 issue | 基线可复现 | ⬜ 待实施 |
| F0.3 | 跑一次导入，落基线快照（匹配结果 + issue + 查询次数） | 基线文件就绪 | ⬜ 待实施 |
| F0.4 | 确认基线里的重名场景有样本（供 F3 命名去重对比） | 覆盖 §5.2 的范围一致性问题 | ⬜ 待实施 |

## §2 流程 F1：Keyword 批量缓存

| 步骤 | 内容 | → 期望 | 结果 |
|---|---|---|---|
| F1.1 | 请求内收集全部 `keywordCode` 去重集合 | 覆盖所有选中工程的全部节点 | ⬜ 待实施 |
| F1.2 | 一次 `getKeywordCatalogEntriesByCodes(codes)` + 建 `Map<code, KeywordResolution>` | 每节点 3 次 → **全程 3 次** | ⬜ 待实施 |
| F1.3 | `contractConverter.convert` 改为对集合整体转一次（照搬 `KeywordReferenceValidator`） | 与项目既有范式一致 | ⬜ 待实施 |
| F1.4 | 查不到的 Keyword 仍返回 null ⇒ 调用方的「Keyword不存在」异常行为不变 | `:397-400` 异常语义不变 | ⬜ 待实施 |
| F1.5 | `resolveKeyword` 改为查缓存（保留同名方法以最小化改动面） | 节点级调用点不变 | ⬜ 待实施 |

## §3 流程 F2：ICD 字段批量匹配

| 步骤 | 内容 | → 期望 | 结果 |
|---|---|---|---|
| F2.1 | `IcdFieldMapper` 新增批量方法（按 block 批量 + 按 blockIds/fieldNames 批量，方案 B） | 两段等值条件、索引友好 | ⬜ 待实施 |
| F2.2 | 对应 XML SQL | EXIT=0 | ⬜ 待实施 |
| F2.3 | `IcdFieldMatcher` 新增批量入口：收集组合 → 批量查 → 按组合索引 | 每字段 1~3 次 → **全程 2~4 次** | ⬜ 待实施 |
| F2.4 | 批量版**逐组复现**三级判定（手工 id / 块名+字段名 / 报文 ID+字段名）与合并顺序（byName 优先） | 匹配结果与优化前逐字段一致 | ⬜ 待实施 |
| F2.5 | 保留 `normalizeMessageId` 原样（决定哪些字段走第二轮查询） | 归一化语义不变 | ⬜ 待实施 |
| F2.6 | 缓存键含 `airId` / `icdVersionId`，多工程按工程分组 | 不跨工程污染 | ⬜ 待实施 |
| F2.7 | 单条 `match()` 方法语义不变（保留原路径供其它调用方使用） | 其它调用方零影响 | ⬜ 待实施 |

## §4 流程 F3：block 与命名去重

| 步骤 | 内容 | → 期望 | 结果 |
|---|---|---|---|
| F3.1 | block 随批量字段结果一并取回（或一次批量查 block） | N 次 → 1 次 | ⬜ 待实施 |
| F3.2 | 命名去重：一次查回已用名集合 ⇒ 内存判重 | 替代 `countByName` 的 while 循环 | ⬜ 待实施 |
| F3.3 | ⚠ 保持与 `countByName` **相同的查询范围**（否则重名判定范围变化） | 重名结果与基线一致 | ⬜ 待实施 |

## §5 流程 F4：验证与收口

| 步骤 | 内容 | → 期望 | 结果 |
|---|---|---|---|
| F4.1 | **移除 F0 的临时探针** | 仓库里不留探针代码 | ⬜ 待实施 |
| F4.2 | `mvn -o -pl flight-platform-app -am compile` | EXIT=0 | ⬜ 待实施 |
| F4.3 | 同一份 XML 再跑一次，与基线逐项 diff（匹配结果 / issue 内容与顺序 / 落库结果） | **完全一致** | ⬜ 待实施 |
| F4.4 | 查询次数对比 | 从 `节点数×3 + 字段数×(1~3)` 降到 **≤10 次** | ⬜ 待实施 |
| F4.5 | 人工眼验：向导 4 步 + 手工指定字段映射路径 + 重名导入 | 匹配步骤明显变快；结果与基线一致 | ⬜ 待实施（用户验证） |
| F4.6 | `git status` 核对 spec §4 范围 + 单任务提交 + 文档回填 + 看板 §4.1 → §2 | 铁律：看板与文档同批 | ⬜ 待实施 |

## §未完成/移交项

| 项 | 原因 | 移交给 | 看板编号 |
|---|---|---|---|
| — | — | — | — |

## §决策记录

| ID | 决策 | 备选 | 结果 |
|---|---|---|---|
| D1 | 改哪几处 | 只改 Keyword / 三处全改 / 含前端 | 三处全改（①占查询量大头、②次之、③顺手）；前端不动 |
| D2 | ICD 字段批量方法形态 | A OR 拼接 / B 先批量查 block 再批量查 field / C UNION ALL | B（实现侧判定）—— 两段等值条件、索引友好、SQL 文本可控；DM8 多列 `IN ((a,b),(c,d))` 不可靠 |
| D3 | 预览与落库是否复用匹配结果 | 各自批量化 / 落库复用预览结果 | 各自批量化（实现侧判定）—— 复用需跨请求传状态或服务端缓存，触及接口契约与失效策略；各自批量化已降到常数级 |
| D4 | 缓存作用域 | 单次请求内 / 跨请求 | 单次请求内（实现侧判定）—— 跨请求要处理 ICD 版本/airId 变化的失效，复杂度与风险远大于收益 |
| D5 | ICD 批量方法可见性 | 加在 `IcdFieldMapper` / importing 包自建 mapper | 加在 `IcdFieldMapper`（实现侧判定）—— 表归 ICD 域，`IcdFieldMatcher` 已依赖它 |
| D6 | 缓存实现 | 本地 `Map` / 引入 Caffeine 等 | 本地 `Map`（实现侧判定）—— 请求内缓存无需新依赖，项目有先例 |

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

## §实施记录

- 2026-12-02：立项。用户反馈「导入功能后端在循环查库匹配，有些慢」→ 读码核实属实（3 处 N+1，第 4 处影响小）→ 写 issue/analysis/spec/tasks，D1~D6 定案（除 D1~D3 外 D4~D6 为实现侧判定）
- ⚠ 待用户确认：F0 所需的一期 XML（真实文件 or 授权构造样例）—— spec §8，缺则不进 F1
