# fix-06 · 分析文档：主页下方空白方框遮挡

> 2026-11-28 静态代码分析。结论：三个候选根因（R1/R2/R3），按概率排序；
> 需运行时 DevTools 一次确认后修复。实施前先跑 §4 诊断步骤。

## 1. 涉及文件

| 文件 | 角色 |
|---|---|
| [TaskListPage.vue](file:///d:/Huike/Code-Space/HKP-2611-ChengDu-WKSP/frontend/flight-platform-frontend/src/renderer/src/pages/task/TaskListPage.vue) | 主页本体：`.task-page → .task-content（白底带边框卡片）→ statistics / filter-bar / Splitpanes(horizontal)` |
| [MainLayout.vue](file:///d:/Huike/Code-Space/HKP-2611-ChengDu-WKSP/frontend/flight-platform-frontend/src/renderer/src/components/layout/MainLayout.vue) | 全局布局：左 FastViewBar + 主内容 Splitpanes(vertical) + 底部状态栏 |
| [splitpanes-theme.css](file:///d:/Huike/Code-Space/HKP-2611-ChengDu-WKSP/frontend/flight-platform-frontend/src/renderer/src/styles/splitpanes-theme.css) | splitter 全局主题（水平/垂直各 4px 带边框） |

## 2. 已排除项（静态核查通过）

| 嫌疑 | 排除依据 |
|---|---|
| 页内右键菜单空壳 | `v-if="contextMenuVisible"`（L1134），Teleport 到 body，146px 小面板 |
| TaskPropertiesPanel 空壳 | `v-if="propertiesOpen && selectedTask"`（L1116），未选中任务不渲染 |
| `v-loading` 遮罩 | el-loading-mask 只覆盖 el-table 容器内部，白框连 filter-bar 都盖住，范围不符 |
| splitter 主题撑大 | 水平 splitter 仅 4px（splitpanes-theme.css L10-14）；页内 splitter `height:0; opacity:0`（TaskListPage L1470-1476） |
| 全局常驻 overlay | App.vue / MainLayout 无 v-if 缺失的全屏容器；全局样式无骨架屏/水印类挂 body 元素 |

## 3. 候选根因（按概率排序）

### R1（最高）：布局 Splitpanes 垂直 pane 宽度失控，内容 pane 向左挤压覆盖 FastViewBar

白框**横向盖住左栏 + 右缘超出窗口**——只有宽度计算溢出能解释横向覆盖。MainLayout 的主内容是
`Splitpanes(vertical)`（左栏 pane + 主内容 pane + 底栏 pane）。若 pane 百分比分配异常
（size 和 > 100、`min-size` 失效、0% pane 仍参与分配，或 `push-other-panes` 拖拽后残留值），
内容 pane 会被挤出向左覆盖左栏——FastViewBar 无更高 z-index 时被压在下方。

特征吻合点：横向覆盖 ✓、白底带边框（`.layout-main`/内容 pane 内的任务页卡片）✓、
表格不可见（内容 pane 被压到可视区右侧外或高度链崩塌）✓。

验证：DevTools 选中白框元素，看它是否 `splitpanes__pane` 及其 computed width。

### R2（次高）：页内高度链塌陷——`.task-content` 卡片整体空白

`.task-content` 自身就是「白底 + 1px #e1e8f2 边框 + 8px 圆角」的卡片（TaskListPage L1289-1300），
与白框特征一致。其内部链：`flex:1 → task-splitpanes(flex:1,min-height:0) → el-table height="100%"`。
horizontal Splitpanes 内 `el-table height="100%"` 是已知易塌陷组合：若 pane 首帧高度为 0，
el-table 高度计算得到异常值，body 区不渲染行——整个卡片只剩空白。

特征吻合点：白底带边框圆角 ✓、内部全空（34 条数据无行）✓、统计可见（在卡片顶部）✓。
疑点：`overflow:hidden` 下不应盖住左栏——若 R2 成立则横向覆盖需另一解释（可能截图里
白框左缘其实是 task-content 左缘、左栏图标本就在其左侧，视觉重叠是错觉，需运行时确认）。

### R3（低）：Teleport 类组件残留

`el-dialog / el-drawer / popper` 空壳残留（如上次会话遗留的弹窗组件、引导组件）。
静态核查未见 v-if 缺失实例；若 R1/R2 排除后回头查 body 直挂节点。

## 4. 实施时诊断步骤（DevTools，一次定位）

1. 复现：启动应用进入任务管理主页，截图确认白框在；
2. DevTools Elements：用左上角选择器点白框，记录元素 identity（`splitpanes__pane`? `.task-content`? 其他）；
3. 记录 computed：width/height/position/z-index + 父链各层尺寸；
4. 对照截图判断横向覆盖来源：白框左缘 x 坐标 vs FastViewBar 右缘 x 坐标；
5. 若是 R1：读 MainLayout Splitpanes 的 pane size 分布与 `layout-main` 宽度；
6. 若是 R2：在 `.task-splitpanes` 上临时改显式高度（如 400px）验证表格是否立刻渲染出行；
7. 按 §5 修复方向实施并回归（含其他使用 Splitpanes 的页面：模板管理/报告等，防同源问题）。

## 5. 修复方向（按确认的根因）

| 根因 | 方向 |
|---|---|
| R1 | 修正 pane size 分配（保持 sum=100、`push-other-panes` 行为核查）；必要时给 FastViewBar 侧 pane 加 `min-size` 兜底 |
| R2 | 给 `el-table` 高度链加兜底（`.task-splitpanes` 显式高度或 el-table 改 flex 自适应高度方案）；核对 horizontal Splitpanes 初始化时机（首帧 0 高度导致计算错误） |
| R3 | 定位残留组件，补 v-if/销毁逻辑 |

## 6. 回归口径

- 主页：筛选条 + 表格 34 行可见、左栏图标完整可点、拖动布局分割条无异常；
- 其他 Splitpanes 页面（模板管理、报告管理、任务详情）抽查一遍无回归；
- 用户眼验通过后闭环。
