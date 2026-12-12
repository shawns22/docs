# task-01.7 任务规格：左边栏顶部收起/展开按钮 + 宽度阈值驱动名称显示

状态：**✅ 已闭环**（2026-11-27，前端提交 83ac86e；实施后差异见 §9）

> 本文档为执行前快照，内容未随实施改动；实际落地与本文的差异见文末「§9 实施后差异」。

## 0a 上游依据

- `docs/Refs/01-飞参判读平台后端AI协作工作流程与标准-20261125.md`：§3.4 spec 模板、§3.5 tasks 结构、§6 验证标准（UI 资源验收必须标注人工眼验）
- `docs/Refs/03-flight-platform-frontend-项目结构分析报告-20261125.md`：布局组件结构
- 本任务前序阶段（图标生成，已闭环）：用户眼验确认图样，资产为 `tempFile/图标素材/侧边栏/侧边栏-{展开,收起}{,-64}.png` 四个 PNG；生成脚本 `tempFile/图标素材/侧边栏/draw_sidebar_icons.py`；v1 产物备份于 `tempFile/图标素材/侧边栏/侧边栏图标备份-20261127-v1/`
- 代码事实（均已核实）：
  - `src/renderer/src/components/layout/FastViewBar.vue:65-107`：右键菜单（`contextMenu` / `showContextMenu` / `toggleLabels` / `handleClickOutside` + document click 监听）
  - `FastViewBar.vue:109-160`：拖拽调整宽度，三栏统一限制 2%~8% 视口
  - `FastViewBar.vue:163-169`：双击 `resetSize`（left 展开态恢复 80 / 收起态 28）
  - `FastViewBar.vue:186-270`：模板 `@contextmenu` 绑定、Teleport 右键菜单、`showLabels` 控制 `:title` 与 `item-label` 的 `v-if`
  - `FastViewBar.vue:273-464`：样式（含右键菜单 `.fast-view-context-menu` / `.menu-item` / `.check-icon`）
  - `src/renderer/src/stores/layout/panelStore.js:27-31`：`fastViewBarStates`（left `{ showLabels: true, width: 60 }`）
  - `panelStore.js:45-55`：`toggleFastViewBarLabels`（全仓仅 `FastViewBar.vue:90` 一处调用）
  - `panelStore.js:145-150`：`toSnapshot`/`fromSnapshot` 持久化 `fastViewBarStates`（layout 快照机制，无 localStorage 直存）
  - `src/renderer/src/data/layout/fastViewBarItems.js`：侧栏项注册表，图标以 `import X from '@/assets/...'` 方式引用
  - `src/renderer/src/assets/sidebar/`：现有侧栏图标目录（SVG/PNG 混用，中文文件名常见）
  - **git 基线**：前端仓库工作区有 1 处未提交改动 `panelStore.js`（`left: { showLabels: true, width: 60 }`）——这是 **task-01.5 收口遗漏**（提交 f5e8636 仅含 perspectiveOptions.js 与 ICDProjectTree.vue，默认展开的 store 侧改动漏提交）。该改动随本任务 S5 的 panelStore 改造一并入库

## 0b 接手的前置问题

| 看板项 | 判定 | 理由 |
|---|---|---|
| — | 无适用 | 看板 §4.2 现有 fix-02/03/04 均与本任务无关 |

## 1. 任务目标

- 做什么：
  1. **移除 FastViewBar 右键菜单**（三栏全部移除，含「显示工具窗口名称」菜单项及全部配套逻辑/样式）；
  2. **左边栏顶部新增收起/展开按钮**，点击在最小宽度（28px，仅图标）与展开宽度（60px，图标+名称）之间切换，按钮图标随状态切换（入库用户确认的 PNG 图标）；
  3. **名称显示改为宽度阈值驱动**：竖直栏（left/right）宽度 ≥ 40px 显示名称，< 40px 仅显示图标；40px 为代码常量可调；
  4. **左边栏拖拽下限固定 28px**（上限维持 8% 视口），手动拖拽跨阈值时名称显隐联动。
- 什么算成：三栏右键菜单不再弹出；按钮点击 28↔60 正确切换且图标/名称联动正确；拖拽过 40px 阈值名称显隐正确；默认展开 60px 显示图标+名称；`npm run lint` 0 errors、`npm run build` EXIT=0；人工眼验通过。
- 本任务不碰什么：right/bottom 的拖拽约束与默认尺寸；`fastViewBarItems` 业务项与权限逻辑；layout 快照机制；`TreePanel.vue`（页面内树面板，另一套收起逻辑）；后端。

## 1.3 任务分解（流程 → 步骤）

| 流程 | 名称 | 目标 | 产物 | 验收判据 | 对应 spec 章节 |
|---|---|---|---|---|---|
| F1 | 图标资产入库 | 把用户确认的 4 个 PNG 图标复制进 `assets/sidebar/` | `侧边栏-展开.png` / `侧边栏-展开-64.png` / `侧边栏-收起.png` / `侧边栏-收起-64.png` | 4 文件存在、尺寸/字节数与源一致；组件内 16px 显示可辨识（人工眼验） | §4 |
| F2 | 右键菜单移除 | FastViewBar.vue 删右键菜单全套；panelStore.js 删 `toggleFastViewBarLabels` 与 `showLabels` 字段 | 改后两个文件 | 全仓 grep 无残留引用；`npm run lint` 通过 | §5 |
| F3 | 宽度阈值派生与拖拽约束 | 常量定义（40/28/60）；`showLabels` 改宽度派生；left 拖拽下限固定 28；双击恢复 left→60/right→28/bottom→32 | 改后 FastViewBar.vue | 代码符合 §5 契约；lint 通过 | §5 |
| F4 | 顶部收起/展开按钮 | left 顶部按钮（仅 left 渲染），点击 28↔60，图标/`title` 随状态切换 | 改后 FastViewBar.vue | 交互符合 §5 契约；图标显示正确（人工眼验） | §5 |
| F5 | 构建验证 | lint + build | — | `npm run lint` 0 errors；`npm run build` EXIT=0 | §6 |
| F6 | 人工眼验回归 | dev 模式按清单逐条核对 | 眼验记录 | §6 清单 8 条全部通过（人工眼验） | §6 |
| F7 | 提交与回填 | 前端仓库单独提交；tasks/spec §9/看板回填 | 提交 hash | 一个任务一次提交；`git add` 仅目标文件 | — |

## 2. 规格来源与出入

| 来源 | 原文 | 仓库事实 | 本任务采用 |
|---|---|---|---|
| 用户 2026-11-27 需求 | 不需要右键菜单；侧边栏顶部放收起/展开按钮，点击切换图标；最小宽度仅图标、展开显示名称；可拖拽，宽度阈值控制名称显隐；默认展开 | 右键菜单是三栏共用的唯一名称切换入口；宽度状态在 panelStore + layout 快照 | 按 D1~D4 决策落地 |
| 用户 2026-11-27 指定 | 「图标资源是这些」：`tempFile/图标素材/侧边栏/侧边栏-收起-64.png` / `侧边栏-收起.png` / `侧边栏-展开-64.png` / `侧边栏-展开.png` | 图样已经前序阶段眼验确认 | 直接入库 4 个 PNG（D5） |
| 前序阶段（图标生成） | 已确认两张 PNG 图样 | `tempFile/图标素材/侧边栏/侧边栏-*.png`（512 主尺寸 + 64 检阅尺寸） | 同上 |

## 3. 决策点（已确认）

| ID | 决策 | 备选 | 结果 |
|---|---|---|---|
| D1 | 「40px」= 名称显示的**宽度分界阈值**（≥40 显示名称，<40 仅图标），常量可调 | 阈值 = 最小宽度+40（联动） | **用户确认前者**（2026-11-27） |
| D2 | 点击「展开」按钮宽度恢复**固定 60px**（与现行默认展开宽度一致） | 拖拽上限（8% 视口）/ 记住上次拖拽宽度 | **用户确认固定 60px**（2026-11-27） |
| D3 | 右键菜单**三栏全移除**（left/right/bottom 共用同一份组件代码）；right/bottom 名称显示跟随宽度阈值 | 仅 left 移除，right/bottom 保留右键菜单 | **用户确认三栏全移除**（2026-11-27） |
| D4 | 按钮图标语义 = **点击后的动作**：展开态（width≥40）显示「收起」图标，收起态显示「展开」图标 | 图标表示当前状态 | 采用动作语义（lucide panel-left-open/close 惯例，与已确认图样方向一致） |
| D5 | 图标资产**直接入库用户指定的 4 个 PNG**（512 主尺寸 + 64 检阅尺寸 × 展开/收起），组件引用 `-64` 版本（16px 显示的 4 倍余量，高清屏亦够） | A. SVG 复刻图样（矢量任意尺寸清晰）——被否决：用户明确指定资产为此 4 个 PNG；B. 仅入库 512 主尺寸 | 采用直用 PNG，4 文件全入库 |
| D6 | task-01.5 遗漏的 `panelStore.js` 未提交改动（left 默认展开）随本任务 S5 一并入库并在提交信息注明归属 | 拆出单独补提交（同文件同段改动，拆分会造成两次提交两次冲突） | 并入本任务提交 |
| D7 | 图标重新满幅化出图（auto-crop 裁掉透明边距、留 4% 边距，图形占画布 ~92%）+ 显示尺寸 16→20px | 仅调大 CSS 显示尺寸（图形占比小，治标） | 第一轮眼验反馈「图标太小」后修正：v1 图形仅占画布 ~50%，16px 显示时图形实际 ~8px |
| D8 | 左侧栏拖拽上限收紧为固定常量 `DRAG_MAX_WIDTH = 120`（与 8% 视口取小兜底） | 维持 8% 视口（1920 屏约 154px，用户反馈过宽） | 第一轮眼验反馈「最大宽度太宽」后修正；常量可调 |
| D9 | 启动默认展开语义：快照回放时左边栏宽度低于阈值则重置为展开宽度 60；展开态的手动拖拽宽度仍跨会话记忆 | 收起/宽度完全记忆（违背「启动默认展开」）/ 完全不记忆（丢拖拽宽度） | 第一轮眼验反馈「软件启动默认展开状态」后修正：收起态不跨会话 |

## 4. 实施范围

### 新建
- `src/renderer/src/assets/sidebar/侧边栏-展开.png`（512×512，源自 `tempFile/图标素材/侧边栏/侧边栏-展开.png`）
- `src/renderer/src/assets/sidebar/侧边栏-展开-64.png`（64×64，源自 `tempFile/图标素材/侧边栏/侧边栏-展开-64.png`）
- `src/renderer/src/assets/sidebar/侧边栏-收起.png`（512×512，源自 `tempFile/图标素材/侧边栏/侧边栏-收起.png`）
- `src/renderer/src/assets/sidebar/侧边栏-收起-64.png`（64×64，源自 `tempFile/图标素材/侧边栏/侧边栏-收起-64.png`）

### 修改
- `src/renderer/src/components/layout/FastViewBar.vue`：
  1. 删右键菜单：`contextMenu` ref、`showContextMenu` / `hideContextMenu` / `toggleLabels` / `handleClickOutside`、`onMounted`/`onUnmounted` 的 document click 监听、模板 `@contextmenu` 绑定与 Teleport 菜单块、样式 `.fast-view-context-menu` / `.menu-item` / `.check-icon`
  2. `showLabels` computed 改为阈值派生（竖直栏 `width >= LABEL_MIN_WIDTH`；bottom 恒 false）
  3. left 顶部新增按钮区（模板 + 样式），import 两个 `-64` PNG 图标
  4. `handleResize` 的 left 分支拖拽下限改固定 28（right/bottom 维持 2%）
  5. `resetSize` 改为：left→60、right→28、bottom→32
- `src/renderer/src/stores/layout/panelStore.js`：删 `toggleFastViewBarLabels` 函数及其导出；`fastViewBarStates` 删 `showLabels` 字段（left `{ width: 60 }`、right `{ width: 28 }`、bottom `{ height: 32 }`；含 task-01.5 遗漏的默认展开改动，D6）

### 测试改动
- 无（该组件无单测覆盖；按 §6 lint + build + 人工眼验）

### 禁区外存量改动
- 无（`ruoyi-*` 不涉及；本任务为前端仓库改动，单独提交）

## 5. 关键行为契约

- 常量（**定义于 `panelStore.js` 顶部导出**，FastViewBar.vue 引用，可调）：
  - `LABEL_MIN_WIDTH = 40`（名称显示宽度分界阈值）
  - `COLLAPSED_WIDTH = 28`（左边栏最小宽度，仅图标）
  - `EXPANDED_WIDTH = 60`（左边栏展开宽度，图标+名称）
  - `DRAG_MAX_WIDTH = 120`（左边栏拖拽宽度上限，与 8% 视口取小兜底）
- `showLabels = width >= LABEL_MIN_WIDTH`（left/right 竖直栏）；bottom 恒 false（`item-label` 不渲染，靠 `:title` 提示）
- 收起/展开按钮**仅 left 渲染**，位于图标列表上方顶部区，不随列表滚动；图标显示 20px（源图已满幅化，图形占画布 ~92%）
- 按钮点击：收起态 → `updateFastViewBarSize('left', EXPANDED_WIDTH)`；展开态 → `updateFastViewBarSize('left', COLLAPSED_WIDTH)`
- 按钮图标：收起态显示「侧边栏-展开-64.png」（`>`）；展开态显示「侧边栏-收起-64.png」（`<`）；`title` 对应「展开侧边栏」/「收起侧边栏」
- 左边栏拖拽：下限固定 28px，上限 `min(DRAG_MAX_WIDTH, 8% 视口)`；right/bottom 拖拽逻辑不变（2%~8%）
- 双击拖拽手柄：left→60、right→28、bottom→32
- 三栏 `@contextmenu` 绑定移除（不再弹自定义菜单）
- 启动默认展开：`fromSnapshot` 回放时左边栏宽度 < `LABEL_MIN_WIDTH` 则重置为 `EXPANDED_WIDTH`；展开态宽度照常记忆（D9）
- 快照兼容：旧 layout 快照 `fastViewBarStates.*.showLabels` 字段经 `Object.assign` 回放为动态多余属性，无引用方，无副作用；新快照不再写出该字段
- 默认状态：`fastViewBarStates.left = { width: 60 }`，首启即展开显示图标+名称（含 task-01.5 遗漏改动的语义）

## 6. 验证方案

| 层级 | 可执行命令 | 期望输出 |
|---|---|---|
| 静态检查 | `npm run lint` | 0 errors 0 warnings |
| 构建 | `npm run build` | EXIT=0 |
| 残留引用 | 全仓 grep `toggleFastViewBarLabels` / `showLabels` | 仅 panelStore 快照兼容注释（如有），无代码引用 |
| 人工眼验（dev） | `npm run dev` 后逐条核对下表 | 全部通过 |

眼验清单（改 UI 行为，lint/build 全绿 ≠ 对，必须逐条眼验）：

1. 首次启动：左边栏默认展开 60px，菜单项显示图标+名称，顶部按钮显示「收起」图标（`<`）
2. 点击顶部按钮：宽度收至 28px，名称消失仅剩图标，按钮图标切换为「展开」图标（`>`）
3. 再次点击：宽度恢复 60px，名称恢复，按钮图标切回「收起」
4. 拖拽右缘至 <40px：名称消失；再拖回 ≥40px：名称恢复
5. 拖拽下限：拖到最窄时宽度停在 28px；拖到最宽时不超过视口 8%
6. 双击拖拽手柄：左边栏恢复 60px
7. 左/右/底部三栏右键：均不再弹出菜单（无「显示工具窗口名称」项）
8. 右侧栏拖宽 ≥40px 时名称出现（跟随阈值逻辑）；重启应用后左边栏宽度/状态记忆保持

## 7. 风险

| 风险 | 处置 |
|---|---|
| 旧 layout 快照含 `showLabels` 字段，回放到删除字段后的新结构 | 已核实 `fromSnapshot` 用 `Object.assign`：多出的 `showLabels` 成为无引用的动态属性，无副作用（§5 已声明） |
| 拖拽跨 40px 阈值时列表项布局跳变（icon-only ↔ 图标+名称） | 现有 `item-label` 为定高样式、`:title` 逻辑不变；眼验第 4 条专项关注 |
| 28px 最小宽度下顶部按钮溢出 | 按钮内容区压缩至 20px 内（28 - padding 8），图标 16px 显示；眼验第 2 条专项关注 |
| PNG 位图缩到 16px 显示时描边偏细（约 0.6px），观感发虚 | D5 用户已拍板直用 PNG；眼验 F4 时关注，若不可接受再回 D5 重新评估（提高显示尺寸或重新出图） |
| `toggleFastViewBarLabels` 删除后有隐藏引用 | 已全仓 grep 核实仅 FastViewBar.vue:90 一处；lint 会兜底报未定义引用 |

## 8. 待澄清项

- 无（D1~D3、D5 用户已确认；D4/D6 为实施决策，已写入 §3）

## 9. 实施后差异

- **常量位置**：4 个常量（40/28/60/120）实际定义于 `panelStore.js` 顶部导出（本文快照写的是 FastViewBar.vue 顶部），因快照回放逻辑与组件需共用同一真源；spec §5 已同步
- **图标资产尺寸**：眼验修正（D7）后主尺寸 PNG 为 **319×319**（auto-crop 满幅化，图形占画布 ~92%），非 §4 快照所写的 512×512；`-64` 检阅尺寸不变
- **新增行为**（D8/D9，快照未含）：拖拽上限常量 `DRAG_MAX_WIDTH = 120`；`fromSnapshot` 回放时左边栏宽度 < 40 重置为 60（启动默认展开，收起态不跨会话）
- **F6 第一轮眼验反馈 3 项**（图标太小 / 拖拽上限太宽 / 启动默认展开）均修正，第二轮眼验通过，详见 tasks.md §眼验反馈修正
- **提交**：前端 `83ac86e`（6 文件：4 PNG + FastViewBar.vue + panelStore.js）；panelStore left 默认宽度改动含 task-01.5（f5e8636）收口遗漏内容（D6），已在提交信息注明
