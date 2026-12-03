# fix-33 任务规格：规则列表双击机型节点打开阶段模板 + 阶段模板并入标签栏

状态：✅ 已闭环（F1~F6 全部完成，用户眼验通过；前端 `37197eb` + `0d143a7`）
关联：[issue.md](./issue.md) | [analysis.md](./analysis.md) | 代码基线：前端 `03f0385`、后端 `93f1d12a`

---

## §0a 上游依据

- 看板：`docs/TASK-BOARD.md` §4.2 fix-33 行（本次立项）
- 用户 2026-12-03 会话需求（原文见 issue.md §1）
- fix-32（阶段模板归属工程节点）刚闭环，为本任务提供了「工程节点 ↔ 阶段模板」的绑定与树上 stage-dot 提示
- 相关代码文件：
  - 前端 `src/renderer/src/pages/template/rule-project/RuleProjectTree.vue`
  - 前端 `src/renderer/src/pages/template/RuleProjectWorkspace.vue`（主战场）
  - 前端 `src/renderer/src/pages/template/rule-project/RuleProjectDetail.vue`
  - 前端 `src/renderer/src/components/layout/Toolbar.vue`、`src/renderer/src/stores/layout/panelStore.js`
- 禁区核对（Z1~Z7）：**均不涉及**（纯前端，不碰 MyBatis 配置 / 已发布契约 / 错误码台账 / 消息幂等 / 时序语义）

## §0b 接手的前置问题

- 无前置问题。看板 §4.2 现有待修项 fix-02 / fix-03 / fix-22 与本任务无文件重叠。
- 与用户已有改动的关系：前端工作树当前干净（`03f0385`），本任务在其上叠加。

---

## §1 任务目标

### 1.1 做什么

**R1 入口**：在规则工程树里**双击工程节点（机型节点）**，打开该工程绑定的**阶段模板**；
工程尚未绑定阶段模板时，**自动初始化并打开**（D4）。

**R2 形态**：阶段模板的编辑器与规则模板**完全同构** ——

- 共用 `templateEdit` 标签池（同一个标签栏），标签标题为**阶段模板名**（D3）
- 共用同一套**变脏（dirty）机制**：dirty 记在 `panelStore.setTabDirty('templateEdit', tabId, …)`
- 共用同一套**关闭确认**：`confirmTabClose`（保存 / 不保存 / 取消）
- 共用同一套**全局保存**（Toolbar 的「保存 / 全部保存」）

### 1.2 什么算成

- 双击工程节点 ⇒ 标签栏出现该工程的阶段模板标签（标题 = 阶段模板名），右侧显示其编辑器
- 单击工程节点 ⇒ 右侧显示**工程概览**（不再有独立的阶段编辑器面板）（D2）
- 阶段模板标签上有未保存修改 ⇒ 标签显示 `*`；关闭时弹「保存 / 不保存 / 取消」；Ctrl+S / 全局保存可保存
- 工程无阶段模板时双击 ⇒ 自动初始化一个阶段模板并打开标签
- 多个工程的阶段模板可同时开多个标签，互不干扰
- 前端 `npm run lint` 0 error、`npm run build` EXIT=0；**人工眼验通过**

### 1.3 本任务不碰

- 不改后端（能力已齐备，理由见 analysis.md §4）
- 不改 `TemplateEditPage.vue`（遗留未启用文件，路由 `TemplateEdit` 已重定向到 `Template`）
- 不改规则模板的既有标签行为（一个模板一个标签、去重、关闭确认文案）
- 不动 ICD 项目树（那里的机型节点与本任务无关）
- 不改 fix-32 已闭环的导入落位逻辑

### 1.4 任务分解（流程 → 步骤）

| 流程 | 名称 | 目标 | 产物 | 验收判据 | 对应 spec 章节 |
|---|---|---|---|---|---|
| F1 | 决策拍板 | 明确 D1~D4 口径 | spec §3 回填 | 用户确认 | §3 |
| F2 | 树的双击入口 | 工程节点双击 → 打开阶段模板 | `RuleProjectTree.vue` + 工作区事件 | 双击生效 | §5.1 |
| F3 | 阶段模板进标签池 | `openTemplate` 分流改造 + 标题 + `showTabPanel` + 运行绑定 | `RuleProjectWorkspace.vue` | 标签栏出现阶段模板 | §5.2 |
| F4 | 移除独立阶段编辑器与 dirty 旁路 | 统一到 tab dirty 一套机制 | 工作区 + `Toolbar.vue` + `panelStore.js` | 无 `projectStageDirty` | §5.3 |
| F5 | 工程概览与初始化入口 | 单击工程节点 = 工程概览；概览内可初始化阶段 | `RuleProjectDetail.vue` | 单击显示概览 | §5.4 |
| F6 | 验证与收口 | lint/build + 人工眼验 + 文档 + 提交 | commit hash + 文档回填 | 眼验通过 + hash 回填 | §6、§7 |

> **F1 是硬前置**：D1~D4 未拍板前不动代码。

---

## §2 规格来源与出入

| 来源 | 原文 / 现状 | 仓库事实 | 本任务采用 |
|---|---|---|---|
| 用户需求 ① | 规则列表双击机型节点要打开这个对应的阶段模板 | 前端树无机型节点类型；工程节点显示机型名 + stage-dot；阶段模板被从树里过滤 | 「机型节点」= 工程节点（D1）；双击 → 开阶段模板标签 |
| 用户需求 ② | 阶段模板的编辑器要和规则模板保持一致，共用同一个标签栏和变脏保存机制 | 阶段模板现在走工作区独立分支 + `projectStageDirty` 旁路 | 阶段模板改走 `templateEdit` 标签池，dirty 与关闭确认统一 |
| 代码事实 | — | `CurrentTemplateEditor` 已完整支持 tab 模式（`tabId` → `setTabDirty`） | 直接复用，不新造机制 |
| 代码事实 | — | `openTemplate` 把阶段模板 id 分流到 `select(project)` | 改为直接开标签 |
| 数据库事实 | — | `fp_rule_project.stage_template_id` 绑定工程与阶段模板 | 双击按此绑定取阶段模板 |

**出入**：用户口中的「机型节点」在前端无对应类型，已确认为「显示机型名的工程节点」，用户已确认（D1）。

---

## §3 决策点

| ID | 决策 | 备选 | 结果 |
|---|---|---|---|
| D1 | 「机型节点」指哪个 | A 工程节点 / B 别的树 | **用户拍板 A** —— 规则工程树顶层的工程节点（带机型名那个） |
| D2 | 改成标签页后单击工程节点显示什么 | A 工程概览 + 双击开标签 / B 保留独立编辑器并存 / C 单击也开标签 | **用户拍板 A** —— 显示工程概览，双击才开标签 |
| D2-1 | 打开阶段模板标签后，点别的标签再切回阶段模板标签，右侧显示什么 | 阶段编辑器 / 恒为概览 | **用户确认：切回阶段标签时右侧显示阶段编辑器**（阶段标签与规则模板切换行为完全一致） |
| D3 | 阶段模板标签的标题 | A 阶段模板名 / B 机型名+阶段模板 / C 工程名 | **用户拍板 A** —— 阶段模板名 |
| D4 | 工程还没绑定阶段模板时双击 | A 提示并引导 / B 自动初始化并打开 | **用户拍板 B** —— 自动初始化并打开 |
| D5 | 右侧独立阶段编辑器是否保留 | 保留 / 移除 | **移除**（实现侧判定，由 D2 推出）—— 两套并存会让 dirty 状态分散、同一个阶段模板两处可编辑 |
| D6 | `panelStore.projectStageDirty` 旁路 | 保留 / 移除 | **移除**（实现侧判定）—— 阶段模板并入 tab 后 dirty 已在 `dirtyTabs` 里，旁路会与「全部保存」语义打架 |
| D7 | 双击工程节点后树的选中态 | 保留高亮 / 取消选中 | **保留高亮**（实现侧判定）—— 但需放宽 `showTabPanel`，否则选中工程会挡住标签页 |
| D8 | 后端是否需要改动 | 改 / 不改 | **不改**（实现侧判定）—— 读模板、取名、存阶段、建阶段模板的接口全部已具备（analysis.md §4） |

---

## §4 实施范围

### 新建

- `docs/Fixs/fix-33/{issue,analysis,spec,tasks}.md`

### 改动（前端仓 `frontend/flight-platform-frontend/src/renderer/src/`）

- `pages/template/rule-project/RuleProjectTree.vue`
  - F2：`handleNodeDblclick` 增加 `PROJECT` 分支 → `emit('open-stage', node)`
- `pages/template/RuleProjectWorkspace.vue`
  - F2：接收 `open-stage` → `openStageTemplate(project)`（无阶段模板则先 `initializeStage`）
  - F3：`openTemplate` 的阶段模板分流改为**开标签**；标签标题取阶段模板名；`showTabPanel` 放宽为「激活标签是本工程的阶段模板时也显示」；`templateRunBinding` 支持阶段模板按 `stageTemplateId` 反查工程
  - F4：移除 `<CurrentTemplateEditor project-stage>` 独立分支、`stageEditor` ref、`confirmStageLeave` 链路、`projectStageDirty` 写入
  - F5：单击工程节点显示工程概览
- `pages/template/rule-project/RuleProjectDetail.vue`
  - F5：「默认阶段」统计块在未绑定时提供「初始化阶段」入口
- `components/layout/Toolbar.vue`
  - F4：全局保存按钮去掉 `projectStageDirty` 分支
- `stores/layout/panelStore.js`
  - F4：移除 `projectStageDirty`

### 后端

- **零改动**

### 测试改动

- 无新增单测（前端仓库无单测框架，验收靠 lint/build + 人工眼验）

---

## §5 关键行为契约

### 5.1 F2 双击工程节点

1. 树节点 `type === 'PROJECT'` 双击 ⇒ 触发 `open-stage` 事件（工程节点），**不触发** `open` 事件
2. 工作区收到后：若 `project.stageTemplateId` 存在 ⇒ 直接开标签；不存在 ⇒ 调 `initializeStage(project)` 建阶段模板后再开标签
3. `initializeStage` 已有幂等保护（`project.stageTemplateId` 存在或 `initializingStages` 集合命中则直接返回）⇒ 并发双击不会重复建
4. 初始化失败 ⇒ 沿用现有错误提示（请求拦截器已展示），不打开标签
5. 无阶段模板且无 `template:edit` 权限 ⇒ 不初始化（沿用 `initializeStage` 的 `canEdit` 守卫），给出提示

### 5.2 F3 阶段模板进标签池

1. `openTemplate(阶段模板 id)` ⇒ 走**开标签**路径，不再 `select(project)`
2. 标签 id 去重口径与规则模板一致（按 `data.templateId`）
3. 标签标题 = **阶段模板名**（创建前 `GET /templates/{id}` 取 `templateName`；取不到时回落为工程名）
4. 标签内容视图 = `CurrentTemplateEditor`，props = `{ templateId, tabId }`（**不传** `project-stage` ⇒ 走规则模板同一条分支）
5. 阶段模板的编辑内容走 `TemplateLogicWorkspace` 的 `logicType='stage'` ⇒ 保存打 `PUT /templates/{id}/stages/content`（既有逻辑，不改）
6. `showTabPanel`：选中工程节点时，若当前激活标签是该工程的阶段模板 ⇒ 显示 TabPanel（保住树高亮同时露出标签页）
7. `templateRunBinding`：阶段模板标签按 `stageTemplateId` 反查工程 ⇒ 「开始运行」仍能拿到 `airId` / `icdVersionId`

### 5.3 F4 统一 dirty 机制

1. 阶段模板标签的 dirty 由 `CurrentTemplateEditor` 的 `watch(dirty)` → `panelStore.setTabDirty('templateEdit', tabId, val)` 上报（**既有能力**，只需确保 `tabId` 传到位）
2. 关闭标签 ⇒ `confirmTabClose`（保存 / 不保存 / 取消）—— 与规则模板完全一致
3. 全局「保存」/「全部保存」⇒ 只看 `dirtyTabs`，不再看 `projectStageDirty`
4. `panelStore.projectStageDirty` 整体移除（无其他引用点）

### 5.4 F5 工程概览与初始化入口

1. 单击工程节点 ⇒ 右侧显示**工程概览**（`RuleProjectDetail`）
2. 工程概览的「默认阶段」统计块：已绑定 ⇒ 显示「已绑定」；未绑定且可编辑 ⇒ 显示「未绑定」+ 「初始化阶段」按钮
3. 「初始化阶段」按钮的行为 = 现有 `initializeStage(project)`（建完刷新工程数据）

### 5.5 异常与边界

- 阶段模板不存在 / 已删除 ⇒ 开标签后 `CurrentTemplateEditor` 显示「重新加载模板」（既有 `loadFailed` 分支）
- 同一阶段模板重复双击 ⇒ 标签去重，激活已有标签
- 多个工程各有阶段模板 ⇒ 可同时开多个标签，dirty 各自独立
- 树搜索/展开等既有行为不受影响

---

## §6 验证方案

| 层级 | 做法 | 期望输出 |
|---|---|---|
| 静态 | `npm run lint` | 0 error（pre-existing 警告不算） |
| 构建 | `npm run build` | EXIT=0 |
| 眼验 1 | 单击工程节点 | 右侧显示工程概览（不再是阶段编辑器） |
| 眼验 2 | 双击工程节点 | 标签栏出现阶段模板标签（标题 = 阶段模板名），右侧显示阶段编辑器；树高亮仍在 |
| 眼验 3 | 在阶段模板里改内容 | 标签出现 `*` |
| 眼验 4 | 关闭带 `*` 的标签 | 弹「保存 / 不保存 / 取消」三选一 |
| 眼验 5 | Ctrl+S / 全局保存 | 保存成功，`*` 消失 |
| 眼验 6 | 双击**未绑定**阶段模板的工程 | 自动初始化并打开标签 |
| 眼验 7 | 双击两个不同工程 | 两个阶段模板标签并存，切换正常 |
| 眼验 8 | 阶段模板里点「开始运行」 | 能拿到判读数据绑定（不报缺绑定） |
| 回归 | 规则模板的标签行为 | 与改动前一致（开/切/关/dirty/保存） |
| 回归 | 文件夹节点、工程概览、导入向导 | 照旧 |

⚠ **必须人工眼验**：标签栏与 dirty 的交互静态检查看不出来。

---

## §7 风险

| 风险 | 处置 |
|---|---|
| `showTabPanel` 放宽后，选中工程节点时右侧显示错乱 | 只在「激活标签 == 该工程的阶段模板」时放行，其余保持旧行为；眼验 1/2 覆盖 |
| 移除 `projectStageDirty` 后全局保存按钮点亮条件变化 | 阶段模板 dirty 已进 `dirtyTabs`，`hasAnyDirty` 仍为真；眼验 5 覆盖 |
| 阶段模板标签标题需要额外一次 GET | 开标签前串行取名，首屏略慢一次请求；可接受 |
| 阶段模板运行绑定丢失（不在树上） | 按 `stageTemplateId` 反查工程；眼验 8 覆盖 |
| 删除独立编辑器后，用户找不到阶段模板入口 | 双击工程节点是主入口；工程概览的「默认阶段」块保留显式状态与初始化入口 |

---

## §8 待澄清项

- **无阻塞澄清项** —— D1~D4 已由用户拍板（见 §3），F1 已完成，可进入 F2 实施。
- ⚠ 实施中若发现新问题，按 01 标准 §3.3 判定是否需要补充决策点。

---

## §9 实施后差异

> F2~F5 已实施（**未提交**），F6 眼验待用户完成。以下是实施结果与 spec 的对照。

### 9.1 前端改动（5 个文件，+142/-76）

| 文件 | 改动 | 对应 |
|---|---|---|
| `pages/template/rule-project/RuleProjectTree.vue` | `handleNodeDblclick` 增加 `PROJECT` 分支 → `emit('open-stage', node)`；新增 `open-stage` 事件声明 | F2.1 |
| | `locateActiveTabNode`：阶段模板不在树上 ⇒ **自动跟随到所属的工程节点**（先按 `stageTemplateId` 在 `props.data` 里找 PROJECT 节点，取其 key 定位） | 用户补充要求 |
| `pages/template/RuleProjectWorkspace.vue` | `openTemplate` 删掉阶段模板的 `select(project)` 分流，阶段模板与规则模板同走标签池；树上无节点时**不覆盖** `selected`（保留工程高亮） | F3.1 |
| | **新增非响应式 `projectSnapshot`**（`refresh()` 每次重建），`loadProjectTree` 优先取 `projects.value`、取不到时回落快照 | F3.6（阶段模板节点不再出现在树上） |
| | 新增 `stageTemplateTitle()`（`getCurrentTemplateAPI` 取 `templateName`）、`stageOwnerOf()`（按 `stageTemplateId` 反查工程）、`openStageTemplate()` | F2.2 / F2.3 / F3.2 / F3.5 |
| | 新增 `stageTabOpen` 标记 + `isActiveStageTabOf()`；`showTabPanel` 的 PROJECT 分支改为「激活标签是本工程阶段模板时也显示」 | F3.4 |
| | `watch(activeTemplateTab)` 扩展：规则模板在树上 ⇒ 选中它；阶段模板不在树上 ⇒ 选中它所属的工程（保留高亮） | F3.4 / 用户补充要求 |
| | 移除 `<CurrentTemplateEditor project-stage>` 独立分支、`stageEditor` ref、`confirmStageLeave` 链路、`projectStageDirty` 写入 | F4.2 / F4.3 |
| | `initializeStage` 改为返回新建的 `stageTemplateId` | F2.3 |
| | `onEnsureLoaded` 对阶段模板短路（不必为它全量加载工程树） | 性能连带项 |
| `pages/template/rule-project/RuleProjectDetail.vue` | 「默认阶段」统计块：未绑定时显示「初始化」按钮；新增 `initializing-stage` prop 与 `initialize-stage` 事件 | F5.2 |
| `components/layout/Toolbar.vue` | 全局保存/全部保存去掉 `projectStageDirty` 分支，只看标签 dirty | F4.4 |
| `stores/layout/panelStore.js` | 移除 `projectStageDirty`（连带清理不再使用的 `ref` import） | F4.5 |

### 9.2 三个连带点的处理（analysis.md §5）

| 连带点 | 处理 |
|---|---|
| `showTabPanel` 会挡住标签页（选中工程 ⇒ 恒 false） | 新增 `stageTabOpen` 标记 + `isActiveStageTabOf()`；`select()` 里复位，保证「单击 = 概览、双击 = 标签页」两种态不串 |
| 阶段模板的运行绑定会丢（不在树上 ⇒ `nodeIndex` 查不到） | 新增 `stageOwnerOf()`，按 `stageTemplateId` 反查工程；`templateRunBinding` 与 `openTemplate` 共用 |
| 阶段模板的标签标题取不到树节点名 | 新增 `stageTemplateTitle()`，开标签前取模板名，取不到回落工程名 |

### 9.3 阶段模板节点为什么还在树上（用户 2026-12-03 截图 ⇒ 定位到的既有 bug）

**现象**：工程「3」下出现一个名为「阶段」的节点。实测确认它就是该工程绑定的阶段模板
（`GET /rule-projects/{id}/tree` 返回 `TEMPLATE / 386811486384689152 / 阶段`，
且 `GET /rule-projects` 显示工程「3」的 `stageTemplateId = 386811486384689152`）。

**根因**：`mapNodes` 的过滤依赖 `stageTemplateId`，取值处是 `projects.value.find(...)` ——
但 `refresh()` 的顺序是**先载子树、后赋 `projects.value`**（fix-25 为避免首屏箭头闪烁而调整）：

```js
const { data } = await http.get('/rule-projects')
await Promise.allSettled(data.filter(...).map((project) => loadProjectTree(project.id)))  // ← 此时 projects.value 还是空
projects.value = data                                                                       // ← 赋值在最后
```

⇒ `loadProjectTree` 里 `project` 为 `undefined` ⇒ `stageTemplateId` 为 `undefined`
⇒ 过滤条件 `String(node.id) !== String(undefined)` 恒真 ⇒ **阶段模板没被滤掉**；
更糟的是此后 `projectTrees.has(projectId)` 为真，`loadProjectTree` 的非强制路径直接 `return`
⇒ **任何重载都不会重新过滤 ⇒ 阶段模板永久留在树上**。

**修复**：新增非响应式 `projectSnapshot`（`refresh()` 每次重建），`loadProjectTree` 改为
「优先 `projects.value`，取不到时回落快照」⇒ 不再依赖赋值顺序。
真实数据验证：工程「3」的树接口返回 `['2', '阶段']` ⇒ 修复后树里只剩 `['2']`。

### 9.4 「自动跟随 project 节点」的实现（用户 2026-12-03 补充要求）

阶段模板没有自己的树节点 ⇒ 树的自动跟随（`setCurrentKey` 高亮 + 滚动可见）原本会落空。
处理分两层：

1. **工作区侧**：`watch(activeTemplateTab)` 里，激活的是阶段模板 ⇒ `selected` 设为它所属的工程节点
   ⇒ `:selected-key` 传回树组件 ⇒ `watch(props.selectedKey)` → `setCurrentKey('project-<id>')` ⇒ 工程节点高亮
2. **树组件侧**：`locateActiveTabNode` 在 `'TEMPLATE-' + id` 找不到节点时，先在 `props.data` 里按 `stageTemplateId`
   找所属的 PROJECT 节点，用它的 key 定位 ⇒ 高亮 + 滚动到工程节点

### 9.5 验证结果

| 项 | 命令 / 做法 | 结果 |
|---|---|---|
| 静态检查 | `npm run lint`（本任务 5 个文件） | **0 error**；warning 全为 pre-existing（HEAD 基线 24，改动后 22） |
| 构建 | `npm run build` | **EXIT=0** |
| 接口实测 | `GET /templates/{stageTemplateId}` | 返回 `templateType=stage` + `templateName='演示执行 (2)'` ⇒ 标签标题来源可用 |
| 过滤修复 | 真实树数据 + `mapNodes` 过滤逻辑 | 工程「3」返回 `['2','阶段']` ⇒ 修复后 `['2']`（阶段模板不再出现在树上） |
| 界面眼验 | spec §6 的 8 项 | ⬜ **待用户验证**（Electron 应用） |

### 9.6 五个可观察行为的代码落点（用户两次澄清后逐条复核）

| 行为 | 代码落点 |
|---|---|
| ① 树上不显示阶段模板节点 | `RuleProjectWorkspace.mapNodes` 的 `filter((node) => node.type !== 'TEMPLATE' || String(node.id) !== String(stageTemplateId))` —— 后端接口会返回 stage 模板，前端在此过滤 |
| ② 单击工程节点 = 工程概览 | `select()` 首行 `stageTabOpen.value = false` ⇒ `showTabPanel` 走 PROJECT 分支的 false ⇒ 右侧 `RuleProjectDetail` |
| ③ 双击工程节点 = 打开阶段模板标签 | `RuleProjectTree.handleNodeDblclick` 的 `PROJECT` 分支 → `emit('open-stage')` → `openStageTemplate()` → `openTemplate(stageTemplateId)` |
| ④ 切回阶段模板标签 = 右侧显示阶段编辑器 | `watch(activeTemplateTab)` 里 `target = node || owner` —— 阶段模板无树节点 ⇒ 回落 `stageOwnerOf()` 找到的所属工程 ⇒ `selected` = 工程节点、`stageTabOpen = true` ⇒ `showTabPanel` 为 true ⇒ 显示标签页 |
| ⑤ 阶段标签激活时树高亮 = 工程节点 | 两侧同时保证：工作区 `selected` = 所属工程 ⇒ `:selected-key` → 树 `setCurrentKey('project-<id>')`；树组件 `locateActiveTabNode` 另按 `stageTemplateId` 在 `props.data` 里找 PROJECT 节点定位 + 滚动可见 |

### 9.7 未做 / 移交

| 项 | 原因 | 移交给 |
|---|---|---|
| 界面眼验 8 项 | 需 Electron 应用实际操作 | 用户 |
| 后端 | **零改动** —— 读模板、取名、存阶段、建阶段模板的接口全部已具备 | — |
