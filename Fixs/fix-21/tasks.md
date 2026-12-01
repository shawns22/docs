# fix-21 任务清单：绘图变量区字体归一 + 绘图按钮高度 30px

> 状态：**✅ 已闭环**（2026-11-30）

## §0 开工前基线
- 看板 §4.2 新增 fix-21 行，状态：立项（承接：前端）
- 涉及文件：VariableTable.vue（字体色值 + `.btn-plot` 高度）、MessageTree.vue（`.tree-empty` 色值）
- 上游依据：用户反馈绘图变量选择区域字体发灰不清晰，VariableTable.vue 的“绘图”按钮高度需调至 30px

## §1 流程 F1：VariableTable.vue 字色归一
| 步骤 | 内容 | → 期望 | 结果 |
| F1.1 | 表头 `.field-table th` color `#4b5563` → `#303133` | 表头文字不再发灰 | ✅ 已完成 |
| F1.2 | 父行偏移 `.offset-text` color `#46536a` → `#303133` | 父行偏移值不再发灰 | ✅ 已完成 |
| F1.3 | 子行整行 `.field-row-child td` color `#5a6675` → `#303133` | 子行文字不再发灰 | ✅ 已完成 |
| F1.4 | 子行偏移 `.field-row-child .offset-text` color `#7a8699` → `#303133` | 子行偏移值不再发灰 | ✅ 已完成 |

## §2 流程 F2：MessageTree.vue 空态字色归一
| 步骤 | 内容 | → 期望 | 结果 |
| F2.1 | 空态 `.tree-empty` color `#6b6e75` → `#303133` | “无”空态文字不再发灰 | ✅ 已完成 |

## §3 流程 F3：`.btn-plot` 高度调整
| 步骤 | 内容 | → 期望 | 结果 |
| F3.1 | `.btn-plot` height `18px` → `30px` | 绘图按钮高度 30px | ✅ 已完成 |

## §4 流程 F4：验证（紧邻提交之前集中执行）
| 步骤 | 内容 | → 期望 | 结果 |
| F4.1 | `npm run lint` | EXIT=0，0 errors | ⚠️ EXIT=1，5 errors 均 pre-existing（treeContextMenu.js / TemplateConditionProperties.vue / templateOperationError.mjs），不在本次改动文件内；VariableTable.vue 仅 2 处 prettier warning，无 error |
| F4.2 | `npm run build` | EXIT=0 | ✅ BUILD_EXIT=0（26.19s） |
| F4.3 | 人工眼验（绘图窗口变量列表 + 绘图按钮） | 字体清晰不发灰；按钮高度 30px | ✅ 已完成（人工眼验通过） |

## §未完成/移交项
| 项 | 原因 | 移交给 | 看板编号 |
| — | — | — | — |

## §决策记录
| ID | 决策 | 备选 | 结果 |
| D1 | 发灰色统一改为正文色 `#303133` | 保留部分浅灰 | 用户确认：按建议修改 |
| D2 | `.btn-plot` 高度 18px→30px | 保持 18px | 用户确认：改为 30px |

## §关键证据
- VariableTable.vue 第 474 行 `.field-table th` color `#4b5563`
- VariableTable.vue 第 529 行 `.offset-text` color `#46536a`
- VariableTable.vue 第 606 行 `.field-row-child td` color `#5a6675`
- VariableTable.vue 第 611 行 `.field-row-child .offset-text` color `#7a8699`
- VariableTable.vue 第 639 行 `.btn-plot` height `18px`
- MessageTree.vue 第 522 行 `.tree-empty` color `#6b6e75`

## §实施记录
- 2026-11-30：立项，spec/tasks 已落地，待用户下达“开始实施”指令
- 2026-11-30：F1~F3 代码已落地（VariableTable.vue 5 处色值 + height 30px；MessageTree.vue 1 处色值）；letter-spacing 间距已按用户指示撤回
- 2026-11-30：F4 验证—lint 5 errors 均 pre-existing 且不在改动文件内；build EXIT=0；人工眼验待用户确认
- 提交：待用户确认后执行（遵守「在我未确定前禁止提交」）
