# task-01.7 任务清单：左边栏顶部收起/展开按钮 + 宽度阈值驱动名称显示

状态：✅ 已闭环（2026-11-27，前端提交 83ac86e）

## §0 开工前基线

- 前端 git 仓库：`main` 分支；工作区有 1 处未提交改动 `src/renderer/src/stores/layout/panelStore.js`（`left: { showLabels: true, width: 60 }`）——经核实为 **task-01.5 收口遗漏**（f5e8636 仅含 perspectiveOptions.js 与 ICDProjectTree.vue），随本任务 S5 一并入库（spec D6）
- docs/ 看板：task-01.7 已在 §3 执行中登记
- 图标资产源（用户指定，图样已眼验确认）：
  - `tempFile/图标素材/侧边栏/侧边栏-展开.png`（512×512）、`tempFile/图标素材/侧边栏/侧边栏-展开-64.png`（64×64）
  - `tempFile/图标素材/侧边栏/侧边栏-收起.png`（512×512）、`tempFile/图标素材/侧边栏/侧边栏-收起-64.png`（64×64）
  - v1 备份：`tempFile/图标素材/侧边栏/侧边栏图标备份-20261127-v1/`；生成脚本 `tempFile/图标素材/侧边栏/draw_sidebar_icons.py`
- 核心代码事实：
  - `FastViewBar.vue`：右键菜单 L65-107 / 拖拽 L109-160 / 双击 L163-169 / 模板 L186-270 / 菜单样式 L429-464
  - `panelStore.js`：`fastViewBarStates` L27-31 / `toggleFastViewBarLabels` L45-55（仅 FastViewBar.vue:90 一处调用）/ 快照 L145-185
- 现状确认：
  - left `{ showLabels: true, width: 60 }`，right `{ showLabels: false, width: 28 }`，bottom `{ showLabels: false, height: 32 }`
  - 名称显隐由布尔 `showLabels` 驱动（右键菜单唯一入口），与宽度无关
  - 拖拽三栏统一 2%~8% 视口；双击 left 恢复 80/28

## §流程进度总览

| 流程 | 名称 | 状态 | 落点（产物路径） |
|---|---|---|---|
| F1 | 图标资产入库 | ✅ 已完成 | `src/renderer/src/assets/sidebar/侧边栏-{展开,收起}{,-64}.png`（4 文件） |
| F2 | 右键菜单移除 | ✅ 已完成 | `FastViewBar.vue`、`panelStore.js` |
| F3 | 宽度阈值派生与拖拽约束 | ✅ 已完成 | `FastViewBar.vue` |
| F4 | 顶部收起/展开按钮 | ✅ 已完成 | `FastViewBar.vue` |
| F5 | 构建验证 | ✅ 已完成 | lint EXIT=0（改动文件 0 警告）；build EXIT=0 |
| F6 | 人工眼验回归 | ✅ 已完成 | 第一轮 3 项反馈修正（§眼验反馈修正），第二轮眼验通过 |
| F7 | 提交与回填 | ✅ 已完成 | 前端 83ac86e；看板/tasks/spec §9 同步回填 |

## §F1 图标资产入库

目标：把用户确认的 4 个 PNG 图标复制进前端仓库资产目录。

| 步骤 | 内容 | → 期望 |
|---|---|---|
| F1.1 | 复制 `tempFile/图标素材/侧边栏/侧边栏-{展开,收起}.png` 与 `侧边栏-{展开,收起}-64.png` 共 4 个文件到 `src/renderer/src/assets/sidebar/` | 4 文件存在，尺寸 512/64 与源一致，字节数一致 |

## §F2 右键菜单移除

目标：三栏全部移除右键菜单（含唯一菜单项「显示工具窗口名称」）及配套死代码。

| 步骤 | 内容 | → 期望 |
|---|---|---|
| F2.1 | `FastViewBar.vue` script 删：`contextMenu` ref、`showContextMenu` / `hideContextMenu` / `toggleLabels` / `handleClickOutside`、`onMounted`/`onUnmounted` document click 监听 | 无残留引用 |
| F2.2 | `FastViewBar.vue` 模板删：根节点 `@contextmenu="showContextMenu"`、Teleport 右键菜单块 | 右键不再弹自定义菜单 |
| F2.3 | `FastViewBar.vue` 样式删：`.fast-view-context-menu` / `.menu-item` / `.check-icon` | 样式无死代码 |
| F2.4 | `panelStore.js` 删 `toggleFastViewBarLabels` 函数与 return 导出、`fastViewBarStates` 删 `showLabels` 字段（left `{ width: 60 }`，right `{ width: 28 }`，bottom `{ height: 32 }`） | 全仓 grep 无 `toggleFastViewBarLabels` 引用 |

## §F3 宽度阈值派生与拖拽约束

目标：名称显隐从布尔开关改为宽度阈值驱动；调整左边栏拖拽约束。

| 步骤 | 内容 | → 期望 |
|---|---|---|
| F3.1 | `FastViewBar.vue` 顶部定义常量 `LABEL_MIN_WIDTH = 40` / `COLLAPSED_WIDTH = 28` / `EXPANDED_WIDTH = 60` | 常量集中可调 |
| F3.2 | `showLabels` computed 改为：水平栏恒 false；竖直栏 `barState.width >= LABEL_MIN_WIDTH` | 拖拽跨 40px 名称显隐联动 |
| F3.3 | `handleResize` left 分支下限改 `COLLAPSED_WIDTH`（固定 28），right/bottom 维持 2%~8% | 左边栏最窄 28px |
| F3.4 | `resetSize` 改为 left→60 / right→28 / bottom→32（不再读 showLabels） | 双击恢复默认宽度 |

## §F4 顶部收起/展开按钮

目标：左边栏顶部新增收起/展开按钮，图标随状态切换。

| 步骤 | 内容 | → 期望 |
|---|---|---|
| F4.1 | import 两个 `-64` PNG 图标 | import 路径正确 |
| F4.2 | 模板：`.fast-view-items` 前新增按钮（`v-if="position === 'left'"`），收起态显「展开」图标 `>`、展开态显「收起」图标 `<`，点击 `updateFastViewBarSize('left', 28/60)` | 交互符合 spec §5 契约 |
| F4.3 | 样式：`.collapse-toggle`（顶部固定、不随列表滚动、28px 最窄下不溢出） | 视觉正常（人工眼验） |

## §F5 构建验证

目标：静态检查与构建绿。

| 步骤 | 内容 | → 期望 |
|---|---|---|
| F5.1 | `npm run lint` | 0 errors，EXIT=0 |
| F5.2 | `npm run build` | EXIT=0 |

## §F6 人工眼验回归

目标：dev 模式按 spec §6 清单逐条核对。

| 步骤 | 内容 | → 期望 |
|---|---|---|
| F6.1 | `npm run dev`，按 spec §6 眼验清单 8 条逐条核对 | 全部通过（人工眼验） |

## §F7 提交与回填

目标：前端仓库单独提交，文档回填闭环。

| 步骤 | 内容 | → 期望 |
|---|---|---|
| F7.1 | `git add` 仅目标文件（4 PNG + FastViewBar.vue + panelStore.js），约定式提交（中文描述，注明含 task-01.5 遗漏的 panelStore 默认值） | 一个任务一次提交 |
| F7.2 | 回填 tasks 状态/关键证据/实施记录、spec §9、看板（状态 + hash） | 三处同步 |

## §未完成/移交项

| 项 | 原因 | 移交给 | 看板编号 |
|---|---|---|---|
| 无 | — | — | — |

## §决策记录

| ID | 决策 | 备选 | 结果 |
|---|---|---|---|
| D1 | 40px = 名称显示宽度分界阈值（≥40 显示名称），常量可调 | 最小宽度+40 联动 | ✅ 用户确认（2026-11-27） |
| D2 | 展开按钮恢复固定 60px | 拖拽上限 / 记住上次宽度 | ✅ 用户确认（2026-11-27） |
| D3 | 右键菜单三栏全移除 | 仅 left 移除 | ✅ 用户确认（2026-11-27） |
| D4 | 按钮图标 = 点击后的动作（展开态显收起图标、收起态显展开图标） | 图标示当前状态 | 采用动作语义（lucide 惯例） |
| D5 | 图标直接入库用户指定的 4 个 PNG（组件引用 `-64` 版本） | SVG 复刻（被否决：用户明确指定 PNG 资产） | ✅ 用户指定（2026-11-27） |
| D6 | task-01.5 遗漏的 panelStore 默认展开改动随本任务一并入库并注明 | 拆出单独补提交 | 并入本任务 |

## §眼验反馈修正（第一轮，2026-11-27）

用户眼验截图反馈 3 项（决策 D7~D9，详见 spec §3）：

| # | 反馈 | 根因 | 修正 |
|---|---|---|---|
| 1 | 展开收起图标太小 | PNG 画布四周透明边距占 ~50%，16px 显示时图形实际仅 ~8px | `draw_sidebar_icons.py` 加 `crop_to_content()`（auto-crop + 4% 边距）重新出图（319×319，图形占 ~92%），4 文件重新入库；`.collapse-toggle-icon` 16→20px |
| 2 | 手动拖拽最大宽度太宽 | 上限 8% 视口（1920 屏约 154px） | 新增常量 `DRAG_MAX_WIDTH = 120`（panelStore.js 导出），left 上限 `min(120, 8% 视口)` |
| 3 | 软件启动默认展开状态 | 快照记住上次收起态（width=28），重启仍收起 | `panelStore.js` `fromSnapshot`：left 回放宽度 < 40 时重置为 60；展开态拖拽宽度仍记忆（收起态不跨会话） |

配套调整：4 个常量从 FastViewBar.vue 本地定义移至 `panelStore.js` 顶部导出（store 回放逻辑与组件共用单一真源）。

修正后 `npx eslint FastViewBar.vue panelStore.js` → 0 errors 0 warnings，EXIT=0。

## §关键证据

- F1：`assets/sidebar/` 下 4 个 PNG 就位（侧边栏-收起-64.png 1223B / 侧边栏-收起.png 6835B / 侧边栏-展开-64.png 1255B / 侧边栏-展开.png 6842B）
- F2 残留引用核查：全仓 grep `toggleFastViewBarLabels` 零命中；`showLabels` 仅剩 FastViewBar.vue 内部 computed 定义与模板消费（阈值派生新实现），无旧布尔字段引用
- F5 lint：`npx eslint FastViewBar.vue panelStore.js` → 0 errors 0 warnings，EXIT=0；全仓 `npm run lint` EXIT=0（仅存量文件的 prettier warning，与本次改动无关）
- F5 build：`npm run build` → `✓ built in`（main 375ms / preload 20ms / renderer 完成），EXIT=0
- F7 提交：前端 `83ac86e`（6 files changed, 86 insertions(+), 107 deletions(-)：4 PNG 新增 + FastViewBar.vue / panelStore.js），`git add` 仅 6 个目标文件，工作区无无关改动带入

## §实施记录

- `showLabels` computed 引用 `isHorizontal`，注意定义顺序（先 `isHorizontal` 后 `showLabels`，避免 use-before-define）
- 初版实现引入 2 处 prettier 警告（`handleResize` minSize 换行、`resetSize` 三元换行），按 prettier 建议修正后单文件 lint 归零
- 删除右键菜单后 `onMounted`/`onUnmounted` 不再使用，已从 vue import 中移除（`ref` 仍被拖拽 `isResizing` 使用）
- 眼验修正轮把 4 个常量从组件本地移至 `panelStore.js` 导出（快照回放与组件共用单一真源），spec §5 契约已同步
- 跨仓提交：前端 `83ac86e`（frontend 仓库，单独一次提交）；docs 文档随闭环单独提交

## §前序阶段记录（图标生成，2026-11-27 已闭环）

- 备份 v1 产物与脚本 → `tempFile/图标素材/侧边栏/侧边栏图标备份-20261127-v1/`（5 文件）✅
- 修复 `draw_sidebar_icons.py`：`render()` `global` 双重缩放致收起图形画出画布外（根因）；箭头移入面板内部右区居中、面板整体居中 ✅
- 重生成 `tempFile/图标素材/侧边栏/侧边栏-{展开,收起}{,-64}.png`，机器自查通过、用户眼验确认图样 ✅
