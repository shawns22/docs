# fix-15 任务规格：长尾中性浅灰蓝文字归一

状态：**🟡 执行中**（2026-11-30）

> 本文档为执行前快照，内容未随实施改动；实际落地与本文的差异见文末「§9 实施后差异」。

## 0a 上游依据
- `docs/Refs/01-飞参判读平台后端AI协作工作流程与标准-20261125.md` §2、§3、§4
- `docs/Fixs/fix-15/issue.md`（2026-11-29 全量审计问题清单，60+ 处 / 45 文件）
- fix-14 已就位的灰梯（#475569 / #6b6e75 / #64748b）与 EP 文字变量

## 0b 接手的前置问题
- 无前置问题，看板为空看板（fix-15 已在看板 §4.2 立项，本会话认领实施）

## 1. 任务目标
做什么：
- 把全 src 中三灰映射之外的散落中性浅灰蓝文字（#718096 / #8992a3 / #999 / #888 / #9aa4b2 等 60+ 处 / 45 文件），按 fix-14 已就位的灰梯归一，消除「文字发灰不清楚」的问题。
- 正文类文字全部达到 ≥4.5:1 对比度；禁用态 / 占位符 / 装饰用色不受影响；状态色与链接色零改动。

什么算成：
- 受影响的 45 个文件全部经逐处语义确认后改色，未漏改正文类浅灰。
- `npm run lint` EXIT=0，`npm run build` EXIT=0，分批人工眼验通过。

本任务不碰：
- 不改状态色（#16a34a / #f56c6c / #e6a23c / #67c23a / #d97706 等）。
- 不改链接 / 主题蓝（#409eff / #2f7ff0 / #467eaa 等）。
- 不改白字反色、占位符 / 禁用态色（#c0c4cc / #a8abb2 及确认为 `.is-disabled` 的用色）。
- 不改后端、不改逻辑代码，仅改前端 CSS / inline style 色值。

### 1.3 任务分解（流程 → 步骤）
| 流程 | 名称 | 目标 | 产物 | 验收判据 | 对应 spec 章节 |
| F1 | 高频值优先审计 | 按 issue.md 频次从高到低锁定首批待改色文件 | 候选文件清单 + 色值语义确认记录 | 首批文件完成逐处语义确认 | §2、§4 |
| F2 | 首批实施改色 | 高频色值（#718096 ×7、#8992a3 ×5 等）改为 fix-14 灰梯 | 涉及文件的 CSS / inline 色值改动 | 首批文件 lint 无新增 error，眼验通过 | §2、§4、§6 |
| F3 | 长尾余下文件实施 | 其余低频色值（#999、#888、#9aa4b2 等）逐处语义确认后改色 | 其余文件的色值改动 | 全 45 文件完成，无漏改正文类浅灰 | §2、§4、§6 |
| F4 | 验证 | lint + build 全绿，分批人工眼验 | 终端输出 + 眼验记录 | lint EXIT=0，build EXIT=0，眼验通过 | §6 |

## 2. 规格来源与出入
- 来源：fix-15/issue.md 2026-11-29 全量审计问题清单；fix-14 已就位的灰梯
- 出入：issue.md 中「不在本 fix 范围」的状态色 / 链接色 / 占位符 / 禁用态，本任务零改动

## 3. 决策点（已确认）
| ID | 决策 | 备选 | 结果 |
| D1 | 归一目标色梯使用 fix-14 已就位的 #475569（正文）/ #6b6e75（次级）/ #64748b（辅助） | 另选新色梯 | issue.md 已明确复用 fix-14 灰梯 |
| D2 | 同一色值若混有正文与禁用态（如 #9aa4b2），必须逐处确认语义后再改，禁止盲目批量替换 | 盲目全文替换 | issue.md 实施约束已明确 |
| D3 | 按「高频值优先」分小批推进，每批完成后眼验再下一批 | 一次性全量替换 | issue.md 验收标准已明确 |

## 4. 实施范围
新建 / 改动：
- `docs/Fixs/fix-15/spec.md`（本文件，新建）
- `docs/Fixs/fix-15/tasks.md`（新建）
- 前端约 45 个文件中的约 60+ 处色值（具体文件清单以 F1 审计产出为准，实施时再列出）
测试改动：无（纯 UI 色值改动，无新增测试）
禁区外存量改动：无

## 5. 关键行为契约
- 每处改色前必须确认该色值在此处的语义（正文 / 标签 / 提示 / 禁用 / 装饰），仅正文类文字改为灰梯颜色。
- 禁用态 / 占位符 / 装饰用色保持不变。
- 状态色与链接色不接触。

## 6. 验证方案
| 层级 | 做法 | 期望输出 |
| 审计 | F1 产出候选文件清单 + 色值语义确认记录 | 清单与记录落入 fix-15 目录 |
| 编译 | `npm run lint`（前端） | EXIT=0，0 errors（不新增 error） |
| 构建 | `npm run build`（前端） | EXIT=0 |
| 实测 | 分批人工眼验（每批改完立即眼验） | 正文类文字不再发灰，对比度 ≥4.5:1；禁用态 / 占位符无意外变化 |

## 7. 风险
- 盲目批量替换可能误伤禁用态文字，导致禁用控件不可区分。处置：严格执行 D2 逐处确认，改完立即眼验。
- 45 个文件分散，易漏改。处置：F1 产出清单，按清单逐条勾选。

## 8. 待澄清项
- 无

## 9. 实施后差异
- 仅改 CSS `color`，未改 DOM 结构与 JS 逻辑；未涉及后端、雪花 ID、路由。
- 共约 43 处正文类文字改色，11 处禁用态豁免：
  - #718096 ×11 → #475569（正文）：ReportHeader.vue / TaskListPage.vue / TaskDetailPage.vue / TaskFileDetailPage.vue / VersionDiffView.vue
  - #8992a3 ×3 → #6b6e75（次级）：LoginPage.vue / UserProfilePage.vue
  - #999 ×5 → #64748b（辅助）：PerspectiveDialog.vue / ReleaseNotesDialog.vue / PreferencesDialog.vue / AboutDialog.vue
  - #888 ×4、#9aa4b2 ×5：全部为禁用态（.btn:disabled / .el-button.is-disabled），豁免不改
  - 低频色值约 27 处 → #64748b：FormulaDrawDialog / FormulaLibraryTree / ReportPreviewPage / TaskDetailPage / TaskFileDetailPage / VersionDiffView / TemplateEditPage / TaskResultTree / TaskResultProperties / TemplateEditVersionList / TemplateLogicWorkspace / TemplateValidationProperties / TemplateConditionProperties / TemplatePublicDialog / TemplateShareDialog
- TemplateRuleProperties.vue:812 #9ca3af 为 .stage-option.disabled 禁用态，豁免
- lint：5 errors 均 pre-existing，不在本次改动文件内；build EXIT=0；人工眼验待用户确认。
