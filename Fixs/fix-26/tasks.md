# fix-26 任务清单：数据列表页筛选 / 分页状态在「详情 → 返回」后丢失

> 状态：📋 待实施（spec/tasks 已写，等待用户下达「开始实施」指令）

## §0 开工前基线

- 看板 §4.2 新增 fix-26 行，状态：立项（承接：前端）
- 编号说明：fix-25 是最后一个已用编号，本任务取 **fix-26**
- 涉及文件（前端仓 `frontend/flight-platform-frontend/`）：
  - `src/renderer/src/stores/taskFileFilterStore.js`（新建，Pinia setup store）
  - `src/renderer/src/stores/index.js`（追加一行导出）
  - `src/renderer/src/pages/task/TaskFileManagementPage.vue`（状态改为读 store）
- 上游依据：用户 2026-12-02 会话反馈「列表页筛选/分页在返回后丢失」→ 追问「跨会话」→ 拍板 **A1（本次运行内记得、重启归零）**
- 前身：task-01.11 闭环时的 §8 待澄清项 / §未完成移交项
- 工作树中 `DrawingToolbar.vue` 有他人在途改动，**本任务不得触碰**
- **不改后端**

## §1 流程 F1：筛选状态 store

| 步骤 | 内容 | → 期望 | 结果 |
|---|---|---|---|
| F1.1 | 新建 `stores/taskFileFilterStore.js`（Pinia setup store），持有 6 项状态 | 形态与组件原定义逐一对应 | ⬜ 待实施 |
| F1.2 | 初始值取组件原默认值（`pageSize` 20、`pageNum` 1、`sort` `{key:null,dir:'asc'}`、其余空） | 首次进入列表页是干净默认视图 | ⬜ 待实施 |
| F1.3 | 不提供 action（直接改 state），与 `dictStore` 思路一致 | 无样板代码 | ⬜ 待实施 |
| F1.4 | `stores/index.js` 追加一行导出 | 与既有 store 一致可引用 | ⬜ 待实施 |

## §2 流程 F2：列表页接线

| 步骤 | 内容 | → 期望 | 结果 |
|---|---|---|---|
| F2.1 | 删除组件本地的 `filters` / `dateRange` / `pageNum` / `pageSize` / `sort` / `treeSel` 定义 | 本地不再持有状态 | ⬜ 待实施 |
| F2.2 | 改为 `const { filters, dateRange, pageNum, pageSize, sort, treeSel } = storeToRefs(filterStore)` | 变量名与形态不变，模板 / 脚本用法零改动 | ⬜ 待实施 |
| F2.3 | 核对 `buildQuery` / `loadPage` / `onFilterChanged` / `resetFilters` / `onSortChange` / `onPageSizeChanged` / 树的 `selectType` / `selectCode` / `selectAllNodes` **一行未改** | 写入即写 store，无需额外同步代码 | ⬜ 待实施 |
| F2.4 | 核对 `watch(() => filters.planeCode)`（`:707-716`）在恢复时不触发（watch 非 immediate，setup 时值已就位） | 不多发请求、不把页码冲回 1 | ⬜ 待实施 —— **必须实测确认** |
| F2.5 | 核对后端返回 `pageNum` 的覆盖逻辑（`:668-670`）仍生效 | 页码越界落到有效页 | ⬜ 待实施 |

## §3 流程 F3：验证与收口

| 步骤 | 内容 | → 期望 | 结果 |
|---|---|---|---|
| F3.1 | `npm run lint` | EXIT=0，无**新增** error（存量 7 个需注明） | ⬜ 待实施 |
| F3.2 | `npm run build` | EXIT=0 | ⬜ 待实施 |
| F3.3 | 人工眼验：spec §6 实测 1~8 | 全部符合 | ⬜ 待实施（用户验证） |
| F3.4 | 回归：列表页树/列表切换、树宽拖拽、排序、任务类型多选、右键菜单、刷新 | 全部照旧 | ⬜ 待实施（用户验证） |
| F3.5 | 文档回填（tasks 勾选 + spec §9）+ 看板 §4.2 → §5 + 前端提交 | 铁律：看板与文档同批 | ⬜ 待实施 |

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
| D5 | 恢复期副作用守卫 | 加 `restoring` 标志 / 不加 | 不加（实现侧判定）—— 组件 setup 时值已就位，watch 非 immediate 不触发；**实施时实测确认**，若触发则改为加标志 |

## §关键证据

- `TaskFileManagementPage.vue:427-428`：`VIEW_KEY` / `TREE_WIDTH_KEY` 两个 localStorage 键（**已跨会话**，本次不动）
- `TaskFileManagementPage.vue:450-454`：`viewMode` / `treeWidth` / `expandedTypes` / `treeSel` 的本地定义
- `TaskFileManagementPage.vue:510-515`：`filters` / `dateRange` / `sort` / `pageNum` / `pageSize` 的本地定义
- `TaskFileManagementPage.vue:635-656`：`buildQuery()` —— 树视图用 `treeSel`，列表视图用 `filters`（**两者互斥，都得记**）
- `TaskFileManagementPage.vue:658-681`：`loadPage()`；`:668-670` 后端 `pageNum` 覆盖本地（越界已处理）
- `TaskFileManagementPage.vue:702-705`：`onFilterChanged()` → `pageNum = 1` + `loadPage()`
- `TaskFileManagementPage.vue:707-716`：**页面唯一的 watch** —— `watch(() => filters.planeCode)`，300ms 防抖，触发即 `pageNum = 1` + `loadPage()`
- `TaskFileManagementPage.vue:718-726`：`resetFilters()`
- `TaskFileManagementPage.vue:733-744`：`onSortChange()`
- `TaskFileManagementPage.vue:746-749`：`onPageSizeChanged()`
- `TaskFileManagementPage.vue:913-922`：`onMounted` 只恢复 `viewMode` 与 `treeWidth`，其余状态无恢复 —— **缺口在此**
- `stores/index.js:1-6`：统一导出各 store
- `stores/dictStore.js`：`setup store + reactive` 的同款写法范例
- `stores/useUserStore.js` 等：项目既有 store 均用 Pinia setup 风格

## §实施记录

- 2026-12-02：立项。用户反馈「列表页筛选/分页在返回后丢失」→ 追问「跨会话」→ 拍板 A1；回代码核对根因成立（6 项状态全在组件内存，`onMounted` 只恢复 viewMode 与 treeWidth），写 spec/tasks，D1~D5 定案
