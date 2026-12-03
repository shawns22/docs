# fix-34 调研分析：数据列表「规则详情」弹窗改造

> 调研基线：前端 `03f0385` + fix-33 在途改动、后端 `93f1d12a`
> 全部结论来自实际读码。关键出处见文末「§6 关键证据」。

---

## 1. 现有弹窗的结构与数据来源

`TaskFileManagementPage.vue` 的「规则详情」列点击 `openRuleModal(row)`：

- 弹窗状态：`const ruleModal = reactive({ visible: false, file: null })`（`:616`）
- 尺寸：默认 640×520，可拖拽缩放（三热区照搬 fix-05）
- 内容（`:425-447`）：
  - `.rule-modal-summary` —— `judgeSummary.passed/failed/abnormal/total` 统计条
  - `.rule-rows` —— `ruleModal.file.rules` 逐条判定（`rule.name` / `rule.result` / `rule.note`）
- 标题：`ruleModal.file.dataName`；副标题 `ruleModalSub`（机型 / 飞机号 / ICD / 判读日期）

⇒ `row` 来自 `fetchFilePage`（`api/task/taskFile.js`），`row.rules` / `row.judgeSummary` 都是**判读结果**，
由后端 `TaskFileQueryService` 聚合最近一次完成任务的结果。

**结论**：R1「不再显示执行结果」= 删掉统计条 + 规则行列表；标题与副标题保留（那是**数据文件**信息，不是执行结果）。

## 2. 左侧「规则列表的全部工程节点」的数据来源

- 工程列表：`GET /rule-projects` → `List<RuleProjectResp>`（id / name / airId / icdVersionId / stageTemplateId）
- 前端已有先例：`RuleProjectWorkspace.vue:136` 直接 `http.get('/rule-projects')`；
  `api/template/` 下**没有**现成的工程接口封装 ⇒ 本任务新建 `api/template/ruleProject.js`
- 「机型名」：需要 `GET /icd/airplane/list`（`RuleProjectWorkspace` 的 `loadAirplaneNames`）⇒ 左侧列表显示「工程名 + 机型名」

⚠ **当前行只带 `ruleProjectName`（字符串），没有工程 id** ⇒ 预选只能**按名字匹配**（D5）。
后端 `TaskFileQueryService.ruleProjectNamesByTemplateId` 也只回名字。

## 3. 右侧树的数据来源

- `GET /rule-projects/{id}/tree` → `List<RuleProjectNodeResp>`（`id` / `type` / `name` / `children`）
- `type` 三种：`PROJECT` / `FOLDER` / `TEMPLATE`；**阶段模板已被前端 `mapNodes` 过滤**（fix-33 修好了那个既有 bug）
  ⇒ 右侧树天然就是「文件夹 + 判读模板」，**不含阶段模板**（阶段模板不是规则节点）✓
- **节点没有 key 字段** ⇒ 前端自造：`type + '-' + id`（与 `mapNodes` 的约定一致）

## 4. 权限落差（D4 的由来）

| 接口 | 现权限 | 谁在用 |
|---|---|---|
| `GET /task-files/page` | `task:view` | 数据列表页 |
| `GET /rule-projects` | `template:view` | **新弹窗左侧列表** |
| `GET /rule-projects/{id}/tree` | `template:view` | **新弹窗右侧树** |

⇒ 只看数据列表（`task:view`）的用户打开新弹窗会拿到 **403**。

RuoYi 的 `PermissionService.hasPermi(String permission)` 是**单权限精确匹配**
（`hasPermissions(loginUser.getPermissions(), permission)`），**无逗号 OR 语义**
⇒ OR 只能用 SpEL 组合：`@ss.hasPermi('template:view') or @ss.hasPermi('task:view')`

⚠ `PermissionService.hasPermi` 内部会 `PermissionContextHolder.setContext(permission)`
⇒ 一次表达式里调两次 hasPermi 时，权限上下文会被后一次覆盖（影响权限变更告警的判定精度，不影响鉴权结果）。

## 5. 可复用的既有能力

| 能力 | 位置 | 复用方式 |
|---|---|---|
| 「生成报告」开关 | `RuleSubmissionDialog.vue` 的 `generateReport` ref + `createSubmission({ generateReport })` | **字段同名同义**，本任务先只回传不提交 |
| 工程/文件夹树多选 | `RuleSubmissionDialog.vue` 的 `scopeNodes` + `el-tree-select`（`check-strictly`） | 本任务改为左右两栏 + `el-tree show-checkbox`（父子联动） |
| 弹窗三热区缩放 | `TaskFileManagementPage.vue` 的 `.resize-handle-*`（fix-05 范式） | 保留 |

⚠ `RuleSubmissionDialog` 只支持**工程/文件夹** scope（后端 `ScopeType` 仅 `PROJECT`/`FOLDER`），
且是单列树选 —— 与本需求的两栏 + 模板节点勾选**不同形**，不直接复用，只借字段语义。

## 6. 关键证据

- 弹窗结构：`TaskFileManagementPage.vue:411-455`
- 弹窗状态与尺寸：`:616-626`
- `openRuleModal` 入口：`:325`（规则详情列的图标 + 工程名）
- 判读结果来源：`TaskFileQueryService.java:198/251/267`（`ruleProjectNames` 只回名字）
- 工程列表接口与权限：`RuleProjectController.java:30-35`
- 工程树接口与权限：`RuleProjectController.java:68-72`
- 数据列表权限：`TaskFileController.java:43,77`（`task:view`）
- RuoYi 权限语义：`PermissionService.hasPermi(String)`（单权限、无 OR）
- `ScopeType` 只有 PROJECT/FOLDER：`SubmissionRequest.java:13`
- 既有「生成报告」开关：`RuleSubmissionDialog.vue:36`（`generateReport`）、`:49-56`（提交载荷）
- 阶段模板不在树上的过滤：`RuleProjectWorkspace.vue:156-166`（`mapNodes`）
