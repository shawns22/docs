# fix-38 问题登记：树节点新建落位到末尾 + 节点「···」改拖拽手柄 + 拖拽排序落库

状态：🔨 **实施完成，待用户眼验**（D1~D4 已拍板；后端 `0b464915` / 前端 `e6c3278`；**未推送**）
关联：[spec.md](./spec.md) | [tasks.md](./tasks.md)

---

## 1. 用户需求原文（2026-12-04）

> 新的fix任务：1.创建工程、文件夹、模板节点在左边树的落位不是当前父级节点内部的最末尾，这个要修复；
> 2.每个节点右边的三个小圆点改为三条细短线，鼠标选中节点可以拖拽移动位置；
> 拖拽到新位置后弹窗提示确认，并且有下次不再提示的勾选按钮；

配图 —— 规则工程树节点右侧的「···」（三个小圆点）按钮，节点处于选中态（蓝底）：

```
┌────────────────────────────────┐
│                        · · ·   │  ← 三个小圆点（MoreFilled）
└────────────────────────────────┘
```

## 2. 需求拆解

- **F1 新建节点落位**：创建**工程 / 文件夹 / 模板**后，新节点必须出现在**当前父级子列表的最末尾**
  （当前是按**名称**排序 ⇒ 新节点按名字插到中间，永远落不到末尾）
- **F2 节点操作按钮换形**：「···」（`MoreFilled`）改为**三条细短线**（汉堡手柄）
- **F3 拖拽改位置**：选中节点后可**拖拽**调整它在树中的位置
- **F4 拖拽后确认**：拖到新位置后**弹窗提示确认**，并带**「下次不再提示」勾选按钮**

## 3. 用户拍板结论（D1~D4）

| ID | 决策点 | 结论 |
|---|---|---|
| D1 | 拖拽语义做到哪一档 | **同级换位 + 可移入子级** —— 拖到节点上半/下半边缘 = 同级换位；拖到节点中部 = 移入该节点成为其子级（EP 原生 `before/after/inner` 三种落点全用） |
| D2 | 哪些节点允许被拖 | **工程 / 文件夹 / 模板可拖；机型节点不可拖** —— 机型是 ICD 主数据（`air_plane`），加顺序列要动 ICD 表且收益低。**工程只在同一机型内换位，不跨机型移动**（跨机型仍走「切换机型和 ICD」菜单） |
| D3 | 新建节点的落位口径 | **统一排序空间，一律追加到最末尾** —— 父级下文件夹与模板共用一个顺序序列；不再保留「文件夹在前、模板在后」的分组 |
| D4 | 拖拽落下后的确认交互 | **弹确认框 + 「下次不再提示」勾选** —— 勾选后本机（localStorage）免确认，之后拖拽直接生效 |

## 4. 现状与差距（详见 spec §5）

**根因**：落位问题**完全在后端**，前端零处存在「插到末尾」的逻辑。

| 维度 | 现状 | 目标 |
|---|---|---|
| 文件夹顺序 | `RuleFolderMapper.listProjectFolders` → `order by name, folder_id` | 按 `sort_order` 排序；新建追加到组末 |
| 模板顺序 | `TemplateMapper.listProjectTreeTemplates` → `order by t.template_name, t.template_id` | 按 `sort_order` 排序；新建追加到组末 |
| 工程顺序 | `RuleProjectMapper.listProjects` → `order by p.name, p.project_id` | 按 `sort_order` 排序；新建追加到所属机型组末 |
| 树装配 | `RuleProjectServiceImpl.tree()` **硬拼接**「文件夹一段 + 模板一段」 | 文件夹与模板**合并**进同一顺序序列，按 `sort_order` 排 |
| 顺序列 | **三张表都没有**（`FP_RULE_FOLDER` / `FP_TEMPLATE` / `FP_RULE_PROJECT` 只有 `create_at`） | 三表各加 `SORT_ORDER`，DDL 脚本入 `sql/` |
| 节点按钮 | `MoreFilled`（三个小圆点），`RuleProjectTree.vue:451` | 三条细短线（inline SVG） |
| 拖拽 | `el-tree` **未开** `draggable` | 开 `draggable` + `allow-drag` / `allow-drop` + `@node-drop`（**EP 原生已支持**，无需手写 HTML5 DnD） |
| 落位端点 | **无** —— 现有只有「移动到…」（`MoveNodeDialog` + `PUT /folders` / `PATCH /templates/{id}/folder`），只改父级不改顺序 | 新增落位端点（改父级 + 改顺序，事务内一次完成） |
| 拖拽确认 | 无 | 确认弹窗 + 「下次不再提示」勾选（localStorage） |

**实测实证**（只读达梦探针 `localhost:5237`）：project `386727481895292928` 下三个文件夹中，
`测试`（`create_at` 12-04 14:09，最晚创建）按名字排第一 ⇒ **新建节点确实落不到末尾**，用户反馈属实。

**EP 拖拽副作用**：`model/node.mjs:163-195` 的 `insertChild` / `removeChild` 会**就地改写源数组**
（`data.children`）⇒ 确认与取消**两条路径都必须重拉树**，否则本地树与服务端不一致。

## 5. 涉及文件

**前端**（`frontend/flight-platform-frontend/`）

- `src/renderer/src/pages/template/rule-project/RuleProjectTree.vue`（按钮换形 + 拖拽 + 确认弹窗挂载）
- `src/renderer/src/pages/template/rule-project/ReorderConfirmDialog.vue`（**新增**，确认弹窗）
- `src/renderer/src/pages/template/RuleProjectWorkspace.vue`（落位调用 + 树刷新 + 免确认标记）

**后端**（`backend/flight-platform-backend/`）

- `sql/rule-tree-sort-order-dm.sql`（**新增**：3 表加列 + 回填）
- `flight-platform-app/.../business/ruleproject/mapper/entity/RuleFolder.java`、`RuleProject.java`
- `flight-platform-app/.../business/template/mapper/entity/Template.java`
- `flight-platform-app/.../resources/mapper/ruleproject/RuleFolderMapper.xml`、`RuleProjectMapper.xml`
- `flight-platform-app/.../resources/mapper/template/TemplateMapper.xml`
- `flight-platform-app/.../business/ruleproject/repository/RuleProjectRepository.java` + `impl`
- `flight-platform-app/.../business/template/repository/TemplateRepository.java` + `impl`
- `flight-platform-app/.../business/ruleproject/service/RuleProjectService.java` + `impl/RuleProjectServiceImpl.java`
- `flight-platform-app/.../business/ruleproject/controller/RuleProjectController.java`
- `flight-platform-app/.../business/ruleproject/controller/request/RuleTreePlacementReq.java`（**新增**）
- `flight-platform-app/.../business/ruleproject/controller/request/RuleProjectSortOrderReq.java`（**新增**）

**文档**

- `docs/Fixs/fix-38/{issue,analysis,spec,tasks}.md`
- `docs/TASK-BOARD.md`（§4.2 加 fix-38 行；§1 计数补齐）

## 6. 禁区与并发核对

- 禁区 Z1~Z7：**均不涉及**
  - Z5（错误码台账）：**零新增错误码** —— 复用既有 `FOLDER_NOT_FOUND` / `FOLDER_CYCLE` /
    `DUPLICATE_FOLDER_NAME` / `PROJECT_NOT_FOUND` / `TemplateErrorCode.TEMPLATE_NOT_FOUND` /
    `INVALID_REQUEST` ⇒ **不动 `error-codes.md` 台账、`ErrorCodeCatalogTest` 不受影响**
  - Z4（`resources/contracts/` JSON Schema）：本任务不碰契约目录
- **并发核对**：
  - 本任务文件（`RuleProjectTree.vue` / `RuleProjectWorkspace.vue` / ruleproject+template 后端域）
    **无在途写入者** —— 最近的后端提交 `67885c3f 日志噪音处理`、`16ce7f79 task-02.4`、
    `441c6c40 fix-37` 均不涉及本任务文件；前端最近提交 `ad90899 task-02.4`、
    `4e1dd89 fix-37` 同理
  - `TaskJudgementWorkspace.vue` 复用 `RuleProjectTree.vue`，但走 `task-results` 模式
    （`hasMenu()` 直接返回 false ⇒ 节点按钮本就不显示）⇒ **拖拽需按 `taskResults` 关掉**
  ⇒ **不阻塞**
- 权限：新增落位端点用 `template:edit`（与其它模板写操作一致）⇒ 需**非 admin 账号**复测 403
- **数据库**：本任务含 DDL（3 表 `ADD SORT_ORDER` + 回填）。脚本入 `sql/`，
  在 dev 库（`application-local.yml` ⇒ `localhost:5237`，与只读探针同实例）执行并核对
  「回填后显示顺序与回填前逐条一致」
