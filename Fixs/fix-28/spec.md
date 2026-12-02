# fix-28 任务规格：模板编辑器工具横条移除 + 校验入口迁右键菜单 + 全局保存/全部保存体系

状态：**✅ 已闭环（2026-12-02：眼验通过 + 双校验员代码审查，4 项发现已当场修复）**

> 本文档为实施后补立项快照：第一轮实现 + 用户两轮反馈调整均已落码，本文按最终形态记录。

## §0a 上游依据

用户口头需求（两轮，无书面 PRD）：

1. 规则/阶段模板编辑器上方的工具横条（校验/保存/判读/开关/生成报告；阶段编辑器为校验/保存/阶段试算）取消。
2. 校验按钮迁移到编辑器右键菜单和左侧工程树对应节点的右键菜单。
3. 保存增加 Ctrl+S 快捷键；软件左上角全局保存按钮：无脏置灰、有脏可点，点击保存当前活动编辑器；右侧加「全部保存」按钮（脏逻辑同保存，保存范围全局）。
4. 判读、阶段试算、生成报告（开关）从编辑器移除。
5. 反馈修正：画布右键「校验」放在「显示属性视图」上方；树右键「打开模板」「校验」补图标；「全部保存」图标改为堆叠软盘与「保存」区分；全部保存加快捷键。
6. 反馈修正（第三轮）：堆叠图标改为「前置在左、后置在右后方」；树右键删除「打开模板」（双击即打开）；「新建文件夹」图标改用树中文件夹图标；「新建判读模板」改名「新建规则模板」且图标用树中模板图标。
7. 反馈修正（第四轮→第五轮定案）：保存按钮脏检测最初误用全局口径——第五轮明确**两按钮口径不同**：「保存」= 当前激活编辑器脏（各编辑器面板 activeTabId × isTabDirty）；「全部保存」= 全局任一脏（逐面板逐标签 has 同源 + size 兜底）。上一版「活动干净但全局有脏时的提示」随口径修正移除（保存按钮此时已置灰，提示不可达）。

## §1 任务目标

### 1.1 做什么

- F1 移除编辑器工具横条（含模板名标题，标签页已承载名称）。
- F2 校验入口：① 画布右键菜单（规则/阶段共用，位于「显示属性视图」正上方，iconText ✓）；② 工程树 TEMPLATE 节点右键（「打开模板」之下，带图标）。
- F3 保存体系：Ctrl+S 保存当前活动编辑器；全局工具栏「保存」（全局脏判定置灰，执行只存活动标签）；「全部保存」（堆叠软盘图标，Ctrl+Shift+S，遍历保存所有打开的脏模板标签并提示 N/N）。
- F4 删除判读/阶段试算按钮、生成报告开关及 changeReport。

### 1.2 什么算成

横条消失；两处右键均可校验且位置/图标正确；Ctrl+S / Ctrl+Shift+S 生效且有弹窗守卫；保存按钮随全局脏状态置灰/点亮；全部保存一次存完所有脏标签；判读相关按钮不再出现在编辑器。lint 0 error、build EXIT=0、用户眼验通过。

### 1.3 本任务不碰

- 后端零改动（校验/保存 API 沿用 `/templates/{id}/validate` 等既有接口）。
- 树右键「判读」入口与工作区 pendingTemplateRun 运行链路（保留）。
- 旧 TemplateEditPage 的 Ctrl+S 与 saveAllDirtyLogicTabs（旧页独立链路）。
- `reportEnabled` 的后端配置接口（仅移除前端开关，字段不动）。

## §2 规格来源与出入

纯口头需求 + 截图 3 张（横条两态、全局工具栏）。第一轮实现按字面落地；第二轮反馈四项修正（菜单位置、图标、堆叠图标、快捷键）已并入。

## §3 决策点

| # | 决策 | 结论 | 来源 |
|---|---|---|---|
| D1 | 横条是否保留模板名标题 | 整条移除（标签页显示名称） | 用户「吧这个横条取消」 |
| D2 | 生成报告开关移除后是否给替代入口 | 不给，changeReport 删除；字段/接口保留 | 用户明确「去掉」 |
| D3 | 校验在画布菜单中的位置 | 「显示属性视图」正上方（editMenuItems 尾部，两套菜单共用） | 用户反馈第二轮 |
| D4 | 未打开的模板从树右键校验 | 直接调 API 校验 + 消息摘要，不强制打开；已打开且激活的走编辑器实例（保存+内联标记） | 实现侧 |
| D5 | 保存按钮启用口径 | **用户第五轮定案：两个按钮口径不同**——「保存」只看当前激活编辑器标签是否脏（活动干净则置灰，即使全局有脏）；「全部保存」看全局任一标签脏 | 用户拍板 |
| D6 | 全部保存快捷键 | Ctrl+Shift+S（Ctrl+S 已占用） | fix-28 反馈补充 |
| D7 | saveAll 图标 | 新建堆叠软盘 SVG：前置软盘在左（复用保存.svg 造型），后置简化浅色软盘在右后方被遮挡 | 用户「堆叠效果」+ 第三轮方位修正 |
| D8 | 树菜单图标与文案 | 「打开模板」菜单项删除（双击节点即打开，emit('open') 链路保留）；「新建文件夹」= 树中 FolderIcon（绘图-左半栏-配置文件夹.gif）；「新建规则模板」= 树中 TemplateIcon（规则节点.gif）；文案同步改名（菜单/提示框/文件夹详情按钮与空态） | 用户第三轮反馈 |

## §4 实施范围

### 新建

- `frontend/flight-platform-frontend/src/renderer/src/assets/toolbar/全部保存.svg`（堆叠软盘图标）

### 改动（前端仓 `frontend/flight-platform-frontend/`）

- `pages/template/CurrentTemplateEditor.vue`：删横条/changeReport/saveCurrentTemplateConfigurationAPI 导入/工具栏样式；defineExpose 增加 validate；模板接 `@validate-template`
- `pages/template/components/TemplateLogicTreeCanvas.vue`：emits + 菜单项（validate-template 入 editMenuItems 尾部）+ menuActions 分发
- `pages/template/components/TemplateLogicWorkspace.vue`：emits 增加 'validate-template' 并从画布接力
- `pages/template/rule-project/ruleProjectNodes.js`：buildNodeMenu TEMPLATE 组加 validate 项；MENU_ICONS 补 open/validate
- `pages/template/RuleProjectWorkspace.vue`：fp:save-request 监听、saveActiveTemplate/saveAllDirtyTemplates、Ctrl+S/Ctrl+Shift+S（capture + 弹窗守卫）、command() 增加 validate 分支、validateTemplateNode
- `data/toolbar/toolbarItems.js`：saveAll 注册 + 分组 + 图标
- `data/perspective/perspectiveOptions.js`：tools 数组加 'saveAll'
- `components/layout/Toolbar.vue`：panelStore 脏判定置灰、保存/全部保存点击派发事件、禁用态样式

### 测试改动

无（前端无单测覆盖此页；lint/build + 人工眼验）。

## §5 关键行为契约

- 保存请求解耦：Toolbar → `window.dispatchEvent('fp:save-request', {mode:'active'|'all'})` → RuleProjectWorkspace 执行（Toolbar 无法触达 TabPanel 实例）。
- 脏判定真相源：`panelStore.dirtyTabs`（reactive Set，全局跨面板）。
- 全部保存只遍历 `templateEdit` 面板的脏标签（v-show 常驻实例才可保存）；顺序逐个保存，结果 N/N 提示。
- 编辑器 save() 幂等：非脏直接返回 true；保存成功后清 dirty 并内联展示校验结果。
- Ctrl+S/Ctrl+Shift+S：capture 监听；弹窗打开、repeat、composing 期间不执行；preventDefault 阻止浏览器/Electron 默认保存行为。

## §6 验证方案

`npx eslint <改动文件>`（0 error，存量 warning 不计入）；`npm run build` EXIT=0；dev 窗口 Ctrl+R 后按 tasks.md §3 清单眼验。

## §7 风险

- R1 全局脏包含其他面板（如 ICD）标签：按钮可点但模板面板无脏标签时保存空转（幂等无副作用）。接受，后续如需跨面板保存再扩展监听方。
- R2 fp:save-request 仅模板工作区监听：其他页面点保存按钮为无操作（无报错）。与现状（console.log 占位）相比属增强。
- R3 生成报告开关移除后，运行期报告产出依赖模板既有 reportEnabled 配置；如需调整需走后端配置接口（暂无前端入口）。

## §8 待澄清项

无（D1~D8 均已定）。

## §9 实施后差异

用户眼验通过（含第五轮口径修正的验收流：A 致脏激活→两按钮点亮；切干净 B→保存置灰、全部保存保持点亮）。闭环前执行双校验员代码审查，4 项发现（1 major + 3 minor）全部 2/2 确认并当场修复：

1. **major｜跨页面死按钮**：保存监听者仅存在于模板工作区路由（无 keep-alive），启用判定却读跨路由持久的 store——切到其他页面按钮仍点亮、点击静默。修复：Toolbar 按 `route.name === 'Template'` 门控，非模板工作区两按钮一律置灰（两套脏口径保持不变）。
2. **minor｜事件命名**：`fp:save-request` 与 window 事件唯一先例（kebab-case）不一致 → 改名 `template-save-request`。
3. **minor｜注释编号与过时口径**：5 处 fix-25 更正为 fix-28；RuleProjectWorkspace 保存段注释更正为两口径表述。
4. **minor｜校验链 unhandled rejection**：已打开分支补 try/catch（拦截器已弹错，仅降级记录）；未打开分支按拦截器 `error.config.skipErrorMessage` 防重复弹错。

修复后 eslint 0 error（23 个存量 warning）、`npm run build` EXIT=0。

**验证边界**：审查为静态审查（两名独立校验员证据链确认），跨页面点击场景未做运行时复现；工作区快照期间含并行任务 fix-27 改动，已排除出审查范围。原生报告 UI 因审查期间工作区漂移拒绝发布，审查报告以文本形式交付并保留于会话记录。
