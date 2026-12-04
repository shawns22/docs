# fix-37 任务规格：去除规则工程/文件夹两个详情页 + 树右键菜单补「重命名」

状态：🔨 立项（D1~D4 已拍板；**代码零改动**，待用户发话实施）
关联：[issue.md](./issue.md) | [analysis.md](./analysis.md) | [tasks.md](./tasks.md)
代码基线：前端 `fd0f37d` + 后端 `11c79bed`

---

## §0a 上游依据

- 看板：`docs/TASK-BOARD.md` §4.2 fix-37 行（本次立项）
- 用户 2026-12-04 会话需求（原文见 issue.md §1，含两张配图）
- 相关代码：
  - 前端 `src/renderer/src/pages/template/RuleProjectWorkspace.vue`（工作区，右栏两态改造 + rename 分派）
  - 前端 `src/renderer/src/pages/template/rule-project/ruleProjectNodes.js`（菜单项生成）
  - 前端 `src/renderer/src/pages/template/rule-project/{RuleProjectDetail,RuleFolderDetail,RuleNodeTable,RuleDetailHeader}.vue` + `detail-pane.css`（**删除**）
  - 后端 `.../business/template/controller/TemplateController.java`（新增改名端点）
  - 后端 `.../business/template/service/{TemplateService,impl/TemplateServiceImpl}.java`（新增 `renameTemplate`）
- 禁区核对（Z1~Z7）：**均不涉及**（Z5 特别核对：本任务**零新增错误码** ⇒ 不动 `error-codes.md` 台账）

## §0b 接手的前置问题

- 看板 §4.2 现有待修项 fix-02 / fix-03 / fix-22 / fix-36 与本任务**无文件重叠**
- 看板 §4.1 的 task-02.4（刚立项）涉及 `TaskFileManagementPage.vue` + `ruleScopeStore.js` ⇒ **零文件重叠**
- 前端工作区状态：`fd0f37d`（fix-36 已提交，工作区干净）；后端 `11c79bed`（工作区干净）
- ⇒ **不阻塞，可随时开工**

---

## §1 任务目标

### 1.1 做什么

**F1 去除两个详情页**

- 删除 `RuleProjectDetail.vue`（规则工程详情/概览页）与 `RuleFolderDetail.vue`（文件夹详情页），
  以及随之孤儿的 `RuleNodeTable.vue` / `RuleDetailHeader.vue` / `detail-pane.css`（D4）
- 工作区右栏从四态收敛为**两态**：模板编辑器标签栏 / 空态
- 单击**工程节点**或**文件夹节点**：**只选中 + 展开子树，右栏显示空态**（D1）
- 树右键菜单里的「工程概览」项随之移除（否则点了没反应）

**F2 树右键菜单补「重命名」**

- `buildNodeMenu` 的「重命名」从**仅 FOLDER** 扩展到 **PROJECT / FOLDER / TEMPLATE**（机型除外）
- 工程改名走 `PUT /rule-projects` `{id,name}`（**后端已有**）
- 文件夹改名沿用 `PUT /rule-projects/{projectId}/folders` `{id,name,parentId}`（**后端已有**）
- **模板改名需后端新增端点** `PUT /templates/{templateId}/name`（D2）

### 1.2 什么算成

- 规则列表工作区右栏**不再出现**「规则工程概览页」与「文件夹详情页」两种视图
- 单击工程 / 文件夹节点 ⇒ 树节点选中 + 子树展开，右栏为空态（文案区分选中类型）
- 树右键：**工程节点**有「重命名」、**文件夹节点**有「重命名」、**模板节点**有「重命名」、**机型节点没有**
- 三种改名都能改成功并**在树上即时刷新**
- 模板改名后，已打开的**模板标签标题同步更新**
- 后端 `mvn -o -pl flight-platform-app -am compile` EXIT=0、单测全绿；前端 `npm run lint` 0 error、
  `npm run build` EXIT=0；**人工眼验通过**

### 1.3 本任务不碰

- 不改 `RuleProjectTree.vue`（菜单项由 `buildNodeMenu` 产出，树的渲染零改动）
- 不改路由（这两个页面**本就无路由**，只有工作区右栏引用）
- 不改模板**内容**编辑（阶段/规则的保存链路一律不动）
- 不改「编辑工程」弹窗（`RuleProjectFormDialog`）与「切换机型和 ICD」功能
- 不改模板移动 / 导入 / 复制 / 删除
- 不改 `fp_template` 表结构与 `TEMPLATE_CODE` 生成规则
- 不新增错误码（复用 `TemplateErrorCode.TEMPLATE_NOT_FOUND` / `INVALID_REQUEST`）
- 不做模板**重名校验**（`countByName` 是全局计数，用于校验会过严；与工程改名口径保持一致）
- 不动 fix-36 的改动（`TaskFileManagementPage.vue`）

### 1.4 任务分解（流程 → 步骤）

| 流程 | 名称 | 目标 | 产物 | 验收判据 | 对应章节 |
|---|---|---|---|---|---|
| F1 | 决策拍板 | 明确 D1~D4 口径 | spec §3 回填 | 用户确认 | §3 |
| F2 | 后端补模板改名端点 | `PUT /templates/{id}/name` | 3 个后端文件 | compile EXIT=0 + 单测绿 | §5.1 |
| F3 | 前端删两页与孤儿 | 右栏收敛为两态 | 删 5 文件 + 改工作区 | 无引用残留、lint 0 error | §5.2 |
| F4 | 菜单加「重命名」 | 三类节点都能改名 | `ruleProjectNodes.js` + 工作区 | 菜单项出现且改名生效 | §5.3 / §5.4 |
| F5 | 验证与收口 | 单测 + lint/build + 眼验 + 权限复测 + 文档 + 提交 | commit hash + 文档回填 | 眼验通过 + hash 回填 | §6、§7 |

> **F1 已完成**；F2~F5 待用户发话开工。

---

## §2 规格来源与出入

| 来源 | 原文 / 现状 | 仓库事实 | 本任务采用 |
|---|---|---|---|
| 用户需求 F1 | 「去除这两个页面」 | 两页不是路由页，是工作区右栏的两态（`current?.type === 'PROJECT' / 'FOLDER'`） | 删页 + 右栏收敛为两态（D1） |
| 用户需求 F2 | 「除了机型节点其他节点均在右键菜单中增加一个重命名（F2）的功能」 | 现状 rename **只对 FOLDER** | 扩到 PROJECT / FOLDER / TEMPLATE；机型不加 |
| 用户追加 | 模板改名纳入本任务 | 模板改名**无后端端点** | 新增 `PUT /templates/{id}/name`（D2） |
| 代码事实 | —— | `TemplateMapper.updateById` **已支持 templateName**；`TemplateRepository.updateTemplate` 已存在 | **零新增 SQL**、repository 零改动 |
| 代码事实 | —— | `PUT /rule-projects` 的 `description` 有 `<if>` 保护 | 只传 `name` **不会清空描述** |
| 代码事实 | —— | `TEMPLATE_CODE` 由 `STG_`/`JDG_` 前缀生成，与名称无关 | 改名不动 code，不影响唯一索引 |
| 代码事实 | —— | `MENU_ICONS.rename = IconEdit` 已备好 | 菜单项**无需新图标资源** |
| 代码事实 | —— | 工作区已有 `namePrompt(title, value)`（`:666-670`） | 改名交互复用它，**零新组件** |
| 代码事实 | —— | 模板节点右键菜单的组3 目前为空 | 加 rename 后自然成组，不破坏分隔线结构 |

**出入**：用户写「F2」指的是功能点编号，与本任务的两项需求（F1 去页面 / F2 加重命名）恰好同形，无歧义。

---

## §3 决策点（已确认）

| ID | 决策 | 备选 | 结果 |
|---|---|---|---|
| D1 | 删页后单击工程/文件夹节点，右栏显示什么 | A 空态 / B 单击工程开阶段模板 / C 头部信息条 | **用户拍板 A —— 只选中+展开，右栏空态** |
| D2 | 模板改名是否纳入本任务 | A 本任务同时改后端 / B 后置另立 | **用户拍板 A —— 纳入，本任务同时改后端** |
| D3 | 工程节点「重命名」的交互 | A 轻量改名弹窗 / B 复用「编辑工程」弹窗 | **用户拍板 A —— 轻量改名弹窗**（只改名字） |
| D4 | 孤儿文件怎么处理 | A 一并删除 / B 保留 | **用户拍板 A —— 一并删除** |
| D5 | 树右键「工程概览」项 | 移除 / 改指阶段模板 | **实现侧判定 —— 移除**（阶段模板仍可双击工程节点打开） |
| D6 | 重命名菜单位置 | 组3 / 新增组 | **实现侧判定 —— 组3**（与「编辑工程」「切换机型」同组） |
| D7 | 改名交互组件 | 复用 `namePrompt` / 新弹窗 | **实现侧判定 —— 复用 `namePrompt`** |
| D8 | 模板重名校验 | 做 / 不做 | **实现侧判定 —— 不做**（`countByName` 全局计数会过严；与工程一致） |
| D9 | 模板改名端点返回体 | `Result<Void>` / 回模板详情 | **实现侧判定 —— `Result<Void>`**（前端用本地 name 更新标签标题） |

---

## §4 实施范围

### 新建

- `docs/Fixs/fix-37/{issue,analysis,spec,tasks}.md`
- 后端 `flight-platform-app/.../business/template/controller/request/TemplateRenameReq.java`

### 删除

**前端**（5 个文件，均已确认只被这两个页面引用）

- `src/renderer/src/pages/template/rule-project/RuleProjectDetail.vue`
- `src/renderer/src/pages/template/rule-project/RuleFolderDetail.vue`
- `src/renderer/src/pages/template/rule-project/RuleNodeTable.vue`
- `src/renderer/src/pages/template/rule-project/RuleDetailHeader.vue`
- `src/renderer/src/pages/template/rule-project/detail-pane.css`

### 改动

**后端** `flight-platform-app/.../business/template/`

- `controller/request/TemplateRenameReq.java`（**新建**）
  - `public record TemplateRenameReq(@NotBlank @Size(max = 200) String name) {}`
  - 长度口径 = DB 实测 `FP_TEMPLATE.TEMPLATE_NAME VARCHAR(200) NOT NULL`
- `service/TemplateService.java`
  - 新增 `void renameTemplate(long templateId, String name);`
- `service/impl/TemplateServiceImpl.java`
  - 实现：`repository.getTemplateById(templateId)` 为空 ⇒ 抛 `TemplateException(TemplateErrorCode.TEMPLATE_NOT_FOUND)`
    → `template.setTemplateName(name.trim())` → `repository.updateTemplate(template)`
  - **不新增错误码**；不做重名校验（D8）
- `controller/TemplateController.java`
  - 新增 `@PutMapping("/{templateId:\\d+}/name")`
    + `@PreAuthorize("@ss.hasPermi('template:edit')")`
    + `@Valid @RequestBody TemplateRenameReq` → `service.renameTemplate(...)` → `Result<Void>`
- **mapper / repository 零改动**（`updateById` 已支持 `templateName`，`updateTemplate` 已存在）

**前端** `src/renderer/src/pages/template/`

- `rule-project/ruleProjectNodes.js`
  - `buildNodeMenu`：组3 的 rename 条件 `canEdit && isFolder` → **`canEdit && node.type !== 'AIRPLANE'`**
    （⇒ PROJECT / FOLDER / TEMPLATE 都有；机型节点在函数开头就单独 return，不受影响）
  - 删除组1 的「工程概览」项（`isProject ? item('project-overview','工程概览') : null`）
  - `countNodes` 若确认无其它引用 ⇒ 一并删除（当前只被已删的工程详情页使用）
  - `MENU_ICONS.rename` / `NODE_TYPE_LABELS` 保持
- `RuleProjectWorkspace.vue`
  - 删 import（`:25-26` 两个组件）与模板中的两个组件块（`:991-1012`）
  - 右栏保留 `TabPanel`（标签栏）+ `empty-pane`（空态）；`emptyDescription` 按选中类型给文案
    （未选中 / 机型 / 工程 / 文件夹 四种）
  - `command()`：
    - 删 `project-overview` 分支（`:848`）—— 菜单项已移除
    - `rename` 分支（`:878-882`）改为**按 `item.type` 分派**：
      - `PROJECT` → `PUT /rule-projects` `{ id: item.id, name }`
      - `FOLDER` → `PUT /rule-projects/{projectId}/folders` `{ id: item.id, name, parentId: item.parentId }`（现状不变）
      - `TEMPLATE` → `PUT /templates/{item.id}/name` `{ name }`（**新增端点**）
    - 三者统一：`const { value: name } = await namePrompt('重命名', item.name)` → 提交 → `loadProjectTree(item.projectId, true)`
    - 模板改名后：**若该模板的标签已打开，同步更新标签标题**（`panelStore` 里 `templateEdit` 标签的 templateName）
  - 清理随之失去用途的代码：`folderPath(current)`（`:297-309`）、传给两个组件的
    `airName()/icdVersionName()`、不再使用的 import（以 eslint 报告为准，**不凭猜测删**）
  - `initializeStage()` **保留**（双击工程节点仍会自动初始化阶段模板），只是显式按钮消失

### 测试改动

- 后端**新增 1 个单测**（放在现有测试目录，风格对齐 `TemplateExceptionMigrationTest`）：
  - 模板不存在 ⇒ 抛 `TemplateException`，`errorCode = TEMPLATE_NOT_FOUND`
  - 改名成功 ⇒ `repository.updateTemplate` 收到的实体 `templateName` 为 **trim 后**的名字
- 前端：无新增自动化测试（前端仓无测试框架）⇒ 以 lint/build + 眼验为准
- **错误码台账**：零新增 ⇒ `error-codes.md` **不改**

---

## §5 关键行为契约

### 5.1 F2 后端模板改名

1. 端点：`PUT /templates/{templateId}/name`，body `{ "name": "新名字" }`
2. 权限：`@ss.hasPermi('template:edit')`（与其它模板写端点一致）⇒ **非 admin 账号必须复测**
3. 名称：`@NotBlank @Size(max = 200)`；服务端 **trim** 后落库
4. 模板不存在 / 已软删 ⇒ `TEMPLATE_NOT_FOUND`（**复用既有错误码**）
5. **不改** `template_code`（与名称无关）、不改 `project_id`/`folder_id`、不改内容
6. **不做**重名校验（D8）
7. **零新增 SQL**（`updateById` 的 `<if test="templateName != null">` 已就位）

### 5.2 F3 删页与右栏收敛

1. 右栏只有两种形态：模板编辑器标签栏 / 空态
2. 单击工程节点：选中 + 展开子树 + 右栏空态；**不再显示**概览卡片与「工程内容」表
3. 单击文件夹节点：选中 + 展开祖先链 + 右栏空态；**不再显示**面包屑与内容表
4. 空态文案按选中类型区分（未选中 / 机型 / 工程 / 文件夹），且**给出下一步指引**（双击工程开阶段模板等）
5. 树右键菜单里的「工程概览」**移除**
6. 孤儿文件 3 个 + 页面 2 个**全部删除**；仓内不得残留 import / 引用
7. 「初始化阶段模板」的显式按钮消失；**双击工程节点自动初始化仍在**
8. 模板编辑、导入、复制、移动、删除、校验**全部照旧**

### 5.3 F4 菜单项

1. 「重命名」出现在 **PROJECT / FOLDER / TEMPLATE** 三类节点的右键菜单（组3）
2. **机型节点**的菜单保持只有「新建规则工程」，**不加**重命名
3. 菜单文案「重命名」、图标沿用 `MENU_ICONS.rename`（编辑图标）
4. 只读用户（无 `template:edit`）**看不到**重命名项（沿用 `canEdit` 判定）

### 5.4 F4 改名行为

1. 交互：复用 `namePrompt`（`ElMessageBox.prompt`，带原名初值 + 非空校验）⇒ 三类节点**同款**
2. 工程改名：`PUT /rule-projects { id, name }` ⇒ **只改名字**，描述 / 机型绑定**不受影响**
   （mapper 的 `description` 有 `<if>` 保护）
3. 文件夹改名：`PUT /rule-projects/{projectId}/folders { id, name, parentId }`（现状不变，含同目录重名校验）
4. 模板改名：`PUT /templates/{id}/name { name }`（新增）
5. 改名成功后：**刷新该工程的树**（`loadProjectTree(projectId, true)`）⇒ 树上名字即时更新
6. 模板改名后：已打开的**模板标签标题同步更新**（标签面板数据里的 templateName）
7. 改名失败（403 / 404 / 重名）：由既有全局错误提示呈现，**不弹成功提示**
8. 树节点的**展开状态**在改名后保持（刷新的是子节点，不是整棵树）

### 5.5 异常与边界

- 模板被他人删除后再改名 ⇒ `TEMPLATE_NOT_FOUND`，前端提示「模板不存在或已被删除」
- 工程/模板改名成功但刷新树失败 ⇒ 名字已落库，树可能仍是旧名 ⇒ 提示刷新（沿用既有错误处理）
- 名称超长（>200）⇒ 后端 `INVALID_REQUEST`；前端 `namePrompt` 的输入校验**不拦长度** ⇒ 由后端兜底
- 阶段模板不在树上 ⇒ 不会出现「阶段模板」的重命名入口
- 无 `template:edit` 的账号：菜单里**不出现**重命名；直接调接口 ⇒ 403

---

## §6 验证方案

| 层级 | 做法 | 期望输出 |
|---|---|---|
| 编译 | 后端 `mvn -o -pl flight-platform-app -am compile` | EXIT=0 |
| 单测 | 后端 `mvn -pl flight-platform-app -am test`（含新增改名单测） | 全绿 |
| 静态 | 前端 `npx eslint <改动文件>` | 0 problems |
| 构建 | 前端 `npm run build` | EXIT=0 |
| **权限复测** | 用**非 admin** 账号（仅 `template:edit`）调 `PUT /templates/{id}/name` | 200（改造前 404/无此端点） |
| 权限回归 | 用**无 `template:edit`** 的账号调同端点 | 403 |
| 眼验 1 | 规则列表工作区，单击**工程节点** | 选中 + 展开，右栏**空态**（无概览卡片、无工程内容表） |
| 眼验 2 | 单击**文件夹节点** | 选中 + 展开，右栏空态（无面包屑、无内容表） |
| 眼验 3 | 工程节点右键 | 菜单含「重命名」，**不含**「工程概览」 |
| 眼验 4 | 文件夹节点右键 | 菜单含「重命名」（原有） |
| 眼验 5 | 模板节点右键 | 菜单**新增**「重命名」 |
| 眼验 6 | 机型节点右键 | 菜单**只有**「新建规则工程」，无重命名 |
| 眼验 7 | 工程改名 | 弹输入框带原名 → 改完树上是新名；「编辑工程」弹窗里的描述**未被清空** |
| 眼验 8 | 文件夹改名 | 同款弹窗，改完树上是新名 |
| 眼验 9 | 模板改名 | 同款弹窗，改完树上是新名；**已打开的标签标题同步更新** |
| 眼验 10 | 双击工程节点 | 仍能打开阶段模板（无阶段模板时仍自动初始化） |
| 眼验 11 | 其它操作 | 新建文件夹 / 新建模板 / 导入 / 移动 / 删除 / 校验 **全部照旧** |
| 眼验 12 | 无 `template:edit` 的账号 | 右键菜单**不出现**「重命名」 |
| 回归 | 规则模板编辑器 / 判读详情 / 数据列表 / 侧边栏 | 照旧 |

⚠ **必须人工眼验**：布局、菜单、标签标题同步都静态检查看不出来。
⚠ 眼验 7 的「描述未被清空」是本任务的**重点回归项**（涉及 `PUT /rule-projects` 的部分更新语义）。

---

## §7 风险

| 风险 | 处置 |
|---|---|
| 删页后文件夹节点**没有任何可视化落点** | 用户已拍板 D1（空态）；树右键承担全部操作；空态文案给出指引 |
| 删页后失去「工程概览」信息（机型/ICD/模板数） | 用户已拍板 D1；这些信息在树的节点名与阶段模板标签里仍可见 |
| 工程改名**误清空描述** | 已核实 mapper `<if>` 保护；眼验 7 专门盯这一项 |
| 新增端点权限写错（用了 `template:view` 之类） | 固定 `template:edit`；**非 admin 账号**复测 200/403 两条 |
| 新增错误码触碰 Z5 台账 | **零新增错误码** ⇒ 台账与契约测试零影响 |
| 模板标签标题与树名不一致 | 改名成功后同步更新标签数据；眼验 9 盯这一项 |
| 删文件时漏删引用（lint 报未使用变量 / 组件报错） | 以 `npx eslint` + `npm run build` 兜底；实施时**按 eslint 报告**清理，不凭猜测删 |
| 树刷新导致展开状态丢失 | `loadProjectTree(projectId, true)` 只重载该工程子树（现状机制，未改） |
| 与在途任务撞文件 | 已核对：task-02.4 / fix-36 均不涉及本任务文件；实施前再 `git status` 复核一次 |

---

## §8 待澄清项

- **文件夹改名已有同目录重名校验（`DUPLICATE_FOLDER_NAME`），模板改名不做重名校验** ——
  口径不一致（本任务口径：不做，与工程一致）。若后续要统一（如模板也按「同文件夹下不重名」校验），
  需另立任务（需要按 `project_id + folder_id + name` 的**分文件夹**计数，
  而现有 `TemplateMapper.countByName` 是**全局**计数，直接用会过严）。
- **模板改名端点的返回体**选了 `Result<Void>`；若将来前端需要模板最新全量详情，可再扩。

---

## §9 实施后差异

> 2026-12-04 实施完成（D1~D4 已拍板，用户指示「继续实施」）——
> **前端 `4e1dd89`**（7 files，+32/−578）｜**后端 `441c6c40`**（5 files，+98）

### 9.1 F2 后端模板改名端点

| 文件 | 改动 |
|---|---|
| `.../template/controller/request/TemplateRenameReq.java`（**新建**） | `record TemplateRenameReq(@NotBlank @Size(max=200) String name)` —— 长度上限与 `fp_template.template_name VARCHAR(200)` 一致 |
| `.../template/service/TemplateService.java` | 新增 `void renameTemplate(long templateId, String name)` |
| `.../template/service/impl/TemplateServiceImpl.java` | 实现：`loadTemplate(templateId)`（不存在 ⇒ `TemplateErrorCode.TEMPLATE_NOT_FOUND`）→ `setTemplateName(name.trim())` → `templateRepository.updateTemplate(template)` |
| `.../template/controller/TemplateController.java` | 新增 `PUT /templates/{templateId}/name`（`@PreAuthorize("@ss.hasPermi('template:edit')")`）→ `Result<Void>` |
| `.../template/TemplateRenameTest.java`（**新建**） | 2 个用例：改名落库为 **trim 后**的名字；模板不存在 ⇒ `TEMPLATE_NOT_FOUND` 且不写库 |

- **零新增 SQL** —— `TemplateMapper.updateById` 的 `<if test="templateName != null">` 已就位；
  `TemplateRepository.updateTemplate` 已存在 ⇒ mapper / repository **零改动**
- **零新增错误码** ⇒ `error-codes.md` 台账不动，Z5 不受影响
- `template_code` 与名称无关（`STG_`/`JDG_` 前缀）⇒ 改名不影响唯一索引

### 9.2 F3 前端删页与右栏收敛

| 改动 | 对应 |
|---|---|
| **删除 5 个文件**：`RuleProjectDetail.vue`、`RuleFolderDetail.vue`、`RuleNodeTable.vue`、`RuleDetailHeader.vue`、`detail-pane.css` | F3.1 |
| `RuleProjectWorkspace.vue`：删两个组件的 import 与模板块，右栏只剩「标签栏 / 空态」两态 | F3.2 |
| `emptyDescription` 按选中类型给文案（未选中 / 机型 / 工程 / 文件夹），工程与文件夹给出下一步指引 | F3.3 |
| 清理随之失去用途的代码：`folderPath()`、`openDetailNode()`、`loadingSelectedTree`；`countNodes`（仅被两页引用）一并从 `ruleProjectNodes.js` 删除 | F3.4 |
| `airName()` / `icdVersionName()` **保留** —— 仍被 `templateRunBinding`（模板画布「开始运行」筛选）使用 | F3.4 |
| `initializeStage()` **保留** —— 双击工程节点仍会自动初始化阶段模板，只是显式按钮随页面一起消失 | F3.5 |
| 树右键「工程概览」菜单项移除（`buildNodeMenu` 组1）+ `MENU_ICONS['project-overview']` 删除 + 工作区 `command()` 的 `project-overview` 分支删除 | F3.6 |
| `RuleProjectTree.vue` **零改动**（菜单由 `buildNodeMenu` 产出） | — |

### 9.3 F4 菜单加「重命名」+ 三路分派

| 改动 | 对应 |
|---|---|
| `ruleProjectNodes.js` 组3 的 rename 条件 `canEdit && isFolder` → **`canEdit && node.type !== 'AIRPLANE'`** ⇒ 工程 / 文件夹 / 模板都有；机型节点在函数开头就单独 return，不受影响 | F4.1 / F4.2 |
| `RuleProjectWorkspace.vue` 的 `command()` rename 分支按 `item.type` 三路分派：**工程** → `PUT /rule-projects {id,name}`；**文件夹** → `PUT /rule-projects/{projectId}/folders {id,name,parentId}`（沿用）；**模板** → `PUT /templates/{id}/name {name}`（新增） | F4.3 |
| 三路统一用 `namePrompt('重命名', item.name)`（既有组件，零新组件） | F4.4 |
| 改名后 `loadProjectTree(item.projectId, true)` 刷新该工程子树 ⇒ 树上名字即时更新 | F4.5 |
| 模板改名后同步更新**已打开标签**的标题（`tab.title = name`，沿用 `ICDProjectTree` / `useBlockDetail` 的既有写法） | F4.6 |

### 9.4 验证结果（2026-12-04）

| 项 | 命令 / 做法 | 结果 |
|---|---|---|
| 后端编译 | `mvn -o -pl flight-platform-app -am compile` | **BUILD SUCCESS**（EXIT=0） |
| 后端全量单测 | `mvn -pl flight-platform-app -am test -Dspring.data.redis.port=6379` | **77 run / 0 failures / 0 errors / 1 skipped**（BUILD SUCCESS），含新增 `TemplateRenameTest` 2/2 |
| 前端单文件 lint | `npx eslint RuleProjectWorkspace.vue ruleProjectNodes.js` | **0 problems** |
| 前端全仓 lint | `npx eslint .` | 279 problems（**4 errors**，全在无关文件：`data/icd/treeContextMenu.js` ×3、`TemplateConditionProperties.vue` ×1）⇒ **本任务零新增 error**（与 task-02.4 记录的基线一致，error 数未变） |
| 前端构建 | `npm run build` | **EXIT=0**（16.87s） |
| **权限复测** | 非 admin 账号（仅 `template:edit`）调 `PUT /templates/{id}/name` | ⬜ **待用户**（需重启后端） |
| **权限回归** | 无 `template:edit` 账号调同端点 | ⬜ **待用户** |
| **眼验（spec §6 的 12 项）** | — | ⬜ **待用户** |

### 9.5 并发情况

- 提交时 **task-02.4 正在另一个线上实施**（前端 `TaskFileManagementPage.vue` + `stores/ruleScopeStore.js`；
  后端 `RuleProjectResp` / `TaskFileService` / `Submission*` / `AirPlaneMapper` 等）。
  本任务与它**零文件重叠** ⇒ 提交时只 `git add` 自己的路径，未带入对方任何改动（已用 `git show --stat` 核对）。
- ⚠ 两仓工作区仍有 task-02.4 的**未提交改动**，提交/推送时不要 `git add -A`。

### 9.6 未做 / 移交

| 项 | 原因 | 移交给 |
|---|---|---|
| 权限复测（200/403）与 12 项眼验 | 需重启后端 + 实际界面 | 用户 |
| 模板重名校验 | `countByName` 是全局计数，用了会过严；本任务按「不做」实现（与工程一致） | 将来任务（需分文件夹计数） |
| 工程概览信息（机型/ICD/模板数） | 用户拍板 D1 随页面一起去掉 | 将来任务（如需可另做信息条） |
