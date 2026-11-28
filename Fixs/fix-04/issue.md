# fix-04 任务需求：4 个子窗口挂应用图标

立项日期：2026-11-28
过程稿：docs/Fixs/fix-04/
状态：🚧 已立项（issue/spec/tasks 已落地，待开发）

## 问题现状

| 子窗口 | 文件 | BrowserWindow 行 | icon 参数 |
|---|---|---|---|
| 绘图窗口 | `src/main/drawingWindow.js` | :55 | ❌ 无 |
| 变量选择窗口 | `src/main/variableSelectionWindow.js` | :28 | ❌ 无 |
| 版本对比窗口 | `src/main/versionDiffWindow.js` | :29 | ❌ 无 |
| 余度成员窗口 | `src/main/redundancyMemberWindow.js` | :54 | ❌ 无 |

主窗口已挂（`src/main/index.js:6,103`，`resources/FDEStudio.rounded.png`，linux/win 条件设置）。

影响：dev 与 Linux 下子窗口显示 Electron 默认图标；Windows 打包由 exe 内嵌 ICO 兜底，但窗口内左上角图标仍可能不一致。

## 验收标准

- [ ] 4 个子窗口 dev 下任务栏/窗口图标与主窗口一致
- [ ] 写法与主窗口一致（同一 asset、同样的平台条件）
- [ ] `npm run lint` / `npm run build` EXIT=0
- [ ] 人工眼验通过

## 关联

- 看板：`docs/TASK-BOARD.md` §4.2（fix-04 行）
- 来源：`docs/Tasks/task-01.1/tasks.md` §未完成/移交项（决策 D5 收窄的回补项）
