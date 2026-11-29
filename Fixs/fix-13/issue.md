# fix-13 任务需求：新任务管理页右下角单页数量选择器显示为空窄框（参考旧页样式修复）

立项日期：2026-11-29
过程稿：docs/Fixs/fix-13/
状态：🚧 已立项（根因已定位，直接实施）

## 需求原文（用户 2026-11-29）

> 新的 fix 需求：任务管理界面这个右下角的单页显示数量这个参考图二的。

配图：① 新任务管理页右下角——单页数量下拉呈**空窄框**（只见箭头不见「X 条/页」文字，红框标注）；② 参考效果——「共 1 条 | 100条/页 ▼ | < 1 >」选择器文字正常显示。

## 现状快照与根因（已核实 2026-11-29）

| 维度 | 旧任务管理页（TaskListPage，图 2 效果） | 新任务管理页（TaskFileManagementPage，图 1 问题） |
|---|---|---|
| 页脚结构 | 左「显示 X–Y 条，共 Z 项」+ 右（el-select「X 条/页」+ el-pagination prev/pager/next） | 左「显示 X 条，共 Y 项」+ 右（同构）——结构一致 |
| select 宽度 | **`.pagination :deep(.el-select) { width: 100px }`**（TaskListPage.vue:1765） | **无此规则** ⇒ Element Plus v2 裸 `el-select` 无自身默认宽度（dist CSS 中 `.el-select` 根仅定义 CSS 变量），在 flex 容器内塌缩至极窄，选中文字全部裁剪，只剩箭头 ⇒ 空窄框 |

根因：task-01.3 实施新页时沿用了旧页的页脚结构但**漏抄了 select 宽度规则**这一行。

## 需求拆解

1. 新页 `TaskFileManagementPage.vue` 样式补一条 `.pagination :deep(.el-select) { width: 100px }`，与旧页（图 2 参考）完全对齐。
2. 不改其余任何结构/文案/交互（左侧统计文字、PAGE_SIZES 10/20/50、onPageSizeChanged 逻辑均不动）。

## 验收标准

- [ ] 新页右下角单页数量选择器正常显示「X 条/页」（不再空窄框）
- [ ] 宽度/外观与旧任务管理页一致
- [ ] 切换每页条数功能不受影响
- [ ] `npm run lint` 0 errors、`npm run build` EXIT=0
- [ ] 人工眼验通过

## 关联

- 看板：`docs/TASK-BOARD.md` §4.2 fix-13 行
- 界面归属：新任务管理页（`TaskFileManagementPage.vue` 页脚，task-01.3 交付物）
