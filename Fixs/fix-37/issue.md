# fix-37 问题登记：去除规则工程/文件夹两个详情页 + 树右键菜单补「重命名」

状态：🔨 立项（D1~D4 已拍板；**代码零改动**，待用户发话实施）
关联：[analysis.md](./analysis.md) | [spec.md](./spec.md) | [tasks.md](./tasks.md)

---

## 1. 用户需求原文（2026-12-04）

> 新的fix任务：去除这两个页面；以及左侧树结构中除了机型节点其他节点均在右键菜单中增加一个重命名（F2）的功能；

配图 1 —— 规则工程详情页（`RuleProjectDetail.vue`）：
顶部「规则工程 / 1」+「编辑工程 / 更多」按钮，下方概览卡片（适用机型 机型1 / ICD 版本 FlightData20261126-V1 /
默认阶段 已绑定 / 文件夹 4 / 判读模板 10），再下方「工程内容」表格（名称 / 类型 / 内容 / 操作：打开·移动·删除）。

配图 2 —— 文件夹详情页（`RuleFolderDetail.vue`）：
顶部面包屑「文件夹 / 1 / 测试」+「新建规则模板 / 导入模板 / 更多」，下方「内容（0 个文件夹，2 个模板）」表格
（名称 / 类型 / 内容 / 操作：打开·移动·删除）。

## 2. 需求拆解

- **F1 去除这两个页面**：删掉「规则工程详情页」与「文件夹详情页」及其孤儿依赖
- **F2 树右键菜单补「重命名」**：左侧树中**除机型节点外**的节点（工程 / 文件夹 / 模板），
  右键菜单都要有「重命名」

## 3. 用户拍板结论（D1~D4）

| ID | 决策点 | 结论 |
|---|---|---|
| D1 | 删掉两个页面后，单击工程 / 文件夹节点时右栏显示什么 | **只选中 + 展开，右栏空态**（不新开视图、不做信息条） |
| D2 | 模板节点的重命名是否纳入本任务 | **纳入** —— 本任务**同时改后端**（模板改名当前无后端端点） |
| D3 | 工程节点的「重命名」用哪种交互 | **轻量改名弹窗**（`namePrompt`，只改名字，与文件夹一致）；「编辑工程」弹窗继续单独保留 |
| D4 | 删页后变成孤儿的文件怎么处理 | **一并删除**（`RuleNodeTable.vue` / `RuleDetailHeader.vue` / `detail-pane.css`，已确认只被这两个页面引用） |

## 4. 现状与差距（详见 analysis.md）

| 维度 | 现状 | 目标 |
|---|---|---|
| 工程详情页 | `RuleProjectDetail.vue` 是工作区右栏三态之一（`current?.type === 'PROJECT'`） | 删除；单击工程节点只选中+展开，右栏空态 |
| 文件夹详情页 | `RuleFolderDetail.vue` 是右栏三态之一（`current?.type === 'FOLDER'`） | 删除；单击文件夹节点只选中+展开，右栏空态 |
| 树右键「工程概览」 | `ruleProjectNodes.js:64` 产出该菜单项 ⇒ 指向被删的页面 | 随之移除（否则点了没反应） |
| 树右键「重命名」 | **只对 FOLDER 出现**（`ruleProjectNodes.js:76`） | **PROJECT / FOLDER / TEMPLATE 都有**（机型除外） |
| 工程改名后端 | ✅ 已有 `PUT /rule-projects` `{id,name}` | 直接复用 |
| 文件夹改名后端 | ✅ 已有 `PUT /rule-projects/{id}/folders` `{id,name,parentId}` | 沿用现状 |
| **模板改名后端** | ❌ **无端点** —— `TemplateController` 只有 create/copy/validate/configuration/stages/rules/PATCH folder/DELETE；`PUT /{id}/configuration` 的 DTO **不含 templateName** | 新增 `PUT /templates/{templateId}/name` |

## 5. 涉及文件

**前端**（`frontend/flight-platform-frontend/`）

- `src/renderer/src/pages/template/rule-project/RuleProjectDetail.vue`（**删除**）
- `src/renderer/src/pages/template/rule-project/RuleFolderDetail.vue`（**删除**）
- `src/renderer/src/pages/template/rule-project/RuleNodeTable.vue`（**删除**，仅被上面两页引用）
- `src/renderer/src/pages/template/rule-project/RuleDetailHeader.vue`（**删除**，同上）
- `src/renderer/src/pages/template/rule-project/detail-pane.css`（**删除**，同上）
- `src/renderer/src/pages/template/RuleProjectWorkspace.vue`（右栏改两态；`command()` 的 rename 分三路）
- `src/renderer/src/pages/template/rule-project/ruleProjectNodes.js`（菜单项增删）

**后端**（`backend/flight-platform-backend/`）

- `flight-platform-app/.../business/template/controller/TemplateController.java`（新增改名端点）
- `flight-platform-app/.../business/template/controller/request/TemplateRenameReq.java`（**新增**）
- `flight-platform-app/.../business/template/service/TemplateService.java` + `service/impl/TemplateServiceImpl.java`（新增 `renameTemplate`）

**文档**

- `docs/Fixs/fix-37/{issue,analysis,spec,tasks}.md`
- `docs/TASK-BOARD.md`（§4.2 加 fix-37 行；§1 计数补齐）

## 6. 禁区与并发核对

- 禁区 Z1~Z7：**均不涉及**
  - Z5（错误码台账）：**本任务零新增错误码** —— 复用既有 `TemplateErrorCode.TEMPLATE_NOT_FOUND` /
    `INVALID_REQUEST` ⇒ **不动 `error-codes.md` 台账、`ErrorCodeCatalogTest` 不受影响**
- **并发核对**：
  - `RuleProjectWorkspace.vue` / `ruleProjectNodes.js` / `template/**` **无在途写入者**
  - 看板 §4.1 的 task-02.4（刚立项）涉及 `TaskFileManagementPage.vue` + `ruleScopeStore.js`
    ⇒ **与本任务零文件重叠**
  - fix-36 已提交（前端 `fd0f37d`），其改动不涉及本任务文件
  ⇒ **不阻塞**
- 权限：新增端点用 `template:edit`（与其它模板写操作一致）⇒ 需**非 admin 账号**复测 403
