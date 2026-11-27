# task-01.9 任务清单：ICD 详情界面优化

状态：✅ 已闭环（2026-11-27，前端提交 2905abd）

## §0 开工前基线

- 前端 git 仓库：`main`，`83ac86e`（task-01.7）之后工作区应干净
- 决策 D1~D4 已确认（spec §3）；analysis.md 行号为实施定位依据
- 性能敏感区约束：FieldTable 内部机制不动；commit 链路不回退

## §流程进度总览

| 流程 | 名称 | 状态 | 落点 |
|---|---|---|---|
| F1 | 余度报文折叠 | ✅ 已完成 | `RedundancyPeerTable.vue` |
| F2 | 去铅笔 + 默认编辑态 | ✅ 已完成 | `AsyncDetail.vue`、`TemplateDetail.vue`、**`StofDetail.vue`（实施时新增发现，见实施记录）**、`message-detail.css` |
| F3 | 标签栏防御性修复 | ✅ 已完成 | `TabPanel.vue` |
| F4 | 构建验证 | ✅ 已完成 | lint EXIT=0（0 新增警告）；build EXIT=0；test:icd 6/6 |
| F5 | 人工眼验 | ✅ 已完成 | 用户 2026-11-27 眼验通过 |
| F6 | 提交回填 | ✅ 已完成 | 前端 2905abd；看板/spec §9 同步 |

## §F1 余度报文折叠

| 步骤 | 内容 | → 期望 |
|---|---|---|
| F1.1 | `collapsed = ref(false)`；标题行 `@click` 切换 + `cursor: pointer` + hover；chevron 图标随状态（展开态显「折叠」、收起态显「展开」） | 标题行可点击 |
| F1.2 | 表格区 `v-show="!collapsed"`；添加按钮 `@click.stop` 隔离；计数徽标常显 | 折叠仅剩标题行 |

## §F2 去铅笔 + 默认编辑态

| 步骤 | 内容 | → 期望 |
|---|---|---|
| F2.1 | AsyncDetail.vue：删铅笔按钮模板段、`IconRename` import、`toggleEditing`；`isEditing = ref(checkPermi(['icd:manage']))` | 铅笔消失，有权限默认深字 |
| F2.2 | TemplateDetail.vue：同构改动 | 同上 |
| F2.3 | message-detail.css：删 `.rename-icon` / `.rename-icon.is-editing` | 无死样式 |

## §F3 标签栏防御性修复

| 步骤 | 内容 | → 期望 |
|---|---|---|
| F3.1 | TabPanel.vue：滚动条轨道透明；`.panel-header` 防撑破；`.tab-label` max-width + ellipsis + `title` | 多分辨率无硬截断、无灰条 |

## §F4 构建验证

| 步骤 | 内容 | → 期望 |
|---|---|---|
| F4.1 | `npm run lint` | 0 errors，改动文件 0 警告 |
| F4.2 | `npm run build` | EXIT=0 |
| F4.3 | `npm run test:icd` | 全绿 |

## §F5 人工眼验

| 步骤 | 内容 | → 期望 |
|---|---|---|
| F5.1 | dev 按 spec §6 清单 8 条逐条核对 | 全过（人工眼验） |

## §F6 提交回填

| 步骤 | 内容 | → 期望 |
|---|---|---|
| F6.1 | `git add` 目标文件，约定式中文提交 | 一次提交 |
| F6.2 | 回填 tasks/spec §9/看板 + docs 提交 | 三处同步 |

## §未完成/移交项

| 项 | 原因 | 移交给 | 看板编号 |
|---|---|---|---|
| 无 | — | — | — |

## §决策记录

| ID | 决策 | 结果 |
|---|---|---|
| D1 | 编辑态由 `checkPermi(['icd:manage'])` 派生，无权限保持只读灰字 | ✅ 用户确认 |
| D2 | 余度折叠默认展开、不记忆 | ✅ 用户确认 |
| D3 | 仅修 TabPanel 顶层标签栏 | ✅ 用户确认 |
| D4 | 标签栏防御性修复 + 眼验迭代 | ✅ 用户确认 |

## §关键证据

- F2 残留核查：grep `IconRename|toggleEditing|rename-icon` → 仅剩 `treeContextMenu.js`、`TemplateEditVersionList.vue` 的同名图标 import（树节点重命名/模板版本重命名，与本需求无关，不改动）
- F4 lint：5 个改动文件 `npx eslint` → 0 errors，6 warnings 均为存量 `_panelKey/_tabId` prop 命名（非本次改动行）
- F4 build：`✓ built in 27.66s`，EXIT=0
- F4 test:icd：6 tests / 6 pass / 0 fail（118ms）
- F7 提交：前端 `2905abd`（6 files changed, 53 insertions(+), 89 deletions(-)），`git add` 仅 6 个目标文件
- F5 眼验：用户确认三项功能均正常（折叠交互 / 铅笔消失默认编辑态 / 标签栏多分辨率显示）

## §实施记录

- **实施时发现第三个详情页 `StofDetail.vue`**（探索阶段遗漏）与 AsyncDetail/TemplateDetail 同构（铅笔按钮 + toggleEditing + isEditing），已一并按 F2 处理，共 4 文件（3 详情页 + css）
- `checkPermi` 已核实签名：`normalizeRequired(value)` 归一化，string/array 均兼容；三个详情页分别按各自文件既有风格引用（`@utils/permission` / `@renderer/utils/permission`）
- TabPanel 根因（代码推导，待眼验确认）：窄屏标签溢出 → nav-wrap 出现 3px 横向滚动条 → 内容区高度 23-3=20px < item 固定 22px → 溢出错乱 + 轨道 `#f0f0f0` 灰条常驻。修复：nav-wrap 高度 `calc(100% + 3px)` 让滚动条占位不挤压内容 + 轨道透明 + `.tab-label` max-width 160px 软截断（ellipsis + `:title` 全名）
- FieldTable.vue 未改动（符合「不动内部机制」约束）；`watch(editable)` 退出 commit 链路保留（editable 恒 true 时该 watch 不触发，无害）
