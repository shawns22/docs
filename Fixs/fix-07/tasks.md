# fix-07 任务清单：EP 内置文案中文化（应用级 zh-cn locale）

状态：✅ 已闭环（2026-11-29；前端 `ca689cf`，F1~F2 全部完成，眼验通过）

## §流程进度总览

| 流程 | 名称 | 状态 | 落点 |
|---|---|---|---|
| F1 | 实施（main.js 应用级 locale） | ⏳ | `src/renderer/src/main.js` |
| F2 | 验证与提交（测试集中） | ⏳ | lint/build/眼验/提交/看板回填 |

## §0 开工前基线

- element-plus 2.14.3；`node_modules/element-plus/es/locale/lang/zh-cn.mjs` 存在 ✓
- `main.js:36` 现状 `app.use(ElementPlus)`（无 options）；全仓无 ElConfigProvider/locale 配置 ✓
- 决策 D1（用户拍板 2026-11-29）：应用级 zh-cn locale，否决 D2 局部 ConfigProvider / D3 手写文案（见 issue.md 方案表）

## §1 流程 F1：实施

| 步骤 | 内容 | → 期望 | 状态 |
|---|---|---|---|
| F1.1 | `main.js` 头部：`import zhCn from 'element-plus/es/locale/lang/zh-cn'` | import 就位 | ✅（2026-11-29） |
| F1.2 | `app.use(ElementPlus)` → `app.use(ElementPlus, { locale: zhCn })` | 全应用 EP 内置文案转中文 | ✅（2026-11-29） |

## §2 流程 F2：验证与提交（测试集中，紧邻提交）

| 步骤 | 内容 | → 期望 | 状态 |
|---|---|---|---|
| F2.1 | `npm run lint` | 0 errors（本 fix 文件 0 warnings） | ✅（2026-11-29） |
| F2.2 | `npm run build` | EXIT=0 | ✅（2026-11-29，✓ built in 16.54s） |
| F2.3 | 人工眼验（可开 task-01.3 的 dataFileMock 开关辅助观察分页控件）：① 数据源选择弹窗分页「共 1 条 / 条/页」中文；② 系统监控各页分页中文；③ 未设 empty-text 的表格空态「暂无数据」；④ 日期选择器面板中文；⑤ 旧任务管理页回归正常（自写中文文案不受影响） | 全部通过 | ✅（2026-11-29 用户确认「那个fix也没问题」） |
| F2.4 | 前端仓库单独提交（`git add src/renderer/src/main.js`，`fix(ui): 应用级配置 EP 中文 locale（fix-07）`） | commit hash | ✅（2026-11-29：前端 `ca689cf`，1 文件 +3/−1） |
| F2.5 | 看板回填：fix-07 行移 §5 已闭合归档 + hash；spec/issue 状态更新 | 看板与文档一致 | ✅（2026-11-29） |

## §决策记录

| ID | 决策 | 结果 |
|---|---|---|
| D1 | 应用级 zh-cn locale（main.js 一行），否决 D2 局部 ConfigProvider / D3 手写文案 | ✅ 用户拍板（2026-11-29） |

## §关键证据

- 改动（2026-11-29）：`main.js` 2 处（import zhCn + `app.use(ElementPlus, { locale: zhCn })`），前端 `ca689cf`（1 文件 +3/−1）
- lint（2026-11-29）：main.js 单独 lint 0 problems；build ✓ built in 16.54s，EXIT=0
- 眼验（2026-11-29）：用户确认通过；分页/空态/日期选择器等 EP 内置文案转中文

## §实施记录

（执行后填写）
