# fix-32 调研分析：一期规则工程导入的工程级入口 / 文件夹识别 / 阶段模板归属

> 调研基线：后端 `35099491`、前端 `09469e9`（用户已有改动，均已提交）
> 全部结论来自实际读码 + 只读 JDBC 查库 + 解析一期真实 XML 文件。关键出处见文末「§7 关键证据」。

---

## 1. 一期 XML 的真实结构（解析实测）

输入文件：`docs/Tasks/task-02.2/Diag Project.DataDiagnostics`（318521 字节，用户提供的真实一期导出）

```
<experiments name="演示执行">            ← 1 个工程
  ├─ folders "基础信息判读"              ← 文件夹 1
  │   ├─ ruleSuites "用例集合"    (applied)  9 rules
  │   ├─ ruleSuites "RuleSuite 1" (applied)  8 rules
  │   ├─ ruleSuites "判读用例集 1"(applied)  5 rules
  │   ├─ ruleSuites "判读用例集 2"(applied)  6 rules
  │   └─ ruleSuites "判读用例集 3"(applied)  4 rules
  ├─ folders "信号一致性判读"            ← 文件夹 2
  │   └─ ruleSuites "用例集合2"          1 rule（无 applied 属性 ⇒ 默认 true）
  ├─ folders "基础信息判读"              ← 文件夹 3（★与文件夹 1 同名！）
  │   └─ ruleSuites "用例集合1"  (applied)  3 rules
  ├─ folders "文件夹 1"                  ← 文件夹 4
  │   ├─ ruleSuites "RuleSuite 1"(applied)  6 rules
  │   ├─ ruleSuites "RuleSuite 2"(applied)  2 rules
  │   └─ ruleSuites "RuleSuite 3"(applied)  7 rules
  ├─ folders "文件夹 2"                  ← 文件夹 5（★空，无 ruleSuites）
  └─ stages × 8                          ← 阶段是 **experiment 的直接子元素**，不在 folders 内
      （驻停 / 起飞前滑行 / 爬升 / 巡航 / 降落 / 降落后滑行 / 全程 / 阶段）
```

**统计**：1 个工程 / 5 个文件夹 / 11 个规则集 / 50 条规则 / 8 个阶段。

**三个结构性事实**：

| 事实 | 含义 |
|---|---|
| `stages` 是 **experiment 的直接子元素**，与 `folders` 平级 | 阶段属于**工程级**，与文件夹无关 ⇒ 与用户「阶段模板挂在工程节点下」完全一致 |
| `folders` 可**同名**（「基础信息判读」出现 2 次） | 落库建文件夹时必须有明确的**同名口径** |
| `folders` 可**嵌套**（解析器已支持，路径用 `/` 拼接） | 落库要建 `parent_id` 链，不能只建平铺 |

---

## 2. 解析器现状：folderPath 已经解析出来了

`DataDiagnosticsXmlParser.java:118-131`：

```java
private static void collectRuleSuites(Element parent, Experiment experiment, List<String> folders, ...) {
    for (Element child : ...) {
        if ("folders".equals(child.getLocalName())) {
            List<String> nested = new ArrayList<>(folders);
            nested.add(child.getAttribute("name"));
            collectRuleSuites(child, experiment, nested, ...);      // ← 递归，路径累积
        } else if ("ruleSuites".equals(child.getLocalName())) {
            RuleSuite suite = ...;
            suite.setFolderPath(String.join("/", folders));          // ← 已产出路径
        }
    }
}
```

⇒ **解析层没问题**。`RuleSuite` 模型已有 `folderPath` 字段（`:343`）。

---

## 3. 数据库现状（只读 JDBC 实测，DM8 `FLIGHT` schema）

### 表结构（与本任务相关的列）

| 表 | 列 | 类型 | 可空 | 含义 |
|---|---|---|---|---|
| `FP_RULE_FOLDER` | `FOLDER_ID` | BIGINT | N | 文件夹主键 |
| | `PROJECT_ID` | BIGINT | N | 所属工程 |
| | `PARENT_ID` | BIGINT | **Y** | **父文件夹 ⇒ 文件夹是树** |
| | `NAME` | VARCHAR | N | 文件夹名 |
| `FP_TEMPLATE` | `TEMPLATE_ID` / `TEMPLATE_NAME` / `TEMPLATE_TYPE` | | N | 模板 |
| | `FOLDER_ID` | BIGINT | **Y** | 所属文件夹（可空 ⇒ 可直接挂工程） |
| | `PROJECT_ID` | BIGINT | **Y** | 所属工程（可空） |
| | `STAGE_TEMPLATE_ID` | BIGINT | **Y** | 规则模板引用的阶段模板 |
| | `AIR_ID` | VARCHAR | Y | 机型 |

⇒ **`FP_RULE_FOLDER.PARENT_ID` 与 XML 的 `<folders>` 嵌套天然对应**；`FP_TEMPLATE.FOLDER_ID`/`PROJECT_ID` 都可空 ⇒ 「模板直接挂工程下」是设计支持的。

### 现有数据（4 个文件夹 / 16 个模板）

| 文件夹 | 工程 | 父 | 名 | 模板数 |
|---|---|---|---|---|
| 385966371051147264 | 385775590755536896（测试工程） | NULL | 111111 | 3 |
| 386448486339448832 | 385775590755536896 | NULL | 导入 | 0 |
| 385974571544612864 | 385775590755536896 | NULL | 阶段 | 1 |
| 386456317029519360 | 386456230039654400（导入工程） | NULL | 导入测试1 | **12** |

| 模板 | 类型 | folder_id | project_id | stage_template_id |
|---|---|---|---|---|
| 演示执行 | **stage** | 386456317029519360（导入测试1） | **空** | — |
| 演示执行 - 用例集合 / RuleSuite 1~3 / 判读用例集 1~4 / 用例集合1~2（11 个） | judgement | 386456317029519360 | **空** | 386470709393625088 |
| 阶段 | stage | 385974571544612864 | 空 | — |
| 2 | judgement | 385966371051147264 | 空 | 385974571582361600 |
| p | judgement | 385966371051147264 | 空 | — |
| 12 | judgement | 385966371051147264 | 空 | — |

**两个可确认的问题**：

1. **stage 模板挂在文件夹下**：「演示执行」stage 模板 `FOLDER_ID=导入测试1`、`PROJECT_ID` 空；而「导入工程」通过 `fp_rule_project.stage_template_id` 引用它 ⇒ **归属与引用不一致**。这正是用户「阶段模板需要挂在工程节点下」所指。
2. **11 个规则模板的 `PROJECT_ID` 为空**：它们是**改动前**导入的（`ruleCreate.setProjectId(...)` 是 `443f9725` 新加的）⇒ 新旧数据归属口径不同。

---

## 4. 缺口清单（按可实施性排序）

### 缺口 A（主线）：XML 的文件夹层级在落库时被丢弃

```java
// TemplateImportService.java:268-272（当前 HEAD）
ruleCreate.setProjectId(project.getProjectId());
ruleCreate.setFolderId(folderId);          // ← 恒为「目标文件夹」，folderPath 未使用
```

`folderPath` 目前**只被写进模板描述**：

```java
// TemplateImportService.java:1126-1128
private String sourceDescription(Experiment e, RuleSuite s) {
    return "DataDiagnostics导入：" + e.getName() + (s == null ? "" : "/" + s.getFolderPath() + "/" + s.getName());
}
```

⇒ 「文件夹节点也要识别出来」= **按 `folderPath` 在目标工程下自动建文件夹层级，规则集按其所属文件夹落位**。

### 缺口 B：stage 模板的历史数据归属

新机制（`initializeProjectStage` + `fp_rule_project.stage_template_id`）只对**新导入**生效；已存在的「演示执行」stage 模板仍在文件夹下 ⇒ 需决定是否迁移。

### 缺口 C：「识别 xml 的逻辑优化」的其他候选

已发现的具体点：

| # | 问题 | 位置 |
|---|---|---|
| C1 | `applied=false` 的规则集：解析器记了 `applied`，前端预览有「源文件未启用」标签（`TemplateImportDialog.vue:564`），但**落库时没有按 applied 过滤** | `TemplateImportService` 落库循环未判 `suite.isApplied()` |
| C2 | 空文件夹（「文件夹 2」无 ruleSuites）建不建 | — |
| C3 | 同名文件夹（「基础信息判读」×2）合并还是分建 | — |
| C4 | 文件夹嵌套（解析器支持）落库要不要建 `parent_id` 链 | — |
| C5 | 建了文件夹后，模板名还要不要带工程名前缀（现在叫「演示执行 - 用例集合」） | `defaultName = experiment.getName() + " - " + suite.getName()` |

⚠ C1 的事实：本期文件里**没有** `applied=false` 的规则集（「用例集合2」无 applied 属性 ⇒ 默认 true）⇒ 该分支当前不会被触发，但其他一期文件可能有。

---

## 5. 影响面与风险

| 项 | 说明 |
|---|---|
| 改动落点 | 后端 `TemplateImportService`（落库段）+ 可能新增「按路径建文件夹」的服务方法；前端可能要显示「将创建哪些文件夹」 |
| 既有数据 | 库里的 12 个模板（平铺在「导入测试1」）**不会自动重排** ⇒ 改动只对新导入生效；是否迁移需拍板 |
| 与用户已有改动 | 本任务在 `35099491` / `09469e9` 之上叠加；已核对 `TemplateImportService` 的合并结果（`reuseProjectStage` 与我的 `context` 参数共存），**无冲突** |
| 我的 task-02.2 改动 | `ImportMatchContext` / `buildIndex` / `fieldIndex` 等仍在（已被合并保留）⇒ 本任务改落库段不影响性能优化 |
| 禁区 | Z1~Z7 均不涉及（只读 Keyword、不动 MyBatis 配置） |

---

## 6. 待用户拍板的问题

| # | 问题 | 选项 |
|---|---|---|
| D1 | XML 里**同名文件夹**（「基础信息判读」×2）怎么处理 | A 合并成一个文件夹（同名规则集都进去） / B 建两个同名文件夹 |
| D2 | `applied=false`（源文件未启用）的规则集是否导入 | A 跳过不导 / B 照常导入（现状） |
| D3 | **空文件夹**（「文件夹 2」）建不建 | A 建 / B 跳过 |
| D4 | 文件夹**嵌套**要不要落成 `parent_id` 链 | A 建链 / B 只建平铺（路径用 `/` 拼名） |
| D5 | 建了文件夹后模板名还带不带工程名前缀 | A 不带（文件夹下同名即可） / B 保持现状「演示执行 - 用例集合」 |

---

## 7. 关键证据

| 事实 | 出处 |
|---|---|
| XML 层级：`experiments → folders → ruleSuites → rules` 与 `experiments → stages` | 实测 `docs/Tasks/task-02.2/Diag Project.DataDiagnostics`（ET 解析，见 issue.md §3 摘要） |
| 解析器已产出 `folderPath`（支持嵌套，`/` 拼接） | `DataDiagnosticsXmlParser.java:118-131`、模型 `:343` |
| 落库时 folderPath 未使用（只进描述） | `TemplateImportService.java:268-272`、`:1126-1128` |
| `FP_RULE_FOLDER.PARENT_ID` 可空 ⇒ 文件夹树 | 只读 JDBC `all_tab_columns` |
| `FP_TEMPLATE.FOLDER_ID` / `PROJECT_ID` / `STAGE_TEMPLATE_ID` 均可空 | 只读 JDBC `all_tab_columns` |
| 现有 4 个文件夹 + 16 个模板的归属现状 | 只读 JDBC 查询（见 §3 表） |
| stage 模板挂在文件夹、工程用 `stage_template_id` 引用 | `fp_rule_project.stage_template_id` = 386470709393625088；该模板 `FOLDER_ID`=导入测试1、`PROJECT_ID` 空 |
| 11 个规则模板 `PROJECT_ID` 为空（改动前导入） | 只读 JDBC |
| 工程级导入前端入口已具备 | `ruleProjectNodes.js:52`、`RuleProjectDetail.vue:37`、`TemplateImportDialog.vue:18`（`projectId` prop） |
| 工程级导入后端已具备 | `TemplateImportModels.ImportOptions.projectId`、`CurrentTemplateService.lockDestinationProject(projectId, folderId)` |
| `applied` 只记录不消费 | `DataDiagnosticsXmlParser.java:130`、`TemplateImportService.java:111/823`、前端 `TemplateImportDialog.vue:564` 有「源文件未启用」标签 |
| 用户已有改动与本任务叠加无冲突 | `git show 35099491 -- TemplateImportService.java`（`reuseProjectStage` 与 `context` 共存） |
