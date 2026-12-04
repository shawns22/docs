# fix-37 任务清单：去除规则工程/文件夹两个详情页 + 树右键菜单补「重命名」

> 状态：🔨 **实施完成，待用户眼验**（D1~D4 用户已拍板；前端 `4e1dd89` / 后端 `441c6c40`；后端 77 单测全绿、前端 lint 零新增 error / build EXIT=0；**未推送**）

## §0 开工前基线

- 看板 §4.2 新增 fix-37 行，状态：立项（承接：前端 + 后端）
- 编号说明：fix-36 已提交（前端 `fd0f37d`），本任务取 **fix-37**
- **删除（前端 5 个文件）**：
  - `src/renderer/src/pages/template/rule-project/RuleProjectDetail.vue`
  - `src/renderer/src/pages/template/rule-project/RuleFolderDetail.vue`
  - `src/renderer/src/pages/template/rule-project/RuleNodeTable.vue`
  - `src/renderer/src/pages/template/rule-project/RuleDetailHeader.vue`
  - `src/renderer/src/pages/template/rule-project/detail-pane.css`
- **改动（前端 2 个文件）**：
  - `src/renderer/src/pages/template/RuleProjectWorkspace.vue`（右栏两态 + rename 分派）
  - `src/renderer/src/pages/template/rule-project/ruleProjectNodes.js`（菜单项增删）
- **改动（后端 3 个文件 + 1 个新建）**：
  - `flight-platform-app/.../business/template/controller/TemplateController.java`
  - `flight-platform-app/.../business/template/controller/request/TemplateRenameReq.java`（新建）
  - `flight-platform-app/.../business/template/service/TemplateService.java`
  - `flight-platform-app/.../business/template/service/impl/TemplateServiceImpl.java`
- **后端 mapper / repository 零改动**（`updateById` 已支持 templateName）
- 禁区核对：Z1~Z7 **均不涉及**（Z5 特别核对：**零新增错误码** ⇒ 不动 `error-codes.md` 台账）
- **并发核对**：✅ 通过 —— 本任务文件无在途写入者（task-02.4 涉及 `TaskFileManagementPage.vue` +
  `ruleScopeStore.js`，与本任务零重叠；fix-36 已提交）
- 立项动作：写 issue/analysis/spec/tasks + 看板行（代码零改动）
- 实施动作（2026-12-04，用户「继续实施」）：前端 + 后端 一次做完

## §1 流程 F1：决策拍板（硬前置）

| 步骤 | 内容 | → 期望 | 结果 |
|---|---|---|---|
| F1.1 | 拍板 D1 删页后单击工程/文件夹节点右栏显示什么 | 空态 / 单击开阶段模板 / 信息条 | ✅ **只选中+展开，右栏空态** |
| F1.2 | 拍板 D2 模板改名是否纳入本任务 | 纳入改后端 / 后置 | ✅ **纳入，本任务同时改后端** |
| F1.3 | 拍板 D3 工程「重命名」交互 | 轻量改名弹窗 / 复用「编辑工程」弹窗 | ✅ **轻量改名弹窗** |
| F1.4 | 拍板 D4 孤儿文件怎么处理 | 一并删 / 保留 | ✅ **一并删除** |
| F1.5 | 回填 spec §3 / issue §3 | 决策点无 ⏳ | ✅ 完成 —— D1~D4 用户拍板，D5~D9 标为实现侧判定 |

## §2 流程 F2：后端补模板改名端点

| 步骤 | 内容 | → 期望 | 结果 |
|---|---|---|---|
| F2.1 | ✅ 完成 —— 新建 `TemplateRenameReq`（`@NotBlank @Size(max=200) String name`） | 长度口径 = DB VARCHAR(200) | ✅ 完成 |
| F2.2 | ✅ 完成 —— `TemplateService` 加 `renameTemplate(long, String)` | 接口就位 | ✅ 完成 |
| F2.3 | ✅ 完成 —— impl：`loadTemplate` 空 ⇒ `TEMPLATE_NOT_FOUND`；trim 后 `setTemplateName` → `updateTemplate` | 复用既有错误码 | ✅ 完成 |
| F2.4 | ✅ 完成 —— `TemplateController` 加 `PUT /{templateId}/name`（`template:edit`）→ `Result<Void>` | 端点可调 | ✅ 完成 |
| F2.5 | ✅ 完成 —— mapper / repository **零改动**、**零新增 SQL**（`updateById` 已支持 templateName） | 与规格一致 | ✅ 完成 |
| F2.6 | ✅ 完成 —— 新增 `TemplateRenameTest`：不存在 ⇒ TEMPLATE_NOT_FOUND 且不写库；成功 ⇒ 落库名为 trim 后 | 2 个用例 | ✅ 完成 |
| F2.7 | `mvn -o -pl flight-platform-app -am compile` EXIT=0 + `mvn test` 全绿 | EXIT=0 / 全绿 | ✅ **BUILD SUCCESS / 77 run 0 failures 0 errors 1 skipped** |

## §3 流程 F3：前端删两页与孤儿、右栏收敛

| 步骤 | 内容 | → 期望 | 结果 |
|---|---|---|---|
| F3.1 | ✅ 完成 —— 删 5 个文件（2 页 + 2 组件 + 1 css） | 文件消失 | ✅ 完成 |
| F3.2 | ✅ 完成 —— 工作区删 import 与两个组件块 | 右栏只剩标签栏 + 空态 | ✅ 完成 |
| F3.3 | ✅ 完成 —— `emptyDescription` 按选中类型给四种文案（含下一步指引） | 文案可分辨 | ✅ 完成 |
| F3.4 | ✅ 完成 —— 清理 `folderPath()`、`openDetailNode()`、`loadingSelectedTree`、`countNodes`；**`airName/icdVersionName` 保留**（仍被 templateRunBinding 用） | **以 eslint 报告为准** | ✅ 完成 |
| F3.5 | ✅ 完成 —— 保留 `initializeStage()`（双击工程节点仍自动初始化） | 功能不丢 | ✅ 完成 |
| F3.6 | ✅ 完成 —— 删「工程概览」菜单项 + `MENU_ICONS['project-overview']` + 工作区 `project-overview` 分支 | 无死菜单项 | ✅ 完成 |
| F3.7 | `npx eslint` 改动文件 0 problems | 0 error | ✅ **0 problems**；全仓 279 problems / 4 errors（全在无关文件，**零新增**） |

## §4 流程 F4：菜单加「重命名」+ 改名分派

| 步骤 | 内容 | → 期望 | 结果 |
|---|---|---|---|
| F4.1 | ✅ 完成 —— 组3 的 rename 条件改为 `canEdit && node.type !== 'AIRPLANE'` | PROJECT/FOLDER/TEMPLATE 都有 | ✅ 完成 |
| F4.2 | ✅ 完成 —— 机型节点菜单保持只有「新建规则工程」（函数开头单独 return） | 不加重命名 | ✅ 完成 |
| F4.3 | ✅ 完成 —— `command()` 的 rename 按 `item.type` 三路分派 | 各走各的端点 | ✅ 完成 |
| F4.4 | ✅ 完成 —— 三路统一用 `namePrompt('重命名', item.name)` | 同款交互 | ✅ 完成 |
| F4.5 | ✅ 完成 —— 改名后 `loadProjectTree(projectId, true)` 刷新树 | 树名即时更新 | ✅ 完成 |
| F4.6 | ✅ 完成 —— 模板改名后同步更新已打开标签的标题（`tab.title = name`） | 标签与树一致 | ✅ 完成 |
| F4.7 | `npm run build` EXIT=0 | EXIT=0 | ✅ **EXIT=0**（16.87s） |

## §5 流程 F5：验证与收口

| 步骤 | 内容 | → 期望 | 结果 |
|---|---|---|---|
| F5.1 | 后端 compile + 全量单测 | EXIT=0 / 全绿 | ✅ **BUILD SUCCESS / 77 run 0 failures** |
| F5.2 | 前端 lint + build | 0 error / EXIT=0 | ✅ 零新增 error / EXIT=0 |
| F5.3 | **权限复测**：非 admin（仅 `template:edit`）调 `PUT /templates/{id}/name` | 200 | ⬜ **待用户**（需重启后端） |
| F5.4 | **权限回归**：无 `template:edit` 账号调同端点 | 403 | ⬜ **待用户** |
| F5.5 | 人工眼验 spec §6 的 12 项 | 全过 | ⬜ **待用户** |
| F5.6 | 重点验眼验 7（工程改名后**描述未被清空**）/ 眼验 9（标签标题同步） | 新口径生效 | ⬜ **待用户** |
| F5.7 | 回归：双击工程开阶段模板、新建/导入/移动/删除/校验照旧 | 照旧 | ⬜ **待用户** |
| F5.8 | `git status` 核对范围 + 双仓单任务单提交 + 文档回填 + 看板状态更新 | 铁律：看板与文档同批 | ✅ 前端 `4e1dd89` / 后端 `441c6c40`（**只 add 自己的路径**，未带入 task-02.4 的在途改动）；文档本批 |

## §未完成/移交项

| 项 | 原因 | 移交给 | 看板编号 |
|---|---|---|---|
| 模板重名校验（口径与文件夹不一致） | `countByName` 是全局计数，直接用会过严；本任务按「不做」实现（与工程一致） | 将来任务（需分文件夹计数） | 待定 |
| `RuleProjectDetail` 曾提供的工程概览信息（机型/ICD/模板数） | 用户拍板 D1 随页面一起去掉 | 将来任务（如需可另做信息条） | 待定 |

## §决策记录

| ID | 决策 | 备选 | 结果 |
|---|---|---|---|
| D1 | 删页后右栏 | A 空态 / B 单击开阶段模板 / C 信息条 | **用户拍板 A —— 只选中+展开，右栏空态** |
| D2 | 模板改名是否纳入 | A 纳入 / B 后置 | **用户拍板 A —— 纳入，同时改后端** |
| D3 | 工程改名交互 | A 轻量弹窗 / B 复用编辑工程弹窗 | **用户拍板 A —— 轻量改名弹窗** |
| D4 | 孤儿文件 | A 一并删 / B 保留 | **用户拍板 A —— 一并删除** |
| D5 | 「工程概览」菜单项 | 移除 / 改指阶段模板 | **实现侧判定 —— 移除** |
| D6 | 重命名菜单位置 | 组3 / 新增组 | **实现侧判定 —— 组3** |
| D7 | 改名交互组件 | 复用 namePrompt / 新弹窗 | **实现侧判定 —— 复用 namePrompt** |
| D8 | 模板重名校验 | 做 / 不做 | **实现侧判定 —— 不做**（countByName 全局计数会过严） |
| D9 | 改名端点返回体 | Void / 回详情 | **实现侧判定 —— Result<Void>** |

## §关键证据

**前端**

- 两页不是路由页，是工作区右栏三态：`RuleProjectWorkspace.vue:980-1025`（`:991` 工程详情 / `:1005` 文件夹详情 / `:1014` 空态）
- 全仓仅 4 处引用这两页，全在 `RuleProjectWorkspace.vue:25-26,991,1005`；**无任何 route 指向**
- 孤儿判定：`RuleNodeTable.vue` / `RuleDetailHeader.vue` / `detail-pane.css` **仅**被这两页引用
- 菜单生成：`ruleProjectNodes.js:45-87`（组1 `:64` 工程概览 / 组3 `:76` rename 仅 folder）；`MENU_ICONS.rename` `:35`
- rename 调用链：`ruleProjectNodes.js:76` → `RuleProjectTree.vue:309-318`（`emit('command', menuId, node)`）→
  `RuleProjectWorkspace.vue:963` → `:847 command()` → `:878-882`（现状恒 PUT `/folders`）
- `namePrompt`：`RuleProjectWorkspace.vue:666-670`
- 工程改名端点已存在：`RuleProjectController.java:56-60` → `RuleProjectServiceImpl.update:172-184`
- 文件夹改名端点已存在：`RuleProjectController.java:88-92` → `updateFolder:356-389`（含同目录重名校验 `:334` / 防环 `:362-368`）
- 节点数据形状：`RuleProjectWorkspace.vue:117-142`（`projectId` / `type` / `key` / `children`）+ `mapNodes` 约定

**后端**

- `TemplateController`（`:23-101`）**无** name 端点；`PUT /{id}/configuration` 的 DTO 无 templateName
- `TemplateMapper.xml:147` `updateById` **已支持** `templateName`（`<if test="templateName != null">`）⇒ **零新增 SQL**
- `TemplateRepository.updateTemplate`（`:56`）→ `TemplateRepositoryImpl:92-96` ⇒ repository 零改动
- `TemplateRepository.getTemplateById`（`:40`）返回 `Optional<Template>` ✓
- `Template` 实体 `templateName`（`:31`）✓；`TEMPLATE_CODE` 与名称无关（`TemplateConstant:9-10` 前缀 STG_/JDG_）
- `RuleProjectMapper.xml:85-94` `updateProjectDetails` 的 `description` 有 `<if>` 保护 ⇒ **改名不清空描述**
- 错误码：`TemplateErrorCode.TEMPLATE_NOT_FOUND` / `INVALID_REQUEST` 已有 ⇒ **零新增**（Z5 不受影响）
- `TemplateMapper.countByName`（`:173-178`）是**全局**计数 ⇒ 重名校验会过严 ⇒ 本任务不做
- 现有测试风格参照：`TemplateExceptionMigrationTest`（mock `TemplateRepository`，断言 errorCode）

**数据库（只读探针实测）**

- `FP_TEMPLATE.TEMPLATE_NAME` VARCHAR(200) NOT NULL；`FP_RULE_PROJECT.NAME` / `FP_RULE_FOLDER.NAME` 同规格
- `FP_TEMPLATE` 唯一索引：`TEMPLATE_ID`、`TEMPLATE_CODE`（后者与名称无关 ⇒ 改名不受影响）
- `FP_RULE_FOLDER` 才是现役文件夹表（`FP_PROJECT_FOLDER` 在代码中**零引用**，是历史遗留表）

## §实施记录

- 2026-12-04：**立项**。用户提出「新的fix任务：去除这两个页面；以及左侧树结构中除了机型节点其他节点均在右键菜单中增加一个重命名（F2）的功能」，附两张配图（工程详情页、文件夹详情页）。
  - 读码核对：两页**不是路由页**，是 `RuleProjectWorkspace.vue` 右栏的两态；孤儿文件 3 个
  - 摸清重命名链路：`buildNodeMenu` 的 rename **只对 FOLDER**；工程改名后端已有、文件夹改名后端已有、
    **模板改名后端无端点**
  - 关键发现：① `TemplateMapper.updateById` **已支持 templateName** ⇒ 模板改名**零新增 SQL**；
    ② `PUT /rule-projects` 的 `description` 有 `<if>` 保护 ⇒ 工程改名**不会清空描述**；
    ③ `TEMPLATE_CODE` 与名称无关 ⇒ 改名不影响唯一索引；④ 名称列 VARCHAR(200) ⇒ DTO `@Size(max=200)`
  - 错误码策略：**零新增**（复用 `TEMPLATE_NOT_FOUND`）⇒ 不触碰 Z5 台账
  - D1~D4 用户拍板（D2 = 模板改名纳入本任务并同时改后端）⇒ 写 issue/analysis/spec/tasks + 看板行，**代码零改动**
- 2026-12-04：**实施**。用户指示「继续实施」⇒ F2~F5 一次做完，**F5 权限复测与眼验留给用户**。
  - **后端 `441c6c40`**（5 files，+98）：新增 `PUT /templates/{templateId}/name`（`template:edit`）+ `TemplateRenameReq`（@Size(max=200)）+ `TemplateService.renameTemplate` + 新增单测 `TemplateRenameTest`（2/2 绿）
    - **零新增 SQL**（`updateById` 已支持 templateName）、**零新增错误码**（复用 `TEMPLATE_NOT_FOUND`）⇒ Z5 台账零影响
  - **前端 `4e1dd89`**（7 files，+32/−578）：删 `RuleProjectDetail.vue`/`RuleFolderDetail.vue`/`RuleNodeTable.vue`/`RuleDetailHeader.vue`/`detail-pane.css`；工作区右栏收敛为「标签栏/空态」两态；`buildNodeMenu` 的 rename 扩到工程/文件夹/模板；`command()` rename 三路分派
  - **验证**：后端 compile BUILD SUCCESS + 全量单测 **77 run / 0 failures / 0 errors / 1 skipped**；前端单文件 eslint **0 problems**、全仓 279 problems（4 errors 全在无关文件 ⇒ **零新增**）；`npm run build` **EXIT=0**（16.87s）
  - **并发**：提交时 **task-02.4 正在另一个线上实施**（前端 `TaskFileManagementPage.vue`+`stores/ruleScopeStore.js`；后端 `RuleProjectResp`/`TaskFile*`/`Submission*` 等）⇒ 与本任务**零文件重叠**，提交只 add 自己的路径（已用 `git show --stat` 核对，未带入对方任何改动）
