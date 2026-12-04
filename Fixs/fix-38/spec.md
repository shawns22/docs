# fix-38 任务规格：新建节点落末尾 + 节点手柄改形 + 拖拽排序落库

> 配套：[issue.md](./issue.md) | [tasks.md](./tasks.md)
> 状态：🔨 立项（D1~D4 已拍板，**代码零改动**）

---

## §0a 上游依据

- 看板 [§4.2](./../../TASK-BOARD.md)：本任务登记为 fix-38
- 前序：fix-37（树右键补重命名，`4e1dd89` / `441c6c40`）—— 本任务在其之上改同一棵树组件
- **读码结论**（已核实，不另出 analysis 文档）：
  - 排序根因 = 三处 `ORDER BY` 按**名称** + `RuleProjectServiceImpl.tree()` 两段硬拼接
    ⇒ 落位问题**完全在后端**，前端零处有「插到末尾」逻辑
  - `FP_RULE_FOLDER` / `FP_TEMPLATE` / `FP_RULE_PROJECT` **三表都没有顺序列**（只有 `create_at`）
    ⇒ 需求 2 必须加列；沿用全仓既有命名 `sort_order`（`fp_icd_field` / `fp_plot_variable_field` 已有）
  - Element Plus `el-tree` **原生支持拖拽**（`draggable` / `allow-drop` / `@node-drop`，
    落点 `before|after|inner` + 落点指示线）⇒ **无需手写 HTML5 DnD**
  - EP 拖拽会**就地改写源数组**（`model/node.mjs:163-195`）⇒ 确认与取消**都**要重拉树
  - 「···」按钮全仓只 `RuleProjectTree.vue:451` 一处；判读工作区走 `task-results` 模式本就不显示

## §0b 接手的前置问题

| 前置 | 状态 |
|---|---|
| 后端 DDL 已在 dev 库执行并回填 | ⬜ **待执行**（脚本 `sql/rule-tree-sort-order-dm.sql`） |
| 后端服务重启（新增端点 + 新列） | ⬜ 待用户 |
| 非 admin 账号（仅 `template:edit`） | ⬜ 待用户准备 |

---

## §1 任务目标

### 1.1 做什么

| 编号 | 目标 | 验收口径 |
|---|---|---|
| G1 | 新建**工程 / 文件夹 / 模板**落在当前父级子列表的**最末尾** | 新建后树刷新，新节点出现在父级最后一个位置 |
| G2 | 节点右侧「···」改为**三条细短线** | 视觉确认；全仓仅 `RuleProjectTree.vue` 一处 |
| G3 | 选中节点可**拖拽**改变位置 | 三种落点（before/after/inner）都可用，非法落点被拒绝且有落点样式区分 |
| G4 | 拖拽落下后**弹窗确认**，带**「下次不再提示」勾选** | 取消 ⇒ 不落库且树还原；确定 ⇒ 落库并刷新；勾选后再次拖拽不再弹窗 |

### 1.2 什么算成

- 拖拽**换位**（同一父级内改顺序）与**移入子级**（改父级）都生效，且**刷新后仍在**（已落库）
- 新建节点在**刷新后**仍位于父级末尾
- 存量数据在本次改动前后**显示顺序逐条一致**（回填口径正确）
- 阶段模板节点行为不变（树上仍不出现）
- 判读工作区（`task-results` 模式）**不出现**拖拽与节点按钮

### 1.3 本任务不碰

- **机型节点**不可拖、不参与排序（D2；机型是 ICD 主数据 `air_plane`）
- **工程不跨机型移动**（仍走「切换机型和 ICD」菜单）
- **存量 `fp_template.project_id IS NULL` 的模板**不进任何工程树（存量问题，另议）
- 「移动到…」菜单（`MoveNodeDialog`）**保留**，与拖拽并存
- 「不再提示」的**恢复入口**不做 UI（清 localStorage 键即可恢复，登记为移交项）

### 1.4 任务分解

| 流程 | 内容 | 步骤 |
|---|---|---|
| F1 | 决策拍板 | D1~D4 |
| F2 | DDL + 实体 + Mapper | 加列 / 回填 / 字段 / SQL |
| F3 | 后端排序与落位 | 树合并排序 / 新建落末尾 / 落位端点 / 工程排序端点 / 单测 |
| F4 | 前端手柄 + 拖拽 + 确认弹窗 | 图标 / 拖拽开关 / 落点计算 / 弹窗 / 调用 |
| F5 | 验证与收口 | 编译 / 单测 / lint / build / 权限 / 眼验 / 提交 / 文档 |

---

## §2 规格来源与出入

| 需求 | 规格出处 | 出入说明 |
|---|---|---|
| 新建落末尾 | 用户原话 + analysis §1 | 需求只说「不是最末尾要修复」；规格细化为「统一排序空间 + 组内追加末尾」（D3） |
| 三条细短线 | 用户配图 | 用户未给尺寸；规格沿用同文件工具按钮的 inline SVG 风格（1.2px 描边、14px 视窗） |
| 拖拽移动位置 | 用户原话 | 用户未限定落点语义；规格按 D1 用满 EP 三种落点 |
| 弹窗确认 + 不再提示 | 用户原话 | 用户未说「不再提示」的存储口径；规格取**本机 localStorage**（前端偏好，不上后端） |

---

## §3 决策点（已确认）

| ID | 决策 | 备选 | 结果 |
|---|---|---|---|
| D1 | 拖拽语义 | A 同级换位 + 移入子级 / B 只同级换位 / C 跨父级自动落末尾 | **用户拍板 A** |
| D2 | 可拖范围 | A 工程+文件夹+模板，机型不可拖 / B 含机型 / C 仅文件夹+模板 | **用户拍板 A**（工程不跨机型） |
| D3 | 落位口径 | A 统一排序空间追加末尾 / B 保留文件夹/模板分组 | **用户拍板 A** |
| D4 | 确认交互 | A 弹框+不再提示勾选 / B 每次都弹 / C 不弹 | **用户拍板 A** |

实现侧判定（不进决策表）：

| ID | 判定 |
|---|---|
| D5 | 「不再提示」存 `localStorage['ruleTreeSkipReorderConfirm'] = '1'`（本机生效） |
| D6 | 新增端点用 `template:edit` 权限（与其它模板写操作一致） |
| D7 | 落位端点一次事务完成「改父级 + 改顺序」，**不拆成两次调用** |
| D8 | 顺序更新用**单行 UPDATE 循环**（组内节点数个位数~几十，事务内可控），不写 `CASE WHEN` 批量 SQL |
| D9 | 阶段模板排序值给大值沉底，且**不计入组内序号** |

---

## §4 实施范围

### 4.1 新建（后端）

**`sql/rule-tree-sort-order-dm.sql`**

```sql
-- fix-38：规则工程树节点顺序列（三表统一语义：同一父级内 1..N 递增）
ALTER TABLE FLIGHT.FP_RULE_FOLDER  ADD SORT_ORDER INT DEFAULT 0 NOT NULL;
ALTER TABLE FLIGHT.FP_TEMPLATE    ADD SORT_ORDER INT DEFAULT 0 NOT NULL;
ALTER TABLE FLIGHT.FP_RULE_PROJECT ADD SORT_ORDER INT DEFAULT 0 NOT NULL;
```

回填（复刻「文件夹在前、模板在后」⇒ 前后显示顺序逐条一致）：

```sql
-- 文件夹：组内按 (name, folder_id) 排名
MERGE INTO FLIGHT.FP_RULE_FOLDER t
USING (SELECT folder_id, rn FROM (
         SELECT folder_id,
                ROW_NUMBER() OVER (PARTITION BY project_id, NVL(parent_id,-1)
                                   ORDER BY name, folder_id) AS rn
         FROM FLIGHT.FP_RULE_FOLDER WHERE is_deleted = 0) s) src
ON (t.folder_id = src.folder_id)
WHEN MATCHED THEN UPDATE SET t.sort_order = src.rn;

-- 模板：组内先让出文件夹的序号，再按 (template_name, template_id) 排名
MERGE INTO FLIGHT.FP_TEMPLATE t
USING (SELECT template_id, NVL(fb.cnt, 0) + x.rn AS final_order FROM (
         SELECT template_id, project_id, folder_id,
                ROW_NUMBER() OVER (PARTITION BY project_id, NVL(folder_id,-1)
                                   ORDER BY template_name, template_id) AS rn
         FROM FLIGHT.FP_TEMPLATE
         WHERE is_deleted = 0 AND template_type = 'judgement') x
       LEFT JOIN (SELECT project_id, NVL(parent_id,-1) AS pk, COUNT(*) AS cnt
                  FROM FLIGHT.FP_RULE_FOLDER WHERE is_deleted = 0
                  GROUP BY project_id, NVL(parent_id,-1)) fb
         ON fb.project_id = x.project_id AND fb.pk = NVL(x.folder_id,-1)) src
ON (t.template_id = src.template_id)
WHEN MATCHED THEN UPDATE SET t.sort_order = src.final_order;

-- 阶段模板：给大值沉底（它会被前端从树上过滤，不占组内序号）
UPDATE FLIGHT.FP_TEMPLATE SET SORT_ORDER = 2147483647
WHERE IS_DELETED = 0 AND TEMPLATE_TYPE = 'stage';
```

**执行与核对**：在 dev 库（`application-local.yml` ⇒ `localhost:5237`，与只读探针同实例）执行；
执行前后各抓一次 `/rule-projects/{id}/tree` 的节点顺序快照，**逐条比对必须一致**。

### 4.2 改动（后端）

| 文件 | 改动 |
|---|---|
| `ruleproject/mapper/entity/RuleFolder.java` | 加 `Integer sortOrder` |
| `ruleproject/mapper/entity/RuleProject.java` | 加 `Integer sortOrder` |
| `template/mapper/entity/Template.java` | 加 `Integer sortOrder` |
| `mapper/ruleproject/RuleFolderMapper.xml` | `listProjectFolders` 带 `sort_order` 且 `order by sort_order, name, folder_id`；`insertFolder` 带 `sort_order`；`updateFolder` 带 `sort_order`；新增 `updateFolderSortOrder`；新增 `nextFolderSortOrder` |
| `mapper/ruleproject/RuleProjectMapper.xml` | `projectColumns` 带 `sort_order`；`listProjects` `order by p.sort_order, p.name, p.project_id`；新增 `updateProjectSortOrder`；新增 `nextProjectSortOrder` |
| `mapper/template/TemplateMapper.xml` | `listProjectTreeTemplates` 带 `t.sort_order` 且 `order by t.sort_order, t.template_name, t.template_id`；`save` 带 `sort_order`；新增 `updateTemplateSortOrder`；新增 `nextTemplateSortOrder` |
| `ruleproject/repository/RuleProjectRepository.java` (+impl) | `updateFolderSortOrder`、`nextFolderSortOrder`、`updateProjectSortOrder`、`nextProjectSortOrder` |
| `template/repository/TemplateRepository.java` (+impl) | `updateTemplateSortOrder`、`nextTemplateSortOrder` |
| `ruleproject/service/RuleProjectService.java` (+impl) | `reposition(...)`、`reorderProjects(...)`；`tree()` 合并排序；`createFolder()` 追加末尾；`create()`（工程）追加末尾 |
| `template/service/impl/TemplateServiceImpl.java` | 建模板时 `sort_order` = 组内 max+1 |
| `ruleproject/controller/RuleProjectController.java` | 新增 2 个端点 |
| `ruleproject/controller/request/RuleTreePlacementReq.java` | **新增** |
| `ruleproject/controller/request/RuleProjectSortOrderReq.java` | **新增** |

**新端点**

```java
/** fix-38：树节点落位（改父级 + 改顺序，一次事务完成） */
@PutMapping("/{projectId}/tree/placement")
@PreAuthorize("@ss.hasPermi('template:edit')")
public Result<Void> placement(@PathVariable long projectId,
                               @Valid @RequestBody RuleTreePlacementReq input) {
    ruleProjectService.reposition(projectId, input);
    return Result.success();
}

/** fix-38：机型下工程排序 */
@PutMapping("/sort-order")
@PreAuthorize("@ss.hasPermi('template:edit')")
public Result<Void> sortOrder(@Valid @RequestBody RuleProjectSortOrderReq input) {
    ruleProjectService.reorderProjects(input);
    return Result.success();
}
```

**请求体**

```java
public record RuleTreePlacementReq(
        @NotBlank String nodeType,          // FOLDER | TEMPLATE
        @NotNull Long nodeId,
        Long containerId,                    // 目标容器文件夹 id；null = 工程根
        @NotNull @Min(0) Integer index) {}   // 目标容器内落位序号（0 基）
```

```java
public record RuleProjectSortOrderReq(
        @NotNull Long airId,
        @NotEmpty List<Long> projectIds) {}
```

### 4.3 改动（前端）

| 文件 | 改动 |
|---|---|
| `rule-project/RuleProjectTree.vue` | ① `MoreFilled` → inline SVG 三条细线；② `el-tree` 加 `draggable` / `allow-drag` / `allow-drop` / `@node-drag-over` / `@node-drop`；③ **自绘落点指示**（`is-drop-before/after/inner` + 伪元素 + animation）；④ **自绘拖拽影像**（`setDragImage` 胶囊）；⑤ 计算目标容器与落位序号并 `emit('reorder', payload)`；⑥ 落位后被移动节点短暂高亮；⑦ 挂载确认弹窗 |
| `rule-project/ReorderConfirmDialog.vue` | **新增**：确认弹窗（含「下次不再提示」勾选） |
| `template/RuleProjectWorkspace.vue` | ① 监听 `reorder`；② 调后端端点（工程树落位 / 工程排序）；③ 重拉树（确认 / 取消都重拉）；④ 维护「不再提示」标记与落位高亮 key |

**手柄图标**（与同文件 `.tree-tool svg` 同风格；三条 1px 细线，宽 10px、间距 3px）

```html
<button v-if="hasMenu(node)" class="node-more" aria-label="节点操作"
        @click.stop="openButtonMenu($event, node)">
  <svg viewBox="0 0 16 16" aria-hidden="true">
    <path d="M3 5h10M3 8h10M3 11h10" />
  </svg>
</button>
```

```css
.node-more svg { width: 14px; height: 14px; fill: none; stroke: currentColor; stroke-width: 1.2; stroke-linecap: round; }
.node-more { cursor: pointer; }
```

**拖拽开关与落点状态**

```js
const canDrag = computed(() => props.canEdit && !props.taskResults)
const allowDrag = (node) => node.data?.type !== 'AIRPLANE'
const allowDrop = (dragging, drop, type) => { /* 见 §5.3 矩阵 */ }

/** 当前落点：命中节点 key + 落点类型（before/after/inner） */
const dropState = shallowRef({ key: null, type: null })
```

`@node-drag-over` **不携带 dropType**（EP 只发 `draggingNode, dropNode, event`），
但 EP 把 `dragState` 暴露在组件实例上（`tree.vue` setup 返回 `dragState`），
且**在 emit 之前**就已写入 `dropType`（`useDragNode.mjs:83-84`）⇒ 读 `treeRef.value.dragState.dropType` 即可。

```js
const onDragOver = (draggingNode, dropNode) => {
  const type = treeRef.value?.dragState?.dropType
  const key = type && type !== 'none' ? dropNode.key : null
  const cur = dropState.value
  if (cur.key !== key || cur.type !== type) dropState.value = { key, type }
}
```

`@node-drag-leave` / `@node-drag-end` ⇒ 清空 `dropState`（避免指示线残留）。

### 4.4 测试改动（后端）

新增 `RuleProjectRepositionTest`（mock `RuleProjectRepository` + `TemplateRepository`）：

| 用例 | 断言 |
|---|---|
| 同级换位：节点移到目标序号 | 目标组其余成员 `sort_order` 依次为 1..N，被移动节点落在 `index` |
| 移入子级：文件夹改父级 | `parent_id` 更新 + 防环生效（父级是自身后代 ⇒ `FOLDER_CYCLE`） |
| 同级重名 | 抛 `DUPLICATE_FOLDER_NAME` 且**不写库** |
| 模板落位 | `folder_id` 更新；模板不属于本工程 ⇒ 抛错且不写库 |
| 阶段模板落位 | 拒绝（`INVALID_REQUEST`） |
| 工程排序 | `air_id` 不一致的项目 id ⇒ 拒绝；一致 ⇒ 依次写 1..N |

---

## §5 关键行为契约

### 5.0 排序空间（分组键）

| 节点 | 所在组（同一父级） | 组键 |
|---|---|---|
| 文件夹 | 同一 `project_id` + 同一 `parent_id` | `(project_id, parent_id)`，`parent_id` 可空 = 工程根 |
| 模板 | 同一 `project_id` + 同一 `folder_id` | `(project_id, folder_id)`，`folder_id` 可空 = 工程根 |
| 工程 | 同一 `air_id` | `(air_id)` |

**关键：文件夹与模板在同一个组里**（后端 `tree()` 就是把两者塞进同一个 `children` 数组），
D3 拍板「统一排序空间」⇒ 组内两者共用一个 `sort_order` 序列（1..N 连续）。

前端「父容器节点 → 后端组键」的映射：

| 容器节点 | 后端组键 | 语义 |
|---|---|---|
| 工程节点（PROJECT） | `parent_id IS NULL` / `folder_id IS NULL` | 工程根 |
| 文件夹节点（FOLDER） | `parent_id = 该文件夹` / `folder_id = 该文件夹` | 该文件夹下 |

**阶段模板不参与排序**：`template_type='stage'` 的行会被前端 `mapNodes()` 过滤掉（`RuleProjectWorkspace.vue:187`），
回填时给它大值沉底，**不占组内序号**、组内计数排除它。

### 5.1 排序读取口径

| 查询 | 新 ORDER BY |
|---|---|
| `listProjectFolders` | `order by sort_order, name, folder_id` |
| `listProjectTreeTemplates` | `order by t.sort_order, t.template_name, t.template_id` |
| `listProjects` | `order by p.sort_order, p.name, p.project_id` |

### 5.2 树装配合并（`tree()`）

- 文件夹与模板进入**同一个**组数组 ⇒ 按 `sort_order` 归并（`sort_order` 相同时**文件夹在前**，与回填口径一致）
- 阶段模板（`template_type='stage'`）保持现行为：随查询返回、排序值沉底 ⇒ 仍排在组末
  （前端继续过滤掉它，对显示无影响）

### 5.3 拖拽合法性（前端 `allow-drop`）

**用户规则（2026-12-04 补充明确）**：

> project 节点可以在统计行内部拖拽调整顺序，folder 节点可以在同工程内部的拖拽调整顺序，
> 可落在其他文件夹内部，也可落在其他文件夹并列的后部，template 节点可以调整至同 tproject 下，
> 以及任意的 folder 下或并列，**不能成为其他 template 的子节点**。

固化成的落点矩阵（行 = 拖动源，列 = 落点目标类型；`—` = 该组合不存在）：

| 源 ＼ 落点 | AIRPLANE | PROJECT | FOLDER | TEMPLATE |
|---|---|---|---|---|
| **PROJECT** | ✗ | **before ✓ / after ✓**（同一 `airId`）<br>inner ✗ | ✗ | ✗ |
| **FOLDER** | ✗ | **inner ✓**（落到工程根末尾）<br>before/after ✗ | **before ✓ / after ✓ / inner ✓**（同一工程） | **before ✓ / after ✓**<br>inner ✗ |
| **TEMPLATE** | ✗ | **inner ✓**（落到工程根末尾）<br>before/after ✗ | **before ✓ / after ✓ / inner ✓**（同一工程） | **before ✓ / after ✓**<br>**inner ✗** |

推导要点：

- **PROJECT** 只能在**同一机型行内**换位 ⇒ 落点必须是 PROJECT 且 `airId` 相同；`inner` 无意义（工程不能成为别的工程的子级）⇒ 拒
- **FOLDER / TEMPLATE** 只能在**同一工程内**移动 ⇒ 落点的 `projectId` 必须相同
- **FOLDER** 可 `inner` 进别的 FOLDER；**TEMPLATE** 可 `inner` 进别的 FOLDER，但**不能** `inner` 进 TEMPLATE
- FOLDER / TEMPLATE 落在 PROJECT 上 ⇒ `inner`（工程根末尾）；落在 PROJECT 的 before/after 无意义（层级不同）⇒ 拒
- 机型节点**既不可拖也不可作为落点**（D2；机型是 ICD 主数据）
- **EP 兜底**（`useDragNode.mjs:52-59`，不依赖我们实现）：
  落点是自己 / 自己的祖先 / 自己的子孙时，EP 自行把对应落点置为不可用 ⇒ 成环天然被挡住

**由矩阵反推的行内分区**（EP 按 `allow-drop` 的返回值算百分比，`useDragNode.mjs:65-72`）：

| 组合 | 上 25% | 中 50% | 下 25% |
|---|---|---|---|
| FOLDER → FOLDER / TEMPLATE → FOLDER | before | **inner（移入）** | after |
| FOLDER → TEMPLATE / TEMPLATE → TEMPLATE / PROJECT → PROJECT | before | **死区（10%，物理落不下去）** | after |
| FOLDER / TEMPLATE → PROJECT | — | **inner（整行）** | — |

死区落在「内落」被拒的组合上：鼠标停在那 10%（28px 行高 ⇒ 约 2.8px）时**指示线消失、光标变 not-allowed**
（EP 的 `is-drop-not-allow`），是明确的「这里不能放」反馈，不会误落。

### 5.3.1 落点指示（自绘，不用 EP 默认）

EP 2.14.7 的默认落点指示**不可用**，原因有三：

| EP 默认 | 问题 |
|---|---|
| 单条 1px 纯色线（`.el-tree__drop-indicator`） | before / after **视觉上无法区分方向**；1px 在 28px 行高 + 浅底上太弱 |
| `inner` 高亮作用在 `.el-tree-node__label` | 我们用**自定义 `#default` slot**，`tree-node-content.mjs` 里 label 只是默认 slot 的兜底 ⇒ **默认高亮完全失效** |
| 指示线是**单个元素复用**（`style.top` / `style.left` 覆盖） | CSS transition 无法重播 ⇒ 做不出出现动画 |

⇒ **自绘**：用 `@node-drag-over` 拿到当前落点，写进 `shallowRef`，给命中节点行加
`is-drop-before` / `is-drop-after` / `is-drop-inner`，用伪元素 + `animation` 画。

| 落点 | 视觉 | 说明 |
|---|---|---|
| `before` | 目标行**上边缘** 2px 主色横线（`--app-primary`）+ 线左端 **▼ 三角** | 三角尖朝下、指向目标行 ⇒ 读作「插在它上面」 |
| `after` | 目标行**下边缘** 2px 主色横线 + 线左端 **▲ 三角** | 三角尖朝上、指向目标行 ⇒ 读作「插在它下面」 |
| `inner` | 整行 `--app-primary-soft` 底 + 左侧 3px `--app-primary` 竖条 + 内容 `translateX(2px)` | 读作「收进它里面」；竖条复用 `.tree-node` 已有的 `border-left: 3px solid transparent` |

**动画**（用 `animation` 而非 `transition` —— class 反复增删时 `animation` 每次都会重播）：

| 动画 | 参数 |
|---|---|
| 落点线出现 | `dropLineIn`：`opacity 0→1` + `scaleX(.55)→scaleX(1)`，**180ms `cubic-bezier(.16,1,.3,1)`**（吸附感） |
| 落点线消失 | `opacity 1→0`，**90ms ease-out** |
| inner 高亮 | `background-color` / `border-color` 过渡 **140ms** |
| 拖起 | 源行 `opacity .4`（180ms 淡出）；拖拽影像为**自绘胶囊**（见下） |
| 落位成功 | 重拉树后，被移动节点行短暂高亮（`--app-primary-soft` 渐隐 **1.2s**） |

**自绘拖拽影像**：`@node-drag-start` 里同步 `event.dataTransfer.setDragImage(chip, 12, 10)`，
chip = 24px 高圆角胶囊（`--app-panel-bg` 底 + 1px `--app-border` + 2px 阴影 + 节点图标 + 名称）。
比浏览器默认的「整行快照」干净（默认快照会带上展开箭头与缩进留白）。

**不做「让位动画」的理由**：EP 原生实现在 drop 之前**不改数组**，没有让位空间；
自己做让位＝重写整套 drop 逻辑（前后判定 / 占位 / 滚动 / autoscroll），
且与懒加载子树（工程子树按需加载）冲突、还会被 EP 的 `node-drop` 再改一次数组 ⇒ 收益远小于风险。
用「精确落点 + 吸附感出现动画 + 落位后高亮」达到同等可读性。

### 5.4 落位计算（`@node-drop`）

EP 在 `drop` 事件前已就地改写源数组（`useDragNode.mjs:92-95`：先 `remove()` 再 `insertBefore/After/insertChild`）
⇒ 直接读改写后的结果：

```
容器节点 = dropType === 'inner' ? dropNode.node : dropNode.node.parent
容器数组 = 容器节点.data.children
目标序号 = 容器数组.indexOf(draggingNode.node.data)
```

| 容器节点类型 | 后端 `containerId` | 语义 |
|---|---|---|
| FOLDER | `容器节点.data.id`（**字符串**，雪花 id 不可转数字） | 该文件夹下 |
| PROJECT | `null` | 工程根 |
| AIRPLANE | —— 走**工程排序端点**（`PUT /rule-projects/sort-order`，`{airId, projectIds}`） | 机型内 |

⚠ **雪花 id 精度**：`fp_rule_folder.folder_id` 是 18 位，**必须全程按字符串传递**
（前端 `utils/http.js` 的 `parseJsonSafeBigInt` 会把 ≥16 位数字重新加引号成字符串；
ESLint 也拦截 `Number(x.id)`）⇒ 请求体里的 `nodeId` / `containerId` 都是**字符串**，
后端 Jackson 能把 JSON 字符串反序列化成 `Long` ✓（现有 `PATCH /templates/{id}/folder`
的 `folderId` 就是这么传的）。

`dropType` 不参与序号计算，只用于**落点文案**与合法性判断。

### 5.5 确认弹窗

- 文案：`将「{节点名}」移动到「{容器名}」下` + `位置：第 {index+1} 项 / 共 {count} 项`
  - 容器名：FOLDER ⇒ 文件夹名；PROJECT ⇒ 工程名；AIRPLANE ⇒ 机型名（工程换序场景）
- 勾选「下次不再提示」⇒ 写 `localStorage['ruleTreeSkipReorderConfirm'] = '1'`
- **取消** ⇒ 不调后端，**仍重拉树**（EP 已就地改过本地数组）
- **确定** ⇒ 调后端 ⇒ 重拉树 ⇒ 被移动节点行**短暂高亮 1.2s**
- 标记已置位时 ⇒ **不弹窗**，直接调后端

### 5.6 异常与边界

| 场景 | 表现 |
|---|---|
| 拖到非法位置 | EP 落点显示 `drop-not-allow` 样式；松手不触发 `node-drop`；树不变 |
| 落位接口报错 | 请求拦截器统一提示；树重拉还原 |
| 目标容器已被删除（并发） | 后端抛 `FOLDER_NOT_FOUND` ⇒ 提示 + 树重拉 |
| 同级重名 | 后端抛 `DUPLICATE_FOLDER_NAME` ⇒ 提示 + 树重拉 |
| 拖拽过程中树被刷新 | EP 的 `draggingNode` 已失效 ⇒ `@node-drop` 不触发 |

---

## §6 验证方案

### 6.1 后端

```bash
cd backend/flight-platform-backend
mvn -o -pl flight-platform-app -am compile        # EXIT=0
mvn -pl flight-platform-app -am test -Dspring.data.redis.port=6379   # 全量绿（记基线）
```

| 项 | 期望 |
|---|---|
| `mvn compile` | EXIT=0 / BUILD SUCCESS |
| 全量单测 | 0 failures / 0 errors（新增 `RuleProjectRepositionTest` 绿） |
| `ErrorCodeCatalogTest` | 绿（**零新增错误码** ⇒ 台账不动） |
| `BusinessPermissionContractTest` | 绿 |

### 6.2 实库核验（达梦 `localhost:5237`）

| 项 | 期望 |
|---|---|
| DDL 执行 | 3 表 `SORT_ORDER` 存在，`NOT NULL DEFAULT 0` |
| 回填后 | 各组 `sort_order` 连续 1..N；文件夹段在模板段之前 |
| **显示顺序比对** | 执行前后 `/rule-projects/{id}/tree` 的节点顺序**逐条一致** |
| 新建落末尾 | 新建文件夹/模板后，该组 `sort_order` 最大值 +1 ⇒ 落在末尾 |
| 落位端点 | 调一次后，目标组 `sort_order` 重排为 1..N，被移动节点落在指定 index |

### 6.3 前端

```bash
cd frontend/flight-platform-frontend
npx eslint <改动文件>          # 0 problems
npm run build                  # EXIT=0
```

### 6.4 人工眼验（15 项）

1. 「···」已变成**三条细短线**（不是圆点）
2. 拖起时源行变淡，鼠标跟着一枚**图标+名称的胶囊**（不是整行方块快照）
3. 拖到节点**上半/下半**：出现 2px 主色横线 + 左端三角，**能看出是插在上面还是下面**
4. 拖到文件夹**中部**：整行浅蓝底 + 左侧主色竖条（= 移入该文件夹）
5. 拖到**模板**中部：**没有** inner 落点（中缝处指示线消失、光标 not-allowed）
6. 拖到**机型**节点：整行不可落（光标 not-allowed）
7. **工程**节点拖到**同机型**的另一个工程上/下 ⇒ 可换位；拖到别的机型 ⇒ 不可落
8. **文件夹**拖到另一个文件夹中部 ⇒ 成为其子级；拖到某文件夹下缘 ⇒ 与之并列且排在其后
9. **模板**拖到工程节点中部 ⇒ 落到工程根末尾；拖到某文件夹中部 ⇒ 成为该文件夹下的模板
10. 新建文件夹 ⇒ 出现在当前父级**最末尾**；新建模板同理；新建工程出现在所属机型**最末尾**
11. 拖拽后弹确认框，文案含目标位置与「第 N 项 / 共 M 项」
12. 确认 ⇒ 刷新后新位置**保持**，且被移动节点**短暂高亮**一下
13. 取消 ⇒ 刷新后位置**还原**
14. 勾选「下次不再提示」后再拖 ⇒ **不弹窗**，直接生效
15. 判读工作区（`task-results`）的树 ⇒ **无**节点按钮、**不可拖**；存量工程树顺序与改动前**一致**

### 6.5 权限复测（非 admin）

| 账号 | 端点 | 期望 |
|---|---|---|
| 仅 `template:edit` | `PUT /rule-projects/{id}/tree/placement` | 200 |
| 无 `template:edit` | 同上 | 403 |
| 仅 `template:edit` | `PUT /rule-projects/sort-order` | 200 |
| 无 `template:edit` | 同上 | 403 |

---

## §7 风险

| 风险 | 等级 | 对策 |
|---|---|---|
| DDL 改到共享 dev 库 | 中 | 脚本入 `sql/`；执行前后比对树顺序；`ADD COLUMN` 可回退 |
| EP 拖拽就地改写源数组 | 中 | 确认 / 取消**都重拉树** |
| 组内序号并发撞值 | 低 | 组内序号相同按 `(name, id)` 兜底；文件夹新建在 `lockProject` 事务内 |
| 跨工程 / 成环 / 重名 | 中 | 前端 `allow-drop` 拦 + 后端校验兜底（错误码全复用） |
| 阶段模板抢序号 | 低 | 回填给大值；组内计数排除阶段模板 |
| 「不再提示」不可逆 | 低 | 登记移交项（清 localStorage 键可恢复） |

---

## §8 待澄清项

无（D1~D4 已拍板；实现侧判定 D5~D9 已记录）。

---

## §9 实施后差异

> 实施完成：2026-12-04 ｜ 后端 `0b464915` / 前端 `e6c3278` / docs 本批

### 9.1 F2 DDL 与回填

- 脚本 `sql/rule-tree-sort-order-dm.sql`（新），10 条语句：ALTER ×3 / COMMENT ×3 / MERGE ×2 / 阶段模板 UPDATE ×1
- **已在 dev 库（`application-local.yml` ⇒ `localhost:5237`，与只读探针同实例）执行**
- **回填前后快照比对：36 行节点逐条一致** ⇒ 回填复刻了改动前的显示顺序（「文件夹按 name 在前、模板按 template_name 在后」）
- 每个 `(project_id, 容器)` 组内 `sort_order` 连续 1..N（`cnt == uniq`、`min=1`、`max=cnt`）
- 回滚语句在脚本末尾注释里（`ALTER TABLE <表> DROP COLUMN SORT_ORDER`）

### 9.2 F3 后端排序与落位

| 项 | 实现 |
|---|---|
| `tree()` | 文件夹与模板**合并进同一排序空间**，按 `sort_order` 归并（相同则文件夹在前，再按 name / id 兜底）；脏数据（父目录不存在）仍不展示，与旧行为一致 |
| 新建工程 / 文件夹 | `sort_order` = 所在组 max+1 ⇒ **落在末尾** |
| 新建模板 | 在 `TemplateRepositoryImpl.saveTemplate()` 统一赋值 ⇒ **覆盖新建 / 复制 / 导入全部路径**；阶段模板给 `Integer.MAX_VALUE` 沉底（它会被前端从树上过滤掉，不占组内序号） |
| 落位端点 | `PUT /rule-projects/{id}/tree/placement`：锁工程 → 校验归属 / 目标容器 → 防环 → 同级重名 → 取组 → 插位 → 一次事务写「父级 + 全组 sort_order」 |
| 工程排序端点 | `PUT /rule-projects/sort-order`：按请求顺序写 1..N，组内其余工程顺延排在后面 |
| 错误码 | **零新增**：文件夹类失败用 `RuleProjectErrorCode`，模板类失败用 `TemplateException(TemplateErrorCode.TEMPLATE_NOT_FOUND / INVALID_REQUEST)` ⇒ `error-codes.md` 台账不动 |

**顺带修复的既有 bug**：`hasDuplicateSiblingName(projectId, parentId, name)` 原来把「兄弟目录 id」与「**工程 id**」比较
⇒ 目录**改名成原名**会被误判为「同级重名」。改为按 `excludeFolderId` 正确排除自身
（`createFolder` 传 null，`updateFolder` 与落位传自身 id）。

**测试夹具同步**：`ProjectTemplateOwnershipMapperTest` 的 H2 内存表是真实表的镜像 ⇒
补 `sort_order` 两列 + 夹具值（阶段模板给大值），断言顺序不变。

### 9.3 F4 前端拖拽

| 项 | 实现 |
|---|---|
| 手柄 | `MoreFilled` → inline SVG 三条 1.2px 细线（与同文件 `.tree-tool svg` 同风格） |
| 拖拽开关 | `:draggable="canDrag"`（`canEdit && !taskResults`）+ `:allow-drag` / `:allow-drop` |
| 落点矩阵 | 实现为 spec §5.3 的矩阵；**EP 会据此把节点行切成 before/inner/after 三段**（`useDragNode.mjs:65-72`），「不能成为其他 template 的子节点」= inner 返回 false ⇒ 中间 10% 是**物理死区**（光标 not-allowed） |
| 落点指示 | **自绘**（EP 默认的 1px 线分不出 before/after；inner 默认样式作用在自定义 slot 下不存在的 `.el-tree-node__label` 上 ⇒ 默认高亮失效） |
| 拖拽影像 | **自绘**胶囊（图标 + 名称），`setDragImage` 失败时 try/catch 回退浏览器默认影像 |
| 落点类型来源 | EP 的 `node-drag-over` **不携带 dropType**，从 `treeRef.value.dragState.dropType` 读（EP 在 emit 之前已写入） |
| 落位序号 | 直接读 EP 改写后的源数组 ⇒ 序号即最终位次（雪花 id 全程字符串，不转数字） |
| 确认弹窗 | 新增 `ReorderConfirmDialog.vue`（确认框 +「下次不再提示」勾选 → `localStorage['ruleTreeSkipReorderConfirm']`） |
| 重拉树 | 确认与取消**都重拉**（EP 拖拽会就地改写本地数组）；落位后被移动节点高亮 1.2s |

### 9.4 验证结果（2026-12-04）

| 项 | 结果 |
|---|---|
| 后端 compile | BUILD SUCCESS |
| 后端全量单测 | **89 run / 0 failures / 0 errors / 1 skipped**（基线 77 + 新增 `RuleProjectRepositionTest` 12 用例） |
| DDL 执行 + 回填 | 10 条语句全 OK；回填前后 36 行逐条一致 |
| 前端 eslint | 改动文件 **0 problems** |
| 前端 build | ⬜ **按用户要求暂缓** |
| 权限复测（200/403） | ⬜ **待用户**（需重启后端） |
| 人工眼验 15 项 | ⬜ **待用户** |

### 9.5 未做 / 移交

- `npm run build`、端到端实跑、权限复测、15 项人工眼验 —— **待用户**
- 「下次不再提示」的恢复入口（清 `localStorage` 键可恢复）—— 将来任务
- 存量 `fp_template.project_id IS NULL` 的模板不进任何工程树 —— 存量问题，不在本任务范围
- 工程跨机型拖拽 —— D2 明确不做（与「切换机型和 ICD」菜单重叠）

