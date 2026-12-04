# task-02.4 调研分析：数据列表「执行」按钮 —— 依据规则详情里选的工程 + 规则去执行

> ## 📌 2026-12-04 决策拍板后的语义修订（用户澄清 D2 时给出）
>
> 用户对 D2 的答复**重定义了「规则详情」的语义**，不是从选项里挑一个。修订要点：
>
> 1. **规则详情列 = 显示「已选的工程名」**；点击 = **查看**已选的工程及其内部规则配置。
> 2. **其次才是「切换工程 + 配置内部规则」** ⇒ 弹窗需要**查看 / 配置两种模式**。
> 3. **任何数据都可以查看**（去掉入口的两道闸门）。
> 4. **一个数据入库后，显示在 UI 时自动根据机型及其他配置关联工程与规则配置**
>    ⇒ 存在一条「数据 → 工程 + 规则」的**自动关联**链路（目前不存在，见 §3.4）。
> 5. **「修改配置后提示是否应用到其他同机型的数据」** ⇒ 配置是**每份数据一份**，
>    改了才要问要不要同步给同机型的其他数据（fix-34 那个确认框的由来）。
> 6. **判读中的可以点开查看，但不能修改**（有任务在跑）；
>    **未判读 / 已判读的可以查看以及修改**。

> 调研日期：2026-12-04 ｜ 状态：**仅调研分析**（未写 spec/tasks、未在看板加行、未动代码）
> 代码基线：前端 `cd1e277`（fix-35）+ **fix-36 在途未提交改动**（见 §9 并发）／后端 `457dc701`
> 全部结论来自实际读码 + 实库只读 JDBC 探针。关键出处见文末「§9 关键证据」。

---

## 0. 需求澄清（2026-12-04 用户澄清）

> 这个规则列表的执行按钮 —— 更正：是**数据列表**的执行按钮。
> 点击这个执行按钮后，会**根据这个规则详情的选择的工程，以及选择的判读规则去运行**。
> 现在这个规则详情里选择的工程以及选择的规则**没有保存下来**，**也不能切换**。

⇒ 目标 = 数据列表行内 ▶ 执行按钮：读该行在「规则详情」弹窗里选定的**工程**与**判读规则**，据此发起执行。

**截图识别**（先做的排除）：截图是 Element Plus 的 `VideoPlay`（蓝色圆环 + 蓝色播放三角）。
把 EP 的 `VideoPlay` SVG 路径拆开验证：

```
M512 64a448 448 0 1 1 0 896 448 448 0 0 1 0-896   ← 外圆 r=448
m0 832a384 384 0 0 0 0-768 384 384 0 0 0 0 768     ← 内圆 r=384（反向 ⇒ 镂空成圆环）
m-48-247.616L668.608 512 464 375.616z              ← 内部实心播放三角
```

全仓 grep `VideoPlay` ⇒ **只有一处**：`TaskFileManagementPage.vue:347` ⇒ 确认就是**数据列表操作列最左的 ▶ 执行**。

---

## 1. 现状：三个断点

### 断点 A：选择没保存（`ruleScope` 是死数据）

```js
// TaskFileManagementPage.vue:737-738
// 弹窗确定后的选择（fix-34 D1：只回传，暂不提交）
const ruleScope = ref(null)
```

| 事实 | 证据 |
|---|---|
| 全文件里 `ruleScope` 只有**两处**：声明（`:738`）+ 赋值（`:1444`） | grep `ruleScope` |
| **零处读取** ⇒ 存下来就没人用 | 同上 |
| 它是**页面级单值**，不是按行存的 | `ref(null)`，不是 `Map<dataId, …>` |
| 每次打开弹窗**无条件清空**选择 | `openRuleModal` `:1462-1467`：`projectId / tree / treeError / checkedKeys / selectedRuleCount / generateReport` 全归零 |

⇒ 三个直接后果：

1. **关掉弹窗再打开，选择全丢**（每次都从零开始）；
2. **给行 A 选完，再给行 B 选 ⇒ A 的选择被覆盖**（单值 ref）；
3. **切页 / 10 秒轮询后没有任何痕迹**（既不落库也不进 store）。

⇒ 与新语义对照：用户要的是「**每份数据一份配置、可查看可修改**」⇒ 需要**按 dataId 存**（D1=B ⇒ localStorage）。

### 断点 B：不能切换 / 不能查看 / 不能自动关联

| 层面 | 现状 | 用户要的是 |
|---|---|---|
| 行与行之间 | 无从切换（断点 A 第 2 条） | 每份数据各存各的，互不覆盖 |
| 弹窗内 | **只有一种模式**（选工程 + 勾规则），打开即清空 | **查看模式**（看已选的工程与规则）与**配置模式**（切换/勾选）分离 |
| 已配置的可视化 | **没有** —— 规则详情列显示的工程名是**运行时反查**的「上次判读用的工程」，不是配置 | 显示**已选/已关联**的工程名 |
| 自动关联 | **不存在** —— 数据行没有任何「关联到哪个工程」的字段 | 入库后按**机型 + 其他配置**自动关联 |

### 断点 C：执行没落地

```js
// TaskFileManagementPage.vue:1479-1482
// fix-27：执行入口，本期只留按钮不做功能
function onExecute(row) {
  ElMessage.info(`执行：预留入口，本期不实现（${display(row.dataName)}）`)
}
```

⇒ 要让它真跑起来，还差三块（详见 §3、§4）：**规则选择的落地**、**规则范围的表达**、**数据行 → 飞参数据的映射**。

### ⚠ 断点 D（前置阻塞，fix-34 声称做了但实际没做）

fix-34 的 spec §9.3 写着：

> | 打开弹窗的前置条件 | 去掉「未判读就没有规则详情」的拦截 | 弹窗不再展示执行结果 ⇒ 未判读的文件同样可选规则 |

**但代码里这个拦截至今仍在**：

```html
<!-- TaskFileManagementPage.vue:326-332 -->
<el-button
  v-if="row.ruleProjectName"           ← ① 没判读过的行 ruleProjectName 为 null ⇒ 按钮根本不渲染
  ...
  :disabled="row.judgeStatus !== 'judged'"   ← ② 判读中 / 未判读 ⇒ 按钮禁用
  @click.stop="openRuleModal(row)"
>
```

`git log -S` 追到该属性由 `552853a`（task-01.3）引入，**至今未删**。

⇒ **未判读的数据行没有「规则详情」入口** ⇒ 用户没法为它选规则 ⇒ 执行按钮无从谈起。
⇒ 而「执行」的典型场景恰恰是「这批数据还没判读，要先配规则再跑」。
⇒ **本任务必须先解掉 D（放开入口条件），否则整个功能只有「已判读过的数据」能走通。**

---

## 2. 已有可复用的底座（不用重造）

| 能力 | 位置 | 说明 |
|---|---|---|
| 规则选择弹窗（工程 + 规则 + 生成报告 + 同步开关） | fix-34 `TaskFileManagementPage.vue` | **数据已经齐了**：工程、勾选的规则 keys、生成报告开关、同步到其他机型开关 |
| 弹窗左栏按机型过滤 | fix-36（在途） | `ruleModalProjectTree` —— 一个数据只对应一个机型，只列该机型下的工程 |
| 判读提交链路（批量） | `POST /judgement-task-submissions` | **自带幂等**（`Idempotency-Key`）、返回 `Receipt{taskId, taskCount}`、scope 表达「工程/文件夹」 |
| 提交链路展开粒度 | `TaskSubmissionService:162-171` | **一个模板 ⇒ 一个判读任务**，天然是模板粒度 |
| 提交前的准备校验 | `TaskSubmissionService:232-245` | `prepareJudgementSnapshot` + 模板未就绪时抛 `PreparationBlocked` |

---

## 3. 三个关键可行性发现（都是好消息）

### 3.1 数据行 → 飞参数据的映射**已经存在**，不用新表新接口

提交接口要 `flightDataId`（**Long**），而数据列表的行只有 ClickHouse `DATA_INFO.data_id`（**String**）—— 两套 id。

**实库实测（只读探针）**：

```
达梦  fp_flight_data:  flight_data_id=384184474503483392  EXTERNAL_DATA_ID=b0c1d2e3-f4a5-6789-abcd-ef0123456789
接口  GET /task-files/page 返回:  dataId = b0c1d2e3-f4a5-6789-abcd-ef0123456789
                                       ↑ 完全相等
```

⇒ **映射键 = `DATA_INFO.data_id` ≡ `fp_flight_data.EXTERNAL_DATA_ID`**。

而且**反查方法代码里已经有了**：

```java
// FlightDataRegistrationMapper.java:22
List<ExistingFlightDataRegistration> selectByExternalDataId(@Param("externalDataId") String externalDataId);
// XML：SELECT flight_data_id, status FROM fp_flight_data WHERE external_data_id = #{externalDataId}
```

⇒ 后端只要给 `/task-files/page` 的 item **补一个 `flightDataId` 字段**（按 external_data_id 批量反查 `fp_flight_data`），
执行链路就有了 flightDataId。**不需要新表、不需要新接口、不需要前端再查一次。**
（现 mapper 是单条查；`/task-files/page` 是全表聚合 ⇒ 需要一个批量版本，或对 `fp_flight_data` 全表建 external_data_id → id 的 Map。实库该表当前 1 行。）

### 3.2 提交链路的展开粒度天然就是「模板」

`TaskSubmissionService`：

| scope | 展开成什么 |
|---|---|
| `PROJECT` | `templates.listProjectRootJudgementTemplates(projectId)` —— 工程根下的判读模板 |
| `FOLDER` | `templates.listByFolder(folderId)` —— 该文件夹下的判读模板 |

每个候选模板 ⇒ 一个 `PreparedTask` ⇒ 一个判读任务；`Item{order, projectId, folderId, templateId, templateName, …}`。

⇒ **「按勾选的若干条规则执行」不需要新机制，只要 scope 能表达「模板集合」**。
且 `Template` 实体**自带 `projectId` 与 `folderId`**（`Template.java:22-23`）⇒ TEMPLATE scope 不必额外带工程。

### 3.3 ⚠ 自动关联有两个硬约束（实库实测）

**约束一：一个机型下有多个工程 ⇒ 「按机型自动关联」有歧义。**

```
fp_rule_project（is_deleted=0）：
  id=385775590755536896  测试工程    air_id=1001  icd_version_id=1002
  id=386456230039654400  导入工程    air_id=1001  icd_version_id=1002
  id=386721125884760064  测试2       air_id=1001  icd_version_id=1002
  id=386727481895292928  1           air_id=1001  icd_version_id=1002
  id=386811468890247168  3           air_id=1001  icd_version_id=1002
  id=387122612804784128  测试工程3   air_id=1001  icd_version_id=1002
air_plane：id=1001  air_code=机型1  （只有这一个机型）
⇒ 机型1 下 6 个工程，且 icd_version_id 全是 1002
⇒ 按「机型」或「机型 + ICD 版本」过滤**都不唯一**
```

**约束二：实库没有任何「数据 → 规则工程」的关联表。**

`FP_*` 表清单里与模板侧相关的只有 `FP_RULE_PROJECT` / `FP_RULE_FOLDER` / `FP_PROJECT_FOLDER` / `FP_TEMPLATE` /
`FP_TEMPLATE_LOGIC_NODE` / `FP_TASK_SUBMISSION` 等 —— **全是模板结构，没有绑定到数据文件的配置表**。

⇒ 两条推论：
- **自动关联必须是「运行时算出来」的**（按数据行的 `planeType` + 机型下的工程集合），不是查表；
- **配置的持久化位置要么新建表（后端 + 数据变更），要么放前端** ⇒ **D1 选 B（localStorage）与之自洽**。

**数据行可用的关联键**：`dataId`（UUID 字符串）、`planeType`（≡ `air_plane.air_code`）、
`icdVersion`（实测 `'1002'`，与工程的 `icd_version_id` 同值）、`dataName`、`planeCode`。

### 3.4 幂等与反馈都现成

- 提交接口**必须带 `Idempotency-Key`**（`TaskSubmissionController:45`），前端 `RuleSubmissionDialog` 已按请求体指纹复用 key
- 返回 `Receipt{taskId, taskCount}` ⇒ 可以直接提示「已提交 N 个判读任务」

---

## 4. 核心难点：后端 scope 表达不了「工程 + 其中这几条规则」

```java
// SubmissionRequest.java:13-15
public enum ScopeType { PROJECT, FOLDER }
public record Scope(@NotNull ScopeType type, @Positive Long projectId, @Positive Long folderId) {}
```

而 fix-34 弹窗勾出来的是**具体模板**（树的 TEMPLATE 节点，key = `TEMPLATE-<id>`）。
⇒ 现有 scope 只能表达「整个工程 / 整个文件夹」⇒ **提交范围会比用户勾的大得多**（把工程里没勾的规则也跑了）。

**两条补法**：

| 方案 | 改法 | 评价 |
|---|---|---|
| **S1** | `ScopeType` 增加 `TEMPLATE` + `templateId` | ✅ **与现有 scope 语义最一致**（scope = 「范围」，一模板一 scope ⇒ 一模板一任务，与后端展开粒度天然对齐）；代价：动 `ScopeType` + 展开逻辑 + 前端 key 转换 |
| **S2** | `SubmissionRequest` 另加 `templateIds: List<Long>` | 改动面小，但两种表达并存，语义容易糊 |

> fix-34 的 §未完成项里已登记「`ScopeType` 增加 TEMPLATE」，本任务正是它的落点。

---

## 5. 缺口清单（按新语义修订）

| # | 缺口 | 影响 | 归属 |
|---|---|---|---|
| **D** | 规则详情入口被 `judgeStatus !== 'judged'` + `ruleProjectName` 双闸挡住（fix-34 声称已去掉，实际没去） | 「任何数据都可以查看」做不到 | 前端 |
| **A** | `ruleScope` 是页面级单值 + 每次打开清空 | 配置不保存、行间互相覆盖 | 前端 |
| **B** | 弹窗**只有配置模式**，没有查看模式 | 「点击可查看已选的工程以及内部的规则配置」做不到 | 前端 |
| **B2** | 没有「已配置」的可视化 —— 规则详情列显示的是**运行时反查的「上次判读用的工程」**，不是配置 | 用户看不出配过什么 | 前端 |
| **B3** | **自动关联链路不存在** | 「入库后按机型 + 其他配置自动关联工程与规则」做不到；且机型下 6 个工程 ⇒ 关联规则有歧义（§3.3） | 前端（+ 一次拍板） |
| **C** | `onExecute` 是空壳 | 执行按钮无行为 | 前端 |
| **E** | `/task-files/page` 的 item 没有 `flightDataId` | 提交接口要它（映射键已存在，见 §3.1） | 后端 |
| **F** | `ScopeType` 没有 `TEMPLATE` | 勾选的规则无法精确表达（D3 已拍板走 S1） | 后端 |
| **G** | 提交接口要 `task:execute` + `template:view` + `ingestion:view` 三条，而实库 `sys_menu` 这三条**一条都没有** | 非 admin 一律 403（D9 已拍板走后端放宽，但**放宽改不了「菜单表没这些码」** —— 放宽只能让已持有该码的角色通过） | 后端 + 数据 |
| ~~H~~ | ~~「应用到其他同机型数据」的落地未定义~~ | ✅ 已拍板（D6=B）⇒ **纯前端**（把同机型其他 dataId 的 localStorage 写成同一份），关闭 | — |

## 6. 建议的任务分解（按新语义 + 已拍板决策修订）

| # | 任务 | 侧 | 改动面 | 依赖 |
|---|---|---|---|---|
| **T0** | **规则详情入口放开**：任何数据行都能点开（查看永远允许） | 前端 | `TaskFileManagementPage.vue` | — |
| **T1** | **配置按 dataId 持久化到 localStorage**（D1=B）：`{projectId, projectName, templateIds[], generateReport}`；**不能挂行对象**（10 秒轮询整表替换 `items`，fix-31 踩过） | 前端 | 同上 | — |
| **T2** | **弹窗双模式**：<br>· **查看模式** —— 显示已关联的工程 + 其内部规则配置（只读）<br>· **配置模式** —— 切换工程 + 勾规则 + 生成报告开关<br>判读中的行 ⇒ **强制只读**；未判读/已判读 ⇒ 可改（D2） | 前端 | 同上 | T0 / T1 |
| **T3** | **自动关联**（D2-a=C）：数据行首次无配置时，**自动过滤到该机型下的工程**（fix-36 左栏已实现）由用户选一个工程并记住；随后回显该工程及其规则配置 | 前端 | 同上 | T1 |
| **T4** | **「已配置」可视化**：规则详情列显示**已关联的工程名**（不再是「上次判读用的工程」）+ 已选规则数标记 | 前端 | 同上 | T1 |
| **T5** | **后端补 `flightDataId`**：`/task-files/page` 的 item 按 `external_data_id` 批量反查 `fp_flight_data`（映射键已存在，见 §3.1） | 后端 | `TaskFileItem` + `TaskFileQueryService` + mapper | — |
| **T6** | **`ScopeType` 增加 `TEMPLATE`**（D3=S1）：前端把勾中的**模板 key** 转成 `{type:'TEMPLATE', templateId}`；**忽略文件夹 key**（D7）；后端按模板直取，一个模板 = 一个任务 | 后端 + 前端 | `SubmissionRequest` + `TaskSubmissionService` | — |
| **T7** | **执行按钮接提交链路**（D4=A / D5=A / D8=A）：`onExecute(row)` → 取该行配置 → 无配置提示「请先在规则详情中配置规则」→ 有则按 `generateReport` 提交 → 提示「已提交 N 个判读任务」→ 跳数据列表 | 前端 | `TaskFileManagementPage.vue` | T1 / T5 / T6 |
| **T8** | **权限**（D9=A）：后端放宽提交端点权限（写清改哪条、放宽到哪个码） | 后端 | `TaskSubmissionController` | — |
| **T9** | **「应用到其他同机型数据」**（D6=B，做）：确认框点「确认」⇒ 把同机型其他 dataId 的 localStorage 写成同一份，并提示同步了几份 | 前端 | 同上 | T1 / T2 |

**落地顺序**：T0 → T1 → T3 → T2 → T4 → T5 → T6 → T7 → T8 → T9。

**唯一跨仓并行点**：T5/T6/T8 在后端，T0~T4/T7/T9 在前端 ⇒ **两个仓各一次提交**（前端仓与 fix-36 同文件 ⇒ 需串行）。

## 7. 决策点（全部已拍板 · 2026-12-04）

| ID | 决策 | 结果 | 落地影响 |
|---|---|---|---|
| **D1** | 规则配置存哪儿 | **B —— localStorage** | 与「实库无关联表」自洽（§3.3）；key = `dataId` |
| **D2** | 规则详情语义 | **用户重新定义**（见文首修订） | 弹窗要拆成**查看 / 配置两种模式** |
| **D2-a** | **自动关联到哪个工程** | **C —— 不自动选定，选一次并记住** | 机型1 下 6 个工程、icd_version_id 全同 ⇒ 「按机型/机型+ICD版本」都不唯一 ⇒ 歧义交给用户一次解决：**自动过滤到该机型下的工程**（fix-36 已做），用户选一个工程并记住；之后打开直接回显 |
| **D2-b** | **判读中「只读」的粒度** | **A —— 全部只读** | 判读中的行：工程不可切、规则不可勾、生成报告开关不可动，整窗只读 |
| **D3** | 后端 scope 表达 | **S1 —— `ScopeType` 增加 `TEMPLATE`** | 一个模板 = 一个 scope = 一个任务，与后端现有展开粒度天然对齐 |
| **D4** | 执行走哪条链路 | **A —— `POST /judgement-task-submissions`** | 批量 + 自带幂等 + 返回 `taskCount` |
| **D5** | 「生成报告」开关 | **A —— 用弹窗里存的开关值** | 存进 localStorage 那份配置 |
| **D6** | 「应用到其他同机型的数据」 | **B —— 做，纯前端** | 配置是每数据一份（localStorage by dataId）⇒ 同步 = 把同机型其他 dataId 写成同一份，**不需要后端** |
| **D7** | 勾了文件夹节点 | **忽略文件夹 key，只用模板 key** | EP 父子联动已把子模板全勾上；且**不能用 FOLDER scope** —— 后端 `listByFolder` 不递归子文件夹，会漏 |
| **D8** | 执行后 | **提示「已提交 N 个判读任务」+ 跳数据列表** | 列表 10 秒轮询会自动刷出新任务，能看到「判读中 xx% + 阶段名」 |
| **D9** | 权限 | **A —— 后端放宽** | 提交端点要 `task:execute` + `template:view` + `ingestion:view`；**但实库 `sys_menu` 这三条一条都没有** ⇒ 放宽只对「已持有该码」的角色生效，菜单表仍要用户补（见 §5 缺口 G） |
| **D10** | 与 fix-31 批量执行的关系 | **B —— 本任务只做行内单条执行** | fix-31 的批量执行对话框维持现状 |

## 8. 一个容易被忽略的实现约束

数据列表**每 10 秒轮询一次**并整体替换 `items`（fix-31 已踩过这个坑）：

```js
// fix-31 的教训（tasks.md）：页面有 10 秒轮询会整体替换 items，
// 若把勾选挂在行对象上会被清空 —— 所以用 Set + Map 快照。
```

⇒ **规则 scope 必须按 `dataId` 存**，且弹窗回填时不能依赖行对象的引用。

---

## 9. 并发现状（实施前必须复核）

| 项 | 状态 |
|---|---|
| **fix-36** | **在途未提交** —— 正在改 `TaskFileManagementPage.vue`（左栏改机型→工程两层树），工作区 `git status` 显示该文件 M |
| ⇒ 影响 | **task-02.4 与 fix-36 撞同一文件**（同 fix-35 之前的局面）。按 01 标准 §13.4.1「同一文件被两个在途任务命中 ⇒ 不得并发开工」 |
| ⇒ 建议 | **等 fix-36 收口后再实施 T1~T7**；本文只做分析，不动代码 |
| 文档仓 | 另有他人在途的 `fix-36` 目录与看板行，**未触碰** |

---

## 10. 关键证据

**前端**（`frontend/flight-platform-frontend/`）

- ▶ 执行按钮（唯一一处 `VideoPlay`）：`src/renderer/src/pages/task/TaskFileManagementPage.vue:344-349`
- 执行空壳：`TaskFileManagementPage.vue:1479-1482`（`onExecute`）
- 规则详情列的双闸：`:326-332`（`v-if="row.ruleProjectName"` + `:disabled="row.judgeStatus !== 'judged'"`）
- `ruleScope` 声明与赋值：`TaskFileManagementPage.vue:738` / `:1444`（**零处读取**）
- 弹窗每次打开清空选择：`TaskFileManagementPage.vue:1455-1473`（`openRuleModal`）
- 切工程清空勾选：`TaskFileManagementPage.vue:1350-1355`（`selectRuleProject`）
- 勾选计数与「已选规则」口径：`countCheckedRules` / `onRuleTreeCheck`；`setCheckedNodes` 必须传**节点对象数组**（EP 内部取 `(item||{})[nodeKey]`）
- 批量执行空壳：`TaskFileManagementPage.vue:1141`（`confirmExecute` → 「执行功能暂未开放」）
- 提交链路封装：`src/renderer/src/api/task/submission.js`（`Idempotency-Key` + 120s 超时）
- 提交对话框：`src/renderer/src/pages/template/rule-project/RuleSubmissionDialog.vue:40-62`
- 单条执行链路（规则列表右键，参照实现）：`src/renderer/src/pages/template/components/TemplateLogicTreeCanvas.vue:2322-2378` + `src/renderer/src/api/judgement/judgement.js:10-21`

**后端**（`backend/flight-platform-backend/`）

- 提交控制器：`.../business/task/submission/TaskSubmissionController.java:37-62`（`preview`/`submit`/历史；**三权限**；**必须带 `Idempotency-Key`**）
- scope 定义：`.../business/task/submission/SubmissionRequest.java:13-15`（`ScopeType` 仅 PROJECT/FOLDER）
- scope 展开：`.../business/task/submission/TaskSubmissionService.java:128-191`、候选收集 `:213-224`、任务准备 `:232-245`
- 模板实体带工程/文件夹：`.../business/template/mapper/entity/Template.java:22-23`
- 同步执行端点与**幂等 TODO**：`.../business/task/controller/SynchronousJudgementController.java:26-36`
- 数据文件来源（ClickHouse 只读投影）：`.../resources/mapper/clickhouse/TaskFileClickHouseMapper.xml:8-21`
- **飞参数据登记与 external id 反查**：`.../resources/mapper/ingestion/FlightDataRegistrationMapper.xml:45-49`（`selectByExternalDataId`）
- 数据列表聚合：`.../business/task/service/TaskFileQueryService.java:95-120`（`page()`，本次要在此补 `flightDataId`）

**实库探针**（本任务目录 `scripts/`，只读 SELECT）

- `scripts/ProbeExecutePermission.java` —— 权限码与角色归属（`task:execute` / `template:view` / `ingestion:view` 在 `sys_menu` 命中数**均为 0**）
- `scripts/ProbeAllPerms.java` —— `sys_menu` 全部 95 条权限码
- `scripts/ProbeKeyPerms.java` —— 关键权限码逐条命中数
- `scripts/ProbeFlightDataExternalId.java` —— `fp_flight_data` 的 `EXTERNAL_DATA_ID` 与 `DATA_INFO.data_id` 的对应关系（**实测相等**）
- `scripts/ProbeProjectAmbiguity.java` —— 自动关联歧义度量化：**机型1 下 6 个未删除工程**；`(机型, ICD版本)` 组合仍不唯一（6 个工程同版本）

**文档**

- `docs/Fixs/fix-34/spec.md §9.3`（声称去掉「未判读就没规则详情」的拦截 —— **实际未去**，见缺口 D）
- `docs/Fixs/fix-34/tasks.md §未完成项`（`ScopeType` 增加 TEMPLATE 的遗留登记）
- `docs/Fixs/fix-31/tasks.md`（批量执行入口与 10 秒轮询覆盖 items 的教训）
- `docs/Fixs/fix-35/spec.md §7`（实库权限码缺失的同类问题）

---

## 11. 本文不做的事

- **未立项**：未写 spec.md / tasks.md，未在看板 §4.1 加 task-02.4 行（按用户指示「先仅输出 analysis 记录文档」）
- **未动代码**：前后端零改动（工作区里 `TaskFileManagementPage.vue` 的 M 是 **fix-36 的在途改动**，非本任务）
- **未动数据库**：探针全部只读 SELECT

---

## 12. 二次评审（2026-12-04，方案修订后）

> 首次评审（§1~§11）后用户拍板采纳两条修订：① 后端给 `RuleProjectResp` 加 `airCode`；
> ② 自动关联改为「机型级偏好 + 记忆」。本节记录修订内容、修订引入的新问题、以及合并后的实现缺口清单。

### 12.1 修订 ①：`RuleProjectResp` 带 `airCode`，前端直接按编码匹配

**问题根源**：数据行给的是 `plane_type`（≡ `air_plane.air_code`，字符串），工程给的是 `air_id`（数字），
两边对不上 ⇒ 必须有转换表 ⇒ 转换表在 `air_plane` ⇒ 读它要 `icd:view`
（`AirPlaneController.java:41`：`@PreAuthorize("@ss.hasPermi('icd:view')")`）。
⇒ 只有 `task:view` 的用户（**数据列表页的目标用户**）读不到 ⇒ `matched` 为 undefined
⇒ 左栏整棵树为空 ⇒ **连规则都选不了，自动关联彻底失效**（这正是 fix-36 登记的 B2）。

**改法**：

| 层 | 改动 | 成本 |
|---|---|---|
| 后端 | `RuleProjectResp` 加 `airCode` / `airName` | 加 2 个字段 + `from()` 重载 |
| 后端 | `RuleProjectServiceImpl.list()` 批量查一次 `air_plane` | `list()` 现在是纯内存映射（`:74-79`：`listProjects().stream().map(RuleProjectResp::from)`）⇒ 新增**一次**批量查询（`WHERE id IN (...)`），**不是 N 次**；`AirPlaneMapper` 第 38 行**已注入** ⇒ 无新依赖、无新表 |
| 前端 | 弹窗左栏按 `project.airCode === row.planeType` 过滤 | **不再调 `GET /icd/airplane/list`** ⇒ 删掉 `loadAirplaneNames` / `airplanesByCode` / `airplaneLoadFailed` |

**收益**：自动关联只需 `task:view`（`GET /rule-projects` 已由 fix-34 对 `task:view` 开放）⇒
**fix-36 的 B2 随之消解**；每次开弹窗少一次请求；
顺带修掉 fix-36 的一个既有隐患 —— `GET /icd/airplane/list` 是**分页**接口，
fix-36 硬编码 `pageSize: 200` ⇒ 机型超过 200 个就漏。

**向后兼容**：`RuleProjectResp` 加字段对旧前端无害（未知字段被忽略）。

### 12.2 修订 ②：自动关联 = 机型级偏好 + 记忆（方案 β）

**为什么原方案不够**：D2-a=C 把「自动关联」降级成「自动过滤 + 用户选一次并记住」，
每份数据首次都要点一次；而用户原话是「**自动**根据机型以及其他配置**关联**工程以及规则配置」。

**修订后**：

```
① 用户在某个数据上选定工程 X
   ⇒ 写「数据级配置」(dataId → {projectId, templateIds[], …})
   ⇒ 同时写「机型级偏好」(planeType → projectId = X)      ← β 的记忆
② 打开另一份同机型数据（无数据级配置）
   ⇒ 自动命中机型级偏好 ⇒ 直接关联到工程 X，并预选 X 下的全部判读模板
③ 没有任何配置也没有偏好 ⇒ 回退到「让用户选一次」（= 原 D2-a=C 的交互）
```

**为什么选 β 而不是 α（默认工程标记）**：α 需要给 `fp_rule_project` 加 `is_default` 标记 +
迁移 SQL（交用户执行）+ 标记长期维护；β **零后端改动**（在已有 localStorage store 里多一个 Map）。
两者**不互斥**：以后要上 α 就是加一层优先级（默认工程 > 上次用的 > 让用户选）。

### 12.3 修订引入的新问题（5 条）

| # | 问题 | 处置建议（实施侧判定） |
|---|---|---|
| **N1** | **D1=B（localStorage）与 fix-26 的既有口径冲突**：`taskFileFilterStore.js:8-9` 明写「**刻意不落 localStorage** —— 跨会话记住会让日期范围指向过期区间，且每次开机都带着上次的残留筛选」；且 localStorage **在同一浏览器 profile 下跨用户共享** ⇒ 用户 A 选的工程会自动套到用户 B 的数据上 | ① localStorage key **带当前用户 id**（`fp:<uid>:…`）做用户隔离；② 加**清理策略**：数据列表已不包含的行，其配置随之清理；③ 在 spec §7 记录「本任务与 fix-26 的口径差异及理由」 |
| **N2** | **「关联规则配置」的语义未定义**：β 只记住**工程**，但用户原话是「关联工程**以及规则配置**」 | 自动关联时**预选该工程下的全部判读模板**（工程 = 该工程的规则集）；用户进弹窗可改 |
| **N3** | **fix-36 领地交叉**：`docs/Fixs/fix-36/` 与其在途的 `TaskFileManagementPage.vue` 改动属他人领地；按 §13.4.2「不替他人收尾」，本任务**不得代改其未提交代码** | 后端 `airCode` 由本任务做；前端「改用 airCode 匹配」等 **fix-36 收口后**在 task-02.4 内一并改写（是对已入库代码的演进，不是篡改在途改动）。B2 的关闭由 **fix-36 属主**回填 |
| **N4** | **优先级链未定义**：数据级配置 vs 机型级偏好 | 契约固定为 **数据级配置 > 机型级偏好 > 让用户选一次**；两者都写时以数据级为准 |
| **N5** | **偏好可能失效**：偏好指向的工程已被删除 | 命中但工程不存在 ⇒ 忽略偏好并清掉该偏好，回退到「让用户选一次」；数据级配置里工程已删 ⇒ 提示「该工程已不存在，请重新选择」 |

### 12.4 二次评审后合并的实现缺口清单（补进 spec §5/§6/§7）

| # | 缺口 | 证据 | 处置 |
|---|---|---|---|
| ③ | `scopes` 有 `@Size(max = 100)` ⇒ **勾超 100 条规则直接 400** | `SubmissionRequest.java:11` | 前端提交前校验并在超限时提示；或与后端协商放宽上限（**须拍板**） |
| ④ | TEMPLATE scope 展开**拿不到 projectId** —— `listProjectRootJudgementTemplates` / `listByFolder` 只 SELECT 了 `template_id, template_name, template_type` | `TemplateMapper.xml:21,27` | TEMPLATE scope 展开必须先 `TemplateRepository.getTemplateById(templateId)` 取完整模板（`projectId` 在其中），再取工程机型编码 |
| ⑤ | 后端已有「飞参机型 vs 工程机型」一致性校验 | `TaskSubmissionService:240-242`（`PreparationBlocked("飞参机型与工程不一致")`） | **前端提前挡**：选工程时用 `project.airCode === row.planeType` 比对，不一致直接禁用并提示，别让用户提交完才报错 |
| ⑥ | D9 权限「放宽到哪个码」原写成「实施时定」 | spec §5.7 | **当场定**：提交端点放宽为「`task:execute` 或 `template:view` 或 `ingestion:view` 命中其一」？—— 具体码由实施时按角色现状核对后写入 spec §9（此条已并入 F8 步骤，不留待实施） |
| ⑦ | localStorage 体积无策略 | 数据列表是 ClickHouse 全表（`selectAllTaskFiles`），配置按 `dataId` 一条存 | 加**上限与清理**（同 N1 ②）：条数上限 + 超出时淘汰最久未用的；写失败降级内存态 + 提示 |
| ⑧ | 执行后跳数据列表可能看不到变化 | 当前筛选若是「已判读」，新提交任务的数据行不满足筛选 | 跳转时把筛选切到「全部」或提示用户 |
| ⑨ | 「同步到同机型」是**同步配置**不是同步**执行** | spec §5.8 | 语义写清；真要「同步执行」是另一个工作项（会一次产生 M×N 个任务） |
| ⑩ | 模板须为已发布态 | `prepareJudgementSnapshot` 对草稿/未就绪模板抛 `PreparationBlocked` | 报错文案要具体到「模板未发布 / 模板未启用报告」 |
