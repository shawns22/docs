# fix-48 任务清单｜全平台对话框统一交互

**2026-12-12　⏳ 已立项，待实施　客户 6 前端**

本期覆盖全平台已有对话框，后续新增对话框采用同一标准。[问题登记](./issue.md) · [实施规格](./spec.md)

## §流程进度总览

| 流程 | 名称 | 状态 | 落点 |
|---|---|---|---|
| F1 | 公共交互 | ⏳ | 公共组件或组合函数 |
| F2 | 导入向导 | ⏳ | TemplateImportDialog |
| F3 | 字段选择 | ⏳ | IcdFieldPickerDialog |
| F4 | 全平台迁移 | ⏳ | 见分模块清单 |
| F5 | 回归与提交 | ⏳ | 自动化、实机、看板 |

## §0 开工前基线

记录当前分支和工作区差异。准备带变量匹配的测试工程、常规窗口及小窗口样本。

## §1 流程 F1｜公共交互

| 步骤 | 内容 | → 期望 | 状态 |
|---|---|---|---|
| F1.1 | 提供标题拖动、双击最大化与还原、四边四角缩放及方向指针 | 共用实现可用于后续新弹窗 | ⏳ |
| F1.2 | 处理最小尺寸、视口变化和交互中断 | 窗口可找回，松手即停 | ⏳ |

## §2 流程 F2｜导入向导

| 步骤 | 内容 | → 期望 | 状态 |
|---|---|---|---|
| F2.1 | 主弹窗接入公共交互 | 默认布局接近现状，切换步骤保持位置 | ⏳ |
| F2.2 | 调整正文、表格和页脚布局 | 大窗口展示更多内容，小窗口可滚动 | ⏳ |

## §3 流程 F3｜字段选择

| 步骤 | 内容 | → 期望 | 状态 |
|---|---|---|---|
| F3.1 | 字段选择框接入并限定调用范围 | 各入口统一交互，保留业务行为 | ⏳ |
| F3.2 | 处理子窗口层级和焦点 | 操作子窗口时父窗口静止，已选字段保留 | ⏳ |

## §4 流程 F4｜全平台迁移

| 步骤 | 内容 | → 期望 | 状态 |
|---|---|---|---|
| F4.1 | 核查下表、动态弹层、独立窗口和公共确认入口 | 逐个登记弹窗及调用方，补齐遗漏 | ⏳ |
| F4.2 | 分模块接入共用能力，合并已有局部拖动逻辑 | 统一移动、八向缩放、最大化与还原、重开复位 | ⏳ |
| F4.3 | 核对公共确认、提示输入与嵌套弹层 | 保留保存、不保存、取消、关闭及焦点语义 | ⏳ |

下表为静态检索候选文件，包含调用方和组件定义。一个文件可能有多处弹窗，实施时按实际窗口核销。

| 目录 | 候选文件 | 状态 |
|---|---|---|
| components/drawing | FormulaBindingDialog.vue、FormulaDrawDialog.vue、FormulaSaveDialog.vue、RenameDialog.vue、SavePlotVariableDialog.vue | ⏳ |
| components/icd | ICDProjectTree.vue、LocalIcdImportDialog.vue、BlockGroupMembersDialog.vue、RedundancyManage.vue、VariableGroupManageDialog.vue、RedundancyGroupMembersDialog.vue、RedundancyPeerMultiAddDialog.vue、RedundancyPeerPairDialog.vue、RedundancyPeerTable.vue、TemplateDetail.vue | ⏳ |
| components/layout | DataSourceDialog.vue | ⏳ |
| components/PopupWindow | AboutDialog.vue、PerspectiveDialog.vue、PreferencesDialog.vue、ReleaseNotesDialog.vue、ShortcutsDialog.vue、UpdateDialog.vue | ⏳ |
| composables/icd | useAirplaneActions.js | ⏳ |
| pages/drawing | DrawingView.vue | ⏳ |
| pages/monitor | JobDetailDialog.vue、JobLogPage.vue、ScheduledJobPage.vue、LoginInfoPage.vue、OnlineUserPage.vue、OperationLogDetailDialog.vue、OperationLogPage.vue | ⏳ |
| pages/profile | UserProfilePage.vue | ⏳ |
| pages/report | ReportPreviewPage.vue | ⏳ |
| pages/system | SystemCrudPage.vue、DictionaryManagementPage.vue、RoleManagementPage.vue、RoleUserAssignmentPage.vue、UserManagementPage.vue | ⏳ |
| pages/task | AutoRuleConfigDialog.vue、AutoRuleToolbar.vue、TaskFileManagementPage.vue | ⏳ |
| pages/template | FlightDataPickerDialog.vue、IcdFieldPickerDialog.vue、PublishValidationDialog.vue、TemplateAddVariableDialog.vue、TemplateConditionProperties.vue、TemplateEditVersionList.vue、TemplateImportDialog.vue、TemplatePublicDialog.vue、TemplateRuleProperties.vue、TemplateShareDialog.vue、TemplateVersionDiffDialog.vue、CurrentTemplateEditor.vue、IcdSwitchIssuesDialog.vue、MoveNodeDialog.vue、ReorderConfirmDialog.vue、RuleProjectFormDialog.vue、RuleSubmissionDialog.vue、RuleProjectWorkspace.vue、TemplateEditPage.vue | ⏳ |
| stores/useUserStore.js | useUserStore.js | ⏳ |

## §5 流程 F5｜回归与提交

| 步骤 | 内容 | → 期望 | 状态 |
|---|---|---|---|
| F5.1 | 跑边界用例及规格 §6 命令 | 边界测试、构建通过，记录 lint 差异 | ⏳ |
| F5.2 | 逐模块拖标题、四边及四角，双击最大化并还原，再缩小主窗口 | 无跳位、越界、遮挡（人工眼验） | ⏳ |
| F5.3 | 拖动中切出窗口，反复关闭重开，操作表格和输入框 | 松手停止，重开复位，无误拖（人工眼验） | ⏳ |
| F5.4 | 测试工程完成解析、变量匹配、上一步、确认和取消 | 数据及现有确认流程正常（人工眼验） | ⏳ |
| F5.5 | 核对差异、提交并回填 | 记录提交号和实测结论 | ⏳ |

## §未完成 / 移交项

F1～F5 待实施，由前端承接。

## §决策记录

用户已确认 D1～D4 选 A、D5 选 B，详见规格 §3。

## §关键证据

立项时已核对主向导和字段选择框的布局约束，实测待回填。

## §实施记录

2026-12-12 完成立项，新增对话框标准写入 01 §3.3.2。
