# fix-36 分析：规则详情弹窗左栏树化 + 右栏补图标 + 机型过滤

关联：[issue.md](./issue.md) | [spec.md](./spec.md) | [tasks.md](./tasks.md)
代码基线：前端 `cd1e277`（fix-35 已提交）｜ 后端 `64599079`

---

## 1. 现状解剖

### 1.1 弹窗位置与结构

弹窗**不是独立组件**，是内联在数据列表页里的 `el-dialog`：

| 区块 | 位置 | 说明 |
|---|---|---|
| `el-dialog.rule-modal` | `TaskFileManagementPage.vue:420-515` | 宽高可拖拽缩放（fix-27 的三热区） |
| 标题 / 副标题 | `:427-432` + `:785-790` | 副标题 = `${file.planeType} · 飞机号 ${file.planeCode} · ICD v${file.icdVersion}` |
| **左栏**「规则工程」 | `:436-456` | `v-for` 扁平列表，**不是** `el-table` 也不是 `el-tree` |
| **右栏**规则树 | `:457-497` | 工具条（`:458-466`）+ 裸 `el-tree`（`:468-477`） |
| 底部 | `:499-509` | 生成报告开关 + 取消 / 确定 |
| 状态 `ruleModal` | `:682-696` | `projects` / `projectId` / `tree` / `checkedKeys` / `selectedRuleCount` / `generateReport` … |

左栏当前渲染（`:439-450`）：

```vue
<div v-for="project in ruleModal.projects" :key="project.id"
     class="rule-modal-project"
     :class="{ active: String(project.id) === String(ruleModal.projectId) }"
     @click="selectRuleProject(project)">
  <span class="rule-modal-project-name">{{ project.name }}</span>
  <span v-if="airplaneName(project.airId)" class="rule-modal-project-meta">{{ airplaneName(project.airId) }}</span>
</div>
```

⇒ 每行右侧的灰色「机型1」是 `airplaneName(project.airId)`（`airId → airName` 映射）。

### 1.2 右栏 `el-tree` 的现状

```vue
<el-tree v-if="ruleModal.tree.length" ref="ruleTreeRef" :data="ruleModal.tree"
         node-key="key" show-checkbox
         :props="{ label: 'name', children: 'children' }"
         :expand-on-click-node="false" @check="onRuleTreeCheck" />
```

- **无 `#default` 插槽** ⇒ 没有任何自定义节点渲染 ⇒ **无图标**
- 展开三角是 Element Plus 默认 caret（未做 `.el-tree-node__expand-icon` 样式覆盖）
- 节点自带 `key`（自造 `type + '-' + id`），`node-key="key"` 与规则列表树、`TaskProjectDetailPage` 约定一致
- 节点 `type` 只有 **FOLDER / TEMPLATE**（工程根节点由 `/rule-projects/{id}/tree` 返回时即工程下的子节点，不含工程本身）

### 1.3 弹窗实际调用的接口与字段

| API | 端点 | 用到的字段 |
|---|---|---|
| `fetchRuleProjectsAPI()`（`api/template/ruleProject.js:11`） | `GET /rule-projects` | `id` / `name` / `airId` / `icdVersionId` / `stageTemplateId` |
| `fetchRuleProjectTreeAPI(projectId)`（`:19-20`） | `GET /rule-projects/{id}/tree` | 节点 `id` / `type` / `name` / `children`（**无 key**） |
| `getAirplaneList({pageNum:1,pageSize:200})`（`api/icd/icdApi.js:30-32`） | `GET /icd/airplane/list` | 现取 `id` / `airName`；**响应里还有 `airCode`（本次要用）** |

弹窗脚本关键函数：`filterStageNodes`（`:1177-1186`）、`collectRuleNodes`（`:1188-1196`）、
`loadAirplaneNames`（`:1198-1207`）、`selectRuleProject`（`:1209-1224`）、
`loadRuleProjects`（`:1226-1239`）、`countCheckedRules`（`:1241-1247`）、
`checkAllRuleNodes` / `clearCheckedRuleNodes` / `setRuleNodesExpanded`（`:1249-1283`）、
`confirmRuleScope`（`:1285-1309`）、`openRuleModal`（`:1311-1326`）。

样式：`.rule-modal-projects`（**宽 220px**，`flex:none`，`:1984-1993`）、
`.rule-modal-project`（`:2020-2028`，`padding 8px 10px`、hover `#f2f7fd`）、
`.rule-modal-project.active`（`:2034-2037`，`#e8f2ff` / `#1f6fd0`）、
`.rule-modal-project-meta`（`:2046-2050`，灰 `#8a94a6` 12px）。

## 2. 参考实现解剖（「规则列表的树结构」）

### 2.1 树数据：机型 → 工程 两层

`pages/template/RuleProjectWorkspace.vue`：

```js
// :117-125 工程节点
const projectNodes = computed(() => projects.value.map((project) => ({
  ...project, key: 'project-' + project.id, projectId: project.id,
  type: 'PROJECT', children: projectTrees.value.get(project.id) || []
})))

// :126-142 机型分组
const treeData = computed(() => {
  const airplanes = new Map()
  function addAirplane(airId, name) {
    const node = { key: 'airplane-' + airId, type: 'AIRPLANE', airId, name, children: [] }
    airplanes.set(airId, node); return node
  }
  for (const [airId, name] of airplaneNames.value) addAirplane(airId, name)
  for (const project of projectNodes.value) {
    const airId = String(project.airId ?? '')
    const airplane = airplanes.get(airId) ?? addAirplane(airId, airId ? '机型 ' + airId : '未绑定机型')
    airplane.children.push(project)
  }
  return [...airplanes.values()]
})
```

⇒ **机型节点在前、工程节点挂在其 children**；`key` 约定 `airplane-<airId>` / `project-<id>`；
未绑定机型的工程落到「未绑定机型」节点。

### 2.2 节点图标：四类图标的**集中定义**

`pages/template/rule-project/ruleProjectNodes.js:15-25`：

```js
export const NODE_ICONS = {
  AIRPLANE: AirplaneIcon,   // assets/icd/机型.gif
  PROJECT:  ProjectIcon,    // assets/sidebar/业务模板.svg
  FOLDER:   FolderIcon,     // assets/drawing/绘图-左半栏-配置文件夹.gif
  TEMPLATE: TemplateIcon    // assets/template/规则节点.gif
}
```

⇒ 「同款图标」= 直接复用这个 `NODE_ICONS`，**不新建图标资源**。

渲染走 `components/DpiIcon.vue`（`<picture>` + `media="(min-resolution: 1.2dppx)"`，
位图自动降采样到 `assets/compact/**`，`utils/compactRasterIcon.js`），
尺寸取 CSS 变量 `--tree-node-icon-size`（`assets/base.css:37` = 14px）。

### 2.3 树节点插槽写法

`pages/template/rule-project/RuleProjectTree.vue:412-462`：

```vue
<el-tree node-key="key" :data="data" :props="{ label: 'name', children: 'children' }"
         :expand-on-click-node="false" highlight-current class="rule-tree">
  <template #default="{ data: node }">
    <div class="tree-node" :class="['tree-node--' + node.type.toLowerCase()]">
      <DpiIcon :src="NODE_ICONS[node.type]" :alt="node.type" class="node-icon" />
      <span class="node-label" :title="node.name">{{ node.name }}</span>
    </div>
  </template>
</el-tree>
```

展开三角的自定义 SVG（`折叠.svg`/`展开.svg`）在 `:650-668`，本任务按 D4 **不搬**。

## 3. 机型过滤的可行性与口径核对（关键）

### 3.1 `file.planeType` 是什么

数据列表行 `planeType` 来自 **ClickHouse `DATA_INFO.plane_type`**
（`resources/mapper/clickhouse/TaskFileClickHouseMapper.xml:12,25-30`）。

链路（后端逐段核实）：

```
ClickHouseFlightDataCatalogAdapter.scanReady()      （:42-58）
  → CatalogScanRow.getPlaneType()                    ← DATA_INFO.plane_type
  → ExternalFlightData.planeType
  → FlightDataRegistrar (:45,:50)
  → FlightDataRegistrationResolver.resolve() (:59,:68)
      icdVersionRepository.findVersionIdByAirCodeAndRuleName(planeType, ruleName)
```

⇒ **`DATA_INFO.plane_type` 就是 `air_plane.air_code`（机型编码）**，不是名称。

### 3.2 机型表里有编码

`business/icd/mapper/entity/AirPlane.java`：`id` / **`airCode`** / **`airName`** / `currentVersionId` / …
`GET /icd/airplane/list`（`AirPlaneController.java:41-52`，权限 `icd:view`）返回 `PageInfo<AirPlane>`
⇒ **响应里同时有 `airCode` 与 `airName`**，前端现在只取了 `airName`（`loadAirplaneNames`，`:1199-1207`）。

### 3.3 匹配链路（零新增接口）

```
file.planeType ──(===)──► air_plane.air_code ──► air_plane.id ──(===)──► fp_rule_project.air_id
```

⇒ 前端只需把机型映射从「`airId → airName`」扩为「`airCode → {id, airName}`」，
再按 `file.planeType` 反查 `airId`，用它过滤 `ruleModal.projects`。

### 3.4 与 fix-34 D5「预选当前行关联的工程」的相容性

fix-34 按 `row.ruleProjectName` 匹配工程名做预选。加了机型过滤后，**预选必须在过滤后的集合内匹配**；
数据行只带工程名（无 id），若该工程不在该机型下 ⇒ 属数据不一致 ⇒ 不预选（spec §5.2）。

## 4. 方案选项与取舍（已按 D1~D6 收敛）

| 决策点 | 备选 | 采用 | 理由 |
|---|---|---|---|
| 左栏机型口径 | ① 只列有工程的机型 ② 与规则列表一致列全部机型 | **① + 限定为该数据对应的那一个机型**（D1） | 弹窗是选规则，不是机型管理；空机型节点是噪音 |
| 匹配字段 | ① `airCode` ② `airName` ③ 双兜底 | **① `airCode`**（D2） | `plane_type ≡ air_code` 有后端链路证据；编码不受改名影响 |
| 匹配不到 | ① 回退显示全部工程 ② 空态不给选 | **② 空态不给选**（D3） | 用户拍板；口径干净。代价见 §5 风险 |
| 图标还原度 | ① 完全照搬规则列表树 ② 只补节点图标 | **② 只补节点图标**（D4） | 用户拍板；改动面小，不牵动右栏已有 checkbox 布局 |
| 右栏图标范围 | ① 文件夹+模板 ② 只模板 | **① 两者都加**（D5） | 用户拍板 |
| 图标渲染 | ① `DpiIcon` + `NODE_ICONS` ② 裸 `<img>` | **① `DpiIcon` + `NODE_ICONS`**（实现侧判定） | 与规则列表树、ICD 树同款；自带 DPI 适配与 compact 降采样 |

## 5. 风险清单

| 风险 | 影响 | 处置 |
|---|---|---|
| **`icd:view` 权限落差** | `GET /icd/airplane/list` 要 `icd:view`；fix-34 只给 `GET /rule-projects` 放开了 `task:view`。只有 `task:view` 的账号读不到机型编码 ⇒ 严格模式（D3）下**整个弹窗失去选规则能力** | 用户已拍板 D3「空态不给选」⇒ 本任务照办；但该落差**登记为看板 §4.3 开放问题 B2**（可选解法：后端给 `task:view` 也放开机型只读列表 / 数据行直接带 `airId` / 改回降级） |
| 机型名与编码口径不同 | 左栏机型节点显示 `airName`（如「机型1」），弹窗副标题显示 `planeType` 编码（如「B737」），**两者可能对不上** | 机型节点 `title` 同时带编码；是否统一口径登记为 §8 待澄清项 |
| 加 `#default` 插槽影响 checkbox | `show-checkbox` 时插槽只替换 label 部分，checkbox 仍在左侧；但半选/勾选态的 DOM 结构会变 | 眼验项覆盖（勾选、全选、取消全选、半选父节点） |
| 预选集合变小 | 过滤后可能匹配不到 `ruleProjectName` ⇒ 右栏无内容 | 不预选 + 右栏空态提示「请在左侧选择规则工程」；**确定按钮本就有勾选数校验，禁用逻辑不变** |
| `el-tree` 换掉 `v-for` 列表的滚动/高亮 | 滚动容器由 `el-scrollbar` + `el-tree` 组合承担；`.rule-modal-project.active` 高亮样式失效 | 改用 `highlight-current` + `:deep(.el-tree-node.is-current ...)` 复刻蓝底；眼验 |
| 左侧 220px 偏窄 | 两级缩进 + 图标后工程名易被截断 | 宽度上调（实现侧判定，260px） |

## 6. 关键证据清单

- 弹窗模板 / 脚本 / 样式：`TaskFileManagementPage.vue:420-515` / `:682-696` / `:1177-1326` / `:1976-2084`
- 左栏数据源与机型名：`TaskFileManagementPage.vue:439-450`、`:699-700`、`:1199-1207`
- 右栏树与勾选逻辑：`TaskFileManagementPage.vue:468-477`、`:1241-1283`
- 机型→工程树参考：`RuleProjectWorkspace.vue:117-142`
- 图标集中定义：`ruleProjectNodes.js:15-25`
- 图标渲染组件：`components/DpiIcon.vue`、`utils/compactRasterIcon.js`
- 树节点插槽参考：`RuleProjectTree.vue:428-450`
- `plane_type ≡ air_code` 链路：`ClickHouseFlightDataCatalogAdapter.java:42-58`、
  `FlightDataRegistrationResolver.java:59,68`、`AirPlane.java`（`airCode`/`airName`）、
  `AirPlaneController.java:41-52`、`TaskFileClickHouseMapper.xml:12,25-30`
- 并发：`TaskFileManagementPage.vue` 工作区干净、HEAD `cd1e277`（fix-35 已提交）
