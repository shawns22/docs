# fix-34 任务规格：数据列表「规则详情」弹窗改造为「选规则 + 生成报告」

状态：✅ 已闭环（F1~F6 全部完成，用户实测通过；后端 `64599079` / 前端 `0d143a7`）
关联：[issue.md](./issue.md) | [analysis.md](./analysis.md) | 代码基线：前端 `03f0385` + fix-33 在途、后端 `93f1d12a`

---

## §0a 上游依据

- 看板：`docs/TASK-BOARD.md` §4.2 fix-34 行（本次立项）
- 用户 2026-12-03 会话需求（原文见 issue.md §1）
- 相关代码：
  - 前端 `src/renderer/src/pages/task/TaskFileManagementPage.vue`（弹窗本体）
  - 前端 `src/renderer/src/api/template/ruleProject.js`（新建）
  - 后端 `.../business/ruleproject/controller/RuleProjectController.java`（两个只读端点的权限）
- 禁区核对（Z1~Z7）：**均不涉及**

## §0b 接手的前置问题

- 无前置问题。看板 §4.2 现有待修项 fix-02 / fix-03 / fix-22 / fix-33 与本任务无文件重叠
  （fix-33 在前端同域叠加，文件不重叠；**工作区里还有他人在途改动 `TaskFileDetailPage.vue` ⇒ 不得触碰**）

---

## §1 任务目标

### 1.1 做什么

把数据列表页「规则详情」弹出的对话框，从**判读结果清单**改造为**规则选择器**：

- **不再显示执行结果**（统计条 + 逐条规则判定清单全部移除）
- 主体改**左右两栏**：左 = 规则列表的全部工程节点；右 = 选中工程的全部规则节点（树形，含文件夹节点）
- 右侧**每个节点前带复选框**，支持多选
- 右侧顶部有**全选 / 取消全选**按钮
- 主体下方有**生成报告开关**与**确定按钮**
- 点确定 ⇒ **只回传选择**（工程 + 勾选的节点 + 生成报告开关），本任务不接提交链路

### 1.2 什么算成

- 打开弹窗 → 左侧列出全部规则工程（工程名 + 机型名），**预选当前行关联的工程**
- 选中左侧工程 → 右侧加载并显示该工程的文件夹与判读模板树，每节点带复选框
- 顶部「全选 / 取消全选」对右侧当前树生效
- 底部「生成报告」开关默认关；「确定」把选择回传给页面
- 弹窗里**看不到任何执行结果**
- 后端 `GET /rule-projects` 与 `GET /rule-projects/{id}/tree` 对 `task:view` 用户可用
- 前端 `npm run lint` 0 error、`npm run build` EXIT=0；**人工眼验通过**；**非 admin 账号权限复测通过**

### 1.3 本任务不碰

- 不接判读提交链路（后端 `ScopeType` 加 TEMPLATE 属将来接提交时的事）
- 不改 fix-27 已有的「规则详情」列（图标 + 工程名 + 可缩放弹窗的入口）
- 不改数据列表的其他列、筛选、批量执行等既有行为
- 不改 `RuleSubmissionDialog`（fix-31 的执行弹窗）
- 不动 `TaskFileDetailPage.vue`（他人在途改动）

### 1.4 任务分解（流程 → 步骤）

| 流程 | 名称 | 目标 | 产物 | 验收判据 | 对应 spec 章节 |
|---|---|---|---|---|---|
| F1 | 决策拍板 | 明确 D1~D5 口径 | spec §3 回填 | 用户确认 | §3 |
| F2 | 后端权限放宽 | `task:view` 也能读工程列表与工程树 | `RuleProjectController` 两处注解 | 非 admin 账号复测通过 | §5.1 |
| F3 | 工程接口封装 | 新建 `api/template/ruleProject.js` | 两个 API 函数 | 与既有封装风格一致 | §5.2 |
| F4 | 弹窗主体改造 | 左右两栏 + 复选树 + 全选 + 底部开关与确定 | `TaskFileManagementPage.vue` | 布局与交互符合需求 | §5.3 |
| F5 | 选择回传 | 确定后回传 `{ projectId, projectName, keys, generateReport }` | 页面 state + 提示 | 父组件能拿到选择 | §5.4 |
| F6 | 验证与收口 | lint/build + 眼验 + 权限复测 + 文档 + 提交 | commit hash + 文档回填 | 眼验通过 + hash 回填 | §6、§7 |

> **F1 是硬前置**：D1~D5 未拍板前不动代码。

---

## §2 规格来源与出入

| 来源 | 原文 / 现状 | 仓库事实 | 本任务采用 |
|---|---|---|---|
| 用户需求 ① | 不再显示执行结果 | 现状是统计条 + 逐条判定清单 | 移除这两块；标题与副标题（数据文件信息）保留 |
| 用户需求 ② | 左边列表展示规则列表的全部工程节点 | `GET /rule-projects` 返回全部工程 | 左栏 = 全部工程（名 + 机型） |
| 用户需求 ③ | 右边树显示该 project 的全部规则节点，含文件夹 | `GET /rule-projects/{id}/tree` | 右栏 = 该工程完整子树；阶段模板已被前端过滤 ⇒ 天然不含 |
| 用户需求 ④ | 每节点前复选框，支持多选 | 后端 `ScopeType` 无 TEMPLATE | 复选框全节点都有（D2）；**本任务不提交**，故后端暂不加 TEMPLATE |
| 用户需求 ⑤ | 顶部全选/取消全选 | — | 右栏顶部工具条两个按钮 |
| 用户需求 ⑥ | 下方生成报告开关 + 确定按钮 | `RuleSubmissionDialog` 已有同名字段 | 复用 `generateReport` 语义，确定只回传（D1） |
| 代码事实 | — | 权限落差（`template:view` vs `task:view`） | 后端放宽（D4） |
| 数据库事实 | — | 数据行只带 `ruleProjectName`（无 id） | 预选按名字匹配（D5） |

**出入**：无。

---

## §3 决策点

| ID | 决策 | 备选 | 结果 |
|---|---|---|---|
| D1 | 点「确定」后做什么 | 提交判读任务 / 只回传选择 / 直接生成报告 | **用户拍板「只回传选择，暂不提交」** —— 本任务不做提交链路 |
| D2 | 右侧树里的模板节点要不要带复选框 | 能勾（后端加 TEMPLATE）/ 只有工程文件夹能勾 | **用户拍板「模板节点也能勾选」** —— 因 D1 不提交，本任务后端不动 `ScopeType` |
| D3 | 与现有「规则详情」弹窗的关系 | 改造现有 / 新增另一个 | **用户拍板「就是改造现有那个弹窗」** —— 完全替换判定清单 |
| D4 | 权限落差（`template:view` vs `task:view`） | 后端放宽 / 前端降级提示 | **用户拍板「后端放宽」** —— `task:view` 也能读工程列表 |
| D5 | 左侧工程列表默认选中哪个 | 预选当前行关联的工程 / 默认第一个 | **用户拍板「预选当前行关联的工程」** —— 按 `row.ruleProjectName` 匹配 |
| D6 | 复选框父子联动语义 | 联动（勾文件夹连带其下模板）/ 严格独立 | **联动**（实现侧判定，Element Plus 默认行为，最符合「多选节点」直觉） |
| D7 | 阶段模板是否出现在右侧树 | 含 / 不含 | **不含**（实现侧判定）—— 阶段模板不是规则节点；且后端接口会返回它、由前端 `mapNodes` 过滤，本弹窗沿用同一过滤 |
| D8 | 弹窗标题与副标题 | 保留 / 一并去掉 | **保留**（实现侧判定）—— 那是数据文件信息，不是执行结果；弹窗仍是「这个数据文件的规则详情」 |

---

## §4 实施范围

### 新建

- `docs/Fixs/fix-34/{issue,analysis,spec,tasks}.md`
- 前端 `src/renderer/src/api/template/ruleProject.js`

### 改动

**后端** `flight-platform-app/.../business/ruleproject/controller/RuleProjectController.java`

- `list()` 与 `tree()` 的 `@PreAuthorize` 放宽为 `@ss.hasPermi('template:view') or @ss.hasPermi('task:view')`
  （只读端点；`create/update/delete` 等写端点不动）

**前端** `src/renderer/src/pages/task/TaskFileManagementPage.vue`

- 弹窗模板：删统计条与规则行列表；新增左右两栏、复选树、工具条、底部开关与确定
- 脚本：工程列表 / 工程树加载、当前工程、勾选状态、生成报告开关、确定回传
- 样式：两栏布局、树区滚动、工具条与底部条

### 测试改动

- 无新增自动化测试（前端无测试框架；后端权限改动用**非 admin 账号**实测复测）

---

## §5 关键行为契约

### 5.1 F2 权限放宽

1. `GET /rule-projects`、`GET /rule-projects/{id}/tree` 两个**只读**端点：`template:view` **或** `task:view` 均可访问
2. 其余端点（`create`/`update`/`delete`/`folders`/`stage-template` 等）权限**一律不动**
3. ⚠ RuoYi `hasPermi` 无 OR 语义 ⇒ 用 SpEL `or` 组合
4. ⚠ 必须用**非 admin 账号**复测（admin 走 `*:*:*` 会盖住鉴权洞）

### 5.2 F3 接口封装

- `api/template/ruleProject.js` 提供：
  - `fetchRuleProjects()` → `GET /rule-projects`
  - `fetchRuleProjectTree(projectId)` → `GET /rule-projects/{projectId}/tree`
- 与既有 `api/template/template.js` 同风格（透传 `http` 封装，业务载荷取 `data`）

### 5.3 F4 弹窗主体

1. **左栏**：工程列表（`el-scrollbar` + 列表项），每项显示「工程名 + 机型名」；当前项高亮
2. **右栏工具条**：「全选」「取消全选」两个按钮，作用于**当前树**的所有可勾节点
3. **右栏主体**：`el-tree` + `show-checkbox`，`node-key` = `type + '-' + id`（自造 key，与 `mapNodes` 一致），
   数据 = `GET /rule-projects/{id}/tree` 的结果**去掉阶段模板**（沿用 `mapNodes` 的过滤口径）
4. **底部**：`生成报告` 开关（默认关）+ 「取消」「确定」按钮
5. **确定**：无勾选时禁用；点击 ⇒ 回传选择并关闭
6. 加载中 / 加载失败 / 无工程 三种空态各有明确提示
7. 左侧切换工程 ⇒ 清空勾选、重新加载树、生成报告开关**保持**（用户已表达过的意图不重置）

### 5.4 F5 选择回传

1. 确定 ⇒ 先弹同步确认框（标题「提示」），确认/取消后页面收到 `{ projectId, projectName, keys, generateReport, syncToOtherTypes }`
   - `keys` = 勾选的**叶子 + 中间节点** key 数组（EP `getCheckedKeys` 含半选的父节点 ⇒ 改用 `getCheckedKeys(true)` 只取全选）
2. 本任务**不调用任何提交接口**；页面把选择存入本地 state 并提示「已选择 N 个规则节点」
3. 供将来接提交链路时消费（D1/D2 的后续）

### 5.5 异常与边界

- 无工程（`GET /rule-projects` 返回空）⇒ 左栏空态提示「暂无规则工程」
- 某工程无子节点 ⇒ 右栏空态提示「该工程下暂无规则节点」
- 工程树加载失败 ⇒ 右栏显示错误提示 + 「重试」按钮，不影响左栏
- 403（权限未放宽到位）⇒ 沿用请求拦截器的统一错误提示
- 弹窗可拖拽缩放（保留 fix-27 的三热区）；默认宽度上调以容纳两栏

---

## §6 验证方案

| 层级 | 做法 | 期望输出 |
|---|---|---|
| 编译 | 后端 `mvn -o -pl flight-platform-app -am compile` | EXIT=0 |
| 静态 | 前端 `npm run lint` | 0 error（warning 允许 pre-existing） |
| 构建 | 前端 `npm run build` | EXIT=0 |
| **权限复测** | 用**非 admin 账号**（仅 `task:view`）调 `GET /rule-projects` 与 `GET /rule-projects/{id}/tree` | **均 200**（改造前是 403） |
| 权限回归 | 用**无 `task:view`/`template:view`** 的账号调同两个接口 | 403（确认没放宽过头） |
| 眼验 1 | 打开「规则详情」弹窗 | **看不到**任何判读统计与规则判定清单 |
| 眼验 2 | 左栏 | 列出全部规则工程（名 + 机型），**预选**当前行关联的工程 |
| 眼验 3 | 点另一个工程 | 右栏换成该工程的树（文件夹 + 模板），勾选被清空 |
| 眼验 4 | 右侧树 | 每节点前有复选框，可多选，父子联动 |
| 眼验 5 | 全选 / 取消全选 | 全选 ⇒ 全部勾上；取消全选 ⇒ 全部清空 |
| 眼验 6 | 底部 | 有「生成报告」开关与「确定」按钮；无勾选时确定禁用 |
| 眼验 7 | 确定 | 弹窗关闭，页面提示「已选择 N 个规则节点」，选择已存入 state |
| 回归 | 数据列表其他列 / 筛选 / 批量执行 / 弹窗缩放 | 照旧 |

⚠ **必须人工眼验**：布局与勾选交互静态检查看不出来。

---

## §7 风险

| 风险 | 处置 |
|---|---|
| 权限放宽过头（task:view 用户能读不该读的工程数据） | 只放宽 `list` / `tree` 两个只读端点；写端点不动；**用无权限账号复测 403** |
| `hasPermi` 在一个表达式里调两次 ⇒ 权限上下文被覆盖 | 只影响权限变更告警的判定精度，不影响鉴权结果；在改动说明里记录 |
| 「确定」只回传不提交 ⇒ 用户以为没反应 | 页面给出明确提示（「已选择 N 个规则节点」）并把选择存入 state，供后续接入 |
| 右树数据量大的工程（模板多）渲染慢 | `el-tree` 懒加载不可用（节点少时无碍）；必要时按工程分批加载 |
| 阶段模板混入右树 | 沿用 `mapNodes` 的过滤口径（按工程 `stageTemplateId` 排除） |
| 与 fix-33 的在途改动同时提交 | 提交时按**具体路径** add，不带 `TaskFileDetailPage.vue` |

---

## §8 待澄清项

- **无阻塞澄清项** —— D1~D5 已由用户拍板（见 §3），F1 已完成，可进入 F2 实施。
- ⚠ 实施中若发现新问题，按 01 标准 §3.3 判定是否需要补充决策点。

---

## §9 实施后差异

> F2~F5 已实施（**未提交**），F6 眼验待用户完成。

### 9.1 后端改动（1 个文件）

| 文件 | 改动 | 对应 |
|---|---|---|
| `.../ruleproject/controller/RuleProjectController.java` | `list()` 与 `tree()` 的 `@PreAuthorize` 改为 `@ss.hasPermi('template:view') or @ss.hasPermi('task:view')`；其余端点（`detail` / `create` / `update` / `delete` / `folders` / `stage-template` …）**权限一律不动** | F2 |
| `test/.../ruleproject/RuleProjectRbacTest.java` | 新增用例：仅 `task:view` ⇒ list/tree 放行、createFolder 仍拒；空权限集 ⇒ 两个只读端点仍 403 | F2.4 / F2.5 |

⚠ **RuoYi 的 `hasPermi(String)` 是单权限精确匹配，没有逗号 OR 语义** ⇒ OR 只能用 SpEL 组合。
⚠ `PermissionService.hasPermi` 内部会 `PermissionContextHolder.setContext(permission)`
⇒ 同一表达式里调两次 hasPermi 时权限上下文会被后一次覆盖（只影响权限变更告警的判定精度，不影响鉴权结果）。

### 9.2 前端改动（2 个文件）

| 文件 | 改动 | 对应 |
|---|---|---|
| `api/template/ruleProject.js`（新建） | `fetchRuleProjectsAPI()` / `fetchRuleProjectTreeAPI(projectId)` | F3 |
| `pages/task/TaskFileManagementPage.vue` | 弹窗主体改左右两栏；删统计条与规则判定清单；右栏复选树 + 全选工具条；底部生成报告开关 + 确定；状态扩展为 `projects / projectId / tree / treeLoading / treeError / checkedKeys / generateReport`；新增 `ruleScope` ref 承接回传 | F4 / F5 |

**连带清理**：`ruleResultLabel()` / `RULE_RESULT_LABELS` 与 `.j-pass/.j-fail/.j-abn/.rule-row/.rule-dot/.rule-tag/.rule-row-*` 等
只服务于判定清单的代码与样式一并删除（`display()` 仍被副标题使用，保留）。

### 9.3 几个实现取舍

| 点 | 做法 | 理由 |
|---|---|---|
| 阶段模板 | `filterStageNodes()` 按工程 `stageTemplateId` **递归剔除** | 阶段模板不是规则节点；树接口会返回它（fix-33 已修好 workspace 侧过滤，这里沿用同一口径） |
| 勾选结果 | `getCheckedKeys()` —— 取全部勾上的节点（不含半选父节点） | 半选的父节点不等于用户明确勾了它；联动的子节点算在内 |
| **全选/取消全选** | `setCheckedNodes(节点对象数组)` + 逐个 `setChecked` 幂等兜底 | ⚠ `setCheckedNodes(array)` 内部是 `checkedKeys[(item||{})[nodeKey]] = true` ⇒ **必须传节点对象数组**；传 key 字符串数组会取到 undefined、一个都勾不上（用户反馈的「没有任何效果」） |
| **全部展开 / 全部收起** | 递归所有节点调 `Node.expand()` / `Node.collapse()` | `node.expanded` 是响应式的（EP 有 `watch(() => props.node.expanded)`）⇒ 外部赋值会同步 UI；递归才能把深层子节点也收起 |
| **计数口径**（用户 2026-12-03 追加） | 「已选 N 条规则」= 勾中节点里 `type === 'TEMPLATE'` 的数量；**文件夹等中间节点不计入** | 「确定」按钮的禁用条件同步按规则数（只勾空文件夹没有意义）；`keys` 回传仍是全部勾中的节点 |
| **副标题** | 去掉「判读日期」，只留「机型 · 飞机号 · ICD 版本」 | 判读日期属于执行结果侧信息，弹窗已不展示执行结果 |
| **确定后的二次确认**（用户 2026-12-03 追加） | `ElMessageBox.confirm('是否将此次规则配置同步到其他机型的数据', '提示', { confirmButtonText: '确认', cancelButtonText: '取消' })`；EP 的 `.el-message-box__btns` 是 `justify-content: flex-end`、渲染顺序 cancel → confirm ⇒ **右下方正是「取消 确认」** | **取消 = 仍然提交选择，只是不同步**（用户拍板）⇒ 回传里 `syncToOtherTypes` 为 `false`；确认为 `true` |
| 机型名 | 调 `getAirplaneList()`，失败**静默降级**（只显示工程名） | 该接口要 `icd:view`，task 用户通常没有；D5 的预选只依赖工程名，不受影响 |
| 打开弹窗的前置条件 | 去掉「未判读就没有规则详情」的拦截 | 弹窗不再展示执行结果 ⇒ 未判读的文件同样可选规则 |
| 预选不中时 | **不预选**（右栏为空，用户自己选） | D5 的原话 |

### 9.4 验证结果

| 项 | 命令 / 做法 | 结果 |
|---|---|---|
| 后端编译 | `mvn -o -pl flight-platform-app -am compile` | EXIT=0 |
| 权限契约 | `mvn ... -Dtest=RuleProjectRbacTest` | **2/2 绿**（含新增的 task:view 用例） |
| 真实账号权限 | 非 admin 账号 `ry`（common 角色）调 `GET /rule-projects` / `.../tree` | 均 **403** ⇒ 没放宽过头 |
| 前端静态检查 | `npm run lint`（两个改动文件） | **0 problem** |
| 前端构建 | `npm run build` | **EXIT=0** |
| **全选/展开真实验证**（不依赖浏览器） | 用 element-plus 真实 `TreeStore` + **真实后端树数据** 跑 | 旧写法「传 key 字符串数组」⇒ 勾选数 **0**（复现用户反馈的 bug）；新写法「传节点对象数组」⇒ 全选 **14/14**、取消 **0**、全部展开 **14**、全部收起 **14**；阶段模板已正确剔除 |
| **计数口径验证** | 同上，真实数据 | 工程「1」14 节点（3 文件夹 + 11 规则）全选 ⇒ 已选规则 **11**；只勾文件夹「基础信息判读」⇒ 勾中 8 个 key、已选规则 **7**（文件夹本身不计）；工程「测试工程」2 文件夹 + 1 规则 ⇒ 已选规则 **1** |
| 界面眼验 | spec §6 的 7 项 | ⬜ **待用户验证**（Electron 应用） |

⚠ **权限复测的口径说明**：当前库里**没有任何角色拥有 `task:view`**（菜单表只有 `judgement:task:*` 四个权限，
`common` 角色不含 task/template 域）⇒ 无法用现成账号做「仅 task:view ⇒ 200」的真实 HTTP 复测。
该格已由 `RuleProjectRbacTest` 的精确权限集合覆盖；真实账号口径待用户配一个 `task:view` 角色后补。
⚠ 后端的 `@PreAuthorize` 改动需**重启后端**才生效。

### 9.5 未做 / 移交

| 项 | 原因 | 移交给 |
|---|---|---|
| 判读提交链路 + `ScopeType` 增加 TEMPLATE | D1 拍板「暂不提交」 | 将来任务 |
| 真实非 admin 账号的 HTTP 权限复测 | 库里无 `task:view` 角色 | 用户（配一个角色） |
