# fix-37 分析：删除两个详情页 + 树右键补「重命名」

关联：[issue.md](./issue.md) | [spec.md](./spec.md) | [tasks.md](./tasks.md)
代码基线：前端 `fd0f37d`（fix-36 已提交）｜ 后端 `11c79bed`

---

## 1. 两个页面的真实身份（关键：不是路由页）

全仓 grep `RuleProjectDetail|RuleFolderDetail` 只有 4 处命中，全在 `RuleProjectWorkspace.vue`。
**没有任何 route 指向它们**（`routes.js:52-56` 的 `Template` 路由渲染的是工作区本身）。

它们是**工作区右栏的三态之一**：

```
RuleProjectWorkspace.vue:980-1025
  <TabPanel v-show="showTabPanel" ... />            ← 态1：模板编辑器标签栏（规则模板 / 阶段模板）
  <template v-if="!showTabPanel">
    <RuleProjectDetail v-if="current?.type === 'PROJECT'" ... />   ← 态2a：工程详情页（截图1）
    <RuleFolderDetail  v-else-if="current?.type === 'FOLDER'" ... /> ← 态2b：文件夹详情页（截图2）
    <div v-else class="empty-pane"> ... </div>       ← 态3：空态
```

⇒ 「去除这两个页面」= **右栏从四态收敛为两态**（标签栏 / 空态），树的操作能力全部收到右键菜单。

### 1.1 选中动作怎么驱动右栏

| 触发 | 代码位置 | 右栏结果 |
|---|---|---|
| 树单击节点 | `RuleProjectTree.vue:63` → `emit('select')` → 工作区 `:958` `selectTreeNode` → `:609` `select()` | PROJECT→工程详情页；FOLDER→文件夹详情页；机型→空态 |
| 树右键「工程概览」 | `ruleProjectNodes.js:64` → `command('project-overview')` → 工作区 `:848` `select(item)` | 同上（工程详情页） |
| 树双击模板 | `RuleProjectTree.vue:321` → `emit('open')` → `:961` `openTemplate` → `:415` | 打开模板编辑器标签 |
| 树双击工程 | `RuleProjectTree.vue:320` → `emit('open-stage')` → `:962` `openStageTemplate` → `:443` | 打开该工程的阶段模板标签（无则自动初始化） |
| 表格行「打开」 | 两页 → `openDetailNode`（`:604-607`） | TEMPLATE→开标签；其它→选中（进详情页） |

### 1.2 删掉两页会丢什么、留什么

**会丢（无其它入口）**

1. 单击工程节点的**概览信息**（适用机型 / ICD 版本 / 默认阶段 / 文件夹数 / 判读模板数 / 描述卡片）
2. 单击文件夹节点的**内容视图**（面包屑路径 + 子节点表 + 「N 个文件夹，N 个模板」计数）
   ⇒ **文件夹节点将没有任何可视化落点**（树里双击文件夹本就无任何反应）
3. 「工程内容 / 文件夹内容」表格里的**行内 打开 / 移动 / 删除**（其中「打开」是进文件夹详情的唯一非树路径入口）
4. 「初始化」阶段模板的**显式按钮**（双击工程节点仍会自动初始化，功能部分保留）
5. 文件夹详情页「更多▸重命名」入口（树右键的「重命名」仍在 ⇒ 能力不丢，只少一个入口）

**不会丢（树右键菜单里已有等价入口）**

新建文件夹 / 新建子文件夹(`:71`)、新建规则模板(`:67`)、导入模板(`:68`)、重命名（仅文件夹，`:76`）、
移动到…(`:79`)、删除(`:80`)、编辑工程(`:74`)、切换机型和 ICD(`:75`)、工程概览(`:64`)、模板校验(`:62`)、运行

**孤儿文件**（删页后无人引用）

- `RuleNodeTable.vue`（表格：名称/类型/内容/操作）、`RuleDetailHeader.vue`（头部：图标+面包屑+标题+右侧 slot）、
  `detail-pane.css`（**仅**被这两个 .vue 以 `<style scoped src="./detail-pane.css">` 引用）
- 工作区里随之失去用途的：`folderPath(current)`（`:297-309`）、`airName()/icdVersionName()` 的传参、
  `countNodes` 的 import（`ruleProjectNodes.js:90`，只被工程详情页用）

---

## 2. 重命名现状与后端能力矩阵

### 2.1 菜单项生成（`ruleProjectNodes.js:45-87`）

```
组1  [ TEMPLATE ? 校验 , runLabel ? 运行 , isProject ? 工程概览 ]
组2  [ canEdit && (isProject||isFolder) ? 新建规则模板 ,
      canEdit && (isProject||isFolder) ? 导入模板 ,
      canEdit && node.type !== 'TEMPLATE' ? 新建文件夹/新建子文件夹 ]
组3  [ canEdit && isProject ? 编辑工程 ,
      canSwitchIcd && isProject ? 切换机型和 ICD ,
      canEdit && isFolder ? 重命名 ]          ← ★ 只对 FOLDER 出现（:76）
组4  [ canEdit && !isProject ? 移动到… , canEdit ? 删除(danger) ]
```

`MENU_ICONS.rename = IconEdit`（`:35`）已备好 ⇒ 加菜单项**无需新图标资源**。
模板节点的组3 目前是空的 ⇒ 加 rename 后自然成组。

### 2.2 后端能力（逐条核实到代码）

| 节点 | 端点 | 实现 | 结论 |
|---|---|---|---|
| 工程 PROJECT | `PUT /rule-projects` `{id,name,description?}` | `RuleProjectController:56-60` → `RuleProjectServiceImpl.update:172-184` → `updateProjectDetails` | ✅ **可直接复用** |
| 文件夹 FOLDER | `PUT /rule-projects/{projectId}/folders` `{id,name,parentId}` | `RuleProjectController:88-92` → `updateFolder:356-389`（含同目录重名校验 + 防环） | ✅ 现状沿用 |
| 模板 TEMPLATE | —— | `TemplateController` 无 name 端点；`PUT /{id}/configuration` 的 DTO（`TemplateCurrentConfigurationReq`）只有 contentRevision/description/dataStartTime/dataEndTime/reportEnabled | ❌ **需新增** |
| 机型 AIRPLANE | —— | —— | 用户明确排除 |

### 2.3 模板改名的后端改动比预想小

- `TemplateMapper.xml:147` 的 `updateById` **已经支持 `templateName`**
  （`<if test="templateName != null">template_name = #{templateName},</if>`）⇒ **零新增 SQL**
- `TemplateRepository.updateTemplate(Template)`（`:56`）→ `TemplateRepositoryImpl:92-96` 直接调 `updateById` ⇒ **repository 零改动**
- `Template` 实体有 `templateName` 字段（`:31`）⇒ 直接用
- `TEMPLATE_CODE` 是 `STG_`/`JDG_` 前缀 + 独立编码（`TemplateConstant:9-10`），**与名称无关**
  ⇒ 改名不影响 code，不影响 `INDEX33556399` 唯一索引
- ⇒ 后端只需：**1 个 request record + 1 个 controller 端点 + 1 个 service 方法**

### 2.4 名称列长度（DB 实测）

`FP_TEMPLATE.TEMPLATE_NAME` / `FP_RULE_PROJECT.NAME` / `FP_RULE_FOLDER.NAME`
**均 VARCHAR(200) NOT NULL** ⇒ DTO 校验用 `@Size(max = 200)`。

---

## 3. 关键坑（实施前必须知道）

| # | 坑 | 结论 |
|---|---|---|
| 1 | 工程改名走 `PUT /rule-projects` 只传 `name`，**会不会把 description 清空？** | **不会** —— `RuleProjectMapper.xml:85-94` 的 `updateProjectDetails` 用 `<set>` + `<if test="project.description != null">` 保护；前端「编辑工程」弹窗也是只传变更字段（`RuleProjectFormDialog:119-123`） |
| 2 | 模板改名要不要**新增错误码**？ | **不要** —— 复用既有 `TemplateErrorCode.TEMPLATE_NOT_FOUND`（模板不存在/已删除）与 `INVALID_REQUEST`（名称非法）⇒ **不触碰 Z5 错误码台账，`ErrorCodeCatalogTest` 不受影响** |
| 3 | 模板改名要不要**重名校验**？ | **不做** —— 与工程改名保持一致（工程也没做）；文件夹有 `DUPLICATE_FOLDER_NAME` 校验但那是既有行为，本任务不动 |
| 4 | 删页后树右键「工程概览」怎么办？ | 随之**移除该菜单项**（否则点了没反应）；阶段模板仍可由**双击工程节点**打开 |
| 5 | 模板改名后**已打开的标签标题**要不要同步？ | 要 —— 否则标签标题与树里的名字不一致（`panelStore` 标签数据里的 templateName 需一并更新） |
| 6 | `node-click` / `command` 的参数形状 | 树 `emit('command', menuId, node)` ⇒ `command(action, item)` 的 `item` 就是**节点数据**（含 `type` / `id` / `name` / `projectId` / `parentId`）⇒ 分派时按 `item.type` 走即可 |
| 7 | 阶段模板会不会出现在树上被改名？ | **不会** —— 阶段模板按 `stageTemplateId` 被 `mapNodes` 过滤，不在树上 ⇒ 右键「重命名」只作用于判读模板 |

---

## 4. 方案与取舍（已按 D1~D4 收敛）

| 决策点 | 备选 | 采用 | 理由 |
|---|---|---|---|
| 删页后右栏 | A 空态 / B 单击工程开阶段模板 / C 头部信息条 | **A 空态**（D1） | 用户拍板；树右键承担全部操作，面板不再重复承载列表 |
| 模板改名 | A 本任务改后端 / B 后置 | **A**（D2） | 用户拍板；后端改动很薄（零新增 SQL） |
| 工程改名交互 | A 轻量改名弹窗 / B 复用「编辑工程」弹窗 | **A**（D3） | 用户拍板；「编辑工程」仍单独保留，两者职责清晰 |
| 孤儿文件 | A 一并删 / B 保留 | **A**（D4） | 用户拍板；已核实只被这两页引用 |
| 重命名菜单位置 | 组3 / 新增组 | **组3**（实现侧判定） | 组3 已是「属性类」操作组，rename 与「编辑工程」「切换机型」同组最自然；模板节点组3 由空变 {重命名}，不破坏分隔线结构 |
| 改名交互组件 | 复用 `namePrompt` / 新弹窗 | **复用 `namePrompt`**（实现侧判定） | 工作区已有 `namePrompt(title, value)`（`:666-670`），与文件夹重命名完全同款，零新组件 |
