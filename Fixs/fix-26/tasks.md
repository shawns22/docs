# fix-26 任务清单：数据列表页筛选 / 分页状态在「详情 → 返回」后丢失

> 状态：✅ 已闭环（2026-12-02）｜前端提交 `04570e5`

## §0 开工前基线

- 看板 §4.2 新增 fix-26 行，状态：立项（承接：前端）
- 编号说明：fix-25 是最后一个已用编号，本任务取 **fix-26**
- 涉及文件（前端仓 `frontend/flight-platform-frontend/`）：
  - `src/renderer/src/stores/taskFileFilterStore.js`（新建，Pinia setup store）
  - `src/renderer/src/stores/index.js`（追加一行导出）
  - `src/renderer/src/pages/task/TaskFileManagementPage.vue`（状态改为读 store）
- 上游依据：用户 2026-12-02 会话反馈「列表页筛选/分页在返回后丢失」→ 追问「跨会话」→ 拍板 **A1（本次运行内记得、重启归零）**
- 前身：task-01.11 闭环时的 §8 待澄清项 / §未完成移交项
- 工作树中 `DrawingToolbar.vue` 有他人在途改动，**本任务未触碰**（提交时已排除）
- **未改后端**

## §1 流程 F1：筛选状态 store

| 步骤 | 内容 | → 期望 | 结果 |
|---|---|---|---|
| F1.1 | 新建 `stores/taskFileFilterStore.js`（Pinia setup store），持有 6 项状态 | 形态与组件原定义逐一对应 | ✅ 已完成 —— `filters` 用 `reactive`，`dateRange` / `sort` / `pageNum` / `pageSize` / `treeSel` 用 `ref`，与组件原定义一致 |
| F1.2 | 初始值取组件原默认值（`pageSize` 20、`pageNum` 1、`sort` `{key:null,dir:'asc'}`、其余空） | 首次进入列表页是干净默认视图 | ✅ 已完成 |
| F1.3 | 不提供 action（直接改 state），与 `dictStore` 思路一致 | 无样板代码 | ✅ 已完成 |
| F1.4 | `stores/index.js` 追加一行导出 | 与既有 store 一致可引用 | ✅ 已完成 —— `export { useTaskFileFilterStore } from './taskFileFilterStore'` |

## §2 流程 F2：列表页接线

| 步骤 | 内容 | → 期望 | 结果 |
|---|---|---|---|
| F2.1 | 删除组件本地的 `filters` / `dateRange` / `pageNum` / `pageSize` / `sort` / `treeSel` 定义 | 本地不再持有状态 | ✅ 已完成 |
| F2.2 | 改为 `storeToRefs(filterStore)` | 变量名与形态不变，模板 / 脚本用法零改动 | ⚠️ **实施中修正** —— `filters` 单独取 `filterStore.filters`（reactive 不能走 storeToRefs），其余 5 项走 `storeToRefs`。详见 spec §9.2 |
| F2.3 | 核对 `buildQuery` / `loadPage` / `onFilterChanged` / `resetFilters` / `onSortChange` / `onPageSizeChanged` / 树的 `selectType` / `selectCode` / `selectAllNodes` **一行未改** | 写入即写 store，无需额外同步代码 | ✅ 已完成 —— 改动集中在状态定义与 import（+22/-5 行） |
| F2.4 | 核对 `watch(() => filters.planeCode)`（`:707-716`）在恢复时不触发（watch 非 immediate，setup 时值已就位） | 不多发请求、不把页码冲回 1 | ✅ 已完成 —— **实测确认**：恢复时 Network 只有 1 次 `page` 请求，页码未被重置（spec §9.3） |
| F2.5 | 核对后端返回 `pageNum` 的覆盖逻辑（`:668-670`）仍生效 | 页码越界落到有效页 | ✅ 已完成 —— 逻辑未动，实测正常 |

## §3 流程 F3：验证与收口

| 步骤 | 内容 | → 期望 | 结果 |
|---|---|---|---|
| F3.1 | `npm run lint` | EXIT=0，无**新增** error | ✅ 已完成 —— 7 errors 全为存量（`treeContextMenu.js` 3 / `TemplateConditionProperties.vue` 1 / `RuleProjectTree.vue` 3），本次改动的 3 个文件 0 error |
| F3.2 | `npm run build` | EXIT=0 | ✅ 已完成 —— EXIT=0（20.55s） |
| F3.3 | 人工眼验：spec §6 实测 1~8 | 全部符合 | ✅ 已完成（用户验证通过） |
| F3.4 | 回归：列表页树/列表切换、树宽拖拽、排序、任务类型多选、右键菜单、刷新 | 全部照旧 | ✅ 已完成（用户验证通过） |
| F3.5 | 前端提交 + 文档回填 + 看板 §4.2 → §5 | 铁律：看板与文档同批 | ✅ 已完成 —— 前端 `04570e5`（3 文件）；docs 见实施记录 |

## §未完成/移交项

| 项 | 原因 | 移交给 | 看板编号 |
|---|---|---|---|
| — | — | — | — |

## §决策记录

| ID | 决策 | 备选 | 结果 |
|---|---|---|---|
| D1 | 记忆范围 | A1 本次运行内记得、重启归零；A2 跨会话 localStorage | **用户拍板 A1** —— 跨会话会让日期范围指向过期区间，且开机就带残留筛选 |
| D2 | 实现方式 | Pinia store / sessionStorage / localStorage | Pinia store（实现侧判定）—— 与 A1 语义等价（应用退出即失），响应式、无序列化、无需管窗口关闭时机；项目已有 store 目录与同款写法 |
| D3 | 记忆的状态范围 | 筛选+分页 / 再加排序与树选中 / 再加展开态 | 筛选 + 分页 + **排序 + 树选中**（实现侧判定）；不记 `expandedTypes`（纯视觉） |
| D4 | 页码越界 | 前端 clamp / 沿用后端返回 | 沿用后端返回（实现侧判定）—— `loadPage()` 已有 `payload.pageNum` 覆盖逻辑，前端再写一套会双源打架 |
| D5 | 恢复期副作用守卫 | 加 `restoring` 标志 / 不加 | 不加（实现侧判定）—— **实测确认成立**，见 spec §9.3 |

## §关键证据

- `TaskFileManagementPage.vue:427-428`：`VIEW_KEY` / `TREE_WIDTH_KEY` 两个 localStorage 键（**已跨会话**，本次不动）
- `TaskFileManagementPage.vue:448-453`（改后）：`viewMode` / `treeWidth` / `expandedTypes` 仍为本地，`treeSel` 已移入 store
- `TaskFileManagementPage.vue:510-517`（改前）：`filters` / `dateRange` / `sort` / `pageNum` / `pageSize` 的本地定义
- `TaskFileManagementPage.vue:635-656`：`buildQuery()` —— 树视图用 `treeSel`，列表视图用 `filters`（**两者互斥，都得记**）
- `TaskFileManagementPage.vue:658-681`：`loadPage()`；`:668-670` 后端 `pageNum` 覆盖本地（越界已处理）
- `TaskFileManagementPage.vue:702-705`：`onFilterChanged()` → `pageNum = 1` + `loadPage()`
- `TaskFileManagementPage.vue:707-716`：**页面唯一的 watch** —— `watch(() => filters.planeCode)`，300ms 防抖，触发即 `pageNum = 1` + `loadPage()`
- `TaskFileManagementPage.vue:718-726`：`resetFilters()`
- `TaskFileManagementPage.vue:733-744`：`onSortChange()`
- `TaskFileManagementPage.vue:746-749`：`onPageSizeChanged()`
- `TaskFileManagementPage.vue:913-922`：`onMounted` 只恢复 `viewMode` 与 `treeWidth` —— **缺口在此**
- `stores/index.js:1-7`：统一导出各 store（新增第 7 行）
- `stores/dictStore.js`：`setup store + reactive` 的同款写法范例
- **Pinia 规则**：`storeToRefs` 只适用于 `ref` 形态的 state；`reactive` 形态的 state 需直接从 store 取
  （否则脚本侧 `filters.planeCode` 恒为 `undefined`，且 **ESLint 不会报错**）

## §实施记录

- 2026-12-02：立项。用户反馈「列表页筛选/分页在返回后丢失」→ 追问「跨会话」→ 拍板 A1；回代码核对根因成立（6 项状态全在组件内存，`onMounted` 只恢复 viewMode 与 treeWidth），写 spec/tasks，D1~D5 定案，docs 提交 `fe5553a`
- 2026-12-02：实施 F1~F2（3 个文件）。**实施中修正 F2.2**：`filters` 是 `reactive`，不能走 `storeToRefs`
  （Pinia 只 unwrap ref；走 storeToRefs 会让脚本里 8 处 `filters.xxx` 恒为 `undefined`，
  而 ESLint 全绿）—— 记于 spec §9.2
- 2026-12-02：D5 实测确认成立 —— 恢复时只有 1 次 `page` 请求、页码未被重置，**未引入 `restoring` 标志**（spec §9.3）
- 2026-12-02：前端提交 `04570e5`（仅 3 个改动文件；`DrawingToolbar.vue` 的他人在途改动已排除）
- 2026-12-02：验证 —— lint 7 errors 全为存量（本次改动 3 文件 0 error）/ build EXIT=0（20.55s）/ 用户人工眼验通过
- 2026-12-02：闭环，docs 回填 + 看板归档（§4.2 → §5）
