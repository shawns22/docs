# task-01.4 任务清单：去掉后端启动等待页，直接显示登录页面

状态：✅ 已闭环（2026-11-27，前端提交 95023ac）

## §0 开工前基线
- 前端 git 仓库：`main` 分支，有 1 处与本任务无关的未提交改动（`src/renderer/index.html` 标题改为 FDEStudio，属 task-01，未纳入本次提交）；task-01.2 的前端提交 `4eda557` 已在主线
- 后端 git 仓库：已建立本地基线（local master 指向 origin/master `a049acee`），task-01.2 后端提交 `302e0ff9` 及登录日志修复提交 `e0dfb179`、`2e44ef84` 已在主线
- docs/ 看板：`task-01.4` 已立项（§3 执行中，analysis.md 已落地）

## §1~§n 流程 F1~Fn

### F1 契约与决策确认
| 步骤 | 内容 | → 期望 | 状态 |
|---|---|---|---|
| F1.1 | 基于 analysis.md 确认去掉等待页的改动方案（方案 A） | 决策 D1~D3 已确认，写入 spec §3 | ✅ 已完成 |
| F1.2 | 确认改动文件清单（spec §4） | 清单与后续 `git status` 逐条核对 | ✅ 已完成 |

### F2 前端去掉启动等待页
| 步骤 | 内容 | → 期望 | 状态 |
|---|---|---|---|
| F2.1 | `App.vue`：移除 `AppLoading` import、`useBackendReady` import | 代码不再引用等待页组件与 composable | ✅ 已完成 |
| F2.2 | `App.vue`：移除 `backendReady`/`isTimeout`/`retryBackend` 解构与使用 | 根组件不再依赖后端就绪状态 | ✅ 已完成 |
| F2.3 | `App.vue`：`<template>` 中 `<AppLoading v-if="!backendReady" ... />` 改为始终渲染 `<router-view />` | 登录页直接显示，不再出现等待页 | ✅ 已完成 |
| F2.4 | `npm run lint`（改动文件 `App.vue`） | 0 errors，EXIT=0 | ✅ 已完成 |
| F2.5 | `npm run build` | EXIT=0，`✓ built in 23.40s` | ✅ 已完成 |

### F3 验证与回归
| 步骤 | 内容 | → 期望 | 状态 |
|---|---|---|---|
| F3.1 | 启动前端 `npm run dev`，打开窗口 | 直接显示登录页面，无等待页 | ✅ 已完成（用户亲自验证） |
| F3.2 | 后端未启动时，登录页点击登录 | 能得到明确的网络/登录失败提示 | ✅ 已完成（用户亲自验证） |
| F3.3 | 后端已启动时，登录页面正常登录 | 登录成功，返回 token | ✅ 已完成（用户亲自验证） |

## §未完成/移交项
| 项 | 原因 | 移交给 | 看板编号 |
|---|---|---|---|
| 无 | 所有流程均在本任务内完成 | — | — |

## §决策记录
| ID | 决策 | 备选 | 结果 |
|---|---|---|---|
| D1 | 方案 A（`App.vue` 始终放行 router-view，移除等待页遮罩） | B / C | 已确认并执行 |
| D2 | `AppLoading.vue` 与 `useBackendReady.js` 保留，仅不再引用 | 保留 / 删除 | 已确认并执行 |
| D3 | 与 task-01.2 分开提交 | 合并 / 分开 | 已确认并执行 |

## §关键证据
- 前端 lint：`npx eslint src/renderer/src/App.vue` → 0 errors，EXIT=0
- 前端构建：`npm run build` → `✓ built in 23.40s`，EXIT=0
- 提交 hash：前端 `95023ac`
- 用户亲自验证：启动前端直接显示登录页面，无等待页；后端不可用时有明确错误提示；后端可用时登录成功

## §未完成/移交项
| 项 | 原因 | 移交给 | 看板编号 |
|---|---|---|---|
| 无 | 所有流程均已完成 | — | — |

## §实施记录
- 跨仓提交：前端 `95023ac`（frontend 仓库，单独一次提交，不与 task-01.2 合并）
- 提交前 `git add` 仅 `src/renderer/src/App.vue` 单一文件，未带入其他未提交改动
