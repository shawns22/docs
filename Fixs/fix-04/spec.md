# fix-04 任务规格：4 个子窗口挂应用图标

状态：**🚧 执行中**（2026-11-28 立项）

## 1. 背景

task-01.1 决策 D5 曾收窄范围（主窗口挂图标、4 个子窗口不挂），本 fix 为该收窄的回补项。

## 2. 现状快照（已核实）

- 主窗口：`src/main/index.js:6` `import icon from '../../resources/FDEStudio.rounded.png?asset'`；`:103` `...(process.platform === 'linux' || process.platform === 'win32' ? { icon } : {})`
- 4 个子窗口 `new BrowserWindow` options 均无 icon：`drawingWindow.js:55`、`redundancyMemberWindow.js:54`、`variableSelectionWindow.js:28`、`versionDiffWindow.js:29`
- 图标资产：`resources/FDEStudio.rounded.png`（在库）

## 3. 决策

| ID | 决策 | 选项 | 结果 |
|---|---|---|---|
| D1 | 图标文件 | A. 沿用主窗口同款 `FDEStudio.rounded.png`；B. 另做小尺寸图 | 沿用同款（默认，实施时无需再问） |
| D2 | 挂 icon 的平台条件 | A. 与主窗口一致（linux/win32）；B. 全平台 | 与主窗口一致 |

## 4. 实施范围

4 个子窗口文件各：顶部 `import icon`（同主窗口写法）+ BrowserWindow options 加同一行平台条件 icon。

## 5. 验收标准

见 issue.md。

## 6. 不做

- 不动主窗口 icon 与打包 ICO
- 不动子窗口其余窗口参数（sandbox 等已有约定）
