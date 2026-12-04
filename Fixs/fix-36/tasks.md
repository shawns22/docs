# fix-36 任务清单：规则详情弹窗左栏改「机型 → 工程」两层树 + 右栏补图标 + 机型过滤

> 状态：🔨 **实施完成，待用户眼验**（D1~D6 已拍板；前端 1 文件 +192/−45；eslint 0 error / build EXIT=0；实库口径已用只读探针核对；**未提交**）

## §0 开工前基线

- 看板 §4.2 新增 fix-36 行，状态：立项（承接：前端）
- 编号说明：fix-35 已闭环（代码提交 `cd1e277`，仅剩眼验），本任务取 **fix-36**
- **唯一改动文件**：
  - 前端 `src/renderer/src/pages/task/TaskFileManagementPage.vue`
- **只读引用（不改）**：
  - `src/renderer/src/pages/template/rule-project/ruleProjectNodes.js`（`NODE_ICONS`）
  - `src/renderer/src/components/DpiIcon.vue`
  - `src/renderer/src/pages/template/RuleProjectWorkspace.vue`（机型→工程树参考实现）
- 禁区核对：Z1~Z7 **均不涉及**
- **并发核对**：✅ 通过 —— `TaskFileManagementPage.vue` 无在途写入者
  （fix-35 代码已提交 `cd1e277`、工作区干净；task-02.3 已闭环）
- 后端：**零改动** ⇒ 无需编译、无需非 admin 账号权限复测
- 立项动作：写 issue/analysis/spec/tasks + 看板行 + B2 开放问题行（代码零改动）
- 实施动作（2026-12-04，用户「执行把，代码编写完让我先验证」）：前端 **1 个文件**改完，**后端零改动**

## §1 流程 F1：决策拍板（硬前置）

| 步骤 | 内容 | → 期望 | 结果 |
|---|---|---|---|
| F1.1 | 拍板 D1 左栏机型节点列哪些 | 全部机型 / 只列有工程的 / 只列该数据对应的 | ✅ **只列该数据对应的那一个机型，且其下只列有工程的** |
| F1.2 | 拍板 D2 匹配字段 | `airCode` / `airName` / 双兜底 | ✅ **按机型编码 `airCode` 匹配** |
| F1.3 | 拍板 D3 匹配不到怎么降级 | 回退全部工程 / 空态不给选 | ✅ **空态不给选** |
| F1.4 | 拍板 D4 图标与三角还原度 | 完全照搬 / 只补节点图标 | ✅ **只补节点图标** |
| F1.5 | 拍板 D5 右栏图标范围 | 文件夹+模板 / 只模板 | ✅ **两类都加** |
| F1.6 | 拍板 D6 本次范围 | 只立项 / 立项后实施 | ✅ **只立项，代码零改动** |
| F1.7 | 回填 spec §3 / issue §3 | 决策点无 ⏳ | ✅ 完成 —— D1~D6 全部回填，D7~D10 标为实现侧判定 |

## §2 流程 F2：机型映射扩编码

| 步骤 | 内容 | → 期望 | 结果 |
|---|---|---|---|
| F2.1 | ✅ 完成 —— `loadAirplaneNames` 增加 `airplanesByCode`（`airCode → {id, airName}`），空编码不入表 | 编码可反查 `airId` | ✅ 完成 |
| F2.2 | ✅ 完成 —— `airCode` 为空的行不入 map | 空编码不误匹配 | ✅ 完成 |
| F2.3 | ✅ 完成 —— 旧 `airplaneNames`/`airplaneName()` 随左栏扁平列表一并移除（唯一消费点已消失） | 无残留引用 | ✅ 完成 |
| F2.4 | ✅ 完成 —— 新增 `airplaneLoadFailed`；成功取过不再重复请求，失败保留重试 | 空态可区分 | ✅ 完成 |

## §3 流程 F3：左栏改两层树

| 步骤 | 内容 | → 期望 | 结果 |
|---|---|---|---|
| F3.1 | ✅ 完成 —— 新增 computed `ruleModalProjectTree`：`AIRPLANE → PROJECT` 两层，`key` 用 `airplane-<airId>` / `project-<id>` | 结构与参考实现同构 | ✅ 完成 |
| F3.2 | ✅ 完成 —— 工程节点携带原始 project 对象（`project` 字段） | 点击能拿 `id` / `stageTemplateId` / `name` | ✅ 完成 |
| F3.3 | ✅ 完成 —— 左栏 `v-for` 列表 → `el-tree`；选中态改自管（`is-selected`），不用 EP 的 current 高亮 | 树渲染正确 | ✅ 完成 |
| F3.4 | ✅ 完成 —— `#default` 插槽 + `DpiIcon` + 节点名（`title` 带全名，机型节点附编码） | 机型/工程各带图标 | ✅ 完成 |
| F3.5 | ✅ 完成 —— `@node-click` 仅 PROJECT 切工程；⚠ EP 首参是 nodeData（已据此改正首版写法） | 不误切换、不清空勾选 | ✅ 完成 |
| F3.6 | ✅ 完成 —— 宽度 220→260px、机型节点名加粗、选中蓝底复刻；默认展开 = `default-expanded-keys` + watch 兜底 | 层级清晰、选中态与改版前一致 | ✅ 完成 |

## §4 流程 F4：机型过滤接入

| 步骤 | 内容 | → 期望 | 结果 |
|---|---|---|---|
| F4.1 | ✅ 完成 —— 按 `airCode === file.planeType` 反查 `airId`；`openRuleModal` 改为 `await loadAirplaneNames()` | 别的机型工程不出现 | ✅ 完成 |
| F4.2 | ✅ 完成 —— 预选在过滤后集合内匹配 | 命中则选中 + 展开 + 载右栏 | ✅ 完成 |
| F4.3 | ✅ 完成 —— 未命中不预选；右栏空态区分「未选工程 / 工程无节点」 | 不误选 | ✅ 完成 |
| F4.4 | ✅ 完成 —— 左栏四种空态 + 右栏两种空态 | 文案可分辨 | ✅ 完成 |

## §5 流程 F5：右栏补图标

| 步骤 | 内容 | → 期望 | 结果 |
|---|---|---|---|
| F5.1 | ✅ 完成 —— 右栏 `el-tree` 加 `#default` 插槽（FOLDER/TEMPLATE 各一图标） | 文件夹/模板各一图标 | ✅ 完成 |
| F5.2 | ✅ 完成 —— `show-checkbox` / `node-key` / `:props` / `@check` 一律不动 | 勾选行为零变化 | ✅ 完成 |
| F5.3 | ✅ 完成 —— `collectRuleNodes` / `countCheckedRules` / 全选 / 取消全选 / 展开收起 零改动 | 计数与批量操作照旧 | ✅ 完成 |
| F5.4 | ✅ 完成 —— `setCheckedNodes` 必须传**节点对象数组**的既有注释与实现保留 | 不踩 EP 坑 | ✅ 完成 |

## §6 流程 F6：验证与收口

| 步骤 | 内容 | → 期望 | 结果 |
|---|---|---|---|
| F6.1 | `npx eslint src/renderer/src/pages/task/TaskFileManagementPage.vue` | 0 problems | ✅ **0 problems**（EXIT=0） |
| F6.2 | `npm run build` | EXIT=0 | ✅ **EXIT=0**（16.14s） |
| F6.3 | 人工眼验 spec §6 的 10 项 | 全过 | ⬜ **待用户** |
| F6.4 | 重点验眼验 7（换机型）/ 眼验 9（降级空态） | 过滤与降级生效 | ⬜ **待用户** |
| F6.5 | 回归：确定回传结构、同步确认框、生成报告开关、弹窗缩放、数据列表其余功能 | 照旧 | ⬜ **待用户** |
| F6.6 | `git status` 核对范围 + 单任务单提交 + 文档回填 + 看板状态更新 | 铁律：看板与文档同批 | ⬜ **待用户发话后提交**（代码已改完，**未提交**） |

## §未完成/移交项

| 项 | 原因 | 移交给 | 看板编号 |
|---|---|---|---|
| **`icd:view` 与 `task:view` 的权限落差**（严格模式下弹窗失去选规则能力） | 用户拍板 D3「空态不给选」；本任务不实施后端权限改动 | 用户决策（候选解法见 spec §8） | **B2**（本次登记到 §4.3） |
| **机型名（`airName`）与副标题机型（`planeType` 编码）口径不同** | 需用户拍板是否统一 | 用户 | 待定 |
| F2~F6 的实施 | D6 拍板「本次只立项」 | 用户发话后开工 | 本任务 |

## §决策记录

| ID | 决策 | 备选 | 结果 |
|---|---|---|---|
| D1 | 左栏机型节点列哪些 | A 只列有工程的 / B 列全部机型 | **用户拍板 A + 追加约束** —— 限定为该数据对应的那一个机型 |
| D2 | 匹配字段 | A `airCode` / B `airName` / C 双兜底 | **用户拍板 A —— 按机型编码匹配** |
| D3 | 匹配不到怎么降级 | A 回退全部工程 / B 空态不给选 | **用户拍板 B —— 空态不给选** |
| D4 | 图标与三角还原度 | A 完全照搬规则列表树 / B 只补节点图标 | **用户拍板 B —— 只补节点图标** |
| D5 | 右栏图标范围 | A 文件夹+模板 / B 只模板 | **用户拍板 A —— 两类都加** |
| D6 | 本次范围 | A 只立项 / B 立项后实施 | **用户拍板 A —— 只立项，代码零改动** |

## §关键证据

- 弹窗模板 / 脚本 / 样式：`TaskFileManagementPage.vue:420-515` / `:682-696` / `:1177-1326` / `:1976-2084`
- 左栏现状（`v-for` 扁平列表 + 灰色机型名）：`:436-456`、`:699-700`
- 右栏现状（裸 `el-tree`，无插槽无图标）：`:468-477`
- 机型→工程树参考实现：`RuleProjectWorkspace.vue:117-142`
- 图标集中定义：`ruleProjectNodes.js:15-25`（`AIRPLANE`/`PROJECT`/`FOLDER`/`TEMPLATE`）
- 图标渲染组件：`components/DpiIcon.vue`（`--tree-node-icon-size`，`utils/compactRasterIcon.js`）
- 树节点插槽写法参考：`RuleProjectTree.vue:428-450`
- **`plane_type ≡ air_code` 链路**：`ClickHouseFlightDataCatalogAdapter.java:42-58` →
  `FlightDataRegistrationResolver.java:59,68`（`findVersionIdByAirCodeAndRuleName(planeType, ruleName)`）→
  `AirPlane.java`（`airCode`/`airName`）→ `AirPlaneController.java:41-52`（`icd:view`，返回完整 `AirPlane`）
- 数据行机型字段来源：`TaskFileClickHouseMapper.xml:12,25-30`（ClickHouse `DATA_INFO.plane_type`）
- 并发证据：前端 HEAD `cd1e277`（fix-35 已提交）、工作区干净、task-02.3 已闭环

## §实施记录

- 2026-12-04：**立项**。用户提出需求「优化这个界面：左侧列表改树结构（顶层机型、下层工程）+ 补同款图标；
  右侧树也补图标；立项新的 fix 任务」，并追加约束「一个数据只能对应一个机型，所以也只能显示这个数据对应机型下的工程」。
  - 读码核对：弹窗是 fix-34 改造后的内联 `el-dialog`；左栏是 `v-for` 扁平列表、右栏是**无插槽无图标**的裸 `el-tree`
  - 找到「规则列表的树结构」参考实现：`RuleProjectWorkspace.vue:126-142`（`AIRPLANE → PROJECT`）+ `RuleProjectTree.vue:428-450`（插槽）+ `ruleProjectNodes.js:15-25`（`NODE_ICONS`）
  - 核实机型过滤可行：**`DATA_INFO.plane_type ≡ air_plane.air_code`**（后端逐段链路核实）⇒ 零新增接口即可按编码反查 `airId`
  - 发现 `GET /icd/airplane/list` 需 `icd:view`、而 fix-34 只给 `GET /rule-projects` 放开了 `task:view`
    ⇒ 严格模式下对普通账号不可用 ⇒ **登记为看板 §4.3 开放问题 B2**（不在本任务实施）
  - D1~D6 用户拍板（D6 = 只立项）⇒ 写 issue/analysis/spec/tasks + 看板行，**代码零改动**
- 2026-12-04：**实施**。用户指示「执行把，代码编写完让我先验证」⇒ F2~F5 一次做完，**F6 眼验留给用户**。
  - 改动范围：**前端 1 个文件** `src/renderer/src/pages/task/TaskFileManagementPage.vue`（+192 / −45），**后端零改动**
  - 实施中**自查发现并修正的两个坑**：
    ① EP 的 `node-click` 首参是 **nodeData**（`props.node.data`），不是 node 实例 —— 首版写成 `node.data` 会取到 `undefined`
    ② 机型节点默认展开不能只靠 `default-expanded-keys`：数据异步到达时节点是**后创建**的，
       该键在节点构造期可能还没进 `store.defaultExpandedKeys` ⇒ 补一条 `watch(ruleModalProjectTree)` 兜底展开
  - 实施中**主动调整的两处**：① 选中态不用 EP 的 `highlight-current`（点机型节点会把工程节点高亮顶掉），
    改自管 `.is-selected`；② `openRuleModal` 里 `void loadAirplaneNames()` 改 `await`，
    否则过滤与预选会在机型表到位前跑空
  - **实库口径核对（只读）**：DM8 JDBC 探针 + ClickHouse HTTP ⇒
    `air_plane`：`id=1001, air_code='机型1', air_name='机型1'`；`DATA_INFO.plane_type` distinct = **`机型1`**（编码匹配成立）；
    `fp_rule_project` 在用 6 条且 `air_id` 全为 `1001` ⇒ 左栏机型节点下的工程 = 截图里的那 6 条
  - **验证**：`npx eslint` 单文件 **0 problems**；`npm run build` **EXIT=0**（16.14s）
  - **提交**：前端 `fd0f37d`（1 file，+208/−46）—— 用户 2026-12-04 指示「检查一下未提交的提交，推送」
  - ⚠ 提交时前端 HEAD 已被一次 `Merge remote-tracking branch 'origin/main'`（`3125f21`）推进，
    该合并也改了本文件（`onPreview` 重写 + 新增 `getTaskDetailAPI`/`checkPermi`/`openReport` 等）——
    已核对**合并内容在工作区完整保留**，本次改动是叠加在其上，未覆盖合并成果
