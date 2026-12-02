# fix-26 任务规格：数据列表页筛选 / 分页状态在「详情 → 返回」后丢失

状态：✅ 已闭环（2026-12-02）
关联：[tasks.md](./tasks.md) | 前身：task-01.11（闭环时的 §8 待澄清项与 §未完成移交项）

---

## §0a 上游依据

- 看板：`docs/TASK-BOARD.md` §4.2 fix-26 行（本次立项）
- 用户 2026-12-02 会话：
  1. task-01.11 闭环后提出「列表页筛选/分页在返回后丢失，这是什么」
  2. 追问「跨会话是什么意思」
  3. 拍板 **A1 —— 本次运行内记得（返回时一定记得），应用重启归零**
- 相关代码文件：
  - 前端 `src/renderer/src/pages/task/TaskFileManagementPage.vue`（列表页，状态持有者）
  - 前端 `src/renderer/src/stores/`（Pinia store 目录，已有 `dictStore` / `keywordStore` / `useUserStore` / `treeStore` 等）
- 前身 task-01.11 记录：spec §8「数据列表页的筛选/分页状态在「详情 → 返回」后不保留（组件重新挂载，仅恢复 `viewMode` 与左树宽度）。不在本任务范围，如需处理另立 fix 编号。」

## §0b 接手的前置问题

- 无前置问题。看板 §4.2 现有待修项 fix-02 / fix-03 / fix-22 与本任务无文件重叠。
- **与 fix-24 的文件重叠已消解**：fix-24 也落在 `TaskFileManagementPage.vue`，但已闭环（前端 `0a7dd8b` + docs `b921d44`），当前工作树该文件无未提交改动，不构成并发冲突。

---

## §1 任务目标

### 1.1 做什么

把「用户当前在看什么」的状态从**组件内存**搬到**应用级 store**，让「详情页 → 返回列表」后仍停在同一批数据上。

状态清单（以 `buildQuery()` 的实际取值为准，`TaskFileManagementPage.vue:635-656`）：

| 状态 | 现状 | 作用面 | 本次是否记 |
|---|---|---|---|
| `filters.planeType` / `filters.planeCode` | 组件内存 | **列表视图**的筛选条范围 | ✅ |
| `filters.statusGroup` | 组件内存 | 公共（处理状态分段器） | ✅ |
| `filters.recordTypes` | 组件内存 | 公共（任务类型多选） | ✅ |
| `dateRange` | 组件内存 | 公共（日期范围） | ✅ |
| `pageNum` / `pageSize` | 组件内存 | 公共（分页） | ✅ |
| `sort.key` / `sort.dir` | 组件内存 | 公共（表格排序） | ✅ |
| `treeSel.planeType` / `treeSel.planeCode` | 组件内存 | **树视图**的左树选中范围 | ✅ |
| `expandedTypes` | 组件内存 | 树节点的展开态 | ❌ 纯视觉噪音，记了反而怪 |
| `viewMode` | **localStorage**（已跨会话） | 树 / 列表视图切换 | 不动 |
| `treeWidth` | **localStorage**（已跨会话） | 左树宽度 | 不动 |

> 两种视图的范围条件**互斥**（`buildQuery()` 按 `viewMode` 二选一），因此两类都必须记，否则切视图后回来会看到不同的数据范围。

### 1.2 什么算成

- 设好筛选 + 翻到第 N 页 → 进详情页 → 点「← 返回列表」→ **筛选还在、页码还在、排序还在、树选中还在**
- **应用完全退出再打开** → 回到默认（无筛选、第 1 页、无排序）
- 树视图 ↔ 列表视图切换时，各自的范围条件各自保留
- 页码越界（数据变少）时落到有效页，不出现空白页
- 恢复过程**不产生多余请求**，也**不把恢复出来的页码重置为 1**

### 1.3 本任务不碰

- 不改列表页的查询逻辑、接口、表格列、树结构、右键菜单、轮询
- 不动 `viewMode` / `treeWidth` 的 localStorage 持久化（已跨会话，语义正确）
- **不做跨会话持久化**（A1 明确不做；日期范围跨会话会指向过期区间，体验更差）
- 不做 URL query 同步
- 不改详情页（task-01.11 已闭环）

### 1.4 任务分解（流程 → 步骤）

| 流程 | 名称 | 目标 | 产物 | 验收判据 | 对应 spec 章节 |
|---|---|---|---|---|---|
| F1 | 筛选状态 store | 新建 store 持有 6 项状态 | `stores/taskFileFilterStore.js` | store 可读写，初始值为默认值 | §2、§4、§5.1 |
| F2 | 列表页接线 | 组件状态改为读 store，写入即持久 | `TaskFileManagementPage.vue` 改动 | 筛选/分页/排序/树选中写 store；返回后恢复 | §5.2、§5.3 |
| F3 | 验证与收口 | lint / build / 眼验 / 回填 / 提交 | commit hash + 文档回填 | 全绿 + 眼验通过 + hash 回填 | §6、§7 |

---

## §2 规格来源与出入

| 来源 | 原文 / 现状 | 仓库事实 | 本任务采用 |
|---|---|---|---|
| 用户反馈 | 「列表页筛选/分页在返回后丢失」 | 6 项状态全在组件内存，路由切换即销毁 | 搬到应用级 store |
| 用户口径 | 选 **A1**（本次运行内记得，重启归零） | `localStorage` 已用于 `viewMode` / `treeWidth`（跨会话） | 新状态**不落 localStorage**，改用 Pinia store（应用退出即失） |
| 代码事实 | — | `onMounted`（`:913-922`）只 `restoreViewMode()` / `restoreTreeWidth()`，其余状态无恢复 | 6 项状态改为 store 持有，组件 setup 时即读到 |
| 代码事实 | — | `buildQuery()`（`:635-656`）：树视图用 `treeSel`，列表视图用 `filters` | 两套范围条件都记 |
| 代码事实 | — | `loadPage()`（`:668-670`）在后端返回 `pageNum` 与本地不同时覆盖本地 | **页码越界已有处理**，沿用即可，无需额外 clamp |
| 代码事实 | — | 页面只有一个 `watch`：`watch(() => filters.planeCode)`（`:707-716`，300ms 防抖，触发即 `pageNum = 1` + `loadPage()`） | 见 §5.3 —— 状态由 store 持有后组件 setup 时值已就位，watch **不会**因"恢复"而触发，无需 restoring 守卫 |
| 代码事实 | — | `stores/index.js` 统一导出各 store；`dictStore` 写法为 setup store + `reactive`/`ref` | 新 store 同款写法并从 `stores/index.js` 导出 |

**出入**：无。文档描述与代码事实一致。

---

## §3 决策点

| ID | 决策 | 备选 | 结果 |
|---|---|---|---|
| D1 | 记忆范围 | A1 本次运行内记得、重启归零；A2 跨会话（localStorage） | **用户拍板 A1** —— 跨会话会让日期范围指向过期区间，且开机就带残留筛选 |
| D2 | 实现方式 | Pinia store / sessionStorage / localStorage | **Pinia store**（实现侧判定）—— 与 A1 语义完全等价（应用退出即失），且响应式、无序列化、无需管 sessionStorage 的窗口关闭时机；项目已有 store 目录与同款写法 |
| D3 | 记忆的状态范围 | 筛选+分页 / 再加排序与树选中 / 再加展开态 | **筛选 + 分页 + 排序 + 树选中**（实现侧判定）—— 这几项共同决定"返回后看到的是不是同一批数据"；**不记** `expandedTypes`（纯视觉展开态） |
| D4 | 页码越界处理 | 前端 clamp / 沿用后端返回 | **沿用后端返回**（实现侧判定）—— `loadPage()` 已有 `payload.pageNum` 覆盖逻辑（`:668-670`），前端再写一套会双源打架 |
| D5 | 恢复期副作用 | 加 `restoring` 标志抑制 watch / 不加 | **不加**（实现侧判定）—— 状态由 store 持有后，组件 setup 时值已就位，`watch(filters.planeCode)` 只在**值发生变化**时触发，恢复不触发 ⇒ 无需守卫。**实施时必须实测确认**（见 §7 风险） |

---

## §4 实施范围

### 新建

- `docs/Fixs/fix-26/spec.md`（本文件）
- `docs/Fixs/fix-26/tasks.md`
- 前端 `src/renderer/src/stores/taskFileFilterStore.js`（Pinia setup store）
- 前端 `src/renderer/src/stores/index.js` —— **追加一行导出**（不动既有导出）

### 改动（前端仓 `frontend/flight-platform-frontend/`）

- `src/renderer/src/pages/task/TaskFileManagementPage.vue`
  - 删除本地的 `filters` / `dateRange` / `pageNum` / `pageSize` / `sort` / `treeSel` 定义
  - 改为 `const { filters, dateRange, pageNum, pageSize, sort, treeSel } = storeToRefs(filterStore)`
  - 其余代码（模板、`buildQuery`、`loadPage`、`onFilterChanged`、`resetFilters`、`onSortChange`、`onPageSizeChanged`、树的 `selectType` / `selectCode` / `selectAllNodes`）**一行不改** —— 变量名与形态（reactive / ref）保持一致，写入即写 store

### 测试改动

无（项目无前端单测框架；用 lint + build + 人工眼验覆盖）

### 禁区外存量改动

工作树中已有他人在途改动，本任务**不得触碰**：

- `src/renderer/src/components/drawing/DrawingToolbar.vue`（用户自行调整工具栏高度）

---

## §5 关键行为契约

### 5.1 store 持有什么

```
taskFileFilterStore
├── filters   reactive { planeType, planeCode, statusGroup, recordTypes }
├── dateRange ref     null
├── pageNum   ref     1
├── pageSize  ref     20
├── sort      ref     { key: null, dir: 'asc' }
└── treeSel   ref     { planeType: null, planeCode: null }
```

- **形态必须与组件原定义逐一对应**（`filters` 用 reactive、其余用 ref）⇒ 组件侧 `storeToRefs` 取回后，模板与脚本的用法（`filters.planeType`、`pageNum.value`、`sort.value.key`）**零改动**
- 初始值 = 组件原默认值（`pageSize` 默认 20、`PAGE_SIZES` 为 `[10,20,50]`）
- 不提供 action：直接改 state 即可（与 `dictStore` 的 `dictionaries` 同款思路），避免多一层样板

### 5.2 写入时机

| 触发点 | 影响的状态 |
|---|---|
| 筛选条改动（机型/飞机号/处理状态/任务类型/日期） | 对应 `filters` / `dateRange`；同时 `pageNum` 归 1（现有逻辑） |
| 表格排序 | `sort` |
| 每页条数切换 | `pageSize`；`pageNum` 归 1（现有逻辑） |
| 页码翻页 | `pageNum` |
| 树视图选中机型 / 飞机号 / 「全部飞机号」 | `treeSel` |
| 「重置」按钮 | `filters` 全清 + `dateRange` 清 + `pageNum` 归 1（现有逻辑） |
| 后端返回的 `pageNum` 与本地不同 | `pageNum` 被校正（现有逻辑，`:668-670`） |

**因状态在 store 里，以上每处「改」自动等于「持久」，不需要额外的同步代码。**

### 5.3 恢复时序（关键）

1. 列表页路由切换时组件被销毁（`MainLayout` 的 `router-view` 未启用 keep-alive）
2. store 是应用级单例，**不随组件销毁**
3. 返回时组件重新 setup，`storeToRefs(filterStore)` 直接取到**上次的值**
4. `onMounted` 的 `loadPage()` 用这批值发起请求 ⇒ 看到的仍是同一批数据、同一页

**「恢复不触发额外副作用」的保证**：页面唯一的 `watch(() => filters.planeCode)`（`:707-716`）**非 immediate**，只在值**变化**时触发。组件 setup 时 `filters.planeCode` 已是恢复后的值（不是从 `''` 变过去），故不触发 ⇒ 不会把恢复出来的页码重置为 1、也不会多发一次请求。

> ⚠ 实施时必须实测确认这一点（§6 实测 3）。若发现 watch 仍被触发，则需引入 `restoring` 标志（D5 反向）。

### 5.4 页码越界

后端返回的 `pageNum` 优先于本地值（`loadPage()` `:668-670`）⇒ 数据变少导致本地页码越界时，后端会返回有效页码并被采用。**不额外写 clamp**（D4）。

### 5.5 视图切换

树视图与列表视图的范围条件互斥但**各自独立保留**：树视图下选中的机型不会污染列表视图的筛选条，反之亦然。用户切视图看到的范围与切之前一致。

---

## §6 验证方案

| 层级 | 做法 | 期望输出 |
|---|---|---|
| 编译 | `npm run lint`（前端仓根） | EXIT=0；**存量 7 个 error 需注明**，本次改动**不得新增** |
| 构建 | `npm run build` | EXIT=0 |
| 实测 1 | 筛选「机型 = A320」+ 日期范围 + 翻到第 3 页 → 进详情 → 点「← 返回列表」 | 筛选、日期、页码全部还在，看到的还是同一批数据 |
| 实测 2 | 同上，但用**树视图**选中某个飞机号 → 进详情 → 返回 | 树选中与页码还在 |
| 实测 3 | 恢复后看 Network | **只有 1 次** `page` 请求（没有因 `watch(filters.planeCode)` 多发一次），页码**没有被重置为 1** |
| 实测 4 | 完全退出应用，重新打开 | 回到默认：无筛选、第 1 页、无排序 |
| 实测 5 | 列表视图设筛选 → 切树视图 → 切回列表视图 | 列表视图的筛选还在；树视图的选中独立保留 |
| 实测 6 | 恢复后排序状态（点过的表头排序） | 排序条件还在 |
| 实测 7 | 恢复后数据变少导致页码越界 | 落到有效页，不出现空白页 |
| 实测 8 | 「重置」按钮 | 筛选全清、回到第 1 页；再次进出详情后仍是重置后的状态 |
| 回归 | 列表页树/列表视图切换、左树拖拽宽度、表格排序、任务类型多选、右键菜单、刷新按钮 | 全部照旧 |
| 回归 | 详情页（task-01.11 产物） | 照旧 |

---

## §7 风险

| 风险 | 处置 |
|---|---|
| `watch(() => filters.planeCode)` 在恢复时被误触发，把页码冲回 1 并多发一次请求 | 理论上不会（watch 非 immediate，setup 时值已就位）；**实测 3 必须验证**。若触发则引入 `restoring` 标志，在恢复期间跳过 watch 的重置逻辑 |
| `storeToRefs` 取回的状态与原组件定义形态不一致，导致模板 / 脚本用法要改 | store 内**严格照抄**原定义（`filters` reactive、其余 ref）⇒ `storeToRefs` 后用法完全一致，页面其余代码零改动 |
| `filters` 是 reactive 对象、`recordTypes` 是其中的数组，`resetFilters` 用整体赋值 `filters.recordTypes = []` | reactive 对象的属性赋值会触发更新 ✔ 与原行为一致 |
| store 全局共享，若将来有第二个地方用同一 store 会有耦合 | 本次只有列表页用；store 名已带 `taskFile` 前缀标明归属 |
| 与 fix-24 的文件重叠 | fix-24 已闭环、当前工作树该文件无未提交改动，不构成并发冲突；若开工时发现该文件有他人在途改动，**停下等用户确认**（§13.4.2） |

---

## §8 待澄清项

- 无阻塞性澄清项（D1 用户拍板，D2~D5 为实现侧判定，均已在 §3 写明理由）。
- 非阻塞移交项：无。

---

## §9 实施后差异

### 9.1 实施结果概览

前端提交：`04570e5`（3 个文件：`stores/taskFileFilterStore.js` 新建 / `stores/index.js` 导出一行 /
`pages/task/TaskFileManagementPage.vue` 接线，+46/-7）

验证：`npm run lint` 7 errors **全为存量**（`treeContextMenu.js` 3 + `TemplateConditionProperties.vue` 1 +
`RuleProjectTree.vue` 3，与本次改动的 3 个文件无关）；`npm run build` EXIT=0（20.55s）；
用户人工眼验通过（8 项实测 + 列表页回归）。

### 9.2 §5.1 表述修正 —— reactive 状态**不能**走 `storeToRefs`

**spec 原定**：「组件侧 `storeToRefs` 取回后，模板与脚本的用法（`filters.planeType`、`pageNum.value`…）零改动」
—— 这句话隐含「6 项都能走 `storeToRefs`」，**实施中证伪**。

**实施改为**：`filters` 单独取，其余 5 项走 `storeToRefs`。

```js
const filters = filterStore.filters                                   // reactive，原样返回
const { dateRange, sort, pageNum, pageSize, treeSel } = storeToRefs(filterStore)
```

**原因**：Pinia **只 unwrap `ref`**，`reactive` 原样返回。而 `storeToRefs` 会把 `reactive` 也包成 `ref`
⇒ 脚本里 `filters.planeCode` 从字符串变成 `undefined`（`ref` 上没有该属性）。

**影响面**：脚本里共 8 处依赖 `filters.xxx`（`buildQuery` 4 处、`watch` 1 处、`resetFilters` 4 处、
`clearRecordTypeFilter` 1 处）会全部失效 —— 查询条件恒为空、`resetFilters` 会把整个 ref 替换掉、
`watch(() => filters.planeCode)` 直接不触发。

**为什么没被拦下**：`filters.planeCode` 对 ref 取属性在 JS 里**合法**（返回 `undefined`），
**eslint 全绿**。是逐处核对脚本用法（模板侧 ref 会自动 unwrap、脚本侧不会）才发现的 —— 又一个
「静态检查全绿 ≠ 逻辑正确」的实例。

> 📌 **通用教训**：`storeToRefs` 只适用于 `ref` 形态的 state；`reactive` 形态的 state 要直接从
> store 上取。混用时 ESLint 不会报错，症状是「取到的值恒为 undefined」。

### 9.3 D5 验证结论 —— 恢复期确实不需要 `restoring` 守卫

spec D5 的判断（状态由 store 持有后，组件 setup 时值已就位，`watch(() => filters.planeCode)`
非 immediate 不触发）**经实测成立**：

- 用户眼验第 3 项确认：恢复时 Network **只有 1 次 `page` 请求**，页码**没有被重置为 1**
- 推演依据：watch 的 getter 首次求值时记录的就是恢复后的值，值未变化 ⇒ 不触发

⇒ **未引入 `restoring` 标志**，spec §5.3 的时序保证成立。

### 9.4 与 spec 描述的其余差异

| # | spec 原定 | 实施 | 说明 |
|---|---|---|---|
| 1 | §4「改动 `TaskFileManagementPage.vue`」 | 实际 +22/-5 行，集中在状态定义与 import | 其余代码（`buildQuery` / `loadPage` / `onFilterChanged` / `resetFilters` / `onSortChange` / `onPageSizeChanged` / 树的三个选择函数）**一行未改**，与 spec §5.2 的预期一致 |
| 2 | §5.1「不提供 action」 | 照此 | 直接改 state，无样板 |
| 3 | §6 实测 3 要求「实测确认 watch 不被误触发」 | 已确认（见 9.3） | — |

### 9.5 已接受的副作用（可忽略）

`stores/index.js` 统一 re-export 各 store，而它被大量页面静态 import ⇒ 新 store 随之进入**主 chunk**。
实测主 chunk 体积 3,608.35 kB → **3,608.39 kB（+0.04 kB）**，可忽略。

### 9.6 未采纳的替代方案

- **`sessionStorage`** —— 与 A1 语义等价（窗口关闭即失），但需手工 JSON 序列化 / 解析，且要处理
  数组与 `null` 的还原；Pinia 响应式、无序列化，优于它
- **`localStorage`** —— 违反 A1（用户已拍板），且日期范围跨会话会指向过期区间
- **前端 clamp 页码** —— 后端返回的 `pageNum` 已覆盖本地值（`loadPage` 现有逻辑），前端再写一套会双源打架（D4 判断成立）
- **URL query 同步** —— 会让 URL 变长，且与 A1「本次运行内」的语义不匹配；未采纳
