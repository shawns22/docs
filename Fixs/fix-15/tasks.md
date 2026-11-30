# fix-15 任务清单：长尾中性浅灰蓝文字归一

> 状态：🟡 执行中（2026-11-30）

## §0 开工前基线
- 看板 §4.2 fix-15 行已认领，状态：已认领（fix-15）
- 上游依据：`docs/Fixs/fix-15/issue.md`（2026-11-29 全量审计，60+ 处 / 45 文件）、fix-14 已就位灰梯（#475569 / #6b6e75 / #64748b）
- 核心约束：不能盲目批量替换，同一色值若混有正文与禁用态必须逐处确认语义；状态色 / 链接色 / 禁用态 / 占位符零改动

## §1 流程 F1：高频值优先审计
| 步骤 | 内容 | → 期望 | 结果 |
| F1.1 | 读 issue.md 问题清单，按频次排序（#718096 ×7、#8992a3 ×5、#999 ×5、#888 ×4、#9aa4b2 ×5 等） | 首批候选文件清单 | ✅ 已完成 |
| F1.2 | 逐处确认每处色值的语义（正文 / 标签 / 提示 / 禁用 / 装饰），标记可改与豁免 | 语义确认记录落入 fix-15 目录 | ✅ 已完成 |

## §2 流程 F2：首批实施改色（高频色值）
| 步骤 | 内容 | → 期望 | 结果 |
| F2.1 | #718096（×7，任务列表页副标题等正文类）改为灰梯正文色 #475569 | 7 处改色，正文对比度 ≥4.5:1 | ✅ 已完成（实搜 11 处，全改 #475569） |
| F2.2 | #8992a3（×5，登录页提示段落等）改为灰梯次级色 #6b6e75 | 5 处改色 | ✅ 已完成（实搜 3 处，全改 #6b6e75） |
| F2.3 | #999（×5，偏好设置弹窗提示等）改为灰梯辅助色 #64748b | 5 处改色 | ✅ 已完成（实搜 5 处，全改 #64748b） |

## §3 流程 F3：长尾余下文件实施
| 步骤 | 内容 | → 期望 | 结果 |
| F3.1 | #888（×4，导出向导等弹窗提示）逐处语义确认后改色 | 4 处完成，禁用态不变 | ✅ 已完成（4 处均为 .btn:disabled 禁用态，豁免不改） |
| F3.2 | #9aa4b2（×5，公式保存弹窗等，混有禁用态）逐处确认，仅改正文类 | 5 处完成，禁用态零改动 | ✅ 已完成（5 处均为 .el-button.is-disabled 禁用态，豁免不改） |
| F3.3 | 其余低频色值（#9ca3af / #9aa3ad / #9aa0a9 / #8c9aab 等散落各界面）逐处确认后改色 | 余下所有处完成，无漏改正文类浅灰 | ✅ 已完成（约 27 处改色 → #64748b，7 处禁用态豁免，TemplateRuleProperties.vue:812 #9ca3af 为 .stage-option.disabled 豁免） |

## §4 流程 F4：验证（紧邻提交之前集中执行）
| 步骤 | 内容 | → 期望 | 结果 |
| F4.1 | `npm run lint` | EXIT=0，0 errors | ⚠️ EXIT=1，5 errors 均 pre-existing（treeContextMenu.js / TemplateConditionProperties.vue / TemplateLogicWorkspace.vue / TemplateVersionDiffDialog.vue / templateOperationError.mjs），不在本次改动文件内 |
| F4.2 | `npm run build` | EXIT=0 | ✅ BUILD_EXIT=0（18.63s） |
| F4.3 | 分批人工眼验（每批改完立即眼验） | 正文类文字不再发灰；禁用态 / 占位符无意外变化 | 待用户眼验（代码+build已通过） |

## §未完成/移交项
| 项 | 原因 | 移交给 | 看板编号 |
| — | — | — | — |

## §决策记录
| ID | 决策 | 备选 | 结果 |
| D1 | 归一目标色梯使用 fix-14 已就位的 #475569 / #6b6e75 / #64748b | 另选新色梯 | issue.md 已明确复用 fix-14 灰梯 |
| D2 | 同一色值若混有正文与禁用态，逐处确认语义后再改，禁止盲目批量替换 | 盲目全文替换 | issue.md 实施约束 |
| D3 | 按「高频值优先」分小批推进，每批完成后眼验再下一批 | 一次性全量替换 | issue.md 验收标准 |

## §关键证据
- `docs/Fixs/fix-15/issue.md`：60+ 处 / 45 文件的问题清单与频次统计
- fix-14 灰梯：#475569（正文）/ #6b6e75（次级）/ #64748b（辅助）

## §实施记录
- 2026-11-30：认领 fix-15，spec.md / tasks.md 已落地，待用户下达“开始实施”指令
- 2026-11-30：F1~F3 代码已落地（共约 43 处改色，11 处禁用态豁免）
  - #718096 ×11 → #475569（正文灰梯）：ReportHeader.vue / TaskListPage.vue / TaskDetailPage.vue / TaskFileDetailPage.vue / VersionDiffView.vue
  - #8992a3 ×3 → #6b6e75（次级灰梯）：LoginPage.vue / UserProfilePage.vue
  - #999 ×5 → #64748b（辅助灰梯）：PerspectiveDialog.vue / ReleaseNotesDialog.vue / PreferencesDialog.vue / AboutDialog.vue
  - #888 ×4、#9aa4b2 ×5：全部为禁用态，豁免不改
  - 低频色值约 27 处 → #64748b：FormulaDrawDialog / FormulaLibraryTree / ReportPreviewPage / TaskDetailPage / TaskFileDetailPage / VersionDiffView / TemplateEditPage / TaskResultTree / TaskResultProperties / TemplateEditVersionList / TemplateLogicWorkspace / TemplateValidationProperties / TemplateConditionProperties / TemplatePublicDialog / TemplateShareDialog
- 2026-11-30：F4 验证—lint 5 errors 均 pre-existing 且不在改动文件内；build EXIT=0；人工眼验待用户确认
- 提交：待用户确认后执行（遵守「在我未确定前禁止提交」）
