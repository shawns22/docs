# fix-07 问题登记：Element Plus 内置文案为英文（分页 Total/X/page、表格空态 No Data 等），全应用未配置中文 locale

登记日期：2026-11-28
登记来源：task-01.8 眼验（数据源选择弹窗分页栏显示 `Total 1` / `100/page`，用户提出）
状态：✅ 已闭环（2026-11-29；D1 应用级 zh-cn locale 拍板并实施，前端 `ca689cf`，眼验通过）

---

## 现象与证据（已从代码核实，2026-11-28）

| 位置 | 现象 |
|---|---|
| 数据源选择弹窗分页栏（task-01.8 新增） | 显示 `Total 1`、`100/page`（用户截图，眼验反馈随附） |
| 任务列表页 `TaskListPage.vue`、模板列表 `TemplateTable.vue`、报告列表 `ReportTable.vue`、公共 `Pagination.vue` | 同为 el-pagination，内置文案同为英文（`total`/`sizes` layout） |
| 未设 `empty-text` 的 el-table 空态 | EP 默认英文 `No Data`（如 `DataSourceDialog.vue` 的表格未设 empty-text；多数业务表格已自设中文 empty-text，不受影响） |

## 根因（已核实）

- `src/renderer/src/main.js` **没有任何 locale 配置**（`locale` / `zh-cn` / `ElConfigProvider` 全仓 0 命中）；
- Element Plus 2.x **默认 locale 为英文**，未配置时所有内置文案（分页 total/sizes、表格空态、日期选择器、MessageBox 默认按钮等）均按英文渲染；
- 业务代码普遍自设中文文案（`empty-text`、按钮文字），所以此前长期未暴露；分页 `total`/`sizes` 文案由组件内置、无 prop 可改，首次大面积显形于 task-01.8 分页栏。

## 影响面（2026-11-28 复核修正：逐处核对 layout 与 empty-text 后的精确口径）

- **真显示英文的分页只有 2 类**（layout 含 `total`/`sizes`）：
  1. **系统监控各页面**（经公共 `components/common/Pagination.vue`，layout `total, sizes, prev, pager, next, jumper`——JobLog/ScheduledJob/LoginInfo/OnlineUser/OperationLog 等 ≥5 页）；
  2. **数据源选择弹窗** `DataSourceDialog.vue`（layout `total, sizes, …`，task-01.8 用户截图实证 `Total 1 / 100/page`）。
- 原「5 处 `el-pagination` 受影响」表述**不准确**：`ReportTable.vue` / `TaskListPage.vue` / `TemplateTable.vue` 三处 layout 仅 `prev, pager, next`（纯页码数字无文案），且总数/条数控件为页面自写中文（如「显示 1-20 条，共 34 项」「20 条/页」）——**不受影响**。
- **表格空态 `No Data`**：全仓 33 个文件用 el-table，仅 15 个设了中文 `empty-text` ⇒ 其余（含 `DataSourceDialog.vue`）空态时显示英文 `No Data`。
- 其他 EP 内置文案组件（日期选择器、MessageBox 默认按钮等）同因；本 fix 修复后一并转中文。
- 纯展示问题，无功能影响；与 Win7 约束无涉（locale 包随 element-plus 同版本分发）。

## 方案候选（决策点，待用户拍板）

| ID | 方案 | 说明 | 代价 |
|---|---|---|---|
| D1（倾向） | **应用级配置中文 locale**：`main.js` 里 `app.use(ElementPlus, { locale: zhCn })`（`import zhCn from 'element-plus/es/locale/lang/zh-cn'`） | 一处改动，全应用 EP 内置文案一次性转中文；治本 | 生效面全局，需回归眼验各弹窗/表格文案（预期全部转中文，即修复目标本身） |
| D2 | 仅分页处包 `el-config-provider` locale | 影响面最小 | 治标不治本，表格空态等其余英文文案仍存在 |
| D3 | 分页 layout 自定义模板/slot 手写中文文案 | 不依赖 locale | 改动最多、后续每个新分页都要重复处理，不推荐 |

## 范围

### 要做（按 D1 假设，待拍板后写 spec 细化）

1. `main.js` 配置 EP 中文 locale（一处）
2. 回归眼验：5 处分页、各表格空态、常用弹窗（确认/删除提示）文案全部转中文
3. `npm run lint` 0 errors、`npm run build` EXIT=0

### 不做

- 不动任何业务文案（业务自设的中文 empty-text/提示语保持原样）
- 不动后端与 node-renderer

## 验收标准（草案，spec 时细化）

- [ ] 数据源选择弹窗分页栏显示「共 X 条 / X 条/页」（中文）
- [ ] 任务列表/模板列表/报告列表分页栏文案为中文
- [ ] 未设 empty-text 的表格空态显示「暂无数据」（中文）
- [ ] 全应用无 EP 内置英文文案残留（抽查分页/空态/日期/确认框）
- [ ] `npm run lint` 0 errors、`npm run build` EXIT=0；人工眼验通过

## 关联

- 发现于 task-01.8 眼验（前端 `3521819`，已闭环：docs 8fb26fb / 看板 §2）
- 过程稿：`docs/Fixs/fix-07/`（本文件；spec/tasks 待方案拍板后落地）
- 看板：`docs/TASK-BOARD.md` §4.2 fix-07 行
