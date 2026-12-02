# fix-28 任务清单：模板编辑器横条移除 + 校验入口迁移 + 全局保存/全部保存

> 状态：**✅ 已闭环**（2026-12-02：眼验通过 + 双校验员代码审查 4 项发现已修复）

## §1 任务分解

- [x] T1 CurrentTemplateEditor：删工具横条、changeReport、配置接口导入、横条样式；expose validate；接 @validate-template
- [x] T2 Canvas：emits/menuActions 增加 validate-template；校验项置于 editMenuItems「显示属性视图」上方（规则/阶段两套菜单共用）
- [x] T3 TemplateLogicWorkspace：emits 增加 validate-template 并从画布接力
- [x] T4 ruleProjectNodes：TEMPLATE 菜单加「校验」；MENU_ICONS 补 open（打开.svg）/ validate（校验.gif）
- [x] T5 RuleProjectWorkspace：fp:save-request 监听 + saveActiveTemplate/saveAllDirtyTemplates + Ctrl(S)/Ctrl+Shift+S（capture、弹窗守卫、repeat/composing）+ command() validate 分支 + validateTemplateNode（已打开→激活标签走实例；未打开→API + 消息摘要）
- [x] T6 toolbarItems/perspectiveOptions：saveAll 注册（堆叠软盘图标）+ 分组 + tools 数组
- [x] T7 Toolbar：panelStore.dirtyTabs 全局脏判定置灰（含禁用态样式）、保存/全部保存点击派发
- [x] T8 新建 assets/toolbar/全部保存.svg（堆叠软盘：前置在左复用保存.svg 造型，后置简化浅色在右后方，各缩放 0.82）
- [x] T9 lint 0 error（存量 warning 不计）+ build EXIT=0
- [x] T10 第三轮反馈：图标方位修正；树菜单删「打开模板」；folder/create-template 图标对齐树节点（FolderIcon/TemplateIcon）；「新建判读模板」→「新建规则模板」（菜单 + 提示框 + RuleFolderDetail 按钮与空态文案）
- [x] T11 脏识别口径定案（用户第五轮）：「保存」= 仅当前激活编辑器标签脏（hasActiveDirty：templateEdit/taskDetail 的 activeTabId × isTabDirty）；「全部保存」= 全局任一标签脏（hasAnyDirty：逐面板逐标签 has 同源 + size 兜底）；上一版点击提示随口径修正移除
- [x] T12 审查修复（双校验员 4 项全确认，见 spec §9）：①major 跨页面死按钮 → Toolbar 按 route.name==='Template' 门控，非模板工作区置灰；②事件名 'fp:save-request' → 'template-save-request'；③5 处注释 fix-25→fix-28 + 口径注释更正；④校验链补 catch（实例分支降级记录、API 分支按拦截器 skipErrorMessage 防重复弹错）

## §2 验证记录

| 项 | 结果 |
|---|---|
| `npx eslint <改动文件>` | 0 error（存量 warning 23 不计） |
| `npm run build` | EXIT=0（27s，修复后复跑） |
| 后端 | 零改动 |
| 双校验员代码审查 | 4 项发现（1 major + 3 minor）2/2 确认，全部已修复 |

## §3 眼验清单（dev 窗口 Ctrl+R 后）

1. 编辑器上方横条消失，编辑区直达标签下缘
2. 画布右键：校验位于「显示属性视图」正上方（规则/阶段均如此）；点击先保存后校验，错误内联标记
3. 树右键 TEMPLATE：菜单无「打开模板」（双击打开）；「校验」带图标；未打开的模板点校验弹摘要消息；已打开的激活标签并内联标记
4. 树右键 FOLDER：「新建规则模板」图标 = 树中模板图标；「新建文件夹/新建子文件夹」图标 = 树中文件夹图标
5. 脏检测口径：模板 A 编辑致脏（A 激活）→ 保存/全部保存均点亮；切到干净的 B → **保存置灰、全部保存保持点亮**；全部保存后两按钮均回灰
6. Ctrl+S 保存当前活动标签；Ctrl+Shift+S 保存全部脏标签并提示「已保存 N 个模板」
7. 「全部保存」图标为双软盘堆叠（前置在左、后置在右后方）
8. 判读/阶段试算/生成报告开关不再出现在编辑器；树右键「判读」仍在
