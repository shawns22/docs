# fix-38 任务清单：新建节点落末尾 + 节点手柄改形 + 拖拽排序落库

> 状态：🔨 **实施完成，待用户眼验**（D1~D4 已拍板；后端 `0b464915`（21 files +885/−41，含 DDL）/ 前端 `e6c3278`（3 files +498/−6）；后端 89 单测全绿、前端 eslint 0 problems；**未推送**）
> 配套：[issue.md](./issue.md) | [spec.md](./spec.md)

## §0 开工前基线

- 看板 §4.2 新增 fix-38 行，状态：立项（承接：前端 + 后端 + DB）
- 编号说明：fix-36（`fd0f37d`）、fix-37（`4e1dd89` / `441c6c40`）已提交，本任务取 **fix-38**
- **新增（后端）**：
  - `sql/rule-tree-sort-order-dm.sql`
  - `flight-platform-app/.../business/ruleproject/controller/request/RuleTreePlacementReq.java`
  - `flight-platform-app/.../business/ruleproject/controller/request/RuleProjectSortOrderReq.java`
  - `flight-platform-app/src/test/java/.../business/ruleproject/RuleProjectRepositionTest.java`
- **新增（前端）**：
  - `src/renderer/src/pages/template/rule-project/ReorderConfirmDialog.vue`
- **改动（前端）**：`RuleProjectTree.vue`、`RuleProjectWorkspace.vue`
- **改动（后端）**：3 个实体、3 个 mapper XML、2 个 repository(+impl)、2 个 service(+impl)、1 个 controller
- 禁区核对：Z1~Z7 **均不涉及**（Z5 特别核对：**零新增错误码** ⇒ 不动 `error-codes.md` 台账）
- 并发核对：✅ 通过 —— 本任务文件无在途写入者（最近提交 `67885c3f` / `16ce7f79` / `ad90899` 均不涉及）
- 立项动作：写 issue/analysis/spec/tasks + 看板行（代码零改动）

## §1 流程 F1：决策拍板（硬前置）

| 步骤 | 内容 | → 期望 | 结果 |
|---|---|---|---|
| F1.1 | 拍板 D1 拖拽语义 | 同级换位 / 只同级 / 跨父级落末尾 | ✅ **同级换位 + 可移入子级**（EP 三种落点全用） |
| F1.2 | 拍板 D2 可拖范围 | 工程+文件夹+模板 / 含机型 / 仅文件夹+模板 | ✅ **工程+文件夹+模板可拖，机型不可拖**（工程不跨机型） |
| F1.3 | 拍板 D3 落位口径 | 统一排序空间 / 保留分组 | ✅ **统一排序空间，一律追加最末尾** |
| F1.4 | 拍板 D4 确认交互 | 弹框+不再提示 / 每次都弹 / 不弹 | ✅ **弹确认框 + 「下次不再提示」勾选** |
| F1.5 | 回填 spec §3 / issue §3 | 决策点无 ⏳ | ✅ 完成 —— D1~D4 用户拍板，D5~D9 标为实现侧判定 |

## §2 流程 F2：DDL + 实体 + Mapper

| 步骤 | 内容 | → 期望 | 结果 |
|---|---|---|---|
| F2.1 | 写 `sql/rule-tree-sort-order-dm.sql`（3 表 ADD SORT_ORDER + 回填 + 阶段模板沉底） | 脚本可执行 | ✅ 完成 |
| F2.2 | 在 dev 库（`localhost:5237`）执行 DDL + 回填 | 3 列存在 | ✅ 完成 —— 10 条语句全 OK（ALTER ×3 / COMMENT ×3 / MERGE ×2 / 阶段模板 UPDATE ×1） |
| F2.3 | **回填前后树顺序快照比对** | 逐条一致 | ✅ **36 行节点逐条一致**（回填未打乱既有观感） |
| F2.4 | 3 个实体加 `sortOrder` | 编译过 | ✅ 完成 |
| F2.5 | 3 个 mapper XML：查询带 `sort_order` + 新 ORDER BY；insert/update 带列 | 与 spec §4.2 一致 | ✅ 完成 |
| F2.6 | 新增单行排序更新 + 「组内 max+1」查询方法（folder / template / project 各 2 个） | 方法齐 | ✅ 完成（mapper ×3 + repository ×2 + impl ×2） |

## §3 流程 F3：后端排序与落位

| 步骤 | 内容 | → 期望 | 结果 |
|---|---|---|---|
| F3.1 | `tree()` 合并文件夹与模板进同一组并按 `sort_order` 归并（相同则文件夹在前） | 与回填口径一致 | ✅ 完成 |
| F3.2 | `listProjects` 按 `sort_order` 排序 | 机型内工程顺序稳定 | ✅ 完成 |
| F3.3 | 新建文件夹 / 模板 / 工程 ⇒ `sort_order` = 组内 max+1 | 落在末尾 | ✅ 完成（模板在 `TemplateRepositoryImpl.saveTemplate` 统一赋值 ⇒ 覆盖新建/复制/导入全部路径；阶段模板沉底） |
| F3.4 | 新增 `PUT /rule-projects/{projectId}/tree/placement`（`template:edit`） | 端点可调 | ✅ 完成 |
| F3.5 | 落位服务：锁工程 → 校验归属/防环/重名 → 取组 → 插位 → 写父级与全组 `sort_order` | 单事务 | ✅ 完成 |
| F3.6 | 新增 `PUT /rule-projects/sort-order`（机型下工程排序） | 端点可调 | ✅ 完成 |
| F3.7 | **零新增错误码**（复用 `FOLDER_NOT_FOUND` / `FOLDER_CYCLE` / `DUPLICATE_FOLDER_NAME` / `PROJECT_NOT_FOUND` / `TEMPLATE_NOT_FOUND` / `INVALID_REQUEST`） | Z5 不受影响 | ✅ 完成 —— 模板相关失败用 `TemplateException`（`TEMPLATE_NOT_FOUND` / `INVALID_REQUEST`），不新增码 |
| F3.8 | 新增 `RuleProjectRepositionTest`（6 用例，见 spec §4.4） | 全绿 | ✅ **12 用例全绿**（比 spec 多 6 个：跨工程容器、越界夹取、组内其余成员顺延等） |
| F3.9 | `mvn -o -pl flight-platform-app -am compile` + `mvn test` | EXIT=0 / 全绿 | ✅ **BUILD SUCCESS / 89 run 0 failures 0 errors 1 skipped**（基线 77 + 新增 12） |

## §4 流程 F4：前端手柄 + 拖拽 + 确认弹窗

| 步骤 | 内容 | → 期望 | 结果 |
|---|---|---|---|
| F4.1 | 「···」→ inline SVG 三条细线（1.2px 描边） | 视觉一致 | ✅ 完成 |
| F4.2 | `el-tree` 开 `draggable` / `allow-drag` / `allow-drop` | 落点可用 | ✅ 完成 |
| F4.3 | `allow-drop` 按 spec §5.3 矩阵判定（PROJECT 同机型换位 / FOLDER、TEMPLATE 同工程内可并列可移入 / TEMPLATE 不能成为 TEMPLATE 子节点 / 机型全拒） | 非法落点被拒 | ✅ 完成 |
| F4.4 | **自绘落点指示**：`is-drop-before`（上缘线 + ▼）/ `is-drop-after`（下缘线 + ▲）/ `is-drop-inner`（整行浅底 + 左竖条 + 右移 2px） | 三态可分辨 | ✅ 完成 |
| F4.5 | 落点出现动画 `dropLineIn` 180ms `cubic-bezier(.16,1,.3,1)`；inner 高亮过渡 140ms | 吸附感 | ✅ 完成（用 `animation` 而非 `transition` —— class 反复增删时 animation 每次都会重播） |
| F4.6 | **自绘拖拽影像**（`setDragImage` 胶囊：图标 + 名称） | 跟随光标干净 | ✅ 完成（try/catch 兜底，失败沿用浏览器默认影像） |
| F4.7 | `@node-drop` 计算容器 + 落位序号 → `emit('reorder')`（雪花 id 全程字符串） | 序号正确 | ✅ 完成（直接读 EP 改写后的源数组 ⇒ 序号即最终位次） |
| F4.8 | 新增 `ReorderConfirmDialog.vue`（含「下次不再提示」勾选） | 弹窗可用 | ✅ 完成 |
| F4.9 | 工作区：调后端端点 + **确认/取消都重拉树** + 落位后短暂高亮 | 树与库一致 | ✅ 完成 |
| F4.10 | `localStorage['ruleTreeSkipReorderConfirm']` 读写 | 免确认生效 | ✅ 完成 |
| F4.11 | 判读工作区（`task-results`）不出现手柄、不可拖 | 隔离干净 | ✅ 完成（`canDrag = canEdit && !taskResults`；`hasMenu()` 原本就 return false） |
| F4.12 | `npx eslint` 改动文件 0 problems | 0 error | ✅ **0 problems**（`npm run build` 按用户要求暂缓） |

## §5 流程 F5：验证与收口

| 步骤 | 内容 | → 期望 | 结果 |
|---|---|---|---|
| F5.1 | 后端 compile + 全量单测 | EXIT=0 / 全绿 | ✅ **BUILD SUCCESS / 89 run 0 failures 0 errors 1 skipped** |
| F5.2 | 前端 lint（build 按用户要求暂缓） | 0 error | ✅ eslint **0 problems**；`npm run build` ⬜ 待跑 |
| F5.3 | 实库核验：DDL / 回填 / 回填前后顺序比对 | 见 spec §6.2 | ✅ DDL 已执行；**回填前后 36 行逐条一致**；每组 `sort_order` 连续 1..N；新建落末尾与落位端点 ⬜ 待实跑 |
| F5.4 | 权限复测：`template:edit` 账号 200、无权限 403（两个新端点） | 200 / 403 | ⬜ **待用户**（需重启后端） |
| F5.5 | 人工眼验 spec §6.4 的 15 项 | 全过 | ⬜ **待用户** |
| F5.6 | `git status` 核对范围 + 双仓单任务单提交 + 文档回填 + 看板状态更新 | 铁律：看板与文档同批 | ✅ 后端 `0b464915`（21 files +885/−41）/ 前端 `e6c3278`（3 files +498/−6）；只 add 自己的路径，未带入他人改动；文档本批 |

## §未完成/移交项

| 项 | 原因 | 移交给 | 看板编号 |
|---|---|---|---|
| 「下次不再提示」的恢复入口 | 本任务只做勾选；恢复 = 清 `localStorage['ruleTreeSkipReorderConfirm']` | 将来任务（可加设置项） | 待定 |
| 存量 `fp_template.project_id IS NULL` 的模板不进任何工程树 | 存量数据问题（fix-32 已记录同类），本任务不扩范围 | 将来任务 | 待定 |
| 工程跨机型拖拽 | D2 明确不做（与「切换机型和 ICD」菜单重叠） | 不做 | — |

## §决策记录

| ID | 决策 | 备选 | 结果 |
|---|---|---|---|
| D1 | 拖拽语义 | A 同级换位+移入子级 / B 只同级 / C 跨父级落末尾 | **用户拍板 A** |
| D2 | 可拖范围 | A 工程+文件夹+模板 / B 含机型 / C 仅文件夹+模板 | **用户拍板 A** |
| D3 | 落位口径 | A 统一排序空间 / B 保留分组 | **用户拍板 A** |
| D4 | 确认交互 | A 弹框+不再提示 / B 每次都弹 / C 不弹 | **用户拍板 A** |
| D5 | 「不再提示」存储 | localStorage / 后端偏好 | **实现侧判定 —— localStorage** |
| D6 | 新端点权限 | `template:edit` / 其它 | **实现侧判定 —— `template:edit`** |
| D7 | 落位实现 | 一次事务 / 拆两次调用 | **实现侧判定 —— 一次事务** |
| D8 | 排序写库 | 单行循环 / CASE WHEN 批量 | **实现侧判定 —— 单行循环** |
| D9 | 阶段模板排序 | 排除 / 大值沉底 | **实现侧判定 —— 大值沉底** |
| D10 | 落点规则细化（用户 2026-12-04 补充） | — | **project 只在机型行内换位；folder 同工程内可并列可移入；template 可到同 project 下 / 任意 folder 下 / 并列，但**不能成为其他 template 的子节点** ⇒ 固化为 spec §5.3 落点矩阵** |

## §关键证据

**后端**

- 文件夹排序 SQL：`mapper/ruleproject/RuleFolderMapper.xml:45-49`（`order by name, folder_id`）
- 模板树排序 SQL：`mapper/template/TemplateMapper.xml:11-20`（`order by t.template_name, t.template_id`）
- 工程排序 SQL：`mapper/ruleproject/RuleProjectMapper.xml:46-52`（`order by p.name, p.project_id`）
- 树两段拼接：`RuleProjectServiceImpl.tree():242-269`
- 三表无顺序列：只读探针 `user_tab_columns`（FP_RULE_FOLDER 9 列 / FP_RULE_PROJECT 13 列 / FP_TEMPLATE 22 列）
- 防环实现：`RuleProjectServiceImpl.updateFolder():364-381`（`FOLDER_CYCLE`）
- 同级重名：`RuleProjectServiceImpl.hasDuplicateSiblingName():400-404`（`DUPLICATE_FOLDER_NAME`）
- 模板「只能在所属工程内移动」：`TemplateServiceImpl.moveTemplate():44-57`
- `RuleProjectServiceImpl` **已注入 `TemplateRepository`** ⇒ 落位逻辑可放在 ruleproject 域，不必跨域改 template 域
- 阶段模板被前端过滤：`RuleProjectWorkspace.vue:187`（`mapNodes`）

**前端**

- 「···」唯一出处：`RuleProjectTree.vue:5,451`（`MoreFilled`）
- `RuleProjectTree.vue` 被两处复用：`RuleProjectWorkspace.vue:938`（正常）、
  `TaskJudgementWorkspace.vue:208`（`task-results` ⇒ `hasMenu()` 首行返回 false）
- EP 原生拖拽：`node_modules/element-plus/es/components/tree/src/model/useDragNode.mjs:36-110`
  （`draggable` / `allowDrop(drag, drop, 'prev'\|'inner'\|'next')` / `node-drop` 的
  `dropType` ∈ `before\|after\|inner` / 落点指示线）
- **EP 行内落点分区由 `allow-drop` 返回值反推**（`useDragNode.mjs:65-72`）：
  prev+inner+next ⇒ 25%/50%/25%；prev+next（无 inner）⇒ 45%/10% 死区/45%；
  仅 inner ⇒ 整行；全拒 ⇒ 整行不可落 ⇒ **用户给的落点规则可一比一映射**
- **EP 自带落点指示不可用**：① 单条 1px 纯色线，before/after 方向无法区分；
  ② `inner` 默认高亮作用在 `.el-tree-node__label`，而自定义 `#default` slot
  （`tree-node-content.mjs` 里 label 只是默认 slot 兜底）**没有该元素** ⇒ 默认高亮失效；
  ③ 指示线是单元素复用（`style.top`/`style.left` 覆盖）⇒ transition 无法重播
  ⇒ **落点指示与拖拽影像必须自绘**
- EP 会就地改写源数据：`model/node.mjs:163-195`（`insertChild` / `removeChild` 动的是 `data.children`）
  ⇒ **确认与取消都要重拉树**
- EP 已内建的安全网：`useDragNode.mjs:52-59` —— 落点是自己 / 祖先 / 子孙时自动置为不可落
- EP 把 `dragState` 暴露在组件实例上（`tree.vue` setup 返回 `dragState`），
  且在 `node-drag-over` emit **之前**写入 `dropType`（`useDragNode.mjs:83-84`）
  ⇒ 落点类型可从 `treeRef.value.dragState.dropType` 读到
- 「移动到…」既有能力：`MoveNodeDialog.vue` + `PUT /rule-projects/{id}/folders`
  + `PATCH /templates/{id}/folder`（**只改父级、不改顺序** ⇒ 需新端点）
- localStorage 偏好先例：`useDrawingSettings.js:132`、`perspectiveStore.js:48`、`TreePanel.vue:99`

**数据库（只读探针实测，`localhost:5237`）**

- `FLIGHT.FP_RULE_FOLDER` 7 行、`FLIGHT.FP_TEMPLATE` 33 行、`FLIGHT.FP_RULE_PROJECT` 7 行
- 「新建落不到末尾」实证：project 386727481895292928 下 `测试`（create_at 12-04 14:09，最新）
  按名字排第一 ⇒ 与用户反馈一致
- 存量异常：部分 judgement 模板 `project_id IS NULL` ⇒ 本来就不进任何工程树（不在本任务范围）

## §实施记录

- 2026-12-04：**立项**。用户提出「新的fix任务：①创建工程、文件夹、模板节点在左边树的落位不是当前父级节点内部的最末尾，这个要修复；②每个节点右边的三个小圆点改为三条细短线，鼠标选中节点可以拖拽移动位置；拖拽到新位置后弹窗提示确认，并且有下次不再提示的勾选按钮」，附「···」配图。
  - 读码定位：落位问题**完全在后端**（三处 `ORDER BY` 按名字 + 树装配两段拼接）；前端零处有「插到末尾」逻辑
  - 摸清 EP 能力：`el-tree` 原生 `draggable` / `allow-drop` / `@node-drop` + 落点指示线 ⇒ **无需手写 HTML5 DnD**
  - 关键发现：① EP 的拖拽会**就地改写源数组** ⇒ 确认与取消**都**要重拉树；
    ② 三张表**都没有顺序列** ⇒ 需求 2 必须加列（沿用全仓既有 `sort_order` 命名）；
    ③ 「···」全仓只一处，判读工作区走 `task-results` 模式本就不显示 ⇒ 改动面收敛到 1 个组件
  - D1~D4 用户拍板（D1 = EP 三种落点全用 / D2 = 机型不可拖且工程不跨机型 / D3 = 统一排序空间 / D4 = 弹框+不再提示）
  - 错误码策略：**零新增**（复用既有 `FOLDER_NOT_FOUND` / `FOLDER_CYCLE` / `DUPLICATE_FOLDER_NAME` /
    `PROJECT_NOT_FOUND` / `TEMPLATE_NOT_FOUND` / `INVALID_REQUEST`）⇒ 不触碰 Z5 台账
  - 写 issue/analysis/spec/tasks + 看板行，**代码零改动**

- 2026-12-04：**实施**。F2~F5.3 一次做完，**F5.4 权限复测、F5.5 眼验、前端 build 留给用户**。
  - **后端 `0b464915`**（21 files，+885/−41）
    - DDL `sql/rule-tree-sort-order-dm.sql`（新）：3 表加 `SORT_ORDER` + 回填复刻旧显示顺序 + 阶段模板沉底；
      **已在 dev 库（`localhost:5237`）执行**，回填前后 **36 行节点顺序逐条一致**，每组 `sort_order` 连续 1..N
    - `tree()` 重写：文件夹与模板**合并进同一排序空间**按 `sort_order` 归并（相同则文件夹在前）
    - 新建工程 / 文件夹 / 模板：`sort_order` = 所在组 max+1 ⇒ **落在末尾**
      （模板在 `TemplateRepositoryImpl.saveTemplate` 统一赋值，覆盖新建 / 复制 / 导入全部路径）
    - 新增 `PUT /rule-projects/{id}/tree/placement`（一次事务完成「改父级 + 改全组顺序」）
      与 `PUT /rule-projects/sort-order`（机型内工程排序），均 `template:edit`
    - **顺带修复既有 bug**：`hasDuplicateSiblingName` 原拿「兄弟目录 id」与「**工程 id**」比较
      ⇒ 目录改名成原名被误判为同级重名；改为正确地「排除自身」
    - 验证：compile BUILD SUCCESS；全量单测 **89 run / 0 failures / 0 errors / 1 skipped**
      （新增 `RuleProjectRepositionTest` 12 用例）
  - **前端 `e6c3278`**（3 files，+498/−6）
    - 「···」→ 三条细短线；el-tree 开 `draggable` + `allow-drag`/`allow-drop`（spec §5.3 落点矩阵）
    - **自绘落点指示**（EP 默认的 1px 线分不出 before/after，且 inner 默认样式作用在自定义 slot
      下不存在的 `.el-tree-node__label` 上 ⇒ 默认高亮失效）；**自绘拖拽影像**（图标 + 名称胶囊）
    - 新增 `ReorderConfirmDialog.vue`（含「下次不再提示」勾选，localStorage）
    - 落位后端调用 + **确认 / 取消都重拉树**（EP 拖拽会就地改写本地数组）+ 落位后短暂高亮 1.2s
    - 验证：改动文件 eslint **0 problems**（`npm run build` 按用户要求暂缓）
  - **未推送**（github.com 本机不可达，用户自行推送）
