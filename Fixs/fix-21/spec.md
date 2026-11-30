# fix-21 任务规格：绘图变量区字体归一 + 绘图按钮高度 30px

状态：**🟡 执行中**（2026-11-30）

> 本文档为执行前快照，内容未随实施改动；实际落地与本文的差异见文末「§9 实施后差异」。

## 0a 上游依据
- 01 号协作标准 `docs/Refs/01-飞参判读平台后端AI协作工作流程与标准-20261125.md` §2、§3、§4
- VariableTable.vue 与 MessageTree.vue 真实代码（color 色值与 `.btn-plot` 高度）
- 用户本次会话提出的两点反馈：绘图变量选择区域字体发灰不清晰；VariableTable.vue 里的“绘图”按钮高度需调整

## 0b 接手的前置问题
- 无前置问题，看板为空看板（新增 fix，不在既有 §4.2 行中）

## 1. 任务目标
做什么：
1. 把 VariableTable.vue 里发灰的文字统一改为正文色 `#303133`，消除发灰不清晰：表头 `#4b5563`、父行偏移 `#46536a`、子行整行 `#5a6675`、子行偏移 `#7a8699`。
2. 把 MessageTree.vue 里空态“无”的色值 `#6b6e75` 改为正文色 `#303133`。
3. 把 VariableTable.vue 里的“绘图”按钮（`.btn-plot`）高度从 `18px` 调整为 `30px`。
什么算成：`npm run lint` EXIT=0，`npm run build` EXIT=0，人工眼验通过（字体清晰不发灰，绘图按钮高度 30px）。
本任务不碰：不改动任何业务逻辑、不改动后端、不改动其他前端页面、不改动 DOM 结构与 JS 逻辑。

### 1.3 任务分解（流程 → 步骤）
| 流程 | 名称 | 目标 | 产物 | 验收判据 | 对应 spec 章节 |
| F1 | VariableTable.vue 字色归一 | 表头/偏移列/子行文字不再发灰 | VariableTable.vue | color 全部改为 `#303133`，lint 0 错误 | §2 |
| F2 | MessageTree.vue 空态字色归一 | “无”空态不再发灰 | MessageTree.vue | `.tree-empty` color 改为 `#303133` | §2 |
| F3 | `.btn-plot` 高度调整 | 绘图按钮高度 18px→30px | VariableTable.vue | `.btn-plot` height: 30px | §2 |
| F4 | 验证 | lint + build 全绿，人工眼验 | 终端输出 + 眼验记录 | lint EXIT=0，build EXIT=0，眼验通过 | §6 |

## 2. 规格来源与出入
- 来源：用户在本次会话提出的两点反馈（字体发灰、查询按钮高度）
- 出入：无

## 3. 决策点（已确认）
| ID | 决策 | 备选 | 结果 |
| D1 | 发灰色统一改为正文色 `#303133` | 保留部分浅灰作为次级文字 | 用户确认：按建议修改，统一正文色 |
| D2 | `.btn-plot` 高度 18px→30px | 保持 18px / 改其他数值 | 用户确认：改为 30px |

## 4. 实施范围
新建 / 改动：
- `frontend/flight-platform-frontend/src/renderer/src/components/drawing/VariableTable.vue`（色值 + `.btn-plot` 高度）
- `frontend/flight-platform-frontend/src/renderer/src/components/drawing/MessageTree.vue`（`.tree-empty` 色值）
测试改动：无（纯 UI 样式改动，无新增测试）
禁区外存量改动：无

## 5. 关键行为契约
- 仅改 CSS `color` 与 `height`，不改 DOM 结构、不改 JS 逻辑。

## 6. 验证方案
| 层级 | 做法 | 期望输出 |
| 编译 | `npm run lint`（前端） | EXIT=0，0 errors |
| 构建 | `npm run build`（前端） | EXIT=0 |
| 实测 | 人工眼验绘图窗口变量列表 | 字体清晰不发灰，绘图按钮高度 30px |

## 7. 风险
- 纯样式改动，风险极低；不涉及后端、不涉及雪花 ID、不涉及路由。

## 8. 待澄清项
- 无

## 9. 实施后差异
- 仅改 CSS `color` 与 `height`，未改 DOM 结构与 JS 逻辑；未涉及后端、雪花 ID、路由。
- VariableTable.vue：表头/父行偏移/子行整行/子行偏移 color → `#303133`；`.btn-plot` height 18px→30px（letter-spacing 间距已按用户指示撤回，未入库）。
- MessageTree.vue：`.tree-empty` color `#6b6e75` → `#303133`。
- lint：5 errors 均 pre-existing，不在本次改动文件内；build EXIT=0；人工眼验待用户确认。
