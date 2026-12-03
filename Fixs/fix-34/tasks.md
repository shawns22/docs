# fix-34 任务清单：数据列表「规则详情」弹窗改造为「选规则 + 生成报告」

> 状态：✅ 已闭环（D1~D5 已拍板，F1~F6 全部完成，用户实测通过；后端 `64599079` / 前端 `0d143a7`）

## §0 开工前基线

- 看板 §4.2 新增 fix-34 行，状态：立项（承接：前端 + 后端）
- 编号说明：fix-33 在途未闭环，本任务取 **fix-34**
- 涉及文件：
  - 后端 `flight-platform-app/.../business/ruleproject/controller/RuleProjectController.java`（两个只读端点权限）
  - 前端 `src/renderer/src/api/template/ruleProject.js`（新建）
  - 前端 `src/renderer/src/pages/task/TaskFileManagementPage.vue`（弹窗改造）
- ⚠ 工作区并发：fix-33（前端 5 文件）未提交；另有他人在途改动 `TaskFileDetailPage.vue` ⇒ **不得触碰**
- 禁区核对：Z1~Z7 均不涉及

## §1 流程 F1：决策拍板（硬前置）

| 步骤 | 内容 | → 期望 | 结果 |
|---|---|---|---|
| F1.1 | 用户拍板 D1 点「确定」后做什么 | 提交 / 只回传 / 直接生成报告 | ✅ **只回传选择，暂不提交** |
| F1.2 | 用户拍板 D2 模板节点要不要复选框 | 能勾 / 只有工程文件夹 | ✅ **模板节点也能勾选** |
| F1.3 | 用户拍板 D3 与现有弹窗的关系 | 改造 / 新增 | ✅ **就是改造现有那个弹窗** |
| F1.4 | 用户拍板 D4 权限落差怎么处理 | 后端放宽 / 前端降级 | ✅ **后端放宽：task:view 也能读** |
| F1.5 | 用户拍板 D5 左侧默认选中哪个 | 预选当前行关联 / 第一个 | ✅ **预选当前行关联的工程** |
| F1.6 | 把结论回填 spec §3 | spec 决策点无 ⏳ | ✅ 完成 —— D1~D8 全部回填（D6~D8 为实现侧判定） |

## §2 流程 F2：后端权限放宽

| 步骤 | 内容 | → 期望 | 结果 |
|---|---|---|---|
| F2.1 | `RuleProjectController.list()` 权限放宽为 `template:view` 或 `task:view` | task 用户能读工程列表 | ✅ 完成 —— SpEL `@ss.hasPermi('template:view') or @ss.hasPermi('task:view')` |
| F2.2 | `RuleProjectController.tree()` 同样放宽 | task 用户能读工程树 | ✅ 完成 |
| F2.3 | 写端点权限一律不动 | 不放宽过头 | ✅ 完成 —— 只改这两个只读端点，其余注解未动 |
| F2.4 | **非 admin 账号复测**：仅 `task:view` ⇒ 两个端点 200 | 权限真的放开了 | ✅ 完成 —— `RuleProjectRbacTest` 新增用例（`@EnableMethodSecurity` + 精确权限集合）：仅 `task:view` ⇒ list/tree 放行、createFolder 仍拒；2/2 绿 |
| F2.5 | **无权限账号复测** ⇒ 两个端点 403 | 没放宽过头 | ✅ 完成 —— 真实 HTTP：非 admin 账号 `ry`（common 角色）调两个端点均 **403**；契约测试里空权限集同样 403 |
| F2.6 | `mvn -o -pl flight-platform-app -am compile` | EXIT=0 | ✅ EXIT=0 |

## §3 流程 F3：工程接口封装

| 步骤 | 内容 | → 期望 | 结果 |
|---|---|---|---|
| F3.1 | 新建 `api/template/ruleProject.js`：`fetchRuleProjectsAPI()` / `fetchRuleProjectTreeAPI(projectId)` | 与既有封装风格一致 | ✅ 完成 |

## §4 流程 F4：弹窗主体改造

| 步骤 | 内容 | → 期望 | 结果 |
|---|---|---|---|
| F4.1 | 删除统计条与逐条规则判定清单（R1） | 弹窗内无执行结果 | ✅ 完成 —— 连带清掉只服务于判定清单的 `ruleResultLabel` / `RULE_RESULT_LABELS` 与 10 个 CSS 类 |
| F4.2 | 主体改左右两栏：左 = 工程列表（名 + 机型），右 = 规则节点树 | 布局符合需求 | ✅ 完成 —— 左栏 220px，右栏自适应 |
| F4.3 | 右树用 `el-tree show-checkbox`，`node-key` = `type + '-' + id`，过滤阶段模板 | 每节点可勾、多选、父子联动 | ✅ 完成 —— `filterStageNodes()` 按工程 `stageTemplateId` 递归剔除阶段模板 |
| F4.4 | 右栏顶部「全选 / 取消全选」按钮 | 对当前树生效 | ✅ 完成 —— ⚠ **首版无效**：`setCheckedNodes` 内部取 `(item||{})[nodeKey]` ⇒ 必须传**节点对象数组**，传 key 字符串数组会取到 undefined、一个都勾不上。已改为传节点对象 + 逐个 `setChecked` 幂等兜底 |
| F4.4b | 右栏顶部增加「全部展开 / 全部收起」按钮（用户 2026-12-03 追加） | 树可一键展开/收起 | ✅ 完成 —— 递归所有节点调 `Node.expand()` / `Node.collapse()`（`node.expanded` 是响应式的，EP 有 `watch(() => props.node.expanded)` 同步 UI） |
| F4.5 | 底部「生成报告」开关（默认关）+ 取消 / 确定 | 控件齐备 | ✅ 完成 |
| F4.6 | 加载中 / 加载失败 / 无工程 / 无子节点 四种空态 | 有明确提示 | ✅ 完成 —— 失败态带「重试」 |
| F4.7 | 保留 fix-27 的三热区缩放，默认宽度上调 | 可缩放且容得下两栏 | ✅ 完成 —— 默认宽 640 → 900 |
| F4.8 | 左侧切工程 ⇒ 清空勾选、重载树；生成报告开关保持 | 状态语义明确 | ✅ 完成 |

## §5 流程 F5：选择回传

| 步骤 | 内容 | → 期望 | 结果 |
|---|---|---|---|
| F5.1 | 打开弹窗时加载工程列表，并按 `row.ruleProjectName` **预选**对应工程（D5） | 默认定位到当前行的工程 | ✅ 完成 —— 匹配不到则不预选（用户自己选） |
| F5.2 | 确定 ⇒ 回传 `{ projectId, projectName, keys, generateReport, syncToOtherTypes }` | 父组件能拿到选择 | ✅ 完成 —— 存入页面 `ruleScope` ref |
| F5.2b | **确定后再弹确认框**（用户 2026-12-03 追加）：标题「提示」、内容「是否将此次规则配置同步到其他机型的数据」、右下方取消/确认 | 二次确认 | ✅ 完成 —— `ElMessageBox.confirm(内容, '提示', { confirmButtonText: '确认', cancelButtonText: '取消' })`；EP 的 `.el-message-box__btns` 是 `justify-content: flex-end` 且 cancel 在前 confirm 在后 ⇒ 右下方正是「取消 确认」 |
| F5.2c | 确认框点「取消」的行为 | 放弃提交 / 仍提交但不同步 | ✅ **用户拍板：仍然提交，只是不同步** ⇒ catch 分支 `syncToOtherTypes = false`，选择照旧回传 |
| F5.3 | 页面把选择存入 state 并提示「已选择 N 条规则」 | 用户有明确反馈 | ✅ 完成 |
| F5.4 | **不调用任何提交接口**（D1） | 本任务不接提交链路 | ✅ 完成 —— 只 emit/赋值，不发任何写请求 |

## §6 流程 F6：验证与收口

| 步骤 | 内容 | → 期望 | 结果 |
|---|---|---|---|
| F6.1 | 前端 `npm run lint` | 0 error | ✅ **0 problem**（两个改动文件全干净） |
| F6.2 | 前端 `npm run build` | EXIT=0 | ✅ EXIT=0 |
| F6.3 | 人工眼验 7 项（spec §6） | 全过 | ⬜ **待用户验证** |
| F6.4 | 回归：数据列表其他列 / 筛选 / 批量执行 / 弹窗缩放 | 照旧 | ⬜ 待用户验证 |
| F6.5 | `git status` 核对范围 + 双仓提交 + 文档回填 + 看板 §4.2 → §5 | 铁律：看板与文档同批 | ✅ 后端 `64599079`、前端 `0d143a7`、docs 本批；看板 fix-34 已移入 §5 已闭合问题归档 |

## §未完成/移交项

| 项 | 原因 | 移交给 | 看板编号 |
|---|---|---|---|
| 判读提交链路（把勾选的工程/文件夹/模板真正提交为判读任务） | D1 拍板「暂不提交」；且后端 `ScopeType` 尚无 TEMPLATE | 将来任务 | 待定 |
| `ScopeType` 增加 TEMPLATE | 同上 | 将来任务 | 待定 |
| **真实非 admin 账号的 HTTP 权限复测**（仅 `task:view` ⇒ 两个端点 200） | 当前库里**没有任何角色拥有 `task:view`**（菜单表只有 `judgement:task:*` 四个权限，common 角色不含 task/template 域）⇒ 无法用现成账号复测。该格已由 `RuleProjectRbacTest` 的精确权限集合覆盖，但真实账号口径仍缺 | 用户（配一个 task:view 角色即可） | 待定 |

## §决策记录

| ID | 决策 | 备选 | 结果 |
|---|---|---|---|
| D1 | 点「确定」后做什么 | 提交 / 只回传 / 直接生成报告 | **用户拍板：只回传选择，暂不提交** |
| D2 | 模板节点要不要复选框 | 能勾 / 只有工程文件夹 | **用户拍板：模板节点也能勾选** |
| D3 | 与现有弹窗的关系 | 改造 / 新增 | **用户拍板：就是改造现有那个弹窗** |
| D4 | 权限落差 | 后端放宽 / 前端降级 | **用户拍板：后端放宽（task:view 也能读）** |
| D5 | 左侧默认选中 | 预选当前行关联 / 第一个 | **用户拍板：预选当前行关联的工程** |
| D6 | 复选父子联动 | 联动 / 严格独立 | **联动**（实现侧判定） |
| D7 | 阶段模板是否进右树 | 含 / 不含 | **不含**（实现侧判定） |
| D8 | 标题与副标题 | 保留 / 去掉 | **保留**（实现侧判定） |

## §关键证据

- 现有弹窗结构与状态：`TaskFileManagementPage.vue:411-455`、`:616-626`
- 弹窗入口（规则详情列）：`:325`
- 判读结果来源（只回工程名、无 id）：`TaskFileQueryService.java:198/251/267`
- 工程列表 / 工程树接口与权限：`RuleProjectController.java:30-35`、`:68-72`
- 数据列表权限：`TaskFileController.java:43,77`
- RuoYi `hasPermi` 无 OR 语义：`PermissionService.hasPermi(String)`
- 后端 scope 只有 PROJECT/FOLDER：`SubmissionRequest.java:13`
- 既有「生成报告」开关：`RuleSubmissionDialog.vue:36,49-56`
- 阶段模板过滤口径：`RuleProjectWorkspace.vue:156-166`

## §实施记录

- 2026-12-03：立项。用户提出弹窗改造需求（去执行结果 + 左右结构 + 复选多选 + 全选 + 生成报告开关 + 确定）；
  读码核实现状（单列判定清单、可缩放、数据来自判读结果聚合）；
  摸清可复用能力（`RuleSubmissionDialog` 的 `generateReport` 字段语义、fix-27 的三热区缩放）；
  识别**权限落差**（工程列表要 `template:view`、数据列表只要 `task:view`）⇒ 提请用户拍板；
  D1~D5 用户拍板，D6~D8 为实现侧判定；写 issue/analysis/spec/tasks。
- 2026-12-03：**用户反馈「全选/取消全选没有任何效果」⇒ 定位为 API 用法错误并修复**：
  - 根因：element-plus 的 `TreeStore.setCheckedNodes(array)` 内部是 `checkedKeys[(item || {})[nodeKey]] = true`
    ⇒ **参数必须是节点对象数组**；首版传的是 key 字符串数组 ⇒ `(item)['key']` 为 `undefined`
    ⇒ 一个节点都没勾上（用户看到的「没有任何效果」；取消全选其实有效，但因本就没勾上而同样看不出变化）
  - 修复：`collectRuleNodes()` 收集节点对象 → `setCheckedNodes(节点对象数组)`，并逐个 `setChecked(key, true, true)` 幂等兜底；
    `onRuleTreeCheck` 改用 `getCheckedKeys()`（取全部勾上的节点，含联动勾上的子节点，不含半选父节点）
  - **验证方式（不依赖浏览器）**：用 element-plus 真实的 `TreeStore` 直接跑 —— 复现旧写法「传 key 字符串数组 ⇒ 勾选数 0」，
    新写法「传节点对象数组 ⇒ 全部勾上」；再用**真实后端数据**跑三个工程：全选 14/14、取消 0、展开 14、收起 14，且阶段模板已剔除
  - 同批追加：**全部展开 / 全部收起**按钮（递归所有节点调 `Node.expand()` / `Node.collapse()`）
  - 前端 `npm run lint` 0 problem、`npm run build` EXIT=0
- 2026-12-03：**用户追加三点反馈，已实施**：
  1. 「已选 N 个节点」改为「已选 N 条规则」，且**只统计规则（判读模板）节点、不统计文件夹**
     ⇒ 新增 `countCheckedRules(keys)`（按节点 `type === 'TEMPLATE'` 过滤），计数与提示语都走它；
     「确定」按钮的禁用条件同步改为「没选到规则则禁用」（只勾空文件夹没有意义）
  2. 副标题**去掉「判读日期」**（判读日期属于执行结果侧信息，弹窗已不展示执行结果）
  3. 真实数据验证：工程「1」14 节点（3 文件夹 + 11 规则）全选 ⇒ 已选规则 **11**；
     只勾文件夹「基础信息判读」⇒ 勾中 8 个 key、已选规则 **7**（文件夹本身不计）；
     工程「测试工程」2 文件夹 + 1 规则全选 ⇒ 已选规则 **1**
  4. 前端 `npm run lint` 0 problem、`npm run build` EXIT=0
- 2026-12-03：**用户追加「确定后再弹同步确认框」，已实施**：
  - 弹窗：标题「提示」、内容「是否将此次规则配置同步到其他机型的数据」、按钮「取消 / 确认」在右下方
    （EP 的 `.el-message-box__btns` 是 `display:flex; justify-content:flex-end`，且渲染顺序 cancel → confirm ⇒ 位置与顺序天然符合）
  - 语义：**取消 = 仍然提交选择，只是不做同步**（用户 2026-12-03 拍板）⇒ catch 分支置 `syncToOtherTypes = false`
  - 回传结构新增 `syncToOtherTypes` 字段；`keys` / `generateReport` 不变
  - 前端 `npm run lint` 0 problem、`npm run build` EXIT=0
- 2026-12-03：**用户实测通过，任务闭环**（后端 `64599079` / 前端 `0d143a7` / docs 本批）：
  - 前端弹窗主体（左右两栏 + 复选树 + 四按钮工具条 + 生成报告开关 + 确定后同步确认框 + 计数口径 + 副标题）
    **已被并发提交带入 `d2d0f86`**，本任务另提 `0d143a7`（接口层 `api/template/ruleProject.js`）
  - 后端只读两端点权限放宽 + `RuleProjectRbacTest` 新用例
  - 看板：fix-34 从 §4.2 移入 §5 已闭合问题归档；§1 计数同步（待修 5→4、归档 28→29）
